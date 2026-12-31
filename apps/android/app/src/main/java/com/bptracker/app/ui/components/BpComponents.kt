package com.bptracker.app.ui.components

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Medication
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimeInput
import androidx.compose.material3.TimePicker
import androidx.compose.material3.TimePickerDefaults
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URL
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bptracker.app.R
import com.bptracker.app.domain.BP_CATEGORIES
import com.bptracker.app.domain.BpCategoryId
import com.bptracker.app.domain.BpCategoryMeta
import com.bptracker.app.domain.DateFormatting
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.PULSE_CATEGORIES
import com.bptracker.app.domain.PulseCategoryId
import com.bptracker.app.domain.PulseCategoryMeta
import com.bptracker.app.domain.PulsePressureBand
import com.bptracker.app.domain.Symptom
import com.bptracker.app.domain.classifyBloodPressure
import com.bptracker.app.domain.classifyPulse
import com.bptracker.app.domain.classifyPulsePressure
import com.bptracker.app.domain.pulsePressureOf
import com.bptracker.app.domain.startOfSaturdayWeek
import com.bptracker.app.ui.theme.BpThemeExtras
import com.bptracker.app.ui.theme.MinTouchTarget
import com.bptracker.app.ui.theme.Onyx
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.ChronoUnit
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor

@Composable
fun OnyxCard(
    modifier: Modifier = Modifier,
    highlighted: Boolean = false,
    accentColor: Color? = null,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit,
) {
    val isDark = BpThemeExtras.isDark
    val borderColor = when {
        accentColor != null -> accentColor.copy(alpha = if (isDark) 0.45f else 0.35f)
        highlighted -> Onyx.colors.accent
        else -> Onyx.colors.border
    }
    val borderWidth = if (highlighted || accentColor != null) 1.5.dp else 1.dp
    val surfaceColor = when {
        accentColor != null -> Onyx.colors.surface
        highlighted -> Onyx.colors.accentDim
        else -> Onyx.colors.surface
    }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = surfaceColor,
        border = BorderStroke(width = borderWidth, color = borderColor),
    ) {
        val washModifier = if (accentColor != null) {
            Modifier.background(
                Brush.verticalGradient(
                    colors = listOf(
                        accentColor.copy(alpha = if (isDark) 0.14f else 0.09f),
                        Color.Transparent,
                    ),
                ),
            )
        } else {
            Modifier
        }
        Column(modifier = washModifier.padding(contentPadding), content = content)
    }
}

@Composable
fun PrimaryActionButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true,
    danger: Boolean = false,
    hapticsEnabled: Boolean = true,
) {
    val haptics = LocalHapticFeedback.current
    Button(
        onClick = {
            if (hapticsEnabled) haptics.performHapticFeedback(HapticFeedbackType.LongPress)
            onClick()
        },
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = MinTouchTarget),
        shape = RoundedCornerShape(12.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = if (danger) Onyx.colors.danger else Onyx.colors.accentFill,
            contentColor = if (danger) Color.White else Onyx.colors.onAccent,
        ),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 15.dp),
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(scaledIconSize(22.dp)))
            Spacer(Modifier.width(10.dp))
        }
        Text(
            text = text,
            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun SecondaryActionButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true,
    danger: Boolean = false,
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = MinTouchTarget),
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.5.dp, if (danger) Onyx.colors.danger else Onyx.colors.borderStrong),
        colors = ButtonDefaults.outlinedButtonColors(
            contentColor = if (danger) Onyx.colors.danger else Onyx.colors.text,
        ),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 15.dp),
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(scaledIconSize(20.dp)))
            Spacer(Modifier.width(10.dp))
        }
        Text(
            text = text,
            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun BpCategoryBadge(
    systolic: Int,
    diastolic: Int,
    compact: Boolean = false,
) {
    val meta = classifyBloodPressure(systolic, diastolic)
    CategoryPill(
        label = if (compact) meta.shortLabel else meta.label,
        contentDesc = "Blood pressure category: ${meta.label}",
        fillArgb = if (BpThemeExtras.isDark) meta.dark.fillArgb else meta.light.fillArgb,
        onArgb = if (BpThemeExtras.isDark) meta.dark.onArgb else meta.light.onArgb,
    )
}

@Composable
fun PulseCategoryBadge(pulse: Int, compact: Boolean = false) {
    val meta = classifyPulse(pulse)
    CategoryPill(
        label = if (compact) meta.shortLabel else meta.label,
        contentDesc = "Pulse category: ${meta.label}",
        fillArgb = if (BpThemeExtras.isDark) meta.dark.fillArgb else meta.light.fillArgb,
        onArgb = if (BpThemeExtras.isDark) meta.dark.onArgb else meta.light.onArgb,
    )
}

@Composable
fun PulsePressureBadge(systolic: Int, diastolic: Int) {
    val pp = pulsePressureOf(systolic, diastolic)
    val band = classifyPulsePressure(pp)
    if (band == PulsePressureBand.Normal) return
    val label = if (band == PulsePressureBand.Wide) "Wide PP" else "Narrow PP"
    // WCAG AA danger pill colours matching Grade 2 / Grade 3 clinical badges
    val fillArgb = if (BpThemeExtras.isDark) 0xFFFF7A7A else 0xFFC6370B
    val onArgb = if (BpThemeExtras.isDark) 0xFF2A0000 else 0xFFFFFFFF
    CategoryPill(
        label = label,
        contentDesc = "${band.label} pulse pressure: $pp mmHg",
        fillArgb = fillArgb,
        onArgb = onArgb,
    )
}

@Composable
fun CategoryPill(
    label: String,
    contentDesc: String,
    fillArgb: Long,
    onArgb: Long,
) {
    val fill = Color(fillArgb)
    val on = Color(onArgb)
    Row(
        modifier = Modifier
            .clip(CircleShape)
            .background(fill)
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .semantics { contentDescription = contentDesc },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(on),
        )
        Text(
            text = label,
            color = on,
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.sp,
            ),
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun BpCategoryLegend(counts: Map<BpCategoryId, Int>? = null) {
    val isDark = BpThemeExtras.isDark
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        for (id in BpCategoryId.entries) {
            val count = counts?.get(id)
            if (counts != null && (count == null || count == 0)) continue
            val meta = BP_CATEGORIES.getValue(id)
            val c = if (isDark) meta.dark else meta.light
            val text = if (count != null) "${meta.shortLabel} · $count" else meta.shortLabel
            CategoryPill(text, "${meta.label}${count?.let { ", $it readings" } ?: ""}", c.fillArgb, c.onArgb)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PulseCategoryLegend(counts: Map<PulseCategoryId, Int>) {
    val isDark = BpThemeExtras.isDark
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        for (id in PulseCategoryId.entries) {
            val count = counts[id] ?: 0
            if (count == 0) continue
            val meta = PULSE_CATEGORIES.getValue(id)
            val c = if (isDark) meta.dark else meta.light
            CategoryPill("${meta.label} · $count", "${meta.label}, $count readings", c.fillArgb, c.onArgb)
        }
    }
}

/** Scales icon size proportionally when Large text or OS font scaling is enabled. */
@Composable
fun scaledIconSize(base: Dp): Dp {
    val scale = LocalDensity.current.fontScale.coerceIn(1.0f, 1.45f)
    return base * scale
}

data class ChoiceItem<T>(
    val value: T,
    val label: String,
    val icon: ImageVector? = null,
    val trailingIcon: ImageVector? = null,
    val fillColor: Color? = null,
    val contentColor: Color? = null,
    val weight: Float = 1f,
)

@Composable
private fun <T> ChoiceTile(
    opt: ChoiceItem<T>,
    isSelected: Boolean,
    multiple: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val customFill = opt.fillColor
    val hasCustomFill = customFill != null
    val targetBg = when {
        customFill != null -> customFill
        isSelected -> Onyx.colors.accentDim
        else -> Onyx.colors.surfaceInset
    }
    val targetBorder = when {
        customFill != null && isSelected -> Onyx.colors.text
        customFill != null -> customFill
        isSelected -> Onyx.colors.accent
        else -> Onyx.colors.borderInput
    }
    val bgColor by animateColorAsState(
        targetValue = targetBg,
        animationSpec = tween(durationMillis = 150),
        label = "choiceBg",
    )
    val borderColor by animateColorAsState(
        targetValue = targetBorder,
        animationSpec = tween(durationMillis = 150),
        label = "choiceBorder",
    )
    val fgColor = when {
        hasCustomFill -> opt.contentColor ?: Color.White
        isSelected -> Onyx.colors.accentBright
        else -> Onyx.colors.text
    }
    val iconTint = when {
        hasCustomFill -> opt.contentColor ?: Color.White
        isSelected -> Onyx.colors.accentBright
        else -> Onyx.colors.textDim
    }
    val iconSize = scaledIconSize(18.dp)

    Surface(
        modifier = modifier
            .defaultMinSize(minHeight = MinTouchTarget)
            .clip(RoundedCornerShape(12.dp))
            .clickable(role = if (multiple) Role.Checkbox else Role.RadioButton, onClick = onClick)
            .semantics { this.selected = isSelected },
        shape = RoundedCornerShape(12.dp),
        color = bgColor,
        border = BorderStroke(
            width = if (isSelected) (if (hasCustomFill) 3.dp else 2.dp) else 1.dp,
            color = borderColor,
        ),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center,
        ) {
            val leading = when {
                hasCustomFill && isSelected -> Icons.Rounded.CheckCircle
                opt.icon != null -> opt.icon
                !hasCustomFill && opt.trailingIcon == null && isSelected -> Icons.Rounded.CheckCircle
                else -> null
            }
            if (leading != null) {
                Icon(
                    imageVector = leading,
                    contentDescription = null,
                    tint = iconTint,
                    modifier = Modifier.size(iconSize),
                )
                Spacer(Modifier.width(6.dp))
            }
            Text(
                text = opt.label,
                color = fgColor,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                textAlign = TextAlign.Center,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
            if (opt.trailingIcon != null) {
                Spacer(Modifier.width(6.dp))
                Icon(
                    imageVector = opt.trailingIcon,
                    contentDescription = null,
                    tint = iconTint,
                    modifier = Modifier.size(iconSize),
                )
            }
        }
    }
}

@Composable
fun <T> LargeChoiceGrid(
    options: List<ChoiceItem<T>>,
    selected: Set<T>,
    onSelect: (T) -> Unit,
    columns: Int = 2,
    multiple: Boolean = false,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        for (rowItems in options.chunked(columns)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (opt in rowItems) {
                    ChoiceTile(
                        opt = opt,
                        isSelected = opt.value in selected,
                        multiple = multiple,
                        onClick = { onSelect(opt.value) },
                        modifier = Modifier.weight(opt.weight),
                    )
                }
                repeat(columns - rowItems.size) {
                    Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

/**
 * Natural-width wrapping choice chips (>= 60dp tall) so longer labels like
 * "Chest discomfort" or "Grade 1 Hypertension" stay on one clean line even in Large text mode.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun <T> FlowChoiceGrid(
    options: List<ChoiceItem<T>>,
    selected: Set<T>,
    onSelect: (T) -> Unit,
    multiple: Boolean = false,
) {
    FlowRow(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        for (opt in options) {
            ChoiceTile(
                opt = opt,
                isSelected = opt.value in selected,
                multiple = multiple,
                onClick = { onSelect(opt.value) },
            )
        }
    }
}

/**
 * Square app icon rendered from the adaptive launcher icon layers, zoomed past the
 * adaptive safe-zone inset so the heart and ECG mark fill the rounded square cleanly.
 */
@Composable
fun AppBrandIcon(
    size: Dp = 34.dp,
    cornerRadius: Dp = 9.dp,
    modifier: Modifier = Modifier,
) {
    val iconShape = RoundedCornerShape(cornerRadius)
    val layerSize = size * 1.32f
    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .size(size)
            .clip(iconShape),
    ) {
        Image(
            painter = painterResource(R.drawable.ic_launcher_background),
            contentDescription = null,
            modifier = Modifier.requiredSize(layerSize),
        )
        Image(
            painter = painterResource(R.drawable.ic_launcher_foreground),
            contentDescription = null,
            modifier = Modifier.requiredSize(layerSize),
        )
    }
}

private val avatarCache = LruCache<String, ImageBitmap>(16)

/**
 * Account avatar that loads a remote profile photo (e.g. Google picture)
 * asynchronously with an in-memory cache and falls back cleanly to a Deep Teal
 * user-initial badge or an account icon when offline or unavailable.
 */
@Composable
fun AvatarImage(
    avatarUrl: String?,
    displayName: String?,
    email: String?,
    signedIn: Boolean = true,
    size: Dp = 40.dp,
    shape: Shape = CircleShape,
) {
    var bitmap by remember(avatarUrl) {
        mutableStateOf(avatarUrl?.let { avatarCache.get(it) })
    }
    LaunchedEffect(avatarUrl) {
        if (avatarUrl.isNullOrBlank() || bitmap != null) return@LaunchedEffect
        val loaded = withContext(Dispatchers.IO) {
            runCatching {
                val conn = URL(avatarUrl).openConnection().apply {
                    connectTimeout = 5_000
                    readTimeout = 5_000
                }
                conn.getInputStream().use { stream ->
                    BitmapFactory.decodeStream(stream)?.asImageBitmap()
                }
            }.getOrNull()
        }
        if (loaded != null) {
            avatarCache.put(avatarUrl, loaded)
            bitmap = loaded
        }
    }

    val initial = (displayName?.trim()?.firstOrNull() ?: email?.trim()?.firstOrNull())?.uppercaseChar()
    when {
        bitmap != null -> {
            Image(
                bitmap = bitmap!!,
                contentDescription = "Account picture",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(size)
                    .clip(shape)
                    .border(1.5.dp, Onyx.colors.accent, shape),
            )
        }
        signedIn && initial != null -> {
            Box(
                modifier = Modifier
                    .size(size)
                    .clip(shape)
                    .background(Onyx.colors.accentFill),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "$initial",
                    style = MaterialTheme.typography.bodyLarge.copy(
                        fontWeight = FontWeight.Bold,
                        fontSize = (size.value * 0.44f).sp,
                    ),
                    color = Onyx.colors.onAccent,
                )
            }
        }
        shape != CircleShape -> {
            Box(
                modifier = Modifier
                    .size(size)
                    .clip(shape)
                    .border(1.dp, Onyx.colors.borderStrong, shape),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Outlined.Person,
                    contentDescription = "Account",
                    tint = if (signedIn) Onyx.colors.accentBright else Onyx.colors.text,
                    modifier = Modifier.size(size * 0.55f),
                )
            }
        }
        else -> {
            Icon(
                imageVector = Icons.Rounded.AccountCircle,
                contentDescription = "Account",
                tint = if (signedIn) Onyx.colors.accentBright else Onyx.colors.text,
                modifier = Modifier.size(size),
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class, androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable
fun ReadingCard(
    measurement: Measurement,
    onEdit: () -> Unit,
    onDuplicate: () -> Unit,
    onDelete: () -> Unit,
    selectable: Boolean = false,
    selected: Boolean = false,
    onToggleSelect: () -> Unit = {},
    onLongPress: () -> Unit = {},
) {
    val visibleSymptoms = remember(measurement.symptoms) {
        measurement.symptoms.filter { it != Symptom.None }
    }
    val medicineSummary = remember(measurement.medicineDose, measurement.medicineName) {
        if (!measurement.medicineDose.wasTaken) {
            "No medicine"
        } else {
            val base = "${measurement.medicineDose.label} dose"
            val name = measurement.medicineName.trim()
            if (name.isNotEmpty()) "$base · $name" else base
        }
    }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .combinedClickable(
                onClick = { if (selectable) onToggleSelect() },
                onLongClick = onLongPress,
            )
            .semantics { if (selectable) this.selected = selected },
        shape = RoundedCornerShape(16.dp),
        color = if (selected) Onyx.colors.accentDim else Onyx.colors.surface,
        border = BorderStroke(
            width = if (selected) 2.dp else 1.dp,
            color = if (selected) Onyx.colors.accent else Onyx.colors.border,
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = if (selectable) 16.dp else 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    if (selectable) {
                        Icon(
                            imageVector = if (selected) Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked,
                            contentDescription = if (selected) "Selected" else "Not selected",
                            tint = if (selected) Onyx.colors.accentBright else Onyx.colors.textDim,
                            modifier = Modifier.size(24.dp),
                        )
                    }
                    // Documented exception: worded date on reading cards
                    Text(
                        text = DateFormatting.formatCardDayLabel(measurement.datetimeMs),
                        style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                        color = Onyx.colors.text,
                    )
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        Icons.Rounded.Schedule,
                        contentDescription = null,
                        tint = Onyx.colors.textDim,
                        modifier = Modifier.size(scaledIconSize(16.dp)),
                    )
                    Text(
                        text = DateFormatting.formatTime24(measurement.datetimeMs),
                        style = MaterialTheme.typography.bodyMedium.copy(fontFeatureSettings = "tnum"),
                        color = Onyx.colors.textDim,
                    )
                }
            }

            val pp = pulsePressureOf(measurement.systolic, measurement.diastolic)
            val ppBand = classifyPulsePressure(pp)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        text = DateFormatting.formatBp(measurement.systolic, measurement.diastolic),
                        style = MaterialTheme.typography.headlineMedium.copy(
                            fontWeight = FontWeight.Bold,
                            fontFeatureSettings = "tnum",
                        ),
                        color = Onyx.colors.text,
                    )
                    Text(
                        text = "mmHg · PP $pp",
                        style = MaterialTheme.typography.bodyMedium.copy(
                            fontWeight = if (ppBand != PulsePressureBand.Normal) FontWeight.SemiBold else FontWeight.Normal,
                            fontFeatureSettings = "tnum",
                        ),
                        color = if (ppBand != PulsePressureBand.Normal) Onyx.colors.danger else Onyx.colors.textDim,
                    )
                }
                Column(horizontalAlignment = Alignment.End) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Icon(
                            Icons.Rounded.Favorite,
                            contentDescription = null,
                            tint = BpThemeExtras.series.pulse,
                            modifier = Modifier.size(scaledIconSize(20.dp)),
                        )
                        Text(
                            text = "${measurement.pulse}",
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontWeight = FontWeight.Bold,
                                fontFeatureSettings = "tnum",
                            ),
                            color = Onyx.colors.text,
                        )
                    }
                    Text(
                        text = "bpm",
                        style = MaterialTheme.typography.bodyMedium,
                        color = Onyx.colors.textDim,
                    )
                }
            }

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                BpCategoryBadge(measurement.systolic, measurement.diastolic)
                // Show pulse and pulse-pressure badges only when outside normal range (ui.md:177)
                if (classifyPulse(measurement.pulse).id != PulseCategoryId.Normal) {
                    PulseCategoryBadge(measurement.pulse)
                }
                if (ppBand != PulsePressureBand.Normal) {
                    PulsePressureBadge(measurement.systolic, measurement.diastolic)
                }
            }

            Row(
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = measurement.armUsed.label,
                    style = MaterialTheme.typography.bodyMedium,
                    color = Onyx.colors.textDim,
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        Icons.Rounded.Medication,
                        contentDescription = null,
                        tint = Onyx.colors.textDim,
                        modifier = Modifier.size(scaledIconSize(16.dp)),
                    )
                    Text(
                        text = medicineSummary,
                        style = MaterialTheme.typography.bodyMedium,
                        color = Onyx.colors.textDim,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            if (visibleSymptoms.isNotEmpty()) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    for (s in visibleSymptoms) {
                        Text(
                            text = s.label,
                            style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                            color = Onyx.colors.text,
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(Onyx.colors.surfaceHover)
                                .border(1.dp, Onyx.colors.borderStrong, CircleShape)
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        )
                    }
                }
            }

            if (measurement.notes.isNotBlank()) {
                Text(
                    text = measurement.notes.trim(),
                    style = MaterialTheme.typography.bodyMedium.copy(fontStyle = FontStyle.Italic),
                    color = Onyx.colors.textDim,
                )
            }

            if (!selectable) {
                HorizontalDivider(color = Onyx.colors.border)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                ) {
                    TextButton(
                        onClick = onEdit,
                        modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Icon(
                            Icons.Rounded.Edit,
                            contentDescription = null,
                            tint = Onyx.colors.accentBright,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            "Edit",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = Onyx.colors.accentBright,
                        )
                    }
                    TextButton(
                        onClick = onDuplicate,
                        modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Icon(
                            Icons.Rounded.ContentCopy,
                            contentDescription = null,
                            tint = Onyx.colors.text,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            "Copy",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = Onyx.colors.text,
                        )
                    }
                    TextButton(
                        onClick = onDelete,
                        modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Icon(
                            Icons.Rounded.DeleteOutline,
                            contentDescription = null,
                            tint = Onyx.colors.danger,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            "Delete",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = Onyx.colors.danger,
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun AppConfirmDialog(
    title: String,
    message: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    destructive: Boolean = false,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Onyx.colors.popover,
        titleContentColor = Onyx.colors.text,
        textContentColor = Onyx.colors.textDim,
        shape = RoundedCornerShape(16.dp),
        title = { Text(title, style = MaterialTheme.typography.titleLarge) },
        text = { Text(message, style = MaterialTheme.typography.bodyLarge) },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
            ) {
                Text(
                    "Cancel",
                    style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium),
                    color = Onyx.colors.textDim,
                )
            }
        },
        confirmButton = {
            Button(
                onClick = onConfirm,
                modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (destructive) Onyx.colors.danger else Onyx.colors.accentFill,
                    contentColor = if (destructive) Color.White else Onyx.colors.onAccent,
                ),
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
            ) {
                Text(
                    confirmLabel,
                    style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                )
            }
        },
    )
}

/**
 * Wide, properly centered 24-hour time picker modal matching DatePickerDialog width.
 * Overrides Onyx's 86.4sp `displayLarge` to 44sp inside the picker so hour/minute
 * digits sit dead-center inside Material 3's fixed-height time boxes without clipping.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OnyxTimePickerDialog(
    title: String,
    initialHour: Int,
    initialMinute: Int,
    confirmLabel: String = "OK",
    onConfirm: (hour: Int, minute: Int) -> Unit,
    onDismiss: () -> Unit,
) {
    val state = rememberTimePickerState(
        initialHour = initialHour,
        initialMinute = initialMinute,
        is24Hour = true,
    )
    var useKeyboardInput by remember { mutableStateOf(false) }

    val pickerColors = TimePickerDefaults.colors(
        clockDialColor = Onyx.colors.surfaceInset,
        selectorColor = Onyx.colors.accentFill,
        containerColor = Onyx.colors.popover,
        clockDialSelectedContentColor = Onyx.colors.onAccent,
        clockDialUnselectedContentColor = Onyx.colors.text,
        timeSelectorSelectedContainerColor = Onyx.colors.accentDim,
        timeSelectorUnselectedContainerColor = Onyx.colors.surfaceInset,
        timeSelectorSelectedContentColor = Onyx.colors.accentBright,
        timeSelectorUnselectedContentColor = Onyx.colors.text,
    )

    val baseTypography = MaterialTheme.typography
    val pickerTypography = remember(baseTypography) {
        baseTypography.copy(
            displayLarge = baseTypography.displayLarge.copy(
                fontSize = 44.sp,
                lineHeight = 52.sp,
                letterSpacing = 0.sp,
            ),
        )
    }
    val currentDensity = LocalDensity.current
    val safePickerDensity = remember(currentDensity) {
        Density(
            density = currentDensity.density,
            fontScale = currentDensity.fontScale.coerceAtMost(1.15f),
        )
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .widthIn(max = 360.dp),
            shape = RoundedCornerShape(24.dp),
            color = Onyx.colors.popover,
            border = BorderStroke(1.dp, Onyx.colors.border),
        ) {
            Column(
                modifier = Modifier.padding(horizontal = 24.dp, vertical = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(
                        Icons.Rounded.Schedule,
                        contentDescription = null,
                        tint = Onyx.colors.accentBright,
                        modifier = Modifier.size(24.dp),
                    )
                    Text(
                        text = title,
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.SemiBold),
                        color = Onyx.colors.text,
                    )
                }

                CompositionLocalProvider(LocalDensity provides safePickerDensity) {
                    MaterialTheme(
                        colorScheme = MaterialTheme.colorScheme,
                        typography = pickerTypography,
                        shapes = MaterialTheme.shapes,
                    ) {
                        if (useKeyboardInput) {
                            TimeInput(state = state, colors = pickerColors)
                        } else {
                            TimePicker(state = state, colors = pickerColors)
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    TextButton(
                        onClick = { useKeyboardInput = !useKeyboardInput },
                        modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                    ) {
                        Icon(
                            imageVector = if (useKeyboardInput) Icons.Rounded.Schedule else Icons.Rounded.Keyboard,
                            contentDescription = null,
                            tint = Onyx.colors.accentBright,
                            modifier = Modifier.size(20.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (useKeyboardInput) "Dial" else "Keyboard",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = Onyx.colors.accentBright,
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        TextButton(
                            onClick = onDismiss,
                            modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                        ) {
                            Text("Cancel", style = MaterialTheme.typography.bodyLarge, color = Onyx.colors.textDim)
                        }
                        TextButton(
                            onClick = { onConfirm(state.hour, state.minute) },
                            modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                        ) {
                            Text(
                                confirmLabel,
                                style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                color = Onyx.colors.accentBright,
                            )
                        }
                    }
                }
            }
        }
    }
}

/** Saturday-first month grid with generous touch cells and high-contrast badges. */
@Composable
fun SaturdayCalendarGrid(
    yearMonth: YearMonth,
    countForDay: (LocalDate) -> Int,
    categoryForDay: (LocalDate) -> BpCategoryMeta?,
    selectedDate: LocalDate,
    onSelectDate: (LocalDate) -> Unit,
) {
    val isDark = BpThemeExtras.isDark
    val today = LocalDate.now()
    val weekdays = listOf("Sa", "Su", "Mo", "Tu", "We", "Th", "Fr")

    val firstOfMonth = yearMonth.atDay(1)
    val lastOfMonth = yearMonth.atEndOfMonth()
    val gridStart = startOfSaturdayWeek(firstOfMonth)
    val gridEnd = startOfSaturdayWeek(lastOfMonth).plusDays(6)

    val days = remember(yearMonth) {
        val out = mutableListOf<LocalDate>()
        var cursor = gridStart
        while (!cursor.isAfter(gridEnd)) {
            out.add(cursor)
            cursor = cursor.plusDays(1)
        }
        out
    }

    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(modifier = Modifier.fillMaxWidth()) {
            for (w in weekdays) {
                Text(
                    text = w,
                    modifier = Modifier.weight(1f),
                    textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = Onyx.colors.textDim,
                )
            }
        }

        for (week in days.chunked(7)) {
            Row(modifier = Modifier.fillMaxWidth()) {
                for (day in week) {
                    val inMonth = YearMonth.from(day) == yearMonth
                    val count = if (inMonth) countForDay(day) else 0
                    val category = if (count > 0) categoryForDay(day) else null
                    val isSelected = inMonth && day == selectedDate
                    val isToday = day == today
                    val catColors = category?.let { if (isDark) it.dark else it.light }

                    val bgColor = when {
                        catColors != null -> Color(catColors.fillArgb)
                        else -> Color.Transparent
                    }
                    val fgColor = when {
                        !inMonth -> Onyx.colors.textFaint.copy(alpha = 0.45f)
                        catColors != null -> Color(catColors.onArgb)
                        else -> Onyx.colors.text
                    }

                    val description = buildString {
                        append(DateFormatting.formatWordedDate(day))
                        if (count > 0) {
                            append(", $count reading${if (count == 1) "" else "s"}")
                            category?.let { append(", ${it.label}") }
                        } else {
                            append(", no readings")
                        }
                    }

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .defaultMinSize(minHeight = MinTouchTarget)
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(enabled = inMonth) { onSelectDate(day) }
                            .semantics(mergeDescendants = true) {
                                contentDescription = description
                                selected = isSelected
                            }
                            .padding(vertical = 2.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(46.dp)
                                .then(
                                    when {
                                        isSelected -> Modifier.border(2.5.dp, Onyx.colors.accentBright, CircleShape)
                                        isToday && catColors == null -> Modifier.border(2.dp, Onyx.colors.accent, CircleShape)
                                        else -> Modifier
                                    },
                                )
                                .padding(3.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(CircleShape)
                                    .background(bgColor),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = "${day.dayOfMonth}",
                                    color = fgColor,
                                    style = MaterialTheme.typography.bodyMedium.copy(
                                        fontWeight = if (count > 0 || isToday || isSelected) FontWeight.Bold else FontWeight.Normal,
                                        fontFeatureSettings = "tnum",
                                    ),
                                )
                            }
                        }
                        if (count > 1) {
                            Text(
                                text = "${count}x",
                                style = MaterialTheme.typography.labelMedium.copy(
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFeatureSettings = "tnum",
                                    letterSpacing = 0.sp,
                                ),
                                color = if (isSelected) Onyx.colors.accentBright else Onyx.colors.textDim,
                            )
                        } else {
                            Spacer(Modifier.height(15.dp))
                        }
                    }
                }
            }
        }
    }
}

data class ChartSeriesSpec(
    val label: String,
    val color: Color,
    val values: List<Int>,
)

/**
 * Native Compose Canvas line chart fixing AUDIT U4 & U5:
 * - True calendar-proportional X axis (missing days create proportional spacing).
 * - Single nearest-point tap & horizontal drag scrubbing (zero overlapping Pressables).
 */
@Composable
fun BpTrendCanvasChart(
    dates: List<LocalDate>,
    series: List<ChartSeriesSpec>,
    selectedIndex: Int?,
    onSelectIndex: (Int) -> Unit,
    unit: String,
    referenceValues: List<Int> = emptyList(),
    modifier: Modifier = Modifier,
) {
    val gridColor = Onyx.colors.chartGrid
    val accentColor = Onyx.colors.accentBright
    val surfaceColor = Onyx.colors.surface
    val refLineColor = Onyx.colors.textDim.copy(alpha = 0.40f)
    val dashEffect = remember { PathEffect.dashPathEffect(floatArrayOf(10f, 10f), 0f) }

    val allValues = remember(series) { series.flatMap { it.values } }
    if (dates.isEmpty() || allValues.isEmpty()) return

    val minVal = (floor((allValues.min().toDouble() - 8.0) / 10.0) * 10.0).toInt().coerceAtLeast(0)
    val maxVal = (ceil((allValues.max().toDouble() + 8.0) / 10.0) * 10.0).toInt().coerceAtLeast(minVal + 20)
    val midVal = (minVal + maxVal) / 2

    val firstDay = dates.first()
    val totalDays = ChronoUnit.DAYS.between(firstDay, dates.last()).coerceAtLeast(1L).toFloat()

    var canvasWidthPx by remember { mutableFloatStateOf(1f) }
    val leftPadRatio = 0.04f
    val rightPadRatio = 0.04f

    fun xFractionFor(i: Int): Float {
        if (dates.size == 1) return 0.5f
        val elapsed = ChronoUnit.DAYS.between(firstDay, dates[i]).toFloat()
        return leftPadRatio + (1f - leftPadRatio - rightPadRatio) * (elapsed / totalDays)
    }

    fun nearestIndexForX(xPx: Float): Int {
        val w = canvasWidthPx.coerceAtLeast(1f)
        var bestIdx = 0
        var bestDist = Float.MAX_VALUE
        for (i in dates.indices) {
            val px = xFractionFor(i) * w
            val d = abs(px - xPx)
            if (d < bestDist) {
                bestDist = d
                bestIdx = i
            }
        }
        return bestIdx
    }

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(
                modifier = Modifier
                    .width(42.dp)
                    .height(210.dp),
                verticalArrangement = Arrangement.SpaceBetween,
                horizontalAlignment = Alignment.End,
            ) {
                for (tick in listOf(maxVal, midVal, minVal)) {
                    Text(
                        text = "$tick",
                        style = MaterialTheme.typography.labelMedium.copy(
                            fontFeatureSettings = "tnum",
                            letterSpacing = 0.sp,
                        ),
                        color = Onyx.colors.textDim,
                    )
                }
            }
            Spacer(Modifier.width(8.dp))
            Canvas(
                modifier = Modifier
                    .weight(1f)
                    .height(210.dp)
                    .onSizeChanged { canvasWidthPx = it.width.toFloat() }
                    .pointerInput(dates) {
                        detectTapGestures { offset ->
                            onSelectIndex(nearestIndexForX(offset.x))
                        }
                    }
                    .pointerInput(dates) {
                        detectHorizontalDragGestures { change, _ ->
                            onSelectIndex(nearestIndexForX(change.position.x))
                        }
                    },
            ) {
                val w = size.width
                val h = size.height
                val topPad = 14f
                val bottomPad = 14f
                val plotH = (h - topPad - bottomPad).coerceAtLeast(1f)

                fun yFor(v: Int): Float =
                    topPad + plotH * (1f - (v - minVal).toFloat() / (maxVal - minVal).toFloat())

                // Horizontal gridlines
                for (tick in listOf(maxVal, midVal, minVal)) {
                    val y = yFor(tick)
                    drawLine(gridColor, Offset(0f, y), Offset(w, y), strokeWidth = 2f)
                }

                // Subtle dashed clinical reference lines when in range
                for (ref in referenceValues) {
                    if (ref in (minVal + 2)..(maxVal - 2)) {
                        val y = yFor(ref)
                        drawLine(
                            color = refLineColor,
                            start = Offset(0f, y),
                            end = Offset(w, y),
                            strokeWidth = 2f,
                            pathEffect = dashEffect,
                        )
                    }
                }

                // Selected vertical guide line
                if (selectedIndex != null && selectedIndex in dates.indices) {
                    val sx = xFractionFor(selectedIndex) * w
                    drawLine(accentColor.copy(alpha = 0.55f), Offset(sx, topPad), Offset(sx, h - bottomPad), strokeWidth = 3f)
                }

                // Series area fills, lines, and dots
                for (s in series) {
                    if (s.values.size > 1) {
                        val linePath = Path()
                        val fillPath = Path()
                        var firstX = 0f
                        var lastX = 0f
                        s.values.forEachIndexed { i, v ->
                            val pt = Offset(xFractionFor(i) * w, yFor(v))
                            if (i == 0) {
                                firstX = pt.x
                                linePath.moveTo(pt.x, pt.y)
                                fillPath.moveTo(pt.x, pt.y)
                            } else {
                                linePath.lineTo(pt.x, pt.y)
                                fillPath.lineTo(pt.x, pt.y)
                            }
                            lastX = pt.x
                        }
                        fillPath.lineTo(lastX, h - bottomPad)
                        fillPath.lineTo(firstX, h - bottomPad)
                        fillPath.close()
                        drawPath(
                            path = fillPath,
                            brush = Brush.verticalGradient(
                                colors = listOf(s.color.copy(alpha = 0.16f), Color.Transparent),
                                startY = topPad,
                                endY = h - bottomPad,
                            ),
                        )
                        drawPath(
                            path = linePath,
                            color = s.color,
                            style = Stroke(width = 6f, cap = StrokeCap.Round, join = StrokeJoin.Round),
                        )
                    }
                    s.values.forEachIndexed { i, v ->
                        val center = Offset(xFractionFor(i) * w, yFor(v))
                        val isSel = i == selectedIndex
                        val radius = if (isSel) 11f else 6f
                        drawCircle(surfaceColor, radius = radius + 3f, center = center)
                        drawCircle(s.color, radius = radius, center = center)
                    }
                }
            }
        }

        // Legend row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            for (s in series) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.padding(horizontal = 8.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(width = 16.dp, height = 5.dp)
                            .clip(CircleShape)
                            .background(s.color),
                    )
                    Text(s.label, style = MaterialTheme.typography.bodyMedium, color = Onyx.colors.text)
                }
            }
            Text("($unit)", style = MaterialTheme.typography.bodyMedium, color = Onyx.colors.textDim)
        }

        if (dates.size > 1) {
            Text(
                text = "Tap or slide on the chart to inspect any point",
                style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                color = Onyx.colors.textDim,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
