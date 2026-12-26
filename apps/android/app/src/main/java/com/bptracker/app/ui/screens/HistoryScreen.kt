package com.bptracker.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ClearAll
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.DoNotDisturbOn
import androidx.compose.material.icons.rounded.East
import androidx.compose.material.icons.rounded.FilterList
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Medication
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SearchOff
import androidx.compose.material.icons.rounded.SelectAll
import androidx.compose.material.icons.rounded.West
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bptracker.app.data.remote.CLOUD_SYNC_AVAILABLE
import com.bptracker.app.domain.ArmUsed
import com.bptracker.app.domain.BP_CATEGORIES
import com.bptracker.app.domain.BpCategoryId
import com.bptracker.app.domain.DateFormatting
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.PULSE_CATEGORIES
import com.bptracker.app.domain.PulseCategoryId
import com.bptracker.app.domain.classifyMeasurement
import com.bptracker.app.domain.classifyPulse
import com.bptracker.app.domain.localDateOf
import com.bptracker.app.ui.components.AppConfirmDialog
import com.bptracker.app.ui.components.ChoiceItem
import com.bptracker.app.ui.components.FlowChoiceGrid
import com.bptracker.app.ui.components.LargeChoiceGrid
import com.bptracker.app.ui.components.OnyxCard
import com.bptracker.app.ui.components.PrimaryActionButton
import com.bptracker.app.ui.components.ReadingCard
import com.bptracker.app.ui.components.SecondaryActionButton
import com.bptracker.app.ui.components.scaledIconSize
import com.bptracker.app.ui.theme.BpThemeExtras
import com.bptracker.app.ui.theme.MinTouchTarget
import com.bptracker.app.ui.theme.Onyx
import androidx.compose.ui.graphics.Color
import java.time.LocalDate

data class HistoryFilters(
    val bpCategory: BpCategoryId? = null,
    val pulseCategory: PulseCategoryId? = null,
    val arm: ArmUsed? = null,
    val medicineTaken: Boolean? = null,
) {
    val activeCount: Int
        get() = listOfNotNull(bpCategory, pulseCategory, arm, medicineTaken).size
}

private data class HistorySection(
    val title: String,
    val items: List<Measurement>,
)

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun HistoryScreen(
    measurements: List<Measurement>,
    onOpenCalendar: () -> Unit,
    onEdit: (String) -> Unit,
    onDuplicate: (Measurement) -> Unit,
    onDelete: (String) -> Unit,
    onDeleteMany: (List<String>) -> Unit,
) {
    var query by remember { mutableStateOf("") }
    var filters by remember { mutableStateOf(HistoryFilters()) }
    var showFilterSheet by remember { mutableStateOf(false) }
    var selectionMode by remember { mutableStateOf(false) }
    var selectedIds by remember { mutableStateOf(emptySet<String>()) }
    var pendingDeleteId by remember { mutableStateOf<String?>(null) }
    var confirmBulkDelete by remember { mutableStateOf(false) }

    // Precompute lowercase search haystacks once per measurements list change (fixes AUDIT P3).
    val indexed = remember(measurements) {
        measurements.map { m ->
            val haystack = buildString {
                append(m.systolic).append('/').append(m.diastolic).append(' ')
                append(m.systolic).append(" / ").append(m.diastolic).append(' ')
                append(m.pulse).append(' ')
                append(m.armUsed.label).append(' ')
                append(m.medicineName).append(' ')
                append(m.medicineDose.label).append(' ')
                append(m.notes).append(' ')
                append(DateFormatting.formatIsoDate(m.datetimeMs)).append(' ')
                append(DateFormatting.formatCardDayLabel(m.datetimeMs)).append(' ')
                append(classifyMeasurement(m).label).append(' ')
                m.symptoms.forEach { append(it.label).append(' ') }
            }.lowercase()
            m to haystack
        }
    }

    val filtered = remember(indexed, query, filters) {
        val q = query.trim().lowercase()
        indexed.mapNotNull { (m, hay) ->
            if (filters.bpCategory != null && classifyMeasurement(m).id != filters.bpCategory) return@mapNotNull null
            if (filters.pulseCategory != null && classifyPulse(m.pulse).id != filters.pulseCategory) return@mapNotNull null
            if (filters.arm != null && m.armUsed != filters.arm) return@mapNotNull null
            if (filters.medicineTaken != null && m.medicineDose.wasTaken != filters.medicineTaken) return@mapNotNull null
            if (q.isNotEmpty() && !hay.contains(q)) return@mapNotNull null
            m
        }
    }

    val today = LocalDate.now()
    val sections = remember(filtered, today) {
        val yesterday = today.minusDays(1)
        val weekAgo = today.minusDays(6)
        val grouped = linkedMapOf<String, MutableList<Measurement>>()
        for (m in filtered) {
            val d = localDateOf(m.datetimeMs)
            val label = when {
                d == today -> "Today"
                d == yesterday -> "Yesterday"
                !d.isBefore(weekAgo) && !d.isAfter(today) -> "Earlier this week"
                else -> DateFormatting.formatMonthYear(d)
            }
            grouped.getOrPut(label) { mutableListOf() }.add(m)
        }
        grouped.map { (title, list) -> HistorySection(title, list) }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        if (selectionMode) {
            val allIds = remember(filtered) { filtered.map { it.id }.toSet() }
            val allSelected = allIds.isNotEmpty() && selectedIds.containsAll(allIds)
            Surface(color = Onyx.colors.accentDim) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = MinTouchTarget)
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        IconButton(
                            onClick = {
                                selectionMode = false
                                selectedIds = emptySet()
                            },
                            modifier = Modifier.defaultMinSize(minWidth = MinTouchTarget, minHeight = MinTouchTarget),
                        ) {
                            Icon(Icons.Rounded.Close, contentDescription = "Exit selection", tint = Onyx.colors.text)
                        }
                        Text(
                            text = "${selectedIds.size} selected",
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontWeight = FontWeight.SemiBold,
                                fontFeatureSettings = "tnum",
                            ),
                            color = Onyx.colors.text,
                            modifier = Modifier.weight(1f),
                        )
                        TextButton(
                            onClick = {
                                selectedIds = if (allSelected) emptySet() else allIds
                            },
                            modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                        ) {
                            Icon(
                                Icons.Rounded.SelectAll,
                                contentDescription = null,
                                tint = Onyx.colors.accentBright,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = if (allSelected) "None" else "All",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = Onyx.colors.accentBright,
                            )
                        }
                        TextButton(
                            onClick = { if (selectedIds.isNotEmpty()) confirmBulkDelete = true },
                            enabled = selectedIds.isNotEmpty(),
                            modifier = Modifier.defaultMinSize(minHeight = MinTouchTarget),
                        ) {
                            Icon(
                                Icons.Rounded.DeleteOutline,
                                contentDescription = null,
                                tint = if (selectedIds.isNotEmpty()) Onyx.colors.danger else Onyx.colors.textFaint,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = "Delete",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = if (selectedIds.isNotEmpty()) Onyx.colors.danger else Onyx.colors.textFaint,
                            )
                        }
                    }
                    HorizontalDivider(color = Onyx.colors.accent.copy(alpha = 0.4f))
                }
            }
        } else {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = { Text("Search readings") },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                    trailingIcon = {
                        if (query.isNotEmpty()) {
                            IconButton(
                                onClick = { query = "" },
                                modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                            ) {
                                Icon(Icons.Rounded.Close, contentDescription = "Clear search")
                            }
                        }
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = Onyx.colors.surfaceInset,
                        unfocusedContainerColor = Onyx.colors.surfaceInset,
                        focusedBorderColor = Onyx.colors.accent,
                        unfocusedBorderColor = Onyx.colors.borderInput,
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = MinTouchTarget),
                )
                IconButton(
                    onClick = onOpenCalendar,
                    modifier = Modifier.defaultMinSize(minWidth = 52.dp, minHeight = MinTouchTarget),
                ) {
                    Icon(
                        Icons.Rounded.CalendarMonth,
                        contentDescription = "Open calendar view",
                        tint = Onyx.colors.accentBright,
                        modifier = Modifier.size(scaledIconSize(26.dp)),
                    )
                }
                IconButton(
                    onClick = { showFilterSheet = true },
                    modifier = Modifier.defaultMinSize(minWidth = 52.dp, minHeight = MinTouchTarget),
                ) {
                    BadgedBox(
                        badge = {
                            if (filters.activeCount > 0) {
                                Badge(containerColor = Onyx.colors.accentFill, contentColor = Onyx.colors.onAccent) {
                                    Text("${filters.activeCount}")
                                }
                            }
                        },
                    ) {
                        Icon(
                            Icons.Rounded.FilterList,
                            contentDescription = "Filters",
                            tint = if (filters.activeCount > 0) Onyx.colors.accentBright else Onyx.colors.text,
                            modifier = Modifier.size(scaledIconSize(26.dp)),
                        )
                    }
                }
            }

            // Visible dismissible chips for any active filters
            if (filters.activeCount > 0) {
                FlowRow(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 16.dp, end = 16.dp, bottom = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    filters.bpCategory?.let { bp ->
                        ActiveFilterChip(
                            label = BP_CATEGORIES.getValue(bp).shortLabel,
                            onClear = { filters = filters.copy(bpCategory = null) },
                        )
                    }
                    filters.pulseCategory?.let { pulse ->
                        ActiveFilterChip(
                            label = PULSE_CATEGORIES.getValue(pulse).label,
                            onClear = { filters = filters.copy(pulseCategory = null) },
                        )
                    }
                    filters.arm?.let { arm ->
                        ActiveFilterChip(
                            label = arm.label,
                            onClear = { filters = filters.copy(arm = null) },
                        )
                    }
                    filters.medicineTaken?.let { taken ->
                        ActiveFilterChip(
                            label = if (taken) "Medicine: Taken" else "Medicine: None",
                            onClear = { filters = filters.copy(medicineTaken = null) },
                        )
                    }
                }
            }
        }

        if (filtered.isEmpty()) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(16.dp),
                verticalArrangement = Arrangement.Center,
            ) {
                OnyxCard(contentPadding = PaddingValues(24.dp)) {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(56.dp)
                                .clip(CircleShape)
                                .background(Onyx.colors.accentDim),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = if (measurements.isEmpty()) Icons.Rounded.History else Icons.Rounded.SearchOff,
                                contentDescription = null,
                                tint = Onyx.colors.accentBright,
                                modifier = Modifier.size(28.dp),
                            )
                        }
                        Text(
                            text = if (measurements.isEmpty()) "No readings yet" else "No matching readings",
                            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                            color = Onyx.colors.text,
                            textAlign = TextAlign.Center,
                        )
                        Text(
                            text = if (measurements.isEmpty()) {
                                "Recorded readings appear here newest first."
                            } else {
                                "Clear search or filters to see all ${measurements.size} readings."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = Onyx.colors.textDim,
                            textAlign = TextAlign.Center,
                        )
                        if (filters.activeCount > 0 || query.isNotBlank()) {
                            Spacer(Modifier.height(4.dp))
                            SecondaryActionButton(
                                text = "Reset filters",
                                onClick = {
                                    query = ""
                                    filters = HistoryFilters()
                                },
                            )
                        }
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                sections.forEach { section ->
                    item(key = "header-${section.title}") {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 6.dp, bottom = 2.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = section.title,
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = Onyx.colors.textDim,
                            )
                            Text(
                                text = "${section.items.size}",
                                style = MaterialTheme.typography.labelMedium.copy(
                                    fontFeatureSettings = "tnum",
                                    letterSpacing = 0.sp,
                                ),
                                color = Onyx.colors.textDim,
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(Onyx.colors.surfaceHover)
                                    .padding(horizontal = 10.dp, vertical = 3.dp),
                            )
                        }
                    }
                    items(items = section.items, key = { it.id }) { m ->
                        ReadingCard(
                            measurement = m,
                            selectable = selectionMode,
                            selected = m.id in selectedIds,
                            onToggleSelect = {
                                selectedIds = if (m.id in selectedIds) selectedIds - m.id else selectedIds + m.id
                            },
                            onLongPress = {
                                selectionMode = true
                                selectedIds = setOf(m.id)
                            },
                            onEdit = { onEdit(m.id) },
                            onDuplicate = { onDuplicate(m) },
                            onDelete = { pendingDeleteId = m.id },
                        )
                    }
                }
            }
        }
    }

    if (showFilterSheet) {
        var draftFilters by remember(filters) { mutableStateOf(filters) }
        ModalBottomSheet(
            onDismissRequest = { showFilterSheet = false },
            containerColor = Onyx.colors.popover,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Text("Filters", style = MaterialTheme.typography.titleLarge, color = Onyx.colors.text)

                val isDark = BpThemeExtras.isDark
                Text("Blood pressure category", style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold))
                FlowChoiceGrid(
                    options = BpCategoryId.entries.map { id ->
                        val meta = BP_CATEGORIES.getValue(id)
                        val c = if (isDark) meta.dark else meta.light
                        ChoiceItem(
                            value = id,
                            label = meta.shortLabel,
                            fillColor = Color(c.fillArgb),
                            contentColor = Color(c.onArgb),
                        )
                    },
                    selected = setOfNotNull(draftFilters.bpCategory),
                    onSelect = { c ->
                        draftFilters = draftFilters.copy(bpCategory = if (draftFilters.bpCategory == c) null else c)
                    },
                )

                Text("Pulse category", style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold))
                LargeChoiceGrid(
                    options = PulseCategoryId.entries.map { id ->
                        val meta = PULSE_CATEGORIES.getValue(id)
                        val c = if (isDark) meta.dark else meta.light
                        ChoiceItem(
                            value = id,
                            label = meta.shortLabel,
                            fillColor = Color(c.fillArgb),
                            contentColor = Color(c.onArgb),
                        )
                    },
                    selected = setOfNotNull(draftFilters.pulseCategory),
                    onSelect = { c ->
                        draftFilters = draftFilters.copy(pulseCategory = if (draftFilters.pulseCategory == c) null else c)
                    },
                    columns = 3,
                )

                Text("Arm used", style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold))
                LargeChoiceGrid(
                    options = ArmUsed.entries.map { arm ->
                        ChoiceItem(
                            value = arm,
                            label = arm.label,
                            icon = if (arm == ArmUsed.Left) Icons.Rounded.West else null,
                            trailingIcon = if (arm == ArmUsed.Right) Icons.Rounded.East else null,
                        )
                    },
                    selected = setOfNotNull(draftFilters.arm),
                    onSelect = { a ->
                        draftFilters = draftFilters.copy(arm = if (draftFilters.arm == a) null else a)
                    },
                    columns = 2,
                )

                Text("Medicine", style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold))
                LargeChoiceGrid(
                    options = listOf(
                        ChoiceItem(true, "Taken", Icons.Rounded.Medication),
                        ChoiceItem(false, "None", Icons.Rounded.DoNotDisturbOn),
                    ),
                    selected = setOfNotNull(draftFilters.medicineTaken),
                    onSelect = { t ->
                        draftFilters = draftFilters.copy(medicineTaken = if (draftFilters.medicineTaken == t) null else t)
                    },
                    columns = 2,
                )

                PrimaryActionButton(
                    text = "Apply filters",
                    icon = Icons.Rounded.Check,
                    onClick = {
                        filters = draftFilters
                        showFilterSheet = false
                    },
                )
                SecondaryActionButton(
                    text = "Clear all",
                    icon = Icons.Rounded.ClearAll,
                    onClick = {
                        filters = HistoryFilters()
                        showFilterSheet = false
                    },
                )
                Spacer(Modifier.height(16.dp))
            }
        }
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

    if (confirmBulkDelete) {
        val count = selectedIds.size
        AppConfirmDialog(
            title = "Delete $count reading${if (count == 1) "" else "s"}?",
            message = if (CLOUD_SYNC_AVAILABLE) "Selected readings will be removed from this phone and synced accounts." else "Selected readings will be removed from this phone.",
            confirmLabel = "Delete",
            destructive = true,
            onConfirm = {
                val ids = selectedIds.toList()
                confirmBulkDelete = false
                selectionMode = false
                selectedIds = emptySet()
                onDeleteMany(ids)
            },
            onDismiss = { confirmBulkDelete = false },
        )
    }
}

@Composable
private fun ActiveFilterChip(
    label: String,
    onClear: () -> Unit,
) {
    Surface(
        modifier = Modifier
            .defaultMinSize(minHeight = 44.dp)
            .clip(CircleShape)
            .clickable(onClick = onClear),
        shape = CircleShape,
        color = Onyx.colors.accentDim,
        border = BorderStroke(1.dp, Onyx.colors.accent),
    ) {
        Row(
            modifier = Modifier.padding(start = 12.dp, end = 10.dp, top = 8.dp, bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                color = Onyx.colors.accentBright,
            )
            Icon(
                Icons.Rounded.Close,
                contentDescription = "Remove $label filter",
                tint = Onyx.colors.accentBright,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}
