package com.bptracker.app

import android.app.Application
import android.content.Context
import com.bptracker.app.data.local.BpDatabase
import com.bptracker.app.data.local.SecureStore
import com.bptracker.app.data.local.SettingsStore
import com.bptracker.app.data.remote.BpRemoteClient
import com.bptracker.app.data.remote.EncryptedSessionManager
import com.bptracker.app.data.remote.createBpHttpClient
import com.bptracker.app.data.remote.createBpSupabaseClient
import com.bptracker.app.data.sync.SyncEngine
import com.bptracker.app.reminder.ReminderScheduler
import java.io.File

class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    val database: BpDatabase = BpDatabase.getInstance(appContext)
    val dao = database.measurementDao()
    val settingsStore = SettingsStore(appContext)
    val secureStore = SecureStore(appContext)
    val sessionManager = EncryptedSessionManager(secureStore)
    val supabase = createBpSupabaseClient(sessionManager)
    val httpClient = createBpHttpClient()
    val remoteClient = BpRemoteClient(httpClient)
    val syncEngine = SyncEngine(
        dao = dao,
        settings = settingsStore,
        supabase = supabase,
        remote = remoteClient,
        appContext = appContext,
    )

    /** Prune temporary share exports from cache on startup (AUDIT S9). */
    fun cleanExportCache() {
        val dir = File(appContext.cacheDir, "exports")
        if (dir.exists()) {
            dir.listFiles()?.forEach { it.delete() }
        }
    }
}

class BpTrackerApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        container.cleanExportCache()
        ReminderScheduler.ensureChannel(this)
    }
}
