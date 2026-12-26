package com.bptracker.app.data.sync

import android.content.Context
import android.util.Log
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.bptracker.app.BpTrackerApplication
import com.bptracker.app.data.local.MeasurementDao
import com.bptracker.app.data.local.SettingsStore
import com.bptracker.app.data.remote.BpRemoteClient
import com.bptracker.app.data.remote.RemoteApiException
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.time.Instant
import java.util.concurrent.TimeUnit

data class SyncUiState(
    val syncing: Boolean = false,
    val lastError: String? = null,
)

/**
 * Two-way offline-first sync engine fixing AUDIT D1, D2, D3, S10, T2, P6:
 * - Single Mutex + trailing `rerunRequested` flag so mutations during an active
 *   sync always trigger a follow-up push.
 * - Synchronous `ensureOwnerPrepared(userId)` wipes Room BEFORE main UI renders
 *   if a different account signs in (zero cross-account flash).
 * - Refreshes session once on 401 (`traps.md:86`).
 * - Marks rows synced conditionally on `(id, updated_at_ms)`.
 */
class SyncEngine(
    private val dao: MeasurementDao,
    private val settings: SettingsStore,
    private val supabase: SupabaseClient,
    private val remote: BpRemoteClient,
    private val appContext: Context,
) {
    private val mutex = Mutex()

    @Volatile
    private var rerunRequested = false

    private val _state = MutableStateFlow(SyncUiState())
    val state: StateFlow<SyncUiState> = _state.asStateFlow()

    /**
     * Must run before rendering readings for [userId]. If a different account
     * previously synced on this phone, wipes local Room rows and old cursors
     * immediately so accounts never mix or flash.
     */
    suspend fun ensureOwnerPrepared(userId: String) {
        mutex.withLock {
            val prevOwner = settings.getSyncOwnerUserId()
            if (prevOwner != null && prevOwner != userId) {
                dao.hardClearAll()
                settings.clearSyncStateForUser(prevOwner)
            }
            settings.setSyncOwnerUserId(userId)
        }
    }

    suspend fun syncNow(): Result<Unit> {
        if (!remote.isConfigured) return Result.success(Unit)
        if (!mutex.tryLock()) {
            rerunRequested = true
            return Result.success(Unit)
        }
        return try {
            _state.value = SyncUiState(syncing = true, lastError = null)
            var result: Result<Unit>
            do {
                rerunRequested = false
                result = runSinglePass()
            } while (rerunRequested && result.isSuccess)
            _state.value = SyncUiState(
                syncing = false,
                lastError = result.exceptionOrNull()?.message,
            )
            result
        } finally {
            mutex.unlock()
        }
    }

    private suspend fun runSinglePass(): Result<Unit> = runCatching {
        val user = supabase.auth.currentUserOrNull() ?: return@runCatching
        var token = supabase.auth.currentAccessTokenOrNull() ?: return@runCatching

        val prevOwner = settings.getSyncOwnerUserId()
        if (prevOwner != null && prevOwner != user.id) {
            dao.hardClearAll()
            settings.clearSyncStateForUser(prevOwner)
        }
        settings.setSyncOwnerUserId(user.id)

        try {
            executePushPull(token, user.id, user.email.orEmpty(), extractDisplayName(user.userMetadata))
        } catch (e: RemoteApiException) {
            if (e.statusCode == 401) {
                // Retry once after token refresh (traps.md:86).
                supabase.auth.refreshCurrentSession()
                token = supabase.auth.currentAccessTokenOrNull() ?: throw e
                executePushPull(token, user.id, user.email.orEmpty(), extractDisplayName(user.userMetadata))
            } else {
                throw e
            }
        }
    }

    private suspend fun executePushPull(
        token: String,
        userId: String,
        email: String,
        displayName: String,
    ) {
        if (email.isNotBlank()) {
            runCatching { remote.upsertProfileIfChanged(token, userId, email, displayName) }
                .onFailure { Log.w(TAG, "Profile sync skipped", it) }
        }

        // 1. Push pending local creates/edits/tombstones, then conditionally mark synced.
        val pending = dao.listPending()
        if (pending.isNotEmpty()) {
            remote.pushMeasurements(token, userId, pending)
            dao.markBatchSyncedIfUnchanged(pending.map { it.id to it.updatedAtMs })
        }

        // 2. Pull remote changes via keyset cursor and apply epoch-ms LWW merge.
        val cursor = settings.getSyncCursor(userId)
        val pulled = remote.pullMeasurementsKeyset(token, userId, cursor)
        if (pulled.rows.isNotEmpty()) {
            dao.applyRemoteRows(pulled.rows)
        }
        if (pulled.nextCursor != null) {
            settings.setSyncCursor(userId, pulled.nextCursor)
        }
        settings.setLastSyncedAt(Instant.now().toString())
    }

    /** Schedule a coalesced background sync via WorkManager (debounced by 2s). */
    fun enqueueBackgroundSync() {
        if (!remote.isConfigured) return
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        val request = OneTimeWorkRequestBuilder<SyncWorker>()
            .setConstraints(constraints)
            .setInitialDelay(2, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(appContext).enqueueUniqueWork(
            UNIQUE_SYNC_WORK,
            ExistingWorkPolicy.REPLACE,
            request,
        )
    }

    private fun extractDisplayName(meta: kotlinx.serialization.json.JsonObject?): String {
        val raw = meta?.get("full_name")?.toString()?.trim('"') ?: ""
        return if (raw == "null") "" else raw
    }

    companion object {
        private const val TAG = "BpSyncEngine"
        private const val UNIQUE_SYNC_WORK = "bp_tracker_sync"
    }
}

class SyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val app = applicationContext as? BpTrackerApplication ?: return Result.failure()
        val outcome = app.container.syncEngine.syncNow()
        return if (outcome.isSuccess) Result.success() else Result.retry()
    }
}
