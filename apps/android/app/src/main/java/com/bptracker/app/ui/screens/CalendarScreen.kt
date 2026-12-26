package com.bptracker.app.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Today
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bptracker.app.data.remote.CLOUD_SYNC_AVAILABLE
import com.bptracker.app.domain.BpCategoryMeta
import com.bptracker.app.domain.DateFormatting
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.classifyMeasurement
import com.bptracker.app.domain.localDateOf
import com.bptracker.app.ui.components.AppConfirmDialog
import com.bptracker.app.ui.components.OnyxCard
import com.bptracker.app.ui.components.ReadingCard
import com.bptracker.app.ui.components.SaturdayCalendarGrid
import com.bptracker.app.ui.components.scaledIconSize
import com.bptracker.app.ui.theme.MinTouchTarget
import com.bptracker.app.ui.theme.Onyx
import java.time.LocalDate
import java.time.YearMonth

@Composable
fun CalendarScreen(
    measurements: List<Measurement>,
    onEdit: (String) -> Unit,
    onDuplicate: (Measurement) -> Unit,
    onDelete: (String) -> Unit,
) {
    val today = LocalDate.now()
    val currentMonth = YearMonth.from(today)
    var yearMonth by remember { mutableStateOf(currentMonth) }
    var selectedDate by remember { mutableStateOf(today) }
    var pendingDeleteId by remember { mutableStateOf<String?>(null) }

    val byDay = remember(measurements) {
        measurements.groupBy { localDateOf(it.datetimeMs) }
    }
    val worstByDay: Map<LocalDate, BpCategoryMeta> = remember(byDay) {
        byDay.mapValues { (_, list) ->
            list.map { classifyMeasurement(it) }.maxBy { it.order }
        }
    }
    val monthStats = remember(byDay, yearMonth) {
        val entries = byDay.filterKeys { YearMonth.from(it) == yearMonth }
        entries.size to entries.values.sumOf { it.size }
    }
    val selectedReadings = byDay[selectedDate].orEmpty()
    val isAwayFromToday = yearMonth != currentMonth || selectedDate != today

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        OnyxCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(
                    onClick = { yearMonth = yearMonth.minusMonths(1) },
                    modifier = Modifier.defaultMinSize(minWidth = MinTouchTarget, minHeight = MinTouchTarget),
                ) {
                    Icon(
                        Icons.Rounded.ChevronLeft,
                        contentDescription = "Previous month",
                        tint = Onyx.colors.text,
                        modifier = Modifier.size(scaledIconSize(26.dp)),
                    )
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = DateFormatting.formatMonthYear(yearMonth.atDay(1)),
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        color = Onyx.colors.text,
                    )
                    Text(
                        text = if (monthStats.second > 0) {
                            "${monthStats.first} day${if (monthStats.first == 1) "" else "s"} · ${monthStats.second} reading${if (monthStats.second == 1) "" else "s"}"
                        } else {
                            "No readings this month"
                        },
                        style = MaterialTheme.typography.bodyMedium.copy(fontFeatureSettings = "tnum"),
                        color = Onyx.colors.textDim,
                    )
                }
                IconButton(
                    onClick = { yearMonth = yearMonth.plusMonths(1) },
                    modifier = Modifier.defaultMinSize(minWidth = MinTouchTarget, minHeight = MinTouchTarget),
                ) {
                    Icon(
                        Icons.Rounded.ChevronRight,
                        contentDescription = "Next month",
                        tint = Onyx.colors.text,
                        modifier = Modifier.size(scaledIconSize(26.dp)),
                    )
                }
            }

            if (isAwayFromToday) {
                Spacer(Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.Center,
                ) {
                    Surface(
                        modifier = Modifier
                            .defaultMinSize(minHeight = 48.dp)
                            .clip(CircleShape)
                            .clickable {
                                yearMonth = currentMonth
                                selectedDate = today
                            },
                        shape = CircleShape,
                        color = Onyx.colors.accentDim,
                        border = BorderStroke(1.dp, Onyx.colors.accent),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Icon(
                                Icons.Rounded.Today,
                                contentDescription = null,
                                tint = Onyx.colors.accentBright,
                                modifier = Modifier.size(scaledIconSize(18.dp)),
                            )
                            Text(
                                text = "Jump to Today",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = Onyx.colors.accentBright,
                            )
                        }
                    }
                }
            }

            Spacer(Modifier.height(10.dp))

            // Swipe left for next month, swipe right for previous month
            var dragAccum by remember { mutableFloatStateOf(0f) }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .pointerInput(Unit) {
                        detectHorizontalDragGestures(
                            onDragStart = { dragAccum = 0f },
                            onDragEnd = {
                                if (dragAccum < -64f) {
                                    yearMonth = yearMonth.plusMonths(1)
                                } else if (dragAccum > 64f) {
                                    yearMonth = yearMonth.minusMonths(1)
                                }
                                dragAccum = 0f
                            },
                            onDragCancel = { dragAccum = 0f },
                            onHorizontalDrag = { _, dragAmount ->
                                dragAccum += dragAmount
                            },
                        )
                    },
            ) {
                AnimatedContent(
                    targetState = yearMonth,
                    transitionSpec = {
                        val forward = targetState.isAfter(initialState)
                        (slideInHorizontally { if (forward) it / 3 else -it / 3 } + fadeIn()) togetherWith
                            (slideOutHorizontally { if (forward) -it / 3 else it / 3 } + fadeOut())
                    },
                    label = "calendarMonthSwipe",
                ) { month ->
                    SaturdayCalendarGrid(
                        yearMonth = month,
                        countForDay = { byDay[it]?.size ?: 0 },
                        categoryForDay = { worstByDay[it] },
                        selectedDate = selectedDate,
                        onSelectDate = { selectedDate = it },
                    )
                }
            }
        }

        // Selected day readings sit immediately below the calendar for instant visibility
        Text(
            text = buildString {
                append(DateFormatting.formatCardDayLabel(selectedDate))
                if (selectedReadings.isNotEmpty()) {
                    append(" · ${selectedReadings.size} reading${if (selectedReadings.size == 1) "" else "s"}")
                }
            },
            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.SemiBold),
            color = Onyx.colors.text,
        )

        if (selectedReadings.isEmpty()) {
            OnyxCard {
                Text(
                    text = "No readings on ${DateFormatting.formatWordedDate(selectedDate)}",
                    style = MaterialTheme.typography.bodyLarge,
                    color = Onyx.colors.textDim,
                )
            }
        } else {
            for (m in selectedReadings) {
                ReadingCard(
                    measurement = m,
                    onEdit = { onEdit(m.id) },
                    onDuplicate = { onDuplicate(m) },
                    onDelete = { pendingDeleteId = m.id },
                )
            }
        }

        Spacer(Modifier.height(8.dp))
    }

    pendingDeleteId?.let { id ->
        AppConfirmDialog(
            title = "Delete this reading?",
            message = if (CLOUD_SYNC_AVAILABLE) "The reading will be removed from this phone and synced accounts." else "The reading will be removed from this phone.",
            confirmLabel = "Delete",
            destructive = true,
            onConfirm = {
                pendingDeleteId = null
                onDelete(id)
            },
            onDismiss = { pendingDeleteId = null },
        )
    }
}
