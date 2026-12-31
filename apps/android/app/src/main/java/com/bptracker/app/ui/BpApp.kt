package com.bptracker.app.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.SwitchAccount
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.bptracker.app.R
import com.bptracker.app.data.remote.CLOUD_SYNC_AVAILABLE
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.MedicineDose
import com.bptracker.app.ui.components.AppBrandIcon
import com.bptracker.app.ui.components.AvatarImage
import com.bptracker.app.ui.components.PrimaryActionButton
import com.bptracker.app.ui.components.SecondaryActionButton
import com.bptracker.app.ui.components.scaledIconSize
import com.bptracker.app.ui.screens.AddEditScreen
import com.bptracker.app.ui.screens.CalendarScreen
import com.bptracker.app.ui.screens.HistoryScreen
import com.bptracker.app.ui.screens.HomeScreen
import com.bptracker.app.ui.screens.SettingsScreen
import com.bptracker.app.ui.screens.SignInScreen
import com.bptracker.app.ui.theme.BpThemeExtras
import com.bptracker.app.ui.theme.BpTrackerTheme
import com.bptracker.app.ui.theme.MinTouchTarget
import com.bptracker.app.ui.theme.Onyx
import com.bptracker.app.ui.theme.ThemeMode

private enum class TopTab(
    val route: String,
    val label: String,
    val icon: ImageVector,
) {
    Home("home", "Home", Icons.Rounded.Home),
    History("history", "History", Icons.Rounded.History),
    Settings("settings", "Settings", Icons.Rounded.Settings),
}

private const val ROUTE_ADD = "add"
private const val ROUTE_EDIT = "edit/{id}"
private const val ROUTE_CALENDAR = "calendar"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BpApp(viewModel: BpViewModel) {
    val preferences by viewModel.preferences.collectAsState()
    val authGate by viewModel.authGate.collectAsState()
    val measurements by viewModel.measurements.collectAsState()
    val activeCount by viewModel.activeCount.collectAsState()
    val syncState by viewModel.syncState.collectAsState()
    val caregivers by viewModel.caregivers.collectAsState()
    val authForm by viewModel.authForm.collectAsState()
    val pendingJsonImport by viewModel.pendingJsonImport.collectAsState()
    val savedAccounts by viewModel.savedAccounts.collectAsState()

    BpTrackerTheme(
        themeMode = preferences.themeMode,
        textSizeMode = preferences.textSizeMode,
    ) {
        when (val gate = authGate) {
            AuthGateState.Loading -> {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Onyx.colors.canvas),
                    contentAlignment = Alignment.Center,
                ) {
                    CircularProgressIndicator(color = Onyx.colors.accent)
                }
            }
            AuthGateState.NeedsSignIn -> {
                val signUpsOpen by viewModel.signUpsOpen.collectAsState()
                LaunchedEffect(Unit) { viewModel.checkSignUps() }
                SignInScreen(
                    authForm = authForm,
                    signUpsOpen = signUpsOpen,
                    canCancel = savedAccounts.isNotEmpty(),
                    onCancel = viewModel::cancelAddAccount,
                    onSignInWithGoogle = viewModel::signInWithGoogle,
                    onSignInWithEmail = viewModel::signInWithEmail,
                    onSignUpWithEmail = viewModel::signUpWithEmail,
                    onResetPassword = viewModel::sendPasswordReset,
                    onClearFeedback = viewModel::clearAuthFeedback,
                    onContinueOffline = viewModel::continueOffline,
                )
            }
            is AuthGateState.Ready -> {
                val navController = rememberNavController()
                val snackbarHostState = remember { SnackbarHostState() }
                var showAccountSheet by remember { mutableStateOf(false) }
                val backStack by navController.currentBackStackEntryAsState()
                val currentRoute = backStack?.destination?.route ?: TopTab.Home.route
                val isDark = BpThemeExtras.isDark

                LaunchedEffect(Unit) {
                    viewModel.events.collect { event ->
                        snackbarHostState.currentSnackbarData?.dismiss()
                        val result = snackbarHostState.showSnackbar(
                            message = event.message,
                            actionLabel = if (event.undoMeasurementId != null) "Undo" else null,
                            duration = if (event.undoMeasurementId != null) SnackbarDuration.Long else SnackbarDuration.Short,
                        )
                        if (result == SnackbarResult.ActionPerformed && event.undoMeasurementId != null) {
                            viewModel.undoAction(event.undoMeasurementId)
                        }
                    }
                }

                val activeTab = TopTab.entries.find { it.route == currentRoute }
                val screenTitle = when {
                    activeTab != null -> activeTab.label
                    currentRoute == ROUTE_ADD -> "Add Reading"
                    currentRoute.startsWith("edit/") -> "Edit Reading"
                    currentRoute == ROUTE_CALENDAR -> "Calendar"
                    else -> "BP Tracker"
                }

                fun navigateToTab(route: String) {
                    navController.navigate(route) {
                        popUpTo(navController.graph.findStartDestination().id) {
                            saveState = true
                        }
                        launchSingleTop = true
                        restoreState = true
                    }
                }

                val defaultMedicineDose = preferences.lastMedicineDose
                    ?: measurements.firstOrNull()?.medicineDose
                    ?: MedicineDose.None

                val topBarButtonShape = RoundedCornerShape(9.dp)
                val topBarButtonSize = 40.dp

                Scaffold(
                    containerColor = Onyx.colors.canvas,
                    topBar = {
                        Column {
                            TopAppBar(
                                title = {
                                    if (activeTab != null) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                                        ) {
                                            AppBrandIcon(size = 34.dp)
                                            Text(
                                                text = stringResource(R.string.app_name),
                                                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.SemiBold),
                                                color = Onyx.colors.text,
                                                maxLines = 1,
                                                softWrap = false,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                        }
                                    } else {
                                        Text(
                                            text = screenTitle,
                                            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.SemiBold),
                                            color = Onyx.colors.text,
                                            maxLines = 1,
                                            softWrap = false,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                },
                                navigationIcon = {
                                    if (activeTab == null) {
                                        IconButton(
                                            onClick = { navController.popBackStack() },
                                            modifier = Modifier.defaultMinSize(minWidth = MinTouchTarget, minHeight = MinTouchTarget),
                                        ) {
                                            Icon(
                                                Icons.AutoMirrored.Rounded.ArrowBack,
                                                contentDescription = "Back",
                                                tint = Onyx.colors.text,
                                            )
                                        }
                                    }
                                },
                                actions = {
                                    Row(
                                        modifier = Modifier.padding(end = 8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        // Square outlined appearance toggle icon next to Account icon
                                        Box(
                                            modifier = Modifier
                                                .size(48.dp)
                                                .clip(topBarButtonShape)
                                                .clickable(
                                                    role = Role.Button,
                                                    onClickLabel = if (isDark) "Switch to light mode" else "Switch to dark mode",
                                                ) {
                                                    viewModel.setThemeMode(if (isDark) ThemeMode.Light else ThemeMode.Dark)
                                                },
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(topBarButtonSize)
                                                    .clip(topBarButtonShape)
                                                    .border(1.dp, Onyx.colors.borderStrong, topBarButtonShape),
                                                contentAlignment = Alignment.Center,
                                            ) {
                                                Icon(
                                                    imageVector = if (isDark) Icons.Outlined.LightMode else Icons.Outlined.DarkMode,
                                                    contentDescription = if (isDark) "Switch to light mode" else "Switch to dark mode",
                                                    tint = Onyx.colors.text,
                                                    modifier = Modifier.size(22.dp),
                                                )
                                            }
                                        }
                                        // Square account picture / switcher button at top right
                                        if (CLOUD_SYNC_AVAILABLE) {
                                            Box(
                                                modifier = Modifier
                                                    .size(48.dp)
                                                    .clip(topBarButtonShape)
                                                    .clickable(
                                                        role = Role.Button,
                                                        onClickLabel = "Open account switcher",
                                                    ) {
                                                        showAccountSheet = true
                                                    },
                                                contentAlignment = Alignment.Center,
                                            ) {
                                                AvatarImage(
                                                    avatarUrl = gate.avatarUrl,
                                                    displayName = gate.displayName,
                                                    email = gate.email,
                                                    signedIn = gate.signedIn,
                                                    size = topBarButtonSize,
                                                    shape = topBarButtonShape,
                                                )
                                            }
                                        }
                                    }
                                },
                                colors = TopAppBarDefaults.topAppBarColors(
                                    containerColor = Onyx.colors.topbarBg,
                                    titleContentColor = Onyx.colors.text,
                                ),
                            )
                            HorizontalDivider(color = Onyx.colors.border)
                        }
                    },
                    bottomBar = {
                        if (activeTab != null) {
                            // Documented elderly-UX exception in CLAUDE.md:
                            // Labelled bottom tabs with >= 60dp touch height.
                            BpBottomNavBar(
                                activeTab = activeTab,
                                onSelectTab = { navigateToTab(it.route) },
                            )
                        }
                    },
                    snackbarHost = {
                        SnackbarHost(hostState = snackbarHostState) { data ->
                            Snackbar(
                                snackbarData = data,
                                containerColor = Onyx.colors.popover,
                                contentColor = Onyx.colors.text,
                                actionColor = Onyx.colors.accentBright,
                            )
                        }
                    },
                ) { innerPadding ->
                    NavHost(
                        navController = navController,
                        startDestination = TopTab.Home.route,
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(innerPadding),
                    ) {
                        composable(TopTab.Home.route) {
                            HomeScreen(
                                measurements = measurements,
                                preferences = preferences,
                                signedIn = gate.signedIn,
                                onAddReading = { navController.navigate(ROUTE_ADD) },
                                onOpenSettings = { navigateToTab(TopTab.Settings.route) },
                            )
                        }
                        composable(TopTab.History.route) {
                            HistoryScreen(
                                measurements = measurements,
                                onOpenCalendar = { navController.navigate(ROUTE_CALENDAR) },
                                onEdit = { id -> navController.navigate("edit/$id") },
                                onDuplicate = viewModel::duplicateMeasurement,
                                onDelete = viewModel::deleteMeasurement,
                                onDeleteMany = viewModel::deleteMeasurements,
                            )
                        }
                        composable(ROUTE_CALENDAR) {
                            CalendarScreen(
                                measurements = measurements,
                                onEdit = { id -> navController.navigate("edit/$id") },
                                onDuplicate = viewModel::duplicateMeasurement,
                                onDelete = viewModel::deleteMeasurement,
                            )
                        }
                        composable(TopTab.Settings.route) {
                            SettingsScreen(
                                authState = gate,
                                preferences = preferences,
                                syncState = syncState,
                                caregivers = caregivers,
                                pendingJsonImport = pendingJsonImport,
                                readingCount = activeCount,
                                onSignInWithGoogle = viewModel::signInWithGoogle,
                                onOpenEmailSignIn = viewModel::openSignInScreen,
                                onOpenAccountSwitcher = { showAccountSheet = true },
                                onSignOut = viewModel::signOut,
                                onSyncNow = viewModel::syncNow,
                                onAddCaregiver = viewModel::addCaregiver,
                                onRemoveCaregiver = viewModel::removeCaregiver,
                                onThemeChange = viewModel::setThemeMode,
                                onTextSizeChange = viewModel::setTextSizeMode,
                                onHapticsChange = viewModel::setHapticsEnabled,
                                onUpdateReminder = viewModel::updateReminder,
                                onExport = viewModel::exportBackup,
                                onPickJsonImport = viewModel::previewJsonImport,
                                onConfirmJsonImport = viewModel::confirmJsonImport,
                                onDismissJsonImport = viewModel::dismissJsonImportPreview,
                                onPickCsvImport = viewModel::importCsv,
                                onDeleteAll = viewModel::deleteAllMeasurements,
                            )
                        }
                        composable(ROUTE_ADD) {
                            AddEditScreen(
                                existing = null,
                                defaultMedicineName = preferences.lastMedicineName,
                                defaultMedicineDose = defaultMedicineDose,
                                hapticsEnabled = preferences.hapticsEnabled,
                                onSubmit = { input ->
                                    viewModel.saveNewMeasurement(input) { navController.popBackStack() }
                                },
                                onCancel = { navController.popBackStack() },
                            )
                        }
                        composable(
                            route = ROUTE_EDIT,
                            arguments = listOf(navArgument("id") { type = NavType.StringType }),
                        ) { entry ->
                            val id = entry.arguments?.getString("id")
                            val existing by produceState<Measurement?>(initialValue = null, id) {
                                value = if (id != null) viewModel.loadMeasurementById(id) else null
                            }
                            if (existing != null) {
                                AddEditScreen(
                                    existing = existing,
                                    defaultMedicineName = preferences.lastMedicineName,
                                    defaultMedicineDose = defaultMedicineDose,
                                    hapticsEnabled = preferences.hapticsEnabled,
                                    onSubmit = { input ->
                                        viewModel.updateMeasurement(existing!!, input) {
                                            navController.popBackStack()
                                        }
                                    },
                                    onCancel = { navController.popBackStack() },
                                )
                            } else {
                                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                    CircularProgressIndicator(color = Onyx.colors.accent)
                                }
                            }
                        }
                    }
                }

                if (showAccountSheet) {
                    ModalBottomSheet(
                        onDismissRequest = { showAccountSheet = false },
                        containerColor = Onyx.colors.popover,
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .verticalScroll(rememberScrollState())
                                .padding(horizontal = 20.dp, vertical = 8.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Icon(
                                    Icons.Rounded.SwitchAccount,
                                    contentDescription = null,
                                    tint = Onyx.colors.accentBright,
                                    modifier = Modifier.size(24.dp),
                                )
                                Text(
                                    text = "Accounts",
                                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                                    color = Onyx.colors.text,
                                )
                            }

                            // Active account summary
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(16.dp),
                                color = Onyx.colors.accentDim,
                                border = BorderStroke(1.5.dp, Onyx.colors.accent),
                            ) {
                                Row(
                                    modifier = Modifier.padding(14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    AvatarImage(
                                        avatarUrl = gate.avatarUrl,
                                        displayName = gate.displayName,
                                        email = gate.email,
                                        signedIn = gate.signedIn,
                                        size = 48.dp,
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = if (gate.signedIn) {
                                                gate.displayName ?: gate.email ?: "Signed in"
                                            } else {
                                                "Offline on this phone"
                                            },
                                            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                            color = Onyx.colors.text,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        if (gate.signedIn && !gate.email.isNullOrBlank()) {
                                            Text(
                                                text = gate.email,
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = Onyx.colors.textDim,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                        }
                                    }
                                    Icon(
                                        Icons.Rounded.CheckCircle,
                                        contentDescription = "Active account",
                                        tint = Onyx.colors.accentBright,
                                        modifier = Modifier.size(22.dp),
                                    )
                                }
                            }

                            // Other saved accounts for 1-tap switching
                            val otherAccounts = savedAccounts.filter { it.userId != gate.userId }
                            if (otherAccounts.isNotEmpty()) {
                                Text(
                                    text = "Switch account",
                                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                    color = Onyx.colors.textDim,
                                )
                                for (acc in otherAccounts) {
                                    Surface(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .defaultMinSize(minHeight = MinTouchTarget)
                                            .clip(RoundedCornerShape(14.dp))
                                            .clickable {
                                                showAccountSheet = false
                                                viewModel.switchAccount(acc.userId)
                                            },
                                        shape = RoundedCornerShape(14.dp),
                                        color = Onyx.colors.surfaceInset,
                                        border = BorderStroke(1.dp, Onyx.colors.border),
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                                        ) {
                                            AvatarImage(
                                                avatarUrl = acc.avatarUrl,
                                                displayName = acc.displayName,
                                                email = acc.email,
                                                signedIn = true,
                                                size = 42.dp,
                                            )
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = acc.displayName ?: acc.email ?: "Saved account",
                                                    style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                                    color = Onyx.colors.text,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                )
                                                if (!acc.email.isNullOrBlank() && acc.displayName != null) {
                                                    Text(
                                                        text = acc.email,
                                                        style = MaterialTheme.typography.bodyMedium,
                                                        color = Onyx.colors.textDim,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis,
                                                    )
                                                }
                                            }
                                            IconButton(
                                                onClick = { viewModel.removeSavedAccount(acc.userId) },
                                                modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                                            ) {
                                                Icon(
                                                    Icons.Rounded.DeleteOutline,
                                                    contentDescription = "Remove saved account",
                                                    tint = Onyx.colors.textDim,
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            PrimaryActionButton(
                                text = if (gate.signedIn) "Add another account" else "Sign in or add account",
                                icon = Icons.Rounded.PersonAdd,
                                hapticsEnabled = preferences.hapticsEnabled,
                                onClick = {
                                    showAccountSheet = false
                                    viewModel.addAnotherAccount()
                                },
                            )

                            SecondaryActionButton(
                                text = "Account & Sync settings",
                                icon = Icons.Rounded.Settings,
                                onClick = {
                                    showAccountSheet = false
                                    navigateToTab(TopTab.Settings.route)
                                },
                            )

                            Spacer(Modifier.height(12.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BpBottomNavBar(
    activeTab: TopTab,
    onSelectTab: (TopTab) -> Unit,
) {
    Surface(
        color = Onyx.colors.surface,
        tonalElevation = 0.dp,
    ) {
        Column(modifier = Modifier.navigationBarsPadding()) {
            HorizontalDivider(color = Onyx.colors.border)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 72.dp)
                    .padding(horizontal = 4.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                for (tab in TopTab.entries) {
                    val isSelected = tab == activeTab
                    val tint by animateColorAsState(
                        targetValue = if (isSelected) Onyx.colors.accentBright else Onyx.colors.textDim,
                        animationSpec = tween(durationMillis = 180),
                        label = "navTint",
                    )
                    val indicatorBg by animateColorAsState(
                        targetValue = if (isSelected) Onyx.colors.accentDim else Color.Transparent,
                        animationSpec = tween(durationMillis = 180),
                        label = "navIndicator",
                    )
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .defaultMinSize(minHeight = MinTouchTarget)
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(role = Role.Tab) { onSelectTab(tab) }
                            .semantics { selected = isSelected }
                            .padding(vertical = 6.dp, horizontal = 2.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .width(56.dp)
                                .height(30.dp)
                                .clip(RoundedCornerShape(15.dp))
                                .background(indicatorBg),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = tab.icon,
                                contentDescription = null,
                                tint = tint,
                                modifier = Modifier.size(scaledIconSize(24.dp)),
                            )
                        }
                        Text(
                            text = tab.label,
                            color = tint,
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontSize = 12.sp,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                letterSpacing = 0.sp,
                            ),
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}
