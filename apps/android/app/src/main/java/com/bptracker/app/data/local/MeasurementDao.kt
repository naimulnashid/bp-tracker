package com.bptracker.app.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

/**
 * Room DAO implementing all data-integrity fixes from AUDIT_2026-12-20.md:
 * - D1: Conditional sync marking matching `(id, updated_at_ms)` so concurrent
 *   edits/deletes during an in-flight push are never marked synced.
 * - D3: Epoch-ms numeric comparisons for Last-Write-Wins (never string compare).
 * - D4: All `IN (...)` batch operations chunked to <= 500 IDs inside `@Transaction`.
 * - D6: Honest `replaceAllFromBackup` tombstoning removed rows so deletions sync.
 */
@Dao
interface MeasurementDao {

    @Query("SELECT * FROM measurements WHERE deleted_at_ms IS NULL ORDER BY datetime_ms DESC, id DESC")
    fun observeAllActive(): Flow<List<MeasurementEntity>>

    @Query("SELECT COUNT(*) FROM measurements WHERE deleted_at_ms IS NULL")
    fun observeActiveCount(): Flow<Int>

    @Query("SELECT * FROM measurements WHERE deleted_at_ms IS NULL ORDER BY datetime_ms DESC, id DESC")
    suspend fun listAllActive(): List<MeasurementEntity>

    @Query("SELECT EXISTS(SELECT 1 FROM measurements WHERE deleted_at_ms IS NULL)")
    suspend fun hasActive(): Boolean

    @Query("SELECT * FROM measurements WHERE id = :id AND deleted_at_ms IS NULL LIMIT 1")
    suspend fun getActiveById(id: String): MeasurementEntity?

    @Query("SELECT updated_at_ms FROM measurements WHERE id = :id LIMIT 1")
    suspend fun getUpdatedAtMs(id: String): Long?

    @Query("SELECT * FROM measurements WHERE sync_status = 'pending'")
    suspend fun listPending(): List<MeasurementEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: MeasurementEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(entities: List<MeasurementEntity>)

    /**
     * D1 fix: only mark a row synced if its local `updated_at_ms` has NOT
     * changed since the sync engine read it for push.
     */
    @Query(
        "UPDATE measurements SET sync_status = 'synced' " +
            "WHERE id = :id AND updated_at_ms = :expectedUpdatedAtMs AND sync_status = 'pending'",
    )
    suspend fun markSyncedIfUnchanged(id: String, expectedUpdatedAtMs: Long)

    @Transaction
    suspend fun markBatchSyncedIfUnchanged(pushed: List<Pair<String, Long>>) {
        for ((id, updatedAtMs) in pushed) {
            markSyncedIfUnchanged(id, updatedAtMs)
        }
    }

    /** D3 fix: epoch-ms Last-Write-Wins merge for remote rows pulled from Supabase. */
    @Transaction
    suspend fun applyRemoteRows(remoteRows: List<MeasurementEntity>) {
        for (row in remoteRows) {
            val localUpdated = getUpdatedAtMs(row.id)
            if (localUpdated != null && localUpdated >= row.updatedAtMs) continue
            upsert(row.copy(syncStatus = MeasurementEntity.SYNC_SYNCED))
        }
    }

    @Query(
        "UPDATE measurements SET deleted_at_ms = :nowMs, updated_at_ms = :nowMs, sync_status = 'pending' " +
            "WHERE id = :id AND deleted_at_ms IS NULL",
    )
    suspend fun softDelete(id: String, nowMs: Long): Int

    @Query(
        "UPDATE measurements SET deleted_at_ms = :nowMs, updated_at_ms = :nowMs, sync_status = 'pending' " +
            "WHERE id IN (:ids) AND deleted_at_ms IS NULL",
    )
    suspend fun softDeleteChunk(ids: List<String>, nowMs: Long): Int

    /** D4 fix: chunk `IN (...)` deletes to <= 500 IDs inside one atomic transaction. */
    @Transaction
    suspend fun softDeleteBatch(ids: List<String>, nowMs: Long): Int {
        var deleted = 0
        for (chunk in ids.chunked(SQLITE_CHUNK_SIZE)) {
            deleted += softDeleteChunk(chunk, nowMs)
        }
        return deleted
    }

    @Query(
        "UPDATE measurements SET deleted_at_ms = :nowMs, updated_at_ms = :nowMs, sync_status = 'pending' " +
            "WHERE deleted_at_ms IS NULL",
    )
    suspend fun softDeleteAll(nowMs: Long): Int

    /** Restore a single soft-deleted row (used by Undo toast). */
    @Query(
        "UPDATE measurements SET deleted_at_ms = NULL, updated_at_ms = :nowMs, sync_status = 'pending' " +
            "WHERE id = :id",
    )
    suspend fun undoSoftDelete(id: String, nowMs: Long)

    /**
     * D6 fix: true replace-all restore. Tombstones any active local row absent
     * from the backup (so deletions propagate on sync), then upserts all backup
     * rows marked pending with a fresh timestamp.
     */
    @Transaction
    suspend fun replaceAllFromBackup(incoming: List<MeasurementEntity>, nowMs: Long) {
        val incomingIds = incoming.map { it.id }.toSet()
        val existingActive = listAllActive()
        val toRemove = existingActive.map { it.id }.filter { it !in incomingIds }
        if (toRemove.isNotEmpty()) {
            softDeleteBatch(toRemove, nowMs)
        }
        val stamped = incoming.map { row ->
            row.copy(
                updatedAtMs = maxOf(row.updatedAtMs, nowMs),
                syncStatus = MeasurementEntity.SYNC_PENDING,
                deletedAtMs = null,
            )
        }
        for (chunk in stamped.chunked(SQLITE_CHUNK_SIZE)) {
            upsertAll(chunk)
        }
    }

    /** Additive merge from backup/CSV without removing existing rows. */
    @Transaction
    suspend fun mergeFromImport(incoming: List<MeasurementEntity>) {
        for (chunk in incoming.chunked(SQLITE_CHUNK_SIZE)) {
            upsertAll(chunk)
        }
    }

    /** Hard wipe used ONLY when switching to a different signed-in account. */
    @Query("DELETE FROM measurements")
    suspend fun hardClearAll()

    companion object {
        const val SQLITE_CHUNK_SIZE = 500
    }
}
