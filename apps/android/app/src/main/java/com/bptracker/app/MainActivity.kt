package com.bptracker.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import com.bptracker.app.ui.BpApp
import com.bptracker.app.ui.BpViewModel
import com.bptracker.app.data.remote.CLOUD_SYNC_AVAILABLE
import io.github.jan.supabase.auth.handleDeeplinks

class MainActivity : ComponentActivity() {

    private val appContainer: AppContainer
        get() = (application as BpTrackerApplication).container

    private val viewModel: BpViewModel by viewModels {
        BpViewModel.Factory(appContainer, applicationContext)
    }

    private val foregroundObserver = object : DefaultLifecycleObserver {
        override fun onStart(owner: LifecycleOwner) {
            // Coalesced sync when app returns to foreground.
            appContainer.syncEngine.enqueueBackgroundSync()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        handleAuthDeeplink(intent)
        ProcessLifecycleOwner.get().lifecycle.addObserver(foregroundObserver)

        setContent {
            BpApp(viewModel = viewModel)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleAuthDeeplink(intent)
    }

    override fun onDestroy() {
        ProcessLifecycleOwner.get().lifecycle.removeObserver(foregroundObserver)
        super.onDestroy()
    }

    private fun handleAuthDeeplink(intent: Intent?) {
        if (!CLOUD_SYNC_AVAILABLE || intent?.data == null) return
        if (intent.dataString.orEmpty().contains("error_code=signup_disabled")) {
            viewModel.googleAccountRefused()
            return
        }
        runCatching {
            appContainer.supabase.handleDeeplinks(intent)
        }
    }
}
