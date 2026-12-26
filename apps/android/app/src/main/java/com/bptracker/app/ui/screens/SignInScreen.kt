package com.bptracker.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.LockReset
import androidx.compose.material.icons.rounded.MonitorHeart
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.PhoneAndroid
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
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
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.bptracker.app.ui.AuthFormState
import com.bptracker.app.ui.components.ChoiceItem
import com.bptracker.app.ui.components.LargeChoiceGrid
import com.bptracker.app.ui.components.OnyxCard
import com.bptracker.app.ui.components.PrimaryActionButton
import com.bptracker.app.ui.components.SecondaryActionButton
import com.bptracker.app.ui.theme.MinTouchTarget
import com.bptracker.app.ui.theme.Onyx

private enum class AuthTab(val label: String) {
    SignIn("Sign in"),
    SignUp("Create account"),
}

@Composable
fun SignInScreen(
    authForm: AuthFormState,
    signUpsOpen: Boolean?,
    canCancel: Boolean = false,
    onCancel: () -> Unit = {},
    onSignInWithGoogle: () -> Unit,
    onSignInWithEmail: (email: String, password: String) -> Unit,
    onSignUpWithEmail: (email: String, password: String, fullName: String) -> Unit,
    onResetPassword: (email: String) -> Unit,
    onClearFeedback: () -> Unit,
    onContinueOffline: () -> Unit,
) {
    val focusManager = LocalFocusManager.current
    var mode by remember { mutableStateOf(AuthTab.SignIn) }
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = Onyx.colors.accent,
        unfocusedBorderColor = Onyx.colors.borderInput,
        focusedContainerColor = Onyx.colors.surfaceInset,
        unfocusedContainerColor = Onyx.colors.surfaceInset,
        focusedTextColor = Onyx.colors.text,
        unfocusedTextColor = Onyx.colors.text,
        cursorColor = Onyx.colors.accent,
    )

    fun submitEmailForm() {
        focusManager.clearFocus()
        if (mode == AuthTab.SignIn) {
            onSignInWithEmail(email, password)
        } else {
            onSignUpWithEmail(email, password, fullName)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Onyx.colors.canvas)
            .systemBarsPadding()
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        if (canCancel) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Start,
            ) {
                TextButton(
                    onClick = onCancel,
                    enabled = !authForm.busy,
                    modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                ) {
                    Icon(
                        Icons.AutoMirrored.Rounded.ArrowBack,
                        contentDescription = null,
                        tint = Onyx.colors.accentBright,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(Modifier.size(6.dp))
                    Text(
                        text = "Back to current account",
                        style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                        color = Onyx.colors.accentBright,
                    )
                }
            }
        } else {
            Spacer(Modifier.height(4.dp))
        }

        // App mark with subtle violet halo
        Box(
            modifier = Modifier
                .size(104.dp)
                .clip(CircleShape)
                .background(
                    Brush.radialGradient(
                        colors = listOf(Onyx.colors.accentGlow, Color.Transparent),
                    ),
                ),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(20.dp))
                    .background(Onyx.colors.accentFill),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    Icons.Rounded.MonitorHeart,
                    contentDescription = "BP Tracker",
                    tint = Onyx.colors.onAccent,
                    modifier = Modifier.size(40.dp),
                )
            }
        }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                text = "BP Tracker",
                style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Bold),
                color = Onyx.colors.text,
                textAlign = TextAlign.Center,
            )
            Text(
                text = "Simple daily blood pressure tracking & family sharing",
                style = MaterialTheme.typography.bodyLarge,
                color = Onyx.colors.textDim,
                textAlign = TextAlign.Center,
            )
        }

        Spacer(Modifier.height(4.dp))

        // 1-tap Google sign-in first — easiest option for older patients
        PrimaryActionButton(
            text = "Continue with Google",
            icon = Icons.Rounded.AccountCircle,
            enabled = !authForm.busy,
            onClick = onSignInWithGoogle,
            modifier = Modifier.defaultMinSize(minHeight = 64.dp),
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            HorizontalDivider(modifier = Modifier.weight(1f), color = Onyx.colors.border)
            Text("or use email", style = MaterialTheme.typography.bodyMedium, color = Onyx.colors.textDim)
            HorizontalDivider(modifier = Modifier.weight(1f), color = Onyx.colors.border)
        }

        // Grouped Email/Password form inside an OnyxCard
        OnyxCard(contentPadding = PaddingValues(18.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                if (signUpsOpen == true) {
                    LargeChoiceGrid(
                        options = AuthTab.entries.map { tab ->
                            ChoiceItem(
                                value = tab,
                                label = tab.label,
                                icon = if (tab == AuthTab.SignIn) Icons.AutoMirrored.Rounded.Login else Icons.Rounded.PersonAdd,
                            )
                        },
                        selected = setOf(mode),
                        onSelect = {
                            mode = it
                            onClearFeedback()
                        },
                        columns = 2,
                    )
                } else if (signUpsOpen == false) {
                    Text(
                        text = "Accounts are by invitation. Ask the person who sent you this app.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = Onyx.colors.textDim,
                    )
                }

                AnimatedVisibility(
                    visible = mode == AuthTab.SignUp,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically(),
                ) {
                    OutlinedTextField(
                        value = fullName,
                        onValueChange = {
                            fullName = it
                            if (authForm.error != null) onClearFeedback()
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = MinTouchTarget),
                        leadingIcon = { Icon(Icons.Rounded.Person, contentDescription = null, tint = Onyx.colors.textDim) },
                        label = { Text("Full name (optional)") },
                        singleLine = true,
                        enabled = !authForm.busy,
                        keyboardOptions = KeyboardOptions(
                            capitalization = KeyboardCapitalization.Words,
                            imeAction = ImeAction.Next,
                        ),
                        keyboardActions = KeyboardActions(
                            onNext = { focusManager.moveFocus(FocusDirection.Down) },
                        ),
                        shape = RoundedCornerShape(12.dp),
                        colors = fieldColors,
                    )
                }

                OutlinedTextField(
                    value = email,
                    onValueChange = {
                        email = it
                        if (authForm.error != null) onClearFeedback()
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = MinTouchTarget),
                    leadingIcon = { Icon(Icons.Rounded.Email, contentDescription = null, tint = Onyx.colors.textDim) },
                    label = { Text("Email") },
                    singleLine = true,
                    enabled = !authForm.busy,
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Email,
                        imeAction = ImeAction.Next,
                    ),
                    keyboardActions = KeyboardActions(
                        onNext = { focusManager.moveFocus(FocusDirection.Down) },
                    ),
                    shape = RoundedCornerShape(12.dp),
                    colors = fieldColors,
                )

                OutlinedTextField(
                    value = password,
                    onValueChange = {
                        password = it
                        if (authForm.error != null) onClearFeedback()
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = MinTouchTarget),
                    leadingIcon = { Icon(Icons.Rounded.Lock, contentDescription = null, tint = Onyx.colors.textDim) },
                    label = { Text(if (mode == AuthTab.SignUp) "Password (8+ characters)" else "Password") },
                    singleLine = true,
                    enabled = !authForm.busy,
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    trailingIcon = {
                        IconButton(
                            onClick = { showPassword = !showPassword },
                            modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                        ) {
                            Icon(
                                imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                contentDescription = if (showPassword) "Hide password" else "Show password",
                                tint = Onyx.colors.textDim,
                            )
                        }
                    },
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Password,
                        imeAction = ImeAction.Done,
                    ),
                    keyboardActions = KeyboardActions(onDone = { submitEmailForm() }),
                    shape = RoundedCornerShape(12.dp),
                    colors = fieldColors,
                )

                if (authForm.error != null) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        color = Onyx.colors.dangerDim,
                        border = BorderStroke(1.dp, Onyx.colors.danger),
                    ) {
                        Text(
                            text = authForm.error,
                            style = MaterialTheme.typography.bodyMedium,
                            color = Onyx.colors.text,
                            modifier = Modifier.padding(12.dp),
                        )
                    }
                }

                if (authForm.info != null) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        color = Onyx.colors.accentDim,
                        border = BorderStroke(1.dp, Onyx.colors.accent),
                    ) {
                        Text(
                            text = authForm.info,
                            style = MaterialTheme.typography.bodyMedium,
                            color = Onyx.colors.text,
                            modifier = Modifier.padding(12.dp),
                        )
                    }
                }

                PrimaryActionButton(
                    text = when {
                        authForm.busy -> "Please wait..."
                        mode == AuthTab.SignIn -> "Sign in with email"
                        else -> "Create account"
                    },
                    icon = if (mode == AuthTab.SignIn) Icons.AutoMirrored.Rounded.Login else Icons.Rounded.PersonAdd,
                    enabled = !authForm.busy && email.isNotBlank() && password.isNotEmpty(),
                    onClick = ::submitEmailForm,
                )

                if (mode == AuthTab.SignIn) {
                    Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                        TextButton(
                            onClick = { onResetPassword(email) },
                            enabled = !authForm.busy,
                            modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                        ) {
                            Icon(
                                Icons.Rounded.LockReset,
                                contentDescription = null,
                                tint = Onyx.colors.accentBright,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(Modifier.size(6.dp))
                            Text(
                                text = "Forgot password?",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = Onyx.colors.accentBright,
                            )
                        }
                    }
                }
            }
        }

        // Clear, reassuring offline option
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            SecondaryActionButton(
                text = "Use offline on this phone",
                icon = Icons.Rounded.PhoneAndroid,
                enabled = !authForm.busy,
                onClick = onContinueOffline,
            )
            Text(
                text = "No account needed — you can sign in anytime later.",
                style = MaterialTheme.typography.bodyMedium,
                color = Onyx.colors.textDim,
                textAlign = TextAlign.Center,
            )
        }

        Spacer(Modifier.height(8.dp))
    }
}
