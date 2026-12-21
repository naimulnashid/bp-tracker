package com.bptracker.app.domain

import com.github.f4b6a3.uuid.UuidCreator
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

object UuidV7 {
    fun generate(): String = UuidCreator.getTimeOrderedEpoch().toString()
}

/**
 * Date/time presentation following CLAUDE.md:
 * - Reading cards: worded dates ("Today", "Yesterday", "Sun, 20 Dec 2026") + 24-hour time ("14:30").
 * - Inputs, pickers, tables, filenames, logs: ISO YYYY-MM-DD + 24-hour time.
 */
object DateFormatting {
    private val time24 = DateTimeFormatter.ofPattern("HH:mm", Locale.US)
    private val isoDate = DateTimeFormatter.ISO_LOCAL_DATE
    private val wordedDate = DateTimeFormatter.ofPattern("EEE, d MMM yyyy", Locale.US)
    private val monthYear = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.US)
    private val shortChartDay = DateTimeFormatter.ofPattern("d MMM", Locale.US)
    private val shortChartMonth = DateTimeFormatter.ofPattern("MMM yy", Locale.US)
    private val fileStamp = DateTimeFormatter.ofPattern("yyyy-MM-dd_HHmmss", Locale.US)

    fun formatTime24(epochMs: Long, zone: ZoneId = ZoneId.systemDefault()): String =
        Instant.ofEpochMilli(epochMs).atZone(zone).format(time24)

    fun formatClock24(hour: Int, minute: Int): String =
        LocalTime.of(hour.coerceIn(0, 23), minute.coerceIn(0, 59)).format(time24)

    fun formatIsoDate(epochMs: Long, zone: ZoneId = ZoneId.systemDefault()): String =
        localDateOf(epochMs, zone).format(isoDate)

    fun formatIsoDate(date: LocalDate): String = date.format(isoDate)

    fun formatCardDayLabel(
        epochMs: Long,
        today: LocalDate = LocalDate.now(),
        zone: ZoneId = ZoneId.systemDefault(),
    ): String = formatCardDayLabel(localDateOf(epochMs, zone), today)

    fun formatCardDayLabel(date: LocalDate, today: LocalDate = LocalDate.now()): String = when (date) {
        today -> "Today"
        today.minusDays(1) -> "Yesterday"
        else -> date.format(wordedDate)
    }

    fun formatWordedDate(date: LocalDate): String = date.format(wordedDate)
    fun formatMonthYear(date: LocalDate): String = date.format(monthYear)
    fun formatChartAxisDate(date: LocalDate, period: TrendPeriod): String =
        if (period == TrendPeriod.Month) date.format(shortChartMonth) else date.format(shortChartDay)

    fun formatBp(systolic: Int, diastolic: Int): String = "$systolic / $diastolic"

    fun formatExportFilename(ext: String, nowMs: Long = System.currentTimeMillis(), zone: ZoneId = ZoneId.systemDefault()): String {
        val stamp = Instant.ofEpochMilli(nowMs).atZone(zone).format(fileStamp)
        return "bp-tracker-$stamp.$ext"
    }

    /**
     * Parses any ISO-8601 timestamp (`Z`, `+00:00`, `+00`, or space separator) safely
     * across all Android API levels (API 26+). On Android API < 34, `Instant.parse`
     * rejects `+00:00` offsets returned by Supabase PostgREST.
     */
    fun parseIsoTimestampMs(raw: String): Long {
        var s = raw.trim().replace(' ', 'T')
        if (s.length >= 3 && (s[s.length - 3] == '+' || s[s.length - 3] == '-') &&
            s[s.length - 2].isDigit() && s[s.length - 1].isDigit()
        ) {
            s = "$s:00"
        }
        return runCatching { OffsetDateTime.parse(s).toInstant().toEpochMilli() }
            .getOrElse { Instant.parse(s).toEpochMilli() }
    }
}
