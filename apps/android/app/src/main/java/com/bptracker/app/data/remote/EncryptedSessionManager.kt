package com.bptracker.app.data.remote

import android.util.Log
import com.bptracker.app.data.local.SecureStore
import io.github.jan.supabase.auth.SessionManager
import io.github.jan.supabase.auth.exception.NoSessionFoundException
import io.github.jan.supabase.auth.user.UserSession
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

@Serializable
data class StoredAccount(
    val userId: String,
    val email: String? = null,
    val displayName: String? = null,
    val avatarUrl: String? = null,
    val session: UserSession,
)

class EncryptedSessionManager(
    private val store: SecureStore,
) : SessionManager {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    override suspend fun saveSession(session: UserSession) {
        store.put(KEY, json.encodeToString(UserSession.serializer(), session))
        val user = session.user ?: return
        val meta = user.userMetadata
        val displayName = extractMetaString(meta, "full_name") ?: extractMetaString(meta, "name")
        val avatarUrl = extractMetaString(meta, "avatar_url") ?: extractMetaString(meta, "picture")
        val updated = StoredAccount(
            userId = user.id,
            email = user.email,
            displayName = displayName,
            avatarUrl = avatarUrl,
            session = session,
        )
        val current = listAccounts().filterNot { it.userId == user.id }
        saveAccounts(listOf(updated) + current)
    }

    override suspend fun loadSession(): UserSession =
        loadSessionOrNull() ?: throw NoSessionFoundException()

    override suspend fun loadSessionOrNull(): UserSession? {
        val raw = store.get(KEY) ?: return null
        return try {
            json.decodeFromString(UserSession.serializer(), raw)
        } catch (e: Exception) {
            Log.w(TAG, "Discarding unparseable stored session", e)
            store.remove(KEY)
            null
        }
    }

    override suspend fun deleteSession() {
        store.remove(KEY)
    }

    fun listAccounts(): List<StoredAccount> {
        val raw = store.get(KEY_ACCOUNTS) ?: return emptyList()
        return try {
            json.decodeFromString(ListSerializer(StoredAccount.serializer()), raw)
        } catch (e: Exception) {
            Log.w(TAG, "Discarding unparseable stored accounts list", e)
            store.remove(KEY_ACCOUNTS)
            emptyList()
        }
    }

    fun getAccountSession(userId: String): UserSession? =
        listAccounts().firstOrNull { it.userId == userId }?.session

    fun removeAccount(userId: String) {
        val remaining = listAccounts().filterNot { it.userId == userId }
        if (remaining.isEmpty()) {
            store.remove(KEY_ACCOUNTS)
        } else {
            saveAccounts(remaining)
        }
    }

    private fun saveAccounts(accounts: List<StoredAccount>) {
        store.put(KEY_ACCOUNTS, json.encodeToString(ListSerializer(StoredAccount.serializer()), accounts))
    }

    private fun extractMetaString(meta: Map<String, kotlinx.serialization.json.JsonElement>?, key: String): String? {
        val el = meta?.get(key) as? JsonPrimitive ?: return null
        return el.contentOrNull?.trim()?.takeIf { it.isNotBlank() && it != "null" }
    }

    private companion object {
        const val TAG = "BpSessionManager"
        const val KEY = "supabase_session"
        const val KEY_ACCOUNTS = "supabase_saved_accounts_v1"
    }
}
