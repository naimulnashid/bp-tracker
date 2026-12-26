package com.bptracker.app.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.bptracker.app.domain.MedicineDose
import com.bptracker.app.ui.theme.TextSizeMode
import com.bptracker.app.ui.theme.ThemeMode
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.bpDataStore: DataStore<Preferences> by preferencesDataStore(name = "bp_tracker_prefs")

data class AppPreferences(
    val themeMode: ThemeMode = ThemeMode.Dark,
    val textSizeMode: TextSizeMode = TextSizeMode.Normal,
    val hapticsEnabled: Boolean = true,
    val lastMedicineName: String = "",
    val lastMedicineDose: MedicineDose? = null,
    val reminderEnabled: Boolean = false,
    val reminderHour: Int = 8,
    val reminderMinute: Int = 0,
    val lastSyncedAtIso: String? = null,
)

data class SyncCursor(val serverUpdatedAt: String, val id: String)

class SettingsStore(private val context: Context) {

    val preferences: Flow<AppPreferences> = context.bpDataStore.data.map { p ->
        AppPreferences(
            themeMode = runCatching { ThemeMode.valueOf(p[KEY_THEME] ?: ThemeMode.Dark.name) }
                .getOrDefault(ThemeMode.Dark),
            textSizeMode = runCatching { TextSizeMode.valueOf(p[KEY_TEXT_SIZE] ?: TextSizeMode.Normal.name) }
                .getOrDefault(TextSizeMode.Normal),
            hapticsEnabled = p[KEY_HAPTICS] ?: true,
            lastMedicineName = p[KEY_LAST_MEDICINE] ?: "",
            lastMedicineDose = p[KEY_LAST_MEDICINE_DOSE]?.let { MedicineDose.fromWire(it) },
            reminderEnabled = p[KEY_REMINDER_ENABLED] ?: false,
            reminderHour = p[KEY_REMINDER_HOUR] ?: 8,
            reminderMinute = p[KEY_REMINDER_MINUTE] ?: 0,
            lastSyncedAtIso = p[KEY_LAST_SYNCED_AT],
        )
    }

    suspend fun setThemeMode(mode: ThemeMode) {
        context.bpDataStore.edit { it[KEY_THEME] = mode.name }
    }

    suspend fun setTextSizeMode(mode: TextSizeMode) {
        context.bpDataStore.edit { it[KEY_TEXT_SIZE] = mode.name }
    }

    suspend fun setHapticsEnabled(enabled: Boolean) {
        context.bpDataStore.edit { it[KEY_HAPTICS] = enabled }
    }

    /** Remembers the last dose, and the name when one was entered, in a single disk write. */
    suspend fun setLastMedicine(dose: MedicineDose, name: String) {
        context.bpDataStore.edit {
            it[KEY_LAST_MEDICINE_DOSE] = dose.wire
            if (name.isNotBlank()) it[KEY_LAST_MEDICINE] = name.trim()
        }
    }

    suspend fun setReminder(enabled: Boolean, hour: Int, minute: Int) {
        context.bpDataStore.edit {
            it[KEY_REMINDER_ENABLED] = enabled
            it[KEY_REMINDER_HOUR] = hour.coerceIn(0, 23)
            it[KEY_REMINDER_MINUTE] = minute.coerceIn(0, 59)
        }
    }

    suspend fun getReminder(): Triple<Boolean, Int, Int> {
        val p = context.bpDataStore.data.first()
        return Triple(
            p[KEY_REMINDER_ENABLED] ?: false,
            p[KEY_REMINDER_HOUR] ?: 8,
            p[KEY_REMINDER_MINUTE] ?: 0,
        )
    }

    suspend fun getSyncOwnerUserId(): String? = context.bpDataStore.data.first()[KEY_SYNC_OWNER]

    suspend fun setSyncOwnerUserId(userId: String) {
        context.bpDataStore.edit { it[KEY_SYNC_OWNER] = userId }
    }

    suspend fun getSyncCursor(userId: String): SyncCursor? {
        val p = context.bpDataStore.data.first()
        val ts = p[stringPreferencesKey("sync_cursor_ts_$userId")] ?: return null
        val id = p[stringPreferencesKey("sync_cursor_id_$userId")] ?: return null
        return SyncCursor(ts, id)
    }

    suspend fun setSyncCursor(userId: String, cursor: SyncCursor) {
        context.bpDataStore.edit {
            it[stringPreferencesKey("sync_cursor_ts_$userId")] = cursor.serverUpdatedAt
            it[stringPreferencesKey("sync_cursor_id_$userId")] = cursor.id
        }
    }

    suspend fun clearSyncStateForUser(userId: String) {
        context.bpDataStore.edit {
            it.remove(stringPreferencesKey("sync_cursor_ts_$userId"))
            it.remove(stringPreferencesKey("sync_cursor_id_$userId"))
            it.remove(KEY_LAST_SYNCED_AT)
        }
    }

    suspend fun setLastSyncedAt(iso: String) {
        context.bpDataStore.edit { it[KEY_LAST_SYNCED_AT] = iso }
    }

    private companion object {
        val KEY_THEME = stringPreferencesKey("theme_mode")
        val KEY_TEXT_SIZE = stringPreferencesKey("text_size_mode")
        val KEY_HAPTICS = booleanPreferencesKey("haptics_enabled")
        val KEY_LAST_MEDICINE = stringPreferencesKey("last_medicine_name")
        val KEY_LAST_MEDICINE_DOSE = stringPreferencesKey("last_medicine_dose")
        val KEY_REMINDER_ENABLED = booleanPreferencesKey("reminder_enabled")
        val KEY_REMINDER_HOUR = intPreferencesKey("reminder_hour")
        val KEY_REMINDER_MINUTE = intPreferencesKey("reminder_minute")
        val KEY_SYNC_OWNER = stringPreferencesKey("sync_owner_user_id")
        val KEY_LAST_SYNCED_AT = stringPreferencesKey("last_synced_at_iso")
    }
}
