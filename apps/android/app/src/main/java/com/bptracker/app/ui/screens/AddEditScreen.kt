package com.bptracker.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Notes
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.BatteryAlert
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.BlurOn
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CheckCircleOutline
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Contrast
import androidx.compose.material.icons.rounded.DoNotDisturbOn
import androidx.compose.material.icons.rounded.East
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.HeartBroken
import androidx.compose.material.icons.rounded.Medication
import androidx.compose.material.icons.rounded.MonitorHeart
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material.icons.rounded.Psychology
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material.icons.rounded.West
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDefaults
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bptracker.app.domain.ArmUsed
import com.bptracker.app.domain.BpLimits
import com.bptracker.app.domain.DateFormatting
import com.bptracker.app.domain.DraftValidation
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.MeasurementDraft
import com.bptracker.app.domain.MeasurementInput
import com.bptracker.app.domain.MedicineDose
import com.bptracker.app.domain.PulseCategoryId
import com.bptracker.app.domain.Symptom
import com.bptracker.app.domain.ValidationErrors
import com.bptracker.app.domain.classifyPulse
import com.bptracker.app.domain.toggleSymptomSelection
import com.bptracker.app.domain.validateMeasurementDraft
import com.bptracker.app.ui.components.BpCategoryBadge
import com.bptracker.app.ui.components.ChoiceItem
import com.bptracker.app.ui.components.LargeChoiceGrid
import com.bptracker.app.ui.components.OnyxCard
import com.bptracker.app.ui.components.OnyxTimePickerDialog
import com.bptracker.app.ui.components.PrimaryActionButton
import com.bptracker.app.ui.components.PulseCategoryBadge
import com.bptracker.app.ui.components.SecondaryActionButton
import com.bptracker.app.ui.components.scaledIconSize
import com.bptracker.app.ui.theme.BpThemeExtras
import com.bptracker.app.ui.theme.MinTouchTarget
import com.bptracker.app.ui.theme.Onyx
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset

/**
 * Add / Edit Reading screen using standard Compose `Modifier.verticalScroll`
 * (fixes AUDIT AC1: native scrolling works seamlessly over text fields AND
 * preserves full TalkBack/Switch Access scrolling) with grouped OnyxCards,
 * live WHO category preview, and a sticky bottom Save bar.
 */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AddEditScreen(
    existing: Measurement?,
    defaultMedicineName: String,
    defaultMedicineDose: MedicineDose,
    hapticsEnabled: Boolean,
    onSubmit: (MeasurementInput) -> Unit,
    onCancel: () -> Unit,
) {
    val focusManager = LocalFocusManager.current
    var draft by remember(existing?.id, defaultMedicineDose, defaultMedicineName) {
        mutableStateOf(
            if (existing != null) {
                MeasurementDraft(
                    datetimeMs = existing.datetimeMs,
                    systolicText = existing.systolic.toString(),
                    diastolicText = existing.diastolic.toString(),
                    pulseText = existing.pulse.toString(),
                    armUsed = existing.armUsed,
                    medicineDose = existing.medicineDose,
                    medicineName = existing.medicineName,
                    symptoms = existing.symptoms.toSet().ifEmpty { setOf(Symptom.None) },
                    notes = existing.notes,
                )
            } else {
                MeasurementDraft(
                    datetimeMs = System.currentTimeMillis(),
                    medicineDose = defaultMedicineDose,
                    medicineName = defaultMedicineName,
                )
            },
        )
    }
    var errors by remember { mutableStateOf(ValidationErrors()) }
    var showDatePicker by remember { mutableStateOf(false) }
    var showTimePicker by remember { mutableStateOf(false) }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = Onyx.colors.surfaceInset,
        unfocusedContainerColor = Onyx.colors.surfaceInset,
        focusedBorderColor = Onyx.colors.accent,
        unfocusedBorderColor = Onyx.colors.borderInput,
        errorBorderColor = Onyx.colors.danger,
        focusedTextColor = Onyx.colors.text,
        unfocusedTextColor = Onyx.colors.text,
        cursorColor = Onyx.colors.accent,
    )

    // Live physiological preview for instant feedback & typo protection
    val previewSys = draft.systolicText.toIntOrNull()?.takeIf { it in BpLimits.SYSTOLIC_MIN..BpLimits.SYSTOLIC_MAX }
    val previewDia = draft.diastolicText.toIntOrNull()?.takeIf { it in BpLimits.DIASTOLIC_MIN..BpLimits.DIASTOLIC_MAX }
    val previewPulse = draft.pulseText.toIntOrNull()?.takeIf { it in BpLimits.PULSE_MIN..BpLimits.PULSE_MAX }

    fun attemptSubmit() {
        focusManager.clearFocus()
        when (val res = validateMeasurementDraft(draft)) {
            is DraftValidation.Invalid -> errors = res.errors
            is DraftValidation.Valid -> onSubmit(res.input)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .imePadding(),
    ) {
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // Card 1: Vitals & Date/Time
            OnyxCard {
                CardSectionHeader(
                    icon = Icons.Rounded.MonitorHeart,
                    title = "Blood Pressure & Pulse",
                )
                Spacer(Modifier.height(14.dp))

                // Date (YYYY-MM-DD) & 24-hour Time pickers
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Surface(
                        modifier = Modifier
                            .weight(1.25f)
                            .defaultMinSize(minHeight = MinTouchTarget)
                            .clip(RoundedCornerShape(12.dp))
                            .clickable { showDatePicker = true },
                        shape = RoundedCornerShape(12.dp),
                        color = Onyx.colors.surfaceInset,
                        border = BorderStroke(1.dp, Onyx.colors.borderInput),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(
                                Icons.Rounded.CalendarToday,
                                contentDescription = null,
                                tint = Onyx.colors.accentBright,
                                modifier = Modifier.size(scaledIconSize(20.dp)),
                            )
                            Column {
                                Text(
                                    text = "Date",
                                    style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                                    color = Onyx.colors.textDim,
                                    maxLines = 1,
                                    softWrap = false,
                                )
                                Text(
                                    text = DateFormatting.formatIsoDate(draft.datetimeMs),
                                    style = MaterialTheme.typography.bodyMedium.copy(
                                        fontWeight = FontWeight.SemiBold,
                                        fontFeatureSettings = "tnum",
                                    ),
                                    color = Onyx.colors.text,
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                    Surface(
                        modifier = Modifier
                            .weight(0.75f)
                            .defaultMinSize(minHeight = MinTouchTarget)
                            .clip(RoundedCornerShape(12.dp))
                            .clickable { showTimePicker = true },
                        shape = RoundedCornerShape(12.dp),
                        color = Onyx.colors.surfaceInset,
                        border = BorderStroke(1.dp, Onyx.colors.borderInput),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(
                                Icons.Rounded.Schedule,
                                contentDescription = null,
                                tint = Onyx.colors.accentBright,
                                modifier = Modifier.size(scaledIconSize(20.dp)),
                            )
                            Column {
                                Text(
                                    text = "Time",
                                    style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                                    color = Onyx.colors.textDim,
                                    maxLines = 1,
                                    softWrap = false,
                                )
                                Text(
                                    text = DateFormatting.formatTime24(draft.datetimeMs),
                                    style = MaterialTheme.typography.bodyMedium.copy(
                                        fontWeight = FontWeight.SemiBold,
                                        fontFeatureSettings = "tnum",
                                    ),
                                    color = Onyx.colors.text,
                                    maxLines = 1,
                                    softWrap = false,
                                )
                            }
                        }
                    }
                }
                if (errors.datetime != null) {
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = errors.datetime!!,
                        style = MaterialTheme.typography.bodyMedium,
                        color = Onyx.colors.danger,
                    )
                }

                Spacer(Modifier.height(16.dp))

                // Side-by-side Systolic / Diastolic mimicking a BP monitor display
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.Bottom,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Icon(
                                Icons.Rounded.ArrowUpward,
                                contentDescription = null,
                                tint = BpThemeExtras.series.systolic,
                                modifier = Modifier.size(scaledIconSize(16.dp)),
                            )
                            Text(
                                text = "Systolic",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = Onyx.colors.text,
                                maxLines = 1,
                                softWrap = false,
                            )
                        }
                        Text(
                            text = "Top · mmHg",
                            style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                            color = Onyx.colors.textDim,
                            maxLines = 1,
                            softWrap = false,
                        )
                        Spacer(Modifier.height(2.dp))
                        OutlinedTextField(
                            value = draft.systolicText,
                            onValueChange = { v ->
                                draft = draft.copy(systolicText = v.filter { it.isDigit() }.take(3))
                                errors = errors.copy(systolic = null)
                            },
                            placeholder = {
                                Text(
                                    "120",
                                    modifier = Modifier.fillMaxWidth(),
                                    textAlign = TextAlign.Center,
                                    color = Onyx.colors.textFaint,
                                )
                            },
                            isError = errors.systolic != null,
                            singleLine = true,
                            textStyle = MaterialTheme.typography.headlineMedium.copy(
                                textAlign = TextAlign.Center,
                                fontSize = 32.sp,
                                fontWeight = FontWeight.Bold,
                                fontFeatureSettings = "tnum",
                            ),
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Number,
                                imeAction = ImeAction.Next,
                            ),
                            keyboardActions = KeyboardActions(onNext = { focusManager.moveFocus(FocusDirection.Right) }),
                            colors = fieldColors,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .defaultMinSize(minHeight = 68.dp),
                        )
                    }

                    Text(
                        text = "/",
                        style = MaterialTheme.typography.headlineMedium.copy(
                            fontSize = 30.sp,
                            fontWeight = FontWeight.Light,
                        ),
                        color = Onyx.colors.textDim,
                        modifier = Modifier.padding(bottom = 16.dp),
                    )

                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Icon(
                                Icons.Rounded.ArrowDownward,
                                contentDescription = null,
                                tint = BpThemeExtras.series.diastolic,
                                modifier = Modifier.size(scaledIconSize(16.dp)),
                            )
                            Text(
                                text = "Diastolic",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = Onyx.colors.text,
                                maxLines = 1,
                                softWrap = false,
                            )
                        }
                        Text(
                            text = "Bottom · mmHg",
                            style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                            color = Onyx.colors.textDim,
                            maxLines = 1,
                            softWrap = false,
                        )
                        Spacer(Modifier.height(2.dp))
                        OutlinedTextField(
                            value = draft.diastolicText,
                            onValueChange = { v ->
                                draft = draft.copy(diastolicText = v.filter { it.isDigit() }.take(3))
                                errors = errors.copy(diastolic = null)
                            },
                            placeholder = {
                                Text(
                                    "80",
                                    modifier = Modifier.fillMaxWidth(),
                                    textAlign = TextAlign.Center,
                                    color = Onyx.colors.textFaint,
                                )
                            },
                            isError = errors.diastolic != null,
                            singleLine = true,
                            textStyle = MaterialTheme.typography.headlineMedium.copy(
                                textAlign = TextAlign.Center,
                                fontSize = 32.sp,
                                fontWeight = FontWeight.Bold,
                                fontFeatureSettings = "tnum",
                            ),
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Number,
                                imeAction = ImeAction.Next,
                            ),
                            keyboardActions = KeyboardActions(onNext = { focusManager.moveFocus(FocusDirection.Down) }),
                            colors = fieldColors,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .defaultMinSize(minHeight = 68.dp),
                        )
                    }
                }

                if (errors.systolic != null) {
                    Spacer(Modifier.height(6.dp))
                    Text(errors.systolic!!, style = MaterialTheme.typography.bodyMedium, color = Onyx.colors.danger)
                }
                if (errors.diastolic != null) {
                    Spacer(Modifier.height(4.dp))
                    Text(errors.diastolic!!, style = MaterialTheme.typography.bodyMedium, color = Onyx.colors.danger)
                }

                // Live WHO classification preview
                AnimatedVisibility(
                    visible = previewSys != null && previewDia != null,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically(),
                ) {
                    if (previewSys != null && previewDia != null) {
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 12.dp),
                            shape = RoundedCornerShape(12.dp),
                            color = Onyx.colors.surfaceInset,
                            border = BorderStroke(1.dp, Onyx.colors.border),
                        ) {
                            FlowRow(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(
                                    text = "Reading:",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Onyx.colors.textDim,
                                    modifier = Modifier.align(Alignment.CenterVertically),
                                )
                                BpCategoryBadge(previewSys, previewDia)
                                if (previewPulse != null && classifyPulse(previewPulse).id != PulseCategoryId.Normal) {
                                    PulseCategoryBadge(previewPulse)
                                }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(16.dp))

                // Pulse input
                FormSection(label = "Pulse (bpm)", error = errors.pulse) {
                    OutlinedTextField(
                        value = draft.pulseText,
                        onValueChange = { v ->
                            draft = draft.copy(pulseText = v.filter { it.isDigit() }.take(3))
                            errors = errors.copy(pulse = null)
                        },
                        leadingIcon = {
                            Icon(
                                Icons.Rounded.Favorite,
                                contentDescription = null,
                                tint = BpThemeExtras.series.pulse,
                                modifier = Modifier.size(scaledIconSize(22.dp)),
                            )
                        },
                        suffix = {
                            Text("bpm", style = MaterialTheme.typography.bodyMedium, color = Onyx.colors.textDim)
                        },
                        placeholder = {
                            Text(
                                "72",
                                modifier = Modifier.fillMaxWidth(),
                                textAlign = TextAlign.Center,
                                color = Onyx.colors.textFaint,
                            )
                        },
                        isError = errors.pulse != null,
                        singleLine = true,
                        textStyle = MaterialTheme.typography.headlineMedium.copy(
                            textAlign = TextAlign.Center,
                            fontSize = 30.sp,
                            fontWeight = FontWeight.Bold,
                            fontFeatureSettings = "tnum",
                        ),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Number,
                            imeAction = ImeAction.Done,
                        ),
                        keyboardActions = KeyboardActions(onDone = { focusManager.clearFocus() }),
                        colors = fieldColors,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 64.dp),
                    )
                }
            }

            // Card 2: Arm & Medicine
            OnyxCard {
                CardSectionHeader(
                    icon = Icons.Rounded.Medication,
                    title = "Arm & Medicine",
                )
                Spacer(Modifier.height(14.dp))

                FormSection(label = "Arm used") {
                    LargeChoiceGrid(
                        options = ArmUsed.entries.map { arm ->
                            ChoiceItem(
                                value = arm,
                                label = arm.label,
                                icon = if (arm == ArmUsed.Left) Icons.Rounded.West else null,
                                trailingIcon = if (arm == ArmUsed.Right) Icons.Rounded.East else null,
                            )
                        },
                        selected = setOf(draft.armUsed),
                        onSelect = { draft = draft.copy(armUsed = it) },
                        columns = 2,
                    )
                }

                Spacer(Modifier.height(16.dp))

                FormSection(label = "Medicine dose", error = errors.medicineName) {
                    LargeChoiceGrid(
                        options = MedicineDose.entries.map { dose ->
                            ChoiceItem(
                                value = dose,
                                label = dose.label,
                                icon = when (dose) {
                                    MedicineDose.Full -> Icons.Rounded.Medication
                                    MedicineDose.Half -> Icons.Rounded.Contrast
                                    MedicineDose.None -> Icons.Rounded.DoNotDisturbOn
                                },
                            )
                        },
                        selected = setOf(draft.medicineDose),
                        onSelect = { draft = draft.copy(medicineDose = it) },
                        columns = 3,
                    )
                    AnimatedVisibility(
                        visible = draft.medicineDose.wasTaken || draft.medicineName.isNotBlank(),
                        enter = fadeIn() + expandVertically(),
                        exit = fadeOut() + shrinkVertically(),
                    ) {
                        Column {
                            Spacer(Modifier.height(10.dp))
                            OutlinedTextField(
                                value = draft.medicineName,
                                onValueChange = {
                                    draft = draft.copy(medicineName = it)
                                    errors = errors.copy(medicineName = null)
                                },
                                leadingIcon = {
                                    Icon(
                                        Icons.Rounded.Medication,
                                        contentDescription = null,
                                        tint = Onyx.colors.textDim,
                                        modifier = Modifier.size(20.dp),
                                    )
                                },
                                label = { Text("Medicine name") },
                                placeholder = { Text("e.g. Amlodipine") },
                                isError = errors.medicineName != null,
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(
                                    capitalization = KeyboardCapitalization.Words,
                                    imeAction = ImeAction.Done,
                                ),
                                keyboardActions = KeyboardActions(onDone = { focusManager.clearFocus() }),
                                colors = fieldColors,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .defaultMinSize(minHeight = MinTouchTarget),
                            )
                        }
                    }
                }
            }

            // Card 3: Symptoms & Notes (Optional)
            OnyxCard {
                CardSectionHeader(
                    icon = Icons.AutoMirrored.Rounded.Notes,
                    title = "Symptoms & Notes",
                    badgeText = "Optional",
                )
                Spacer(Modifier.height(14.dp))

                FormSection(label = "Symptoms", error = errors.symptoms) {
                    // Ordered into 4 balanced full-width rows (Fatigue paired with Blurred vision,
                    // Other paired with Chest discomfort) so every row matches width and stays single-line.
                    val symptomChoices = listOf(
                        ChoiceItem(Symptom.None, Symptom.None.label, icon = Icons.Rounded.CheckCircleOutline, weight = 1f),
                        ChoiceItem(Symptom.Headache, Symptom.Headache.label, icon = Icons.Rounded.Psychology, weight = 1.2f),
                        ChoiceItem(Symptom.Dizziness, Symptom.Dizziness.label, icon = Icons.Rounded.BlurOn, weight = 1f),
                        ChoiceItem(Symptom.Weakness, Symptom.Weakness.label, icon = Icons.Rounded.BatteryAlert, weight = 1.05f),
                        ChoiceItem(Symptom.BlurredVision, Symptom.BlurredVision.label, icon = Icons.Rounded.VisibilityOff, weight = 1.35f),
                        ChoiceItem(Symptom.Fatigue, Symptom.Fatigue.label, icon = Icons.Rounded.Bedtime, weight = 1f),
                        ChoiceItem(Symptom.ChestDiscomfort, Symptom.ChestDiscomfort.label, icon = Icons.Rounded.HeartBroken, weight = 1.65f),
                        ChoiceItem(Symptom.Other, Symptom.Other.label, icon = Icons.Rounded.MoreHoriz, weight = 0.95f),
                    )
                    LargeChoiceGrid(
                        options = symptomChoices,
                        selected = draft.symptoms,
                        onSelect = { tapped ->
                            draft = draft.copy(symptoms = toggleSymptomSelection(draft.symptoms, tapped))
                            errors = errors.copy(symptoms = null)
                        },
                        columns = 2,
                        multiple = true,
                    )
                }

                Spacer(Modifier.height(16.dp))

                FormSection(label = "Notes", error = errors.notes) {
                    OutlinedTextField(
                        value = draft.notes,
                        onValueChange = {
                            draft = draft.copy(notes = it)
                            errors = errors.copy(notes = null)
                        },
                        placeholder = { Text("Anything to remember about this reading") },
                        isError = errors.notes != null,
                        minLines = 3,
                        maxLines = 5,
                        colors = fieldColors,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }

            SecondaryActionButton(text = "Cancel", icon = Icons.Rounded.Close, onClick = onCancel)
            Spacer(Modifier.height(4.dp))
        }

        // Sticky bottom Save bar — always 1 tap away without scrolling
        Surface(
            color = Onyx.colors.surface,
            tonalElevation = 0.dp,
        ) {
            Column(modifier = Modifier.navigationBarsPadding()) {
                HorizontalDivider(color = Onyx.colors.border)
                Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
                    PrimaryActionButton(
                        text = if (existing == null) "Save Reading" else "Save Changes",
                        icon = Icons.Rounded.Check,
                        hapticsEnabled = hapticsEnabled,
                        onClick = ::attemptSubmit,
                        modifier = Modifier.defaultMinSize(minHeight = 64.dp),
                    )
                }
            }
        }
    }

    if (showDatePicker) {
        val zone = ZoneId.systemDefault()
        val currentZdt = Instant.ofEpochMilli(draft.datetimeMs).atZone(zone)
        val utcMidnightMs = currentZdt.toLocalDate().atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()
        val state = rememberDatePickerState(initialSelectedDateMillis = utcMidnightMs)
        DatePickerDialog(
            onDismissRequest = { showDatePicker = false },
            colors = DatePickerDefaults.colors(containerColor = Onyx.colors.popover),
            confirmButton = {
                TextButton(
                    onClick = {
                        val pickedMs = state.selectedDateMillis
                        if (pickedMs != null) {
                            val pickedDate = Instant.ofEpochMilli(pickedMs).atZone(ZoneOffset.UTC).toLocalDate()
                            val updated = currentZdt
                                .withYear(pickedDate.year)
                                .withMonth(pickedDate.monthValue)
                                .withDayOfMonth(pickedDate.dayOfMonth)
                            draft = draft.copy(datetimeMs = updated.toInstant().toEpochMilli())
                            errors = errors.copy(datetime = null)
                        }
                        showDatePicker = false
                    },
                    modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                ) {
                    Text(
                        "OK",
                        style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                        color = Onyx.colors.accentBright,
                    )
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { showDatePicker = false },
                    modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                ) {
                    Text("Cancel", style = MaterialTheme.typography.bodyLarge, color = Onyx.colors.textDim)
                }
            },
        ) {
            DatePicker(
                state = state,
                colors = DatePickerDefaults.colors(
                    containerColor = Onyx.colors.popover,
                    titleContentColor = Onyx.colors.text,
                    headlineContentColor = Onyx.colors.text,
                    weekdayContentColor = Onyx.colors.textDim,
                    dayContentColor = Onyx.colors.text,
                    selectedDayContainerColor = Onyx.colors.accentFill,
                    selectedDayContentColor = Onyx.colors.onAccent,
                    todayDateBorderColor = Onyx.colors.accentBright,
                    todayContentColor = Onyx.colors.accentBright,
                ),
            )
        }
    }

    if (showTimePicker) {
        val zone = ZoneId.systemDefault()
        val currentZdt = Instant.ofEpochMilli(draft.datetimeMs).atZone(zone)
        OnyxTimePickerDialog(
            title = "Select time (24-hour)",
            initialHour = currentZdt.hour,
            initialMinute = currentZdt.minute,
            confirmLabel = "OK",
            onConfirm = { hour, minute ->
                val updated = currentZdt
                    .withHour(hour)
                    .withMinute(minute)
                    .withSecond(0)
                    .withNano(0)
                draft = draft.copy(datetimeMs = updated.toInstant().toEpochMilli())
                errors = errors.copy(datetime = null)
                showTimePicker = false
            },
            onDismiss = { showTimePicker = false },
        )
    }
}

@Composable
private fun CardSectionHeader(
    icon: ImageVector,
    title: String,
    badgeText: String? = null,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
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
        if (badgeText != null) {
            Text(
                text = badgeText,
                style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                color = Onyx.colors.textDim,
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Onyx.colors.surfaceHover)
                    .padding(horizontal = 10.dp, vertical = 4.dp),
            )
        }
    }
}

@Composable
private fun FormSection(
    label: String,
    error: String? = null,
    content: @Composable () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
            color = Onyx.colors.text,
        )
        content()
        if (error != null) {
            Text(
                text = error,
                style = MaterialTheme.typography.bodyMedium,
                color = Onyx.colors.danger,
            )
        }
    }
}
