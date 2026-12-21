package com.bptracker.app.domain

import androidx.compose.runtime.Immutable
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sqrt

@Immutable
data class Summary(
    val count: Int,
    val mean: Double,
    val min: Int,
    val max: Int,
    val median: Double,
    val stdDev: Double,
    val p25: Double,
    val p75: Double,
)

@Immutable
data class Streaks(val current: Int, val longest: Int)

@Immutable
data class Statistics(
    val total: Int,
    val systolic: Summary?,
    val diastolic: Summary?,
    val pulse: Summary?,
    val thisWeek: Int,
    val thisMonth: Int,
    val thisYear: Int,
    val daysTracked: Int,
    val daysMissedThisMonth: Int,
    val avgPerDay: Double,
    val currentStreak: Int,
    val longestStreak: Int,
    val firstReadingMs: Long?,
    val lastReadingMs: Long?,
)

enum class TrendPeriod(val label: String) {
    Day("Day"),
    Week("Week"),
    Month("Month"),
}

@Immutable
data class PeriodAverage(
    val startDate: LocalDate,
    val count: Int,
    val systolic: Int,
    val diastolic: Int,
    val pulse: Int,
)

private fun round1(value: Double): Double = kotlin.math.round(value * 10.0) / 10.0

private fun percentile(sorted: List<Int>, p: Double): Double {
    val n = sorted.size
    if (n == 1) return sorted[0].toDouble()
    val idx = (p / 100.0) * (n - 1)
    val lo = floor(idx).toInt()
    val hi = ceil(idx).toInt()
    if (lo == hi) return sorted[lo].toDouble()
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}

fun summarize(values: List<Int>): Summary? {
    val n = values.size
    if (n == 0) return null
    val sorted = values.sorted()
    val sum = sorted.sumOf { it.toLong() }.toDouble()
    val mean = sum / n
    val variance = sorted.sumOf { val d = it - mean; d * d } / n
    return Summary(
        count = n,
        mean = round1(mean),
        min = sorted.first(),
        max = sorted.last(),
        median = round1(percentile(sorted, 50.0)),
        stdDev = round1(sqrt(variance)),
        p25 = round1(percentile(sorted, 25.0)),
        p75 = round1(percentile(sorted, 75.0)),
    )
}

fun localDateOf(epochMs: Long, zone: ZoneId = ZoneId.systemDefault()): LocalDate =
    Instant.ofEpochMilli(epochMs).atZone(zone).toLocalDate()

/** Saturday-first week start (Onyx / Bangladesh default). */
fun startOfSaturdayWeek(date: LocalDate): LocalDate =
    date.with(TemporalAdjusters.previousOrSame(DayOfWeek.SATURDAY))

fun computeStreaks(
    trackedDays: Set<LocalDate>,
    today: LocalDate = LocalDate.now(),
): Streaks {
    if (trackedDays.isEmpty()) return Streaks(0, 0)
    val sorted = trackedDays.sorted()
    var longest = 1
    var run = 1
    for (i in 1 until sorted.size) {
        val gap = ChronoUnit.DAYS.between(sorted[i - 1], sorted[i])
        run = if (gap == 1L) run + 1 else 1
        if (run > longest) longest = run
    }
    var current = 0
    var cursor = today
    while (cursor in trackedDays) {
        current += 1
        cursor = cursor.minusDays(1)
    }
    return Streaks(current = current, longest = longest)
}

fun computeStatistics(
    measurements: List<Measurement>,
    today: LocalDate = LocalDate.now(),
    zone: ZoneId = ZoneId.systemDefault(),
): Statistics {
    if (measurements.isEmpty()) {
        return Statistics(0, null, null, null, 0, 0, 0, 0, 0, 0.0, 0, 0, null, null)
    }
    val weekStart = startOfSaturdayWeek(today)
    val weekEnd = weekStart.plusDays(6)
    val currentMonth = YearMonth.from(today)

    var thisWeek = 0
    var thisMonth = 0
    var thisYear = 0
    var firstMs = measurements.first().datetimeMs
    var lastMs = firstMs
    val trackedDays = HashSet<LocalDate>()

    for (m in measurements) {
        val date = localDateOf(m.datetimeMs, zone)
        trackedDays.add(date)
        if (!date.isBefore(weekStart) && !date.isAfter(weekEnd)) thisWeek += 1
        if (YearMonth.from(date) == currentMonth) thisMonth += 1
        if (date.year == today.year) thisYear += 1
        if (m.datetimeMs < firstMs) firstMs = m.datetimeMs
        if (m.datetimeMs > lastMs) lastMs = m.datetimeMs
    }

    val streaks = computeStreaks(trackedDays, today)
    var elapsedDays = 0
    var trackedThisMonth = 0
    var cursor = today.withDayOfMonth(1)
    while (!cursor.isAfter(today)) {
        elapsedDays += 1
        if (cursor in trackedDays) trackedThisMonth += 1
        cursor = cursor.plusDays(1)
    }

    return Statistics(
        total = measurements.size,
        systolic = summarize(measurements.map { it.systolic }),
        diastolic = summarize(measurements.map { it.diastolic }),
        pulse = summarize(measurements.map { it.pulse }),
        thisWeek = thisWeek,
        thisMonth = thisMonth,
        thisYear = thisYear,
        daysTracked = trackedDays.size,
        daysMissedThisMonth = (elapsedDays - trackedThisMonth).coerceAtLeast(0),
        avgPerDay = if (trackedDays.isEmpty()) 0.0 else round1(measurements.size.toDouble() / trackedDays.size),
        currentStreak = streaks.current,
        longestStreak = streaks.longest,
        firstReadingMs = firstMs,
        lastReadingMs = lastMs,
    )
}

fun averagesByPeriod(
    measurements: List<Measurement>,
    period: TrendPeriod,
    zone: ZoneId = ZoneId.systemDefault(),
): List<PeriodAverage> {
    if (measurements.isEmpty()) return emptyList()
    data class Acc(var sys: Long = 0, var dia: Long = 0, var pulse: Long = 0, var n: Int = 0)
    val buckets = linkedMapOf<LocalDate, Acc>()
    for (m in measurements) {
        val date = localDateOf(m.datetimeMs, zone)
        val key = when (period) {
            TrendPeriod.Day -> date
            TrendPeriod.Week -> startOfSaturdayWeek(date)
            TrendPeriod.Month -> date.withDayOfMonth(1)
        }
        val acc = buckets.getOrPut(key) { Acc() }
        acc.sys += m.systolic
        acc.dia += m.diastolic
        acc.pulse += m.pulse
        acc.n += 1
    }
    return buckets.entries
        .sortedBy { it.key }
        .map { (start, acc) ->
            PeriodAverage(
                startDate = start,
                count = acc.n,
                systolic = (acc.sys.toDouble() / acc.n).roundToInt(),
                diastolic = (acc.dia.toDouble() / acc.n).roundToInt(),
                pulse = (acc.pulse.toDouble() / acc.n).roundToInt(),
            )
        }
}
