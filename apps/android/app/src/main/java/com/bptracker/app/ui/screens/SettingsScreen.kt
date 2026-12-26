package com.bptracker.app.ui.screens

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.BrightnessAuto
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.SwitchAccount
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material.icons.rounded.Upload
import androidx.compose.material.icons.rounded.Vibration
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.bptracker.app.BuildConfig
import com.bptracker.app.data.remote.CLOUD_SYNC_AVAILABLE
import com.bptracker.app.data.local.AppPreferences
import com.bptracker.app.data.sync.SyncUiState
import com.bptracker.app.domain.CaregiverGrant
import com.bptracker.app.domain.DateFormatting
import com.bptracker.app.domain.GrantStatus
import com.bptracker.app.ui.AuthGateState
import com.bptracker.app.ui.CaregiversUiState
import com.bptracker.app.ui.PendingJsonImport
import com.bptracker.app.ui.components.AppConfirmDialog
import com.bptracker.app.ui.components.AvatarImage
import com.bptracker.app.ui.components.OnyxCard
import com.bptracker.app.ui.components.OnyxTimePickerDialog
import com.bptracker.app.ui.components.PrimaryActionButton
import com.bptracker.app.ui.components.SecondaryActionButton
import com.bptracker.app.ui.components.scaledIconSize
import com.bptracker.app.ui.theme.MinTouchTarget
import com.bptracker.app.ui.theme.Onyx
import com.bptracker.app.ui.theme.TextSizeMode
import com.bptracker.app.ui.theme.ThemeMode

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    authState: AuthGateState.Ready,
    preferences: AppPreferences,
    syncState: SyncUiState,
    caregivers: CaregiversUiState,
    pendingJsonImport: PendingJsonImport?,
    readingCount: Int,
    onSignInWithGoogle: () -> Unit,
    onOpenEmailSignIn: () -> Unit,
    onOpenAccountSwitcher: () -> Unit,
    onSignOut: () -> Unit,
    onSyncNow: () -> Unit,
    onAddCaregiver: (String, () -> Unit) -> Unit,
    onRemoveCaregiver: (CaregiverGrant) -> Unit,
    onThemeChange: (ThemeMode) -> Unit,
    onTextSizeChange: (TextSizeMode) -> Unit,
    onHapticsChange: (Boolean) -> Unit,
    onUpdateReminder: (Boolean, Int, Int) -> Unit,
    onExport: (String, (Intent) -> Unit) -> Unit,
    onPickJsonImport: (android.net.Uri) -> Unit,
    onConfirmJsonImport: (Boolean) -> Unit,
    onDismissJsonImport: () -> Unit,
    onPickCsvImport: (android.net.Uri) -> Unit,
    onDeleteAll: () -> Unit,
) {
    val context = LocalContext.current
    var caregiverEmail by remember { mutableStateOf("") }
    var confirmSignOut by remember { mutableStateOf(false) }
    var confirmDeleteAll by remember { mutableStateOf(false) }
    var pendingRemoveCaregiver by remember { mutableStateOf<CaregiverGrant?>(null) }
    var showReminderTimePicker by remember { mutableStateOf(false) }

    val jsonPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) onPickJsonImport(uri)
    }
    val csvPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) onPickCsvImport(uri)
    }
    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            onUpdateReminder(true, preferences.reminderHour, preferences.reminderMinute)
        }
    }

    fun toggleReminder(enable: Boolean) {
        if (!enable) {
            onUpdateReminder(false, preferences.reminderHour, preferences.reminderMinute)
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                return
            }
        }
        onUpdateReminder(true, preferences.reminderHour, preferences.reminderMinute)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // 1. Account & Sync
        if (CLOUD_SYNC_AVAILABLE) {
            OnyxCard {
                SectionTitle(icon = Icons.Rounded.Person, title = "Account & Sync")
                Spacer(Modifier.height(14.dp))
                if (authState.signedIn) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        AvatarImage(
                            avatarUrl = authState.avatarUrl,
                            displayName = authState.displayName,
                            email = authState.email,
                            signedIn = true,
                            size = 48.dp,
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            if (!authState.displayName.isNullOrBlank()) {
                                Text(
                                    text = authState.displayName,
                                    style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                    color = Onyx.colors.text,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            if (!authState.email.isNullOrBlank()) {
                                Text(
                                    text = authState.email,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Onyx.colors.textDim,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                        val statusDot = when {
                            syncState.lastError != null -> Onyx.colors.danger
                            syncState.syncing -> Onyx.colors.accentBright
                            else -> Onyx.colors.success
                        }
                        Row(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(Onyx.colors.surfaceHover)
                                .padding(horizontal = 10.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Box(Modifier.size(8.dp).clip(CircleShape).background(statusDot))
                            Text(
                                text = when {
                                    syncState.syncing -> "Syncing"
                                    syncState.lastError != null -> "Error"
                                    else -> "Synced"
                                },
                                style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                                color = Onyx.colors.text,
                            )
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    val lastSyncedLabel = remember(preferences.lastSyncedAtIso) {
                        preferences.lastSyncedAtIso?.let { iso ->
                            runCatching {
                                val ms = DateFormatting.parseIsoTimestampMs(iso)
                                "${DateFormatting.formatCardDayLabel(ms)} · ${DateFormatting.formatTime24(ms)}"
                            }.getOrNull()
                        } ?: "Not synced yet"
                    }
                    Text(
                        text = if (syncState.syncing) "Syncing readings..." else "Last synced: $lastSyncedLabel",
                        style = MaterialTheme.typography.bodyMedium.copy(fontFeatureSettings = "tnum"),
                        color = if (syncState.lastError != null) Onyx.colors.danger else Onyx.colors.textDim,
                    )
                    if (syncState.lastError != null && !syncState.syncing) {
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = syncState.lastError,
                            style = MaterialTheme.typography.bodyMedium,
                            color = Onyx.colors.danger,
                        )
                    }
                    Spacer(Modifier.height(12.dp))
                    PrimaryActionButton(
                        text = if (syncState.syncing) "Syncing..." else "Sync now",
                        icon = Icons.Rounded.Sync,
                        enabled = !syncState.syncing,
                        hapticsEnabled = preferences.hapticsEnabled,
                        onClick = onSyncNow,
                    )
                    Spacer(Modifier.height(10.dp))
                    SecondaryActionButton(
                        text = "Switch or add account",
                        icon = Icons.Rounded.SwitchAccount,
                        onClick = onOpenAccountSwitcher,
                    )
                    Spacer(Modifier.height(10.dp))
                    SecondaryActionButton(
                        text = "Sign out",
                        icon = Icons.AutoMirrored.Rounded.Logout,
                        onClick = { confirmSignOut = true },
                    )
                } else {
                    Text(
                        text = "Not signed in. Readings are stored only on this phone.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = Onyx.colors.textDim,
                    )
                    Spacer(Modifier.height(12.dp))
                    PrimaryActionButton(
                        text = "Continue with Google",
                        icon = Icons.Rounded.AccountCircle,
                        hapticsEnabled = preferences.hapticsEnabled,
                        onClick = onSignInWithGoogle,
                    )
                    Spacer(Modifier.height(10.dp))
                    SecondaryActionButton(
                        text = "Sign in with email",
                        icon = Icons.AutoMirrored.Rounded.Login,
                        onClick = onOpenEmailSignIn,
                    )
                }
            }
        }

        // 2. Caregivers
        if (authState.signedIn) {
            OnyxCard {
                SectionTitle(icon = Icons.Rounded.Group, title = "Caregivers")
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "Invite a family member or doctor to view your blood pressure readings.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = Onyx.colors.textDim,
                )
                Spacer(Modifier.height(12.dp))
                OutlinedTextField(
                    value = caregiverEmail,
                    onValueChange = { caregiverEmail = it },
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = MinTouchTarget),
                    singleLine = true,
                    leadingIcon = {
                        Icon(Icons.Rounded.Email, contentDescription = null, tint = Onyx.colors.textDim)
                    },
                    placeholder = { Text("caregiver@example.com") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Onyx.colors.accent,
                        unfocusedBorderColor = Onyx.colors.borderInput,
                        focusedContainerColor = Onyx.colors.surfaceInset,
                        unfocusedContainerColor = Onyx.colors.surfaceInset,
                    ),
                )
                Spacer(Modifier.height(10.dp))
                PrimaryActionButton(
                    text = "Add caregiver",
                    icon = Icons.Rounded.PersonAdd,
                    enabled = !caregivers.busy && caregiverEmail.isNotBlank(),
                    hapticsEnabled = preferences.hapticsEnabled,
                    onClick = {
                        onAddCaregiver(caregiverEmail) { caregiverEmail = "" }
                    },
                )
                if (caregivers.error != null) {
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = caregivers.error,
                        style = MaterialTheme.typography.bodyMedium,
                        color = Onyx.colors.danger,
                    )
                }
                if (caregivers.grants.isNotEmpty()) {
                    Spacer(Modifier.height(14.dp))
                    HorizontalDivider(color = Onyx.colors.border)
                    for (grant in caregivers.grants) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .defaultMinSize(minHeight = MinTouchTarget)
                                .padding(vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = grant.caregiverEmail,
                                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                    color = Onyx.colors.text,
                                )
                                Text(
                                    text = if (grant.status == GrantStatus.Accepted) "Active" else "Pending invite",
                                    style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                                    color = if (grant.status == GrantStatus.Accepted) Onyx.colors.success else Onyx.colors.textDim,
                                )
                            }
                            TextButton(
                                onClick = { pendingRemoveCaregiver = grant },
                                modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                            ) {
                                Text(
                                    "Remove",
                                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                    color = Onyx.colors.danger,
                                )
                            }
                        }
                    }
                }
            }
        }

        // 3. Appearance (with theme icons & live Aa size preview)
        OnyxCard {
            SectionTitle(icon = Icons.Rounded.Palette, title = "Appearance")
            Spacer(Modifier.height(14.dp))
            Text("Theme", style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = Onyx.colors.textDim)
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (mode in ThemeMode.entries) {
                    val isSelected = preferences.themeMode == mode
                    val icon = when (mode) {
                        ThemeMode.Dark -> Icons.Rounded.DarkMode
                        ThemeMode.Light -> Icons.Rounded.LightMode
                        ThemeMode.System -> Icons.Rounded.BrightnessAuto
                    }
                    VisualOptionTile(
                        selected = isSelected,
                        onClick = { onThemeChange(mode) },
                        modifier = Modifier.weight(1f),
                    ) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = if (isSelected) Onyx.colors.accentBright else Onyx.colors.textDim,
                            modifier = Modifier.size(scaledIconSize(22.dp)),
                        )
                        Text(
                            text = mode.label,
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = if (isSelected) Onyx.colors.accentBright else Onyx.colors.text,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }

            Spacer(Modifier.height(16.dp))
            Text("Text size", style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = Onyx.colors.textDim)
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (sizeMode in TextSizeMode.entries) {
                    val isSelected = preferences.textSizeMode == sizeMode
                    VisualOptionTile(
                        selected = isSelected,
                        onClick = { onTextSizeChange(sizeMode) },
                        modifier = Modifier.weight(1f),
                    ) {
                        Text(
                            text = "Aa",
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontSize = if (sizeMode == TextSizeMode.Large) 24.sp else 17.sp,
                                fontWeight = FontWeight.Bold,
                            ),
                            color = if (isSelected) Onyx.colors.accentBright else Onyx.colors.text,
                        )
                        Text(
                            text = sizeMode.label,
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = if (isSelected) Onyx.colors.accentBright else Onyx.colors.text,
                        )
                    }
                }
            }

            Spacer(Modifier.height(14.dp))
            HorizontalDivider(color = Onyx.colors.border)
            // Single TalkBack focus target for switch row (AUDIT AC4)
            ToggleRow(
                label = "Vibration feedback",
                icon = Icons.Rounded.Vibration,
                checked = preferences.hapticsEnabled,
                onCheckedChange = onHapticsChange,
            )
        }

        // 4. Daily Reminder
        OnyxCard {
            SectionTitle(icon = Icons.Rounded.NotificationsActive, title = "Daily Reminder")
            Spacer(Modifier.height(8.dp))
            ToggleRow(
                label = "Remind me every day",
                icon = Icons.Rounded.Notifications,
                checked = preferences.reminderEnabled,
                onCheckedChange = ::toggleReminder,
            )
            if (preferences.reminderEnabled) {
                Spacer(Modifier.height(8.dp))
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = MinTouchTarget)
                        .clip(RoundedCornerShape(12.dp))
                        .clickable { showReminderTimePicker = true },
                    shape = RoundedCornerShape(12.dp),
                    color = Onyx.colors.surfaceInset,
                    border = BorderStroke(1.dp, Onyx.colors.borderInput),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Icon(
                                Icons.Rounded.Schedule,
                                contentDescription = null,
                                tint = Onyx.colors.accentBright,
                                modifier = Modifier.size(20.dp),
                            )
                            Text("Reminder time", style = MaterialTheme.typography.bodyLarge, color = Onyx.colors.text)
                        }
                        Text(
                            text = DateFormatting.formatClock24(preferences.reminderHour, preferences.reminderMinute),
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontWeight = FontWeight.Bold,
                                fontFeatureSettings = "tnum",
                            ),
                            color = Onyx.colors.accentBright,
                        )
                    }
                }
            }
        }

        // 5. Backup & Data (compact 2x2 grid)
        OnyxCard {
            SectionTitle(icon = Icons.Rounded.CloudDownload, title = "Backup & Data")
            Spacer(Modifier.height(6.dp))
            Text(
                text = "Export a CSV spreadsheet for your doctor, or save a full JSON backup.",
                style = MaterialTheme.typography.bodyMedium,
                color = Onyx.colors.textDim,
            )
            Spacer(Modifier.height(14.dp))
            val useSingleColumnBackup = LocalDensity.current.fontScale > 1.1f
            if (useSingleColumnBackup) {
                SecondaryActionButton(
                    text = "Export CSV",
                    icon = Icons.Rounded.Upload,
                    enabled = readingCount > 0,
                    onClick = { onExport("csv") { intent -> context.startActivity(intent) } },
                )
                Spacer(Modifier.height(10.dp))
                SecondaryActionButton(
                    text = "Export JSON",
                    icon = Icons.Rounded.Upload,
                    enabled = readingCount > 0,
                    onClick = { onExport("json") { intent -> context.startActivity(intent) } },
                )
                Spacer(Modifier.height(10.dp))
                SecondaryActionButton(
                    text = "Import CSV",
                    icon = Icons.Rounded.Download,
                    onClick = { csvPicker.launch(arrayOf("text/csv", "text/comma-separated-values", "text/plain", "*/*")) },
                )
                Spacer(Modifier.height(10.dp))
                SecondaryActionButton(
                    text = "Import JSON",
                    icon = Icons.Rounded.Download,
                    onClick = { jsonPicker.launch(arrayOf("application/json", "text/plain", "*/*")) },
                )
            } else {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    SecondaryActionButton(
                        text = "Export CSV",
                        icon = Icons.Rounded.Upload,
                        enabled = readingCount > 0,
                        onClick = { onExport("csv") { intent -> context.startActivity(intent) } },
                        modifier = Modifier.weight(1f),
                    )
                    SecondaryActionButton(
                        text = "Export JSON",
                        icon = Icons.Rounded.Upload,
                        enabled = readingCount > 0,
                        onClick = { onExport("json") { intent -> context.startActivity(intent) } },
                        modifier = Modifier.weight(1f),
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    SecondaryActionButton(
                        text = "Import CSV",
                        icon = Icons.Rounded.Download,
                        onClick = { csvPicker.launch(arrayOf("text/csv", "text/comma-separated-values", "text/plain", "*/*")) },
                        modifier = Modifier.weight(1f),
                    )
                    SecondaryActionButton(
                        text = "Import JSON",
                        icon = Icons.Rounded.Download,
                        onClick = { jsonPicker.launch(arrayOf("application/json", "text/plain", "*/*")) },
                        modifier = Modifier.weight(1f),
                    )
                }
            }
            Spacer(Modifier.height(14.dp))
            HorizontalDivider(color = Onyx.colors.border)
            Spacer(Modifier.height(14.dp))
            SecondaryActionButton(
                text = "Delete all readings",
                icon = Icons.Rounded.DeleteOutline,
                danger = true,
                enabled = readingCount > 0,
                onClick = { confirmDeleteAll = true },
            )
        }

        // 6. About
        OnyxCard {
            SectionTitle(icon = Icons.Rounded.Info, title = "About")
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text("BP Tracker", style = MaterialTheme.typography.bodyLarge, color = Onyx.colors.text)
                Text(
                    text = "v${BuildConfig.VERSION_NAME}",
                    style = MaterialTheme.typography.bodyMedium.copy(fontFeatureSettings = "tnum"),
                    color = Onyx.colors.textDim,
                )
            }
            Spacer(Modifier.height(4.dp))
            Text(
                text = "Naimul Nashid",
                style = MaterialTheme.typography.bodyMedium,
                color = Onyx.colors.textDim,
            )
        }

        Spacer(Modifier.height(8.dp))
    }

    if (confirmSignOut) {
        AppConfirmDialog(
            title = "Sign out?",
            message = "Your readings will stay on this phone, but cloud sync will pause until you sign in again.",
            confirmLabel = "Sign out",
            onConfirm = {
                confirmSignOut = false
                onSignOut()
            },
            onDismiss = { confirmSignOut = false },
        )
    }

    if (confirmDeleteAll) {
        AppConfirmDialog(
            title = "Delete all readings?",
            message = if (CLOUD_SYNC_AVAILABLE) {
                "This removes all $readingCount readings from this phone and syncs the deletion to your account."
            } else {
                "This removes all $readingCount readings from this phone."
            },
            confirmLabel = "Delete all",
            destructive = true,
            onConfirm = {
                confirmDeleteAll = false
                onDeleteAll()
            },
            onDismiss = { confirmDeleteAll = false },
        )
    }

    pendingRemoveCaregiver?.let { grant ->
        AppConfirmDialog(
            title = "Remove caregiver?",
            message = "${grant.caregiverEmail} will lose access to your readings.",
            confirmLabel = "Remove",
            destructive = true,
            onConfirm = {
                onRemoveCaregiver(grant)
                pendingRemoveCaregiver = null
            },
            onDismiss = { pendingRemoveCaregiver = null },
        )
    }

    pendingJsonImport?.let { pending ->
        AlertDialog(
            onDismissRequest = onDismissJsonImport,
            containerColor = Onyx.colors.popover,
            titleContentColor = Onyx.colors.text,
            textContentColor = Onyx.colors.textDim,
            shape = RoundedCornerShape(16.dp),
            title = { Text("Import JSON backup", style = MaterialTheme.typography.titleLarge) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "Found ${pending.measurements.size} valid readings. Choose how to import them.",
                        style = MaterialTheme.typography.bodyLarge,
                    )
                    Button(
                        onClick = { onConfirmJsonImport(false) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = MinTouchTarget),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Onyx.colors.accentFill,
                            contentColor = Onyx.colors.onAccent,
                        ),
                    ) {
                        Text("Merge with existing", style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold))
                    }
                    OutlinedButton(
                        onClick = { onConfirmJsonImport(true) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = MinTouchTarget),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.5.dp, Onyx.colors.danger),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Onyx.colors.danger),
                    ) {
                        Text("Replace all readings", style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold))
                    }
                }
            },
            confirmButton = {},
            dismissButton = {
                TextButton(
                    onClick = onDismissJsonImport,
                    modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                ) {
                    Text("Cancel", style = MaterialTheme.typography.bodyLarge, color = Onyx.colors.textDim)
                }
            },
        )
    }

    if (showReminderTimePicker) {
        OnyxTimePickerDialog(
            title = "Reminder time (24-hour)",
            initialHour = preferences.reminderHour,
            initialMinute = preferences.reminderMinute,
            confirmLabel = "Save",
            onConfirm = { hour, minute ->
                onUpdateReminder(true, hour, minute)
                showReminderTimePicker = false
            },
            onDismiss = { showReminderTimePicker = false },
        )
    }
}

@Composable
private fun SectionTitle(icon: ImageVector, title: String) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
            Box(
                modifier = Modifier
                    .size(scaledIconSize(34.dp))
                    .clip(CircleShape)
                    .background(Onyx.colors.accentDim),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = Onyx.colors.accentBright,
                    modifier = Modifier.size(scaledIconSize(18.dp)),
                )
            }
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.SemiBold),
            color = Onyx.colors.text,
        )
    }
}

@Composable
private fun VisualOptionTile(
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    val bgColor by animateColorAsState(
        targetValue = if (selected) Onyx.colors.accentDim else Onyx.colors.surfaceInset,
        animationSpec = tween(durationMillis = 150),
        label = "optionBg",
    )
    val borderColor by animateColorAsState(
        targetValue = if (selected) Onyx.colors.accent else Onyx.colors.borderInput,
        animationSpec = tween(durationMillis = 150),
        label = "optionBorder",
    )
    Surface(
        modifier = modifier
            .defaultMinSize(minHeight = 72.dp)
            .clip(RoundedCornerShape(12.dp))
            .clickable(role = Role.RadioButton, onClick = onClick)
            .semantics { this.selected = selected },
        shape = RoundedCornerShape(12.dp),
        color = bgColor,
        border = BorderStroke(if (selected) 2.dp else 1.dp, borderColor),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterVertically),
        ) {
            content()
        }
    }
}

@Composable
private fun ToggleRow(
    label: String,
    icon: ImageVector,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = MinTouchTarget)
            .clip(RoundedCornerShape(12.dp))
            .toggleable(
                value = checked,
                role = Role.Switch,
                onValueChange = onCheckedChange,
            )
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = Onyx.colors.textDim,
            modifier = Modifier.size(scaledIconSize(20.dp)),
        )
        Spacer(Modifier.width(10.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.bodyLarge,
            color = Onyx.colors.text,
            modifier = Modifier.weight(1f),
        )
        Spacer(Modifier.width(12.dp))
        Switch(
            checked = checked,
            onCheckedChange = null,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Onyx.colors.onAccent,
                checkedTrackColor = Onyx.colors.accentFill,
                uncheckedThumbColor = Onyx.colors.textDim,
                uncheckedTrackColor = Onyx.colors.surfaceInset,
                uncheckedBorderColor = Onyx.colors.borderStrong,
            ),
        )
    }
}
