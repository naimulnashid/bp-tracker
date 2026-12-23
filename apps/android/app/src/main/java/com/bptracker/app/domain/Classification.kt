package com.bptracker.app.domain

import androidx.compose.runtime.Immutable

/**
 * WHO / ISH blood-pressure and adult resting heart-rate classification.
 * Pure Kotlin parity port of `packages/analytics/src/classification.ts` and
 * `pulse-classification.ts`, verified against `packages/contract/test-vectors.json`.
 */

enum class BpCategoryId(val wire: String, val order: Int) {
    Hypotension("hypotension", 0),
    Optimal("optimal", 1),
    Normal("normal", 2),
    HighNormal("high_normal", 3),
    Grade1("grade1", 4),
    Grade2("grade2", 5),
    Grade3("grade3", 6),
}

@Immutable
data class BadgeThemeColor(val fillArgb: Long, val onArgb: Long)

@Immutable
data class BpCategoryMeta(
    val id: BpCategoryId,
    val label: String,
    val shortLabel: String,
    val order: Int,
    val light: BadgeThemeColor,
    val dark: BadgeThemeColor,
)

val BP_CATEGORIES: Map<BpCategoryId, BpCategoryMeta> = mapOf(
    BpCategoryId.Hypotension to BpCategoryMeta(
        id = BpCategoryId.Hypotension,
        label = "Low (hypotension)",
        shortLabel = "Low",
        order = 0,
        light = BadgeThemeColor(0xFF1565C0, 0xFFFFFFFF),
        dark = BadgeThemeColor(0xFF7FB0FF, 0xFF06203F),
    ),
    BpCategoryId.Optimal to BpCategoryMeta(
        id = BpCategoryId.Optimal,
        label = "Optimal",
        shortLabel = "Optimal",
        order = 1,
        light = BadgeThemeColor(0xFF2E7D32, 0xFFFFFFFF),
        dark = BadgeThemeColor(0xFF6FD98A, 0xFF06280F),
    ),
    BpCategoryId.Normal to BpCategoryMeta(
        id = BpCategoryId.Normal,
        label = "Normal",
        shortLabel = "Normal",
        order = 2,
        light = BadgeThemeColor(0xFF00838F, 0xFFFFFFFF),
        dark = BadgeThemeColor(0xFF55D6E0, 0xFF00201F),
    ),
    BpCategoryId.HighNormal to BpCategoryMeta(
        id = BpCategoryId.HighNormal,
        label = "High-normal",
        shortLabel = "High-normal",
        order = 3,
        light = BadgeThemeColor(0xFFF9A825, 0xFF1A1500),
        dark = BadgeThemeColor(0xFFFFD35C, 0xFF241A00),
    ),
    BpCategoryId.Grade1 to BpCategoryMeta(
        id = BpCategoryId.Grade1,
        label = "Grade 1 Hypertension",
        shortLabel = "Grade 1 Hypertension",
        order = 4,
        // WCAG AA 6.16:1
        light = BadgeThemeColor(0xFFEF6C00, 0xFF1A0E00),
        dark = BadgeThemeColor(0xFFFFA24D, 0xFF2A1500),
    ),
    BpCategoryId.Grade2 to BpCategoryMeta(
        id = BpCategoryId.Grade2,
        label = "Grade 2 Hypertension",
        shortLabel = "Grade 2 Hypertension",
        order = 5,
        // WCAG AA 5.31:1
        light = BadgeThemeColor(0xFFC6370B, 0xFFFFFFFF),
        dark = BadgeThemeColor(0xFFFF8A5C, 0xFF2A0E00),
    ),
    BpCategoryId.Grade3 to BpCategoryMeta(
        id = BpCategoryId.Grade3,
        label = "Grade 3 Hypertension",
        shortLabel = "Grade 3 Hypertension",
        order = 6,
        light = BadgeThemeColor(0xFFB71C1C, 0xFFFFFFFF),
        dark = BadgeThemeColor(0xFFFF7A7A, 0xFF2A0000),
    ),
)

private data class BpBand(val id: BpCategoryId, val sysBelow: Int?, val diaBelow: Int?)

private val WHO_BANDS = listOf(
    BpBand(BpCategoryId.Optimal, 120, 80),
    BpBand(BpCategoryId.Normal, 130, 85),
    BpBand(BpCategoryId.HighNormal, 140, 90),
    BpBand(BpCategoryId.Grade1, 160, 100),
    BpBand(BpCategoryId.Grade2, 180, 110),
    BpBand(BpCategoryId.Grade3, null, null),
)

private const val HYPERTENSION_FROM_INDEX = 3 // Grade 1
private const val HYPOTENSION_SYS_BELOW = 90
private const val HYPOTENSION_DIA_BELOW = 60

private fun bandIndex(value: Int, boundSelector: (BpBand) -> Int?): Int {
    for (i in WHO_BANDS.indices) {
        val bound = boundSelector(WHO_BANDS[i])
        if (bound == null || value < bound) return i
    }
    return WHO_BANDS.lastIndex
}

fun classifyBloodPressure(systolic: Int, diastolic: Int): BpCategoryMeta {
    val sysIdx = bandIndex(systolic) { it.sysBelow }
    val diaIdx = bandIndex(diastolic) { it.diaBelow }
    val maxIdx = maxOf(sysIdx, diaIdx)

    if (maxIdx >= HYPERTENSION_FROM_INDEX) {
        return BP_CATEGORIES.getValue(WHO_BANDS[maxIdx].id)
    }
    if (systolic < HYPOTENSION_SYS_BELOW || diastolic < HYPOTENSION_DIA_BELOW) {
        return BP_CATEGORIES.getValue(BpCategoryId.Hypotension)
    }
    return BP_CATEGORIES.getValue(WHO_BANDS[maxIdx].id)
}

fun classifyMeasurement(m: Measurement): BpCategoryMeta =
    classifyBloodPressure(m.systolic, m.diastolic)

fun categoryDistribution(measurements: List<Measurement>): Map<BpCategoryId, Int> {
    val counts = BpCategoryId.entries.associateWith { 0 }.toMutableMap()
    for (m in measurements) {
        val id = classifyMeasurement(m).id
        counts[id] = counts.getValue(id) + 1
    }
    return counts
}

enum class PulseCategoryId(val wire: String, val order: Int) {
    Low("low", 0),
    Normal("normal", 1),
    High("high", 2),
}

@Immutable
data class PulseCategoryMeta(
    val id: PulseCategoryId,
    val label: String,
    val shortLabel: String,
    val order: Int,
    val light: BadgeThemeColor,
    val dark: BadgeThemeColor,
)

val PULSE_CATEGORIES: Map<PulseCategoryId, PulseCategoryMeta> = mapOf(
    PulseCategoryId.Low to PulseCategoryMeta(
        id = PulseCategoryId.Low,
        label = "Slow Pulse",
        shortLabel = "Slow",
        order = 0,
        light = BadgeThemeColor(0xFF1565C0, 0xFFFFFFFF),
        dark = BadgeThemeColor(0xFF7FB0FF, 0xFF06203F),
    ),
    PulseCategoryId.Normal to PulseCategoryMeta(
        id = PulseCategoryId.Normal,
        label = "Normal Pulse",
        shortLabel = "Normal",
        order = 1,
        light = BadgeThemeColor(0xFF2E7D32, 0xFFFFFFFF),
        dark = BadgeThemeColor(0xFF6FD98A, 0xFF06280F),
    ),
    PulseCategoryId.High to PulseCategoryMeta(
        id = PulseCategoryId.High,
        label = "Fast Pulse",
        shortLabel = "Fast",
        order = 2,
        // WCAG AA 5.31:1
        light = BadgeThemeColor(0xFFC6370B, 0xFFFFFFFF),
        dark = BadgeThemeColor(0xFFFF8A5C, 0xFF2A0E00),
    ),
)

fun classifyPulse(pulse: Int): PulseCategoryMeta = when {
    pulse < 60 -> PULSE_CATEGORIES.getValue(PulseCategoryId.Low)
    pulse < 101 -> PULSE_CATEGORIES.getValue(PulseCategoryId.Normal)
    else -> PULSE_CATEGORIES.getValue(PulseCategoryId.High)
}

fun pulseCategoryDistribution(measurements: List<Measurement>): Map<PulseCategoryId, Int> {
    val counts = PulseCategoryId.entries.associateWith { 0 }.toMutableMap()
    for (m in measurements) {
        val id = classifyPulse(m.pulse).id
        counts[id] = counts.getValue(id) + 1
    }
    return counts
}

enum class PulsePressureBand(val label: String) {
    Narrow("Narrow"),
    Normal("Normal"),
    Wide("Wide"),
}

fun pulsePressureOf(systolic: Int, diastolic: Int): Int = systolic - diastolic

fun classifyPulsePressure(pp: Int): PulsePressureBand = when {
    pp < 25 -> PulsePressureBand.Narrow
    pp > 60 -> PulsePressureBand.Wide
    else -> PulsePressureBand.Normal
}
