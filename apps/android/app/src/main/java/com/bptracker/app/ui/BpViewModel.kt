package com.bptracker.app.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.bptracker.app.AppContainer
import com.bptracker.app.BuildConfig
import com.bptracker.app.data.local.AppPreferences
import com.bptracker.app.data.local.MeasurementEntity
import com.bptracker.app.data.remote.CLOUD_SYNC_AVAILABLE
import com.bptracker.app.data.sync.SyncUiState
import com.bptracker.app.domain.BackupCodec
import com.bptracker.app.domain.CaregiverGrant
import com.bptracker.app.domain.CsvCodec
import com.bptracker.app.domain.DateFormatting
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.MeasurementInput
import com.bptracker.app.domain.UuidV7
import com.bptracker.app.domain.normalizeAndValidateEmail
import com.bptracker.app.reminder.ReminderScheduler
import com.bptracker.app.ui.theme.TextSizeMode
import com.bptracker.app.ui.theme.ThemeMode
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.providers.Google
import io.github.jan.supabase.auth.providers.builtin.Email
import io.github.jan.supabase.auth.status.SessionStatus
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.put
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File

sealed interface AuthGateState {
    data object Loading : AuthGateState
    data object NeedsSignIn : AuthGateState
    data class Ready(
        val signedIn: Boolean,
        val userId: String?,
        val email: String?,
        val displayName: String?,
        val avatarUrl: String? = null,
    ) : AuthGateState
}

data class SavedAccountSummary(
    val userId: String,
    val email: String?,
    val displayName: String?,
    val avatarUrl: String?,
)

data class SnackbarEvent(
    val message: String,
    val undoMeasurementId: String? = null,
    val isError: Boolean = false,
)

data class PendingJsonImport(
    val measurements: List<Measurement>,
)

data class CaregiversUiState(
    val loading: Boolean = false,
    val grants: List<CaregiverGrant> = emptyList(),
    val error: String? = null,
    val busy: Boolean = false,
)

data class AuthFormState(
    val busy: Boolean = false,
    val error: String? = null,
    val info: String? = null,
)

class BpViewModel(
    private val container: AppContainer,
    private val appContext: Context,
) : ViewModel() {

    val measurements: StateFlow<List<Measurement>> = container.dao.observeAllActive()
        .map { rows -> rows.map { it.toDomain() } }
        .flowOn(Dispatchers.Default)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val activeCount: StateFlow<Int> = container.dao.observeActiveCount()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    val preferences: StateFlow<AppPreferences> = container.settingsStore.preferences
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), AppPreferences())

    val syncState: StateFlow<SyncUiState> = container.syncEngine.state

    private val _authGate = MutableStateFlow<AuthGateState>(AuthGateState.Loading)
    val authGate: StateFlow<AuthGateState> = _authGate.asStateFlow()

    private val _savedAccounts = MutableStateFlow<List<SavedAccountSummary>>(emptyList())
    val savedAccounts: StateFlow<List<SavedAccountSummary>> = _savedAccounts.asStateFlow()

    private var previousReadyState: AuthGateState.Ready? = null

    private val _caregivers = MutableStateFlow(CaregiversUiState())
    val caregivers: StateFlow<CaregiversUiState> = _caregivers.asStateFlow()

    private val _authForm = MutableStateFlow(AuthFormState())
    val authForm: StateFlow<AuthFormState> = _authForm.asStateFlow()

    private val _signUpsOpen = MutableStateFlow<Boolean?>(null)
    val signUpsOpen: StateFlow<Boolean?> = _signUpsOpen.asStateFlow()

    private val _pendingJsonImport = MutableStateFlow<PendingJsonImport?>(null)
    val pendingJsonImport: StateFlow<PendingJsonImport?> = _pendingJsonImport.asStateFlow()

    private val _events = MutableSharedFlow<SnackbarEvent>(extraBufferCapacity = 4)
    val events = _events.asSharedFlow()

    /** Keeps overlapping refreshes in order, so an older read never replaces a newer one. */
    private val savedAccountsMutex = Mutex()

    private val initialAccountsLoad = viewModelScope.launch { refreshSavedAccounts() }

    init {
        observeAuthStatus()
    }

    /** Keystore decryption and JSON parsing run off the main thread. */
    private suspend fun refreshSavedAccounts() = savedAccountsMutex.withLock {
        _savedAccounts.value = withContext(Dispatchers.IO) {
            container.sessionManager.listAccounts().map { acc ->
                SavedAccountSummary(
                    userId = acc.userId,
                    email = acc.email,
                    displayName = acc.displayName,
                    avatarUrl = acc.avatarUrl,
                )
            }
        }
    }

    private fun extractMeta(meta: Map<String, kotlinx.serialization.json.JsonElement>?, key: String): String? {
        val el = meta?.get(key) as? JsonPrimitive ?: return null
        return el.contentOrNull?.trim()?.takeIf { it.isNotBlank() && it != "null" }
    }

    private fun observeAuthStatus() {
        if (!CLOUD_SYNC_AVAILABLE) {
            continueOffline()
            return
        }
        viewModelScope.launch {
            container.supabase.auth.sessionStatus.collect { status ->
                when (status) {
                    is SessionStatus.Initializing -> {
                        _authGate.value = AuthGateState.Loading
                    }
                    is SessionStatus.Authenticated -> {
                        val user = status.session.user
                        val userId = user?.id
                        if (userId != null) {
                            // S10 fix: wipe previous account's local rows BEFORE exposing UI.
                            container.syncEngine.ensureOwnerPrepared(userId)
                        }
                        val fullName = extractMeta(user?.userMetadata, "full_name")
                            ?: extractMeta(user?.userMetadata, "name")
                        val avatarUrl = extractMeta(user?.userMetadata, "avatar_url")
                            ?: extractMeta(user?.userMetadata, "picture")
                        previousReadyState = null
                        _authGate.value = AuthGateState.Ready(
                            signedIn = true,
                            userId = userId,
                            email = user?.email,
                            displayName = fullName,
                            avatarUrl = avatarUrl,
                        )
                        refreshSavedAccounts()
                        syncNow()
                        refreshCaregivers()
                    }
                    is SessionStatus.NotAuthenticated, is SessionStatus.RefreshFailure -> {
                        val knownOwner = container.settingsStore.getSyncOwnerUserId()
                        val hasLocalData = withContext(Dispatchers.IO) {
                            container.dao.hasActive()
                        }
                        if (knownOwner != null || hasLocalData || !container.remoteClient.isConfigured) {
                            _authGate.value = AuthGateState.Ready(
                                signedIn = false,
                                userId = null,
                                email = null,
                                displayName = null,
                            )
                        } else {
                            // The sign-in screen's Cancel button depends on this list.
                            initialAccountsLoad.join()
                            _authGate.value = AuthGateState.NeedsSignIn
                        }
                    }
                }
            }
        }
    }

    fun continueOffline() {
        _authForm.value = AuthFormState()
        _authGate.value = AuthGateState.Ready(
            signedIn = false,
            userId = null,
            email = null,
            displayName = null,
        )
    }

    fun openSignInScreen() {
        previousReadyState = _authGate.value as? AuthGateState.Ready
        _authForm.value = AuthFormState()
        _authGate.value = AuthGateState.NeedsSignIn
    }

    fun addAnotherAccount() {
        viewModelScope.launch {
            val current = _authGate.value as? AuthGateState.Ready
            if (current?.signedIn == true) {
                // Push any pending local edits before switching to add another account.
                container.syncEngine.syncNow()
            }
            previousReadyState = current
            _authForm.value = AuthFormState()
            _authGate.value = AuthGateState.NeedsSignIn
        }
    }

    fun cancelAddAccount() {
        val prev = previousReadyState
        if (prev != null) {
            previousReadyState = null
            _authForm.value = AuthFormState()
            _authGate.value = prev
        }
    }

    fun switchAccount(targetUserId: String) {
        viewModelScope.launch {
            val current = _authGate.value as? AuthGateState.Ready
            if (current?.userId == targetUserId && current.signedIn) return@launch

            val targetSession = withContext(Dispatchers.IO) {
                container.sessionManager.getAccountSession(targetUserId)
            }
            if (targetSession == null) {
                _events.tryEmit(SnackbarEvent("Account session not found. Please sign in again.", isError = true))
                addAnotherAccount()
                return@launch
            }

            if (current?.signedIn == true) {
                container.syncEngine.syncNow()
            }
            _authGate.value = AuthGateState.Loading
            runCatching {
                container.syncEngine.ensureOwnerPrepared(targetUserId)
                container.supabase.auth.importSession(targetSession)
            }.onSuccess {
                refreshSavedAccounts()
                _events.tryEmit(SnackbarEvent("Switched account."))
            }.onFailure {
                container.sessionManager.removeAccount(targetUserId)
                refreshSavedAccounts()
                previousReadyState = current
                _authForm.value = AuthFormState(
                    info = "Session expired for that account. Please sign in again.",
                )
                _authGate.value = AuthGateState.NeedsSignIn
            }
        }
    }

    fun removeSavedAccount(targetUserId: String) {
        viewModelScope.launch {
            val current = _authGate.value as? AuthGateState.Ready
            container.sessionManager.removeAccount(targetUserId)
            refreshSavedAccounts()
            if (current?.userId == targetUserId && current.signedIn) {
                signOut()
            } else {
                _events.tryEmit(SnackbarEvent("Account removed from this phone."))
            }
        }
    }

    fun clearAuthFeedback() {
        _authForm.value = _authForm.value.copy(error = null, info = null)
    }

    /** Asked each time the sign-in screen opens, so opening sign-ups needs no new app version. */
    fun checkSignUps() {
        viewModelScope.launch { _signUpsOpen.value = container.remoteClient.signUpsOpen() }
    }

    /** Google sent back somebody who has no account while sign-ups are closed. */
    fun googleAccountRefused() {
        _authForm.value = AuthFormState(error = "There is no account for that Google address.")
    }

    fun signInWithGoogle() {
        viewModelScope.launch {
            _authForm.value = AuthFormState(busy = true)
            runCatching {
                container.supabase.auth.signInWith(Google)
            }.onSuccess {
                _authForm.value = AuthFormState()
            }.onFailure { e ->
                val msg = "Google sign-in failed: ${e.message ?: "check your connection"}"
                _authForm.value = AuthFormState(error = msg)
                _events.tryEmit(SnackbarEvent(msg, isError = true))
            }
        }
    }

    fun signInWithEmail(rawEmail: String, password: String) {
        val parsed = normalizeAndValidateEmail(rawEmail)
        if (parsed.isFailure) {
            _authForm.value = AuthFormState(error = parsed.exceptionOrNull()?.message ?: "Enter a valid email.")
            return
        }
        if (password.length < 6) {
            _authForm.value = AuthFormState(error = "Password must be at least 6 characters.")
            return
        }
        val email = parsed.getOrThrow()
        viewModelScope.launch {
            _authForm.value = AuthFormState(busy = true)
            runCatching {
                container.supabase.auth.signInWith(Email) {
                    this.email = email
                    this.password = password
                }
            }.onSuccess {
                _authForm.value = AuthFormState()
            }.onFailure { e ->
                _authForm.value = AuthFormState(
                    error = friendlyAuthError(e, "Could not sign in. Check your email and password."),
                )
            }
        }
    }

    fun signUpWithEmail(rawEmail: String, password: String, fullName: String) {
        val parsed = normalizeAndValidateEmail(rawEmail)
        if (parsed.isFailure) {
            _authForm.value = AuthFormState(error = parsed.exceptionOrNull()?.message ?: "Enter a valid email.")
            return
        }
        if (password.length < 8) {
            _authForm.value = AuthFormState(error = "Password must be at least 8 characters.")
            return
        }
        val email = parsed.getOrThrow()
        val trimmedName = fullName.trim()
        viewModelScope.launch {
            _authForm.value = AuthFormState(busy = true)
            runCatching {
                container.supabase.auth.signUpWith(Email) {
                    this.email = email
                    this.password = password
                    if (trimmedName.isNotEmpty()) {
                        data = buildJsonObject {
                            put("full_name", trimmedName)
                        }
                    }
                }
            }.onSuccess {
                if (container.supabase.auth.currentSessionOrNull() == null) {
                    _authForm.value = AuthFormState(
                        info = "Account created. Check your email to confirm your address, then sign in.",
                    )
                } else {
                    _authForm.value = AuthFormState()
                }
            }.onFailure { e ->
                _authForm.value = AuthFormState(
                    error = friendlyAuthError(e, "Could not create account. Try again."),
                )
            }
        }
    }

    fun sendPasswordReset(rawEmail: String) {
        val parsed = normalizeAndValidateEmail(rawEmail)
        if (parsed.isFailure) {
            _authForm.value = AuthFormState(error = "Enter your email address first to reset your password.")
            return
        }
        val email = parsed.getOrThrow()
        viewModelScope.launch {
            _authForm.value = AuthFormState(busy = true)
            runCatching {
                container.supabase.auth.resetPasswordForEmail(email = email)
            }.onSuccess {
                _authForm.value = AuthFormState(
                    info = "Password reset link sent to $email.",
                )
            }.onFailure { e ->
                _authForm.value = AuthFormState(
                    error = friendlyAuthError(e, "Could not send password reset email."),
                )
            }
        }
    }

    private fun friendlyAuthError(e: Throwable, fallback: String): String {
        val raw = e.message?.trim().orEmpty()
        return when {
            raw.contains("Invalid login credentials", ignoreCase = true) ->
                "Incorrect email or password."
            raw.contains("Email not confirmed", ignoreCase = true) ->
                "Please confirm your email address before signing in."
            raw.contains("User already registered", ignoreCase = true) ->
                "An account with that email already exists. Try signing in instead."
            raw.contains("Unable to resolve host", ignoreCase = true) ||
                raw.contains("Failed to connect", ignoreCase = true) ->
                "No internet connection. Try again when online."
            else -> fallback
        }
    }

    fun signOut() {
        viewModelScope.launch {
            runCatching {
                container.supabase.auth.signOut()
                _caregivers.value = CaregiversUiState()
                _events.tryEmit(SnackbarEvent("Signed out. Your local readings stay on this phone."))
            }.onFailure {
                _events.tryEmit(SnackbarEvent("Could not sign out right now.", isError = true))
            }
        }
    }

    fun syncNow() {
        viewModelScope.launch {
            val res = container.syncEngine.syncNow()
            res.onFailure { err ->
                val detail = err.message?.takeIf { it.isNotBlank() }
                val msg = if (detail != null) "Sync failed: $detail" else "Sync paused: offline or unreachable."
                _events.tryEmit(SnackbarEvent(msg, isError = true))
            }
        }
    }

    fun saveNewMeasurement(input: MeasurementInput, onSaved: () -> Unit) {
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            val m = Measurement(
                id = UuidV7.generate(),
                datetimeMs = input.datetimeMs,
                systolic = input.systolic,
                diastolic = input.diastolic,
                pulse = input.pulse,
                armUsed = input.armUsed,
                medicineDose = input.medicineDose,
                medicineName = input.medicineName,
                symptoms = input.symptoms,
                notes = input.notes,
                createdAtMs = now,
                updatedAtMs = now,
            )
            withContext(Dispatchers.IO) {
                container.dao.upsert(MeasurementEntity.fromDomain(m))
                container.settingsStore.setLastMedicine(input.medicineDose, input.medicineName)
            }
            container.syncEngine.enqueueBackgroundSync()
            _events.tryEmit(SnackbarEvent("Reading saved.", undoMeasurementId = m.id))
            onSaved()
        }
    }

    fun updateMeasurement(existing: Measurement, input: MeasurementInput, onSaved: () -> Unit) {
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            val updated = existing.copy(
                datetimeMs = input.datetimeMs,
                systolic = input.systolic,
                diastolic = input.diastolic,
                pulse = input.pulse,
                armUsed = input.armUsed,
                medicineDose = input.medicineDose,
                medicineName = input.medicineName,
                symptoms = input.symptoms,
                notes = input.notes,
                updatedAtMs = now,
            )
            withContext(Dispatchers.IO) {
                container.dao.upsert(MeasurementEntity.fromDomain(updated))
                container.settingsStore.setLastMedicine(input.medicineDose, input.medicineName)
            }
            container.syncEngine.enqueueBackgroundSync()
            _events.tryEmit(SnackbarEvent("Reading updated."))
            onSaved()
        }
    }

    fun duplicateMeasurement(source: Measurement) {
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            val copy = source.copy(
                id = UuidV7.generate(),
                datetimeMs = now,
                createdAtMs = now,
                updatedAtMs = now,
            )
            withContext(Dispatchers.IO) {
                container.dao.upsert(MeasurementEntity.fromDomain(copy))
            }
            container.syncEngine.enqueueBackgroundSync()
            _events.tryEmit(SnackbarEvent("Reading copied.", undoMeasurementId = copy.id))
        }
    }

    fun deleteMeasurement(id: String) {
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            withContext(Dispatchers.IO) {
                container.dao.softDelete(id, now)
            }
            container.syncEngine.enqueueBackgroundSync()
            _events.tryEmit(SnackbarEvent("Reading deleted.", undoMeasurementId = id))
        }
    }

    fun undoAction(id: String) {
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            withContext(Dispatchers.IO) {
                val existing = container.dao.getActiveById(id)
                if (existing != null) {
                    // Undo a newly created/copied reading by soft-deleting it.
                    container.dao.softDelete(id, now)
                } else {
                    // Undo a deletion by restoring it.
                    container.dao.undoSoftDelete(id, now)
                }
            }
            container.syncEngine.enqueueBackgroundSync()
        }
    }

    fun deleteMeasurements(ids: List<String>) {
        if (ids.isEmpty()) return
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            val deleted = withContext(Dispatchers.IO) {
                container.dao.softDeleteBatch(ids, now)
            }
            container.syncEngine.enqueueBackgroundSync()
            _events.tryEmit(SnackbarEvent("Deleted $deleted reading${if (deleted == 1) "" else "s"}."))
        }
    }

    fun deleteAllMeasurements() {
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            val deleted = withContext(Dispatchers.IO) {
                container.dao.softDeleteAll(now)
            }
            container.syncEngine.enqueueBackgroundSync()
            _events.tryEmit(SnackbarEvent("Deleted $deleted reading${if (deleted == 1) "" else "s"}."))
        }
    }

    suspend fun loadMeasurementById(id: String): Measurement? =
        withContext(Dispatchers.IO) { container.dao.getActiveById(id)?.toDomain() }

    // --- Preferences & Reminders ---

    fun setThemeMode(mode: ThemeMode) {
        viewModelScope.launch { container.settingsStore.setThemeMode(mode) }
    }

    fun setTextSizeMode(mode: TextSizeMode) {
        viewModelScope.launch { container.settingsStore.setTextSizeMode(mode) }
    }

    fun setHapticsEnabled(enabled: Boolean) {
        viewModelScope.launch { container.settingsStore.setHapticsEnabled(enabled) }
    }

    fun updateReminder(enabled: Boolean, hour: Int, minute: Int) {
        viewModelScope.launch {
            container.settingsStore.setReminder(enabled, hour, minute)
            if (enabled) {
                ReminderScheduler.scheduleDaily(appContext, hour, minute)
                _events.tryEmit(SnackbarEvent("Daily reminder set for ${DateFormatting.formatClock24(hour, minute)}."))
            } else {
                ReminderScheduler.cancel(appContext)
                _events.tryEmit(SnackbarEvent("Daily reminder turned off."))
            }
        }
    }

    // --- Caregivers ---

    fun refreshCaregivers() {
        viewModelScope.launch {
            val userId = container.supabase.auth.currentUserOrNull()?.id ?: return@launch
            val token = container.supabase.auth.currentAccessTokenOrNull() ?: return@launch
            _caregivers.value = _caregivers.value.copy(loading = true, error = null)
            runCatching {
                container.remoteClient.listCaregivers(token, userId)
            }.onSuccess { list ->
                _caregivers.value = CaregiversUiState(loading = false, grants = list)
            }.onFailure {
                _caregivers.value = _caregivers.value.copy(
                    loading = false,
                    error = "Could not load caregivers. Check your connection.",
                )
            }
        }
    }

    fun addCaregiver(rawEmail: String, onSuccess: () -> Unit) {
        val parsed = normalizeAndValidateEmail(rawEmail)
        if (parsed.isFailure) {
            _caregivers.value = _caregivers.value.copy(error = parsed.exceptionOrNull()?.message)
            return
        }
        val email = parsed.getOrThrow()
        viewModelScope.launch {
            val user = container.supabase.auth.currentUserOrNull()
            val token = container.supabase.auth.currentAccessTokenOrNull()
            if (user == null || token == null) {
                _caregivers.value = _caregivers.value.copy(error = "Sign in to manage caregivers.")
                return@launch
            }
            if (email == user.email?.lowercase()?.trim()) {
                _caregivers.value = _caregivers.value.copy(error = "That is your own email address.")
                return@launch
            }
            _caregivers.value = _caregivers.value.copy(busy = true, error = null)
            runCatching {
                container.remoteClient.addCaregiver(token, user.id, email)
            }.onSuccess {
                onSuccess()
                _events.tryEmit(SnackbarEvent("Invitation sent to $email."))
                refreshCaregivers()
            }.onFailure { e ->
                _caregivers.value = _caregivers.value.copy(
                    busy = false,
                    error = e.message ?: "Could not add caregiver.",
                )
            }
        }
    }

    fun removeCaregiver(grant: CaregiverGrant) {
        viewModelScope.launch {
            val token = container.supabase.auth.currentAccessTokenOrNull() ?: return@launch
            _caregivers.value = _caregivers.value.copy(busy = true, error = null)
            runCatching {
                container.remoteClient.removeCaregiver(token, grant.id)
            }.onSuccess {
                _events.tryEmit(SnackbarEvent("Removed ${grant.caregiverEmail}."))
                refreshCaregivers()
            }.onFailure {
                _caregivers.value = _caregivers.value.copy(
                    busy = false,
                    error = "Could not remove caregiver.",
                )
            }
        }
    }

    // --- Export / Import ---

    fun exportBackup(format: String, onShareIntent: (Intent) -> Unit) {
        viewModelScope.launch {
            runCatching {
                val list = withContext(Dispatchers.IO) {
                    container.dao.listAllActive().map { it.toDomain() }
                }
                val (content, mime, ext) = if (format == "json") {
                    Triple(BackupCodec.exportJson(list, BuildConfig.VERSION_NAME), "application/json", "json")
                } else {
                    Triple(CsvCodec.exportCsv(list), "text/csv", "csv")
                }
                val uri = withContext(Dispatchers.IO) {
                    val dir = File(appContext.cacheDir, "exports").apply { mkdirs() }
                    val file = File(dir, DateFormatting.formatExportFilename(ext))
                    file.writeText(content, Charsets.UTF_8)
                    FileProvider.getUriForFile(appContext, "${BuildConfig.APPLICATION_ID}.fileprovider", file)
                }
                Intent(Intent.ACTION_SEND).apply {
                    type = mime
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
            }.onSuccess { intent ->
                onShareIntent(Intent.createChooser(intent, "Export readings ($format)"))
            }.onFailure {
                _events.tryEmit(SnackbarEvent("Export failed.", isError = true))
            }
        }
    }

    fun previewJsonImport(uri: Uri) {
        viewModelScope.launch {
            runCatching {
                val raw = withContext(Dispatchers.IO) {
                    appContext.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                        ?: error("Could not read file")
                }
                BackupCodec.parseJson(raw).getOrThrow()
            }.onSuccess { parsed ->
                _pendingJsonImport.value = PendingJsonImport(parsed)
            }.onFailure { e ->
                _events.tryEmit(SnackbarEvent("Invalid JSON backup: ${e.message ?: "unreadable"}", isError = true))
            }
        }
    }

    fun dismissJsonImportPreview() {
        _pendingJsonImport.value = null
    }

    fun confirmJsonImport(replaceAll: Boolean) {
        val pending = _pendingJsonImport.value ?: return
        _pendingJsonImport.value = null
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            val entities = pending.measurements.map { MeasurementEntity.fromDomain(it) }
            withContext(Dispatchers.IO) {
                if (replaceAll) {
                    container.dao.replaceAllFromBackup(entities, now)
                } else {
                    container.dao.mergeFromImport(entities)
                }
            }
            container.syncEngine.enqueueBackgroundSync()
            val verb = if (replaceAll) "Restored" else "Merged"
            _events.tryEmit(SnackbarEvent("$verb ${entities.size} readings."))
        }
    }

    fun importCsv(uri: Uri) {
        viewModelScope.launch {
            runCatching {
                val raw = withContext(Dispatchers.IO) {
                    appContext.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                        ?: error("Could not read file")
                }
                val parsed = CsvCodec.parseCsv(raw)
                val existingKeys = withContext(Dispatchers.IO) {
                    container.dao.listAllActive().map { CsvCodec.dedupeKey(it.toDomain()) }.toSet()
                }
                val fresh = parsed.measurements.filter { CsvCodec.dedupeKey(it) !in existingKeys }
                val duplicates = parsed.measurements.size - fresh.size
                if (fresh.isNotEmpty()) {
                    withContext(Dispatchers.IO) {
                        container.dao.mergeFromImport(fresh.map { MeasurementEntity.fromDomain(it) })
                    }
                    container.syncEngine.enqueueBackgroundSync()
                }
                Triple(fresh.size, duplicates, parsed.errors.size)
            }.onSuccess { (added, dupes, skipped) ->
                val parts = mutableListOf("Imported $added reading${if (added == 1) "" else "s"}.")
                if (dupes > 0) parts.add("$dupes duplicate${if (dupes == 1) "" else "s"} skipped.")
                if (skipped > 0) parts.add("$skipped invalid row${if (skipped == 1) "" else "s"} skipped.")
                _events.tryEmit(SnackbarEvent(parts.joinToString(" ")))
            }.onFailure {
                _events.tryEmit(SnackbarEvent("Could not import CSV file.", isError = true))
            }
        }
    }

    class Factory(
        private val container: AppContainer,
        private val appContext: Context,
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            BpViewModel(container, appContext) as T
    }
}
