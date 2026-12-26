package com.bptracker.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddCircle
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.MonitorHeart
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.NotificationsOff
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bptracker.app.data.remote.CLOUD_SYNC_AVAILABLE
import com.bptracker.app.data.local.AppPreferences
import com.bptracker.app.domain.DateFormatting
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.PulseCategoryId
import com.bptracker.app.domain.PulsePressureBand
import com.bptracker.app.domain.classifyBloodPressure
import com.bptracker.app.domain.classifyPulse
import com.bptracker.app.domain.classifyPulsePressure
import com.bptracker.app.domain.computeStreaks
import com.bptracker.app.domain.localDateOf
import com.bptracker.app.domain.pulsePressureOf
import com.bptracker.app.ui.components.BpCategoryBadge
import com.bptracker.app.ui.components.OnyxCard
import com.bptracker.app.ui.components.PrimaryActionButton
import com.bptracker.app.ui.components.PulseCategoryBadge
import com.bptracker.app.ui.components.PulsePressureBadge
import com.bptracker.app.ui.components.scaledIconSize
import com.bptracker.app.ui.theme.BpThemeExtras
import com.bptracker.app.ui.theme.MinTouchTarget
import com.bptracker.app.ui.theme.Onyx
import java.time.LocalDate
import java.time.LocalTime

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HomeScreen(
    measurements: List<Measurement>,
    preferences: AppPreferences,
    signedIn: Boolean,
    onAddReading: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    val isDark = BpThemeExtras.isDark
    val today = LocalDate.now()
    val greeting = remember {
        when (LocalTime.now().hour) {
            in 5..11 -> "Good morning"
            in 12..16 -> "Good afternoon"
            else -> "Good evening"
        }
    }
    val todayReadings = remember(measurements, today) {
        measurements.filter { localDateOf(it.datetimeMs) == today }
    }
    val latestToday = todayReadings.firstOrNull()
    val latestOverall = measurements.firstOrNull()
    val streaks = remember(measurements, today) {
        val days = measurements.map { localDateOf(it.datetimeMs) }.toSet()
        computeStreaks(days, today)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // Warm greeting & date header
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = greeting,
                style = MaterialTheme.typography.titleLarge.copy(
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Bold,
                ),
                color = Onyx.colors.text,
            )
            Text(
                text = DateFormatting.formatWordedDate(today),
                style = MaterialTheme.typography.bodyLarge,
                color = Onyx.colors.textDim,
            )
        }

        // Hero reading card (category-tinted) or welcoming empty state
        if (latestToday != null) {
            val bpCategory = remember(latestToday.systolic, latestToday.diastolic) {
                classifyBloodPressure(latestToday.systolic, latestToday.diastolic)
            }
            val categoryAccent = Color(if (isDark) bpCategory.dark.fillArgb else bpCategory.light.fillArgb)

            OnyxCard(
                accentColor = categoryAccent,
                contentPadding = PaddingValues(20.dp),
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
                        Icon(
                            Icons.Rounded.CheckCircle,
                            contentDescription = null,
                            tint = Onyx.colors.success,
                            modifier = Modifier.size(scaledIconSize(22.dp)),
                        )
                        Text(
                            text = "Recorded today",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = Onyx.colors.text,
                        )
                    }
                    if (todayReadings.size > 1) {
                        Text(
                            text = "${todayReadings.size} today",
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontWeight = FontWeight.SemiBold,
                                fontFeatureSettings = "tnum",
                                letterSpacing = 0.sp,
                            ),
                            color = Onyx.colors.textDim,
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(Onyx.colors.surfaceHover)
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        )
                    }
                }

                Spacer(Modifier.height(14.dp))

                Row(
                    verticalAlignment = Alignment.Bottom,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(
                        text = DateFormatting.formatBp(latestToday.systolic, latestToday.diastolic),
                        style = MaterialTheme.typography.displayMedium.copy(
                            fontSize = 54.sp,
                            fontWeight = FontWeight.Bold,
                            fontFeatureSettings = "tnum",
                        ),
                        color = Onyx.colors.text,
                    )
                    Text(
                        text = "mmHg",
                        style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium),
                        color = Onyx.colors.textDim,
                        modifier = Modifier.padding(bottom = 8.dp),
                    )
                }

                Spacer(Modifier.height(12.dp))

                val latestPp = pulsePressureOf(latestToday.systolic, latestToday.diastolic)
                val latestPpBand = classifyPulsePressure(latestPp)

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    BpCategoryBadge(latestToday.systolic, latestToday.diastolic)
                    if (classifyPulse(latestToday.pulse).id != PulseCategoryId.Normal) {
                        PulseCategoryBadge(latestToday.pulse)
                    }
                    if (latestPpBand != PulsePressureBand.Normal) {
                        PulsePressureBadge(latestToday.systolic, latestToday.diastolic)
                    }
                }

                Spacer(Modifier.height(16.dp))
                HorizontalDivider(color = Onyx.colors.border)
                Spacer(Modifier.height(14.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            Icons.Rounded.Favorite,
                            contentDescription = null,
                            tint = BpThemeExtras.series.pulse,
                            modifier = Modifier.size(scaledIconSize(20.dp)),
                        )
                        Column {
                            Text(
                                text = "Pulse",
                                style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                                color = Onyx.colors.textDim,
                            )
                            Text(
                                text = "${latestToday.pulse} bpm",
                                style = MaterialTheme.typography.bodyLarge.copy(
                                    fontWeight = FontWeight.SemiBold,
                                    fontFeatureSettings = "tnum",
                                ),
                                color = Onyx.colors.text,
                            )
                        }
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "Pulse pressure",
                            style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                            color = Onyx.colors.textDim,
                        )
                        Text(
                            text = "$latestPp mmHg",
                            style = MaterialTheme.typography.bodyLarge.copy(
                                fontWeight = FontWeight.SemiBold,
                                fontFeatureSettings = "tnum",
                            ),
                            color = if (latestPpBand != PulsePressureBand.Normal) {
                                Onyx.colors.danger
                            } else {
                                Onyx.colors.text
                            },
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            Icons.Rounded.Schedule,
                            contentDescription = null,
                            tint = Onyx.colors.textDim,
                            modifier = Modifier.size(scaledIconSize(20.dp)),
                        )
                        Column(horizontalAlignment = Alignment.End) {
                            Text(
                                text = "Time",
                                style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                                color = Onyx.colors.textDim,
                            )
                            Text(
                                text = DateFormatting.formatTime24(latestToday.datetimeMs),
                                style = MaterialTheme.typography.bodyLarge.copy(
                                    fontWeight = FontWeight.SemiBold,
                                    fontFeatureSettings = "tnum",
                                ),
                                color = Onyx.colors.text,
                            )
                        }
                    }
                }
            }
        } else {
            OnyxCard(contentPadding = PaddingValues(20.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(52.dp)
                            .clip(CircleShape)
                            .background(Onyx.colors.accentDim),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.Rounded.MonitorHeart,
                            contentDescription = null,
                            tint = Onyx.colors.accentBright,
                            modifier = Modifier.size(28.dp),
                        )
                    }
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "No reading today yet",
                            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                            color = Onyx.colors.text,
                        )
                        Text(
                            text = "Tap Add Reading below whenever you're ready.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Onyx.colors.textDim,
                        )
                    }
                }

                if (latestOverall != null) {
                    val lastCat = remember(latestOverall.systolic, latestOverall.diastolic) {
                        classifyBloodPressure(latestOverall.systolic, latestOverall.diastolic)
                    }
                    val lastDotColor = Color(if (isDark) lastCat.dark.fillArgb else lastCat.light.fillArgb)
                    Spacer(Modifier.height(14.dp))
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        color = Onyx.colors.surfaceInset,
                        border = BorderStroke(1.dp, Onyx.colors.border),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.weight(1f),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(10.dp)
                                        .clip(CircleShape)
                                        .background(lastDotColor),
                                )
                                Text(
                                    text = "Last: ${DateFormatting.formatCardDayLabel(latestOverall.datetimeMs)}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Onyx.colors.textDim,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = "${DateFormatting.formatBp(latestOverall.systolic, latestOverall.diastolic)} mmHg",
                                style = MaterialTheme.typography.bodyMedium.copy(
                                    fontWeight = FontWeight.Bold,
                                    fontFeatureSettings = "tnum",
                                ),
                                color = Onyx.colors.text,
                            )
                        }
                    }
                }
            }
        }

        // Primary CTA
        PrimaryActionButton(
            text = "Add Reading",
            icon = Icons.Rounded.AddCircle,
            onClick = onAddReading,
            hapticsEnabled = preferences.hapticsEnabled,
            modifier = Modifier.defaultMinSize(minHeight = 64.dp),
        )

        // Two-column Reminder & Streak status tiles
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Min),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Daily Reminder tile (tappable to open Settings)
            Surface(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .defaultMinSize(minHeight = MinTouchTarget)
                    .clip(RoundedCornerShape(16.dp))
                    .clickable(onClick = onOpenSettings),
                shape = RoundedCornerShape(16.dp),
                color = Onyx.colors.surface,
                border = BorderStroke(1.dp, Onyx.colors.border),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(if (preferences.reminderEnabled) Onyx.colors.successDim else Onyx.colors.surfaceHover),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = if (preferences.reminderEnabled) Icons.Rounded.NotificationsActive else Icons.Rounded.NotificationsOff,
                            contentDescription = null,
                            tint = if (preferences.reminderEnabled) Onyx.colors.success else Onyx.colors.textDim,
                            modifier = Modifier.size(scaledIconSize(22.dp)),
                        )
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "Reminder",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Onyx.colors.textDim,
                        )
                        Text(
                            text = if (preferences.reminderEnabled) {
                                DateFormatting.formatClock24(preferences.reminderHour, preferences.reminderMinute)
                            } else {
                                "Off"
                            },
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontWeight = FontWeight.Bold,
                                fontFeatureSettings = "tnum",
                            ),
                            color = Onyx.colors.text,
                        )
                        Text(
                            text = if (preferences.reminderEnabled) "Daily · Tap to edit" else "Tap to set",
                            style = MaterialTheme.typography.labelMedium.copy(letterSpacing = 0.sp),
                            color = Onyx.colors.accentBright,
                        )
                    }
                }
            }

            // Streak tile
            Surface(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .defaultMinSize(minHeight = MinTouchTarget),
                shape = RoundedCornerShape(16.dp),
                color = Onyx.colors.surface,
                border = BorderStroke(1.dp, Onyx.colors.border),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(
                                if (streaks.current > 0) {
                                    BpThemeExtras.series.pulse.copy(alpha = 0.16f)
                                } else {
                                    Onyx.colors.surfaceHover
                                },
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.Rounded.LocalFireDepartment,
                            contentDescription = null,
                            tint = if (streaks.current > 0) BpThemeExtras.series.pulse else Onyx.colors.textDim,
                            modifier = Modifier.size(scaledIconSize(22.dp)),
                        )
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "Streak",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Onyx.colors.textDim,
                        )
                        Text(
                            text = if (streaks.current > 0) {
                                "${streaks.current} day${if (streaks.current == 1) "" else "s"}"
                            } else {
                                "0 days"
                            },
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontWeight = FontWeight.Bold,
                                fontFeatureSettings = "tnum",
                            ),
                            color = Onyx.colors.text,
                        )
                        Text(
                            text = if (streaks.longest > 1) {
                                "Best: ${streaks.longest} days"
                            } else {
                                "Log daily to build"
                            },
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontFeatureSettings = "tnum",
                                letterSpacing = 0.sp,
                            ),
                            color = Onyx.colors.textDim,
                        )
                    }
                }
            }
        }

        // Quiet offline backup banner below primary content
        if (!signedIn) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = MinTouchTarget)
                    .clip(RoundedCornerShape(16.dp))
                    .clickable(onClick = onOpenSettings),
                shape = RoundedCornerShape(16.dp),
                color = Onyx.colors.surface,
                border = BorderStroke(1.dp, Onyx.colors.border),
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(Onyx.colors.accentDim),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            Icons.Rounded.CloudOff,
                            contentDescription = null,
                            tint = Onyx.colors.accentBright,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Saved on this phone only",
                            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                            color = Onyx.colors.text,
                        )
                        Text(
                            text = if (CLOUD_SYNC_AVAILABLE) {
                                "Tap to sign in for cloud backup and family sharing."
                            } else {
                                "Tap to save a backup file from Settings."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = Onyx.colors.textDim,
                        )
                    }
                    Icon(Icons.Rounded.ChevronRight, contentDescription = null, tint = Onyx.colors.textDim)
                }
            }
        }
    }
}
