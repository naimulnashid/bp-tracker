// Onyx reference arithmetic for Android: pager, heat map and donut.
//
// The same rules as reference/web/*.ts and reference/dotnet/Onyx.Core, one for
// one. Plain Kotlin with java.time only (minSdk 26), no Android or Compose
// imports, so it can be unit-tested on the JVM. Copy it into the app's ui
// package and change the package line.
//
// The Onyx repo has no Kotlin build. checks/Main.kt holds the same cases as
// test/reference.test.mjs as plain assertions; on 2026-11-12 both files were
// compiled with the Kotlin 2.4.10 compiler from the Gradle cache and every
// case passed. Port those cases into the app's unit tests when copying.
package onyx.core

import java.time.DayOfWeek
import java.time.LocalDate
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

// ------------------------------------------------------------------- pager

enum class PageOrder { RANK, TIME }

data class PagerWords(val first: String, val prev: String, val next: String, val last: String)

object Pages {
    /** One page size for every list in an app. */
    const val PAGE_SIZE = 50

    fun count(total: Int, pageSize: Int = PAGE_SIZE): Int =
        max(1, ceil(max(0, total) / pageSize.toDouble()).toInt())

    /** First, last, the current page with two either side; null is a gap. A gap never hides a single page. */
    fun items(page: Int, count: Int, around: Int = 2): List<Int?> {
        if (count <= 1) return listOf(1)
        val current = page.coerceIn(1, count)
        val shown = sortedSetOf(1, count)
        for (p in current - around..current + around) if (p in 1..count) shown.add(p)
        val out = mutableListOf<Int?>()
        var previous: Int? = null
        for (p in shown) {
            previous?.let { prev ->
                if (p - prev == 2) out.add(prev + 1) else if (p - prev > 2) out.add(null)
            }
            out.add(p)
            previous = p
        }
        return out
    }

    fun clamp(page: Int, count: Int): Int = page.coerceIn(1, max(1, count))

    /** The rows a page shows, 1-indexed and inclusive. */
    fun range(page: Int, total: Int, pageSize: Int = PAGE_SIZE): Pair<Int, Int> {
        if (total <= 0) return 0 to 0
        val current = clamp(page, count(total, pageSize))
        return ((current - 1) * pageSize + 1) to min(current * pageSize, total)
    }

    fun rangeSentence(page: Int, total: Int, noun: String = "rows", pageSize: Int = PAGE_SIZE): String {
        if (total <= 0) return "No $noun"
        val (from, to) = range(page, total, pageSize)
        return "Showing %,d-%,d of %,d %s".format(from, to, total, noun)
    }

    fun words(order: PageOrder): PagerWords =
        if (order == PageOrder.TIME) PagerWords("Newest", "Newer", "Older", "Oldest")
        else PagerWords("First", "Prev", "Next", "Last")
}

// ---------------------------------------------------------------- heat map

data class HeatmapCell(val date: String, val total: Long, val known: Boolean, val hidden: Boolean, val column: Int, val row: Int)

data class HeatmapBlock(
    val cells: List<HeatmapCell>,
    val months: List<Pair<String, Int>>,
    val first: String,
    val last: String,
    val peak: Long,
    val total: Long,
    val activeDays: Int,
)

object Heatmap {
    /** Six months per block. */
    const val WEEKS = 26

    /** The house default: weeks start on Saturday. */
    val DEFAULT_WEEK_START: DayOfWeek = DayOfWeek.SATURDAY

    private val DAY_NAMES = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun") // DayOfWeek.value 1..7
    private val MONTH_NAMES = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

    /** All seven labels, first day of the week first. On a phone show every other one if space is short. */
    fun dayLabels(weekStart: DayOfWeek = DEFAULT_WEEK_START): List<String> =
        (0 until 7).map { DAY_NAMES[(weekStart.value - 1 + it) % 7] }

    private fun rowOf(d: LocalDate, weekStart: DayOfWeek): Int = (d.dayOfWeek.value - weekStart.value + 7) % 7

    private fun weekStartOf(d: LocalDate, weekStart: DayOfWeek): LocalDate = d.minusDays(rowOf(d, weekStart).toLong())

    private fun build(byDate: Map<String, Long>, firstWeek: LocalDate, today: LocalDate, from: LocalDate?): HeatmapBlock {
        val cells = ArrayList<HeatmapCell>(WEEKS * 7)
        val months = mutableListOf<Pair<String, Int>>()
        var peak = 0L
        var total = 0L
        var active = 0
        var lastMonth = -1

        for (column in 0 until WEEKS) {
            val weekStart = firstWeek.plusDays(column * 7L)
            if (weekStart.isAfter(today)) break

            // Label a column by the first day it draws.
            val labelDay = if (from != null && weekStart.isBefore(from)) from else weekStart
            if (labelDay.monthValue != lastMonth) {
                months.add(MONTH_NAMES[labelDay.monthValue - 1] to column)
                lastMonth = labelDay.monthValue
            }

            for (row in 0 until 7) {
                val day = weekStart.plusDays(row.toLong())
                val date = day.toString() // ISO yyyy-MM-dd
                // Before the page's first day is HIDDEN, not "no data".
                val hidden = day.isAfter(today) || (from != null && day.isBefore(from))
                val known = !hidden && byDate.containsKey(date)
                val value = byDate[date] ?: 0L
                if (known) {
                    peak = max(peak, value)
                    total += value
                    if (value > 0) active++
                }
                cells.add(HeatmapCell(date, value, known, hidden, column, row))
            }
        }

        // A block opening on a month's last week labels two months side by side. Drop the stub.
        if (months.size > 1 && months[1].second - months[0].second < 3) months.removeAt(0)

        val start = if (from != null && firstWeek.isBefore(from)) from else firstWeek
        val end = firstWeek.plusDays(WEEKS * 7L - 1)
        return HeatmapBlock(cells, months, start.toString(), (if (end.isAfter(today)) today else end).toString(), peak, total, active)
    }

    /** The card: the weeks ending with the current one. */
    fun recent(daily: Map<String, Long>, today: LocalDate = LocalDate.now(), weekStart: DayOfWeek = DEFAULT_WEEK_START): HeatmapBlock =
        build(daily, weekStartOf(today, weekStart).minusDays((WEEKS - 1) * 7L), today, null)

    /** Every block from the earliest day with data to today, oldest first. Never a date fixed in code. */
    fun expanded(daily: Map<String, Long>, today: LocalDate = LocalDate.now(), weekStart: DayOfWeek = DEFAULT_WEEK_START): List<HeatmapBlock> {
        val from = daily.keys.minOrNull()?.let(LocalDate::parse) ?: today
        val blocks = mutableListOf<HeatmapBlock>()
        var week = weekStartOf(from, weekStart)
        while (!week.isAfter(today)) {
            blocks.add(build(daily, week, today, from))
            week = week.plusDays(WEEKS * 7L)
        }
        return blocks
    }

    /** "1 Jan - 26 Jun 2026", or both years across New Year. */
    fun blockLabel(block: HeatmapBlock): String {
        fun short(iso: String): String = LocalDate.parse(iso).let { "${it.dayOfMonth} ${MONTH_NAMES[it.monthValue - 1]}" }
        val y1 = block.first.take(4)
        val y2 = block.last.take(4)
        return if (y1 == y2) "${short(block.first)} - ${short(block.last)} $y2"
        else "${short(block.first)} $y1 - ${short(block.last)} $y2"
    }

    /** Ramp step 0 to 5. 0 is a recorded zero. */
    fun level(value: Long, max: Long): Int =
        if (value <= 0 || max <= 0) 0 else ceil(value / max.toDouble() * 5).toInt().coerceIn(1, 5)
}

// ------------------------------------------------------------------- donut

/** [color] is the item's own colour as ARGB, never one by rank. */
data class DonutItem(val id: String, val name: String, val value: Double, val color: Long, val hasPage: Boolean = true)

data class DonutSlice(
    val id: String, val name: String, val value: Double, val color: Long,
    val share: Double, val remainder: Boolean, val count: Int, val hasPage: Boolean,
)

data class DonutResult(val slices: List<DonutSlice>, val total: Double, val itemCount: Int)

object Donut {
    const val MAX_SLICES = 9
    const val OTHERS_ID = "__others__"

    /** The top [max] items and one neutral "Others"; shares are of the whole total. */
    fun slices(items: List<DonutItem>, othersColor: Long, max: Int = MAX_SLICES, othersName: String = "Others"): DonutResult {
        val ranked = items.filter { it.value > 0 }.sortedByDescending { it.value }
        val total = ranked.sumOf { it.value }
        if (ranked.isEmpty() || total <= 0) return DonutResult(emptyList(), 0.0, 0)

        // At exactly max + 1 items a remainder would stand for one item, so show them all.
        val collapse = ranked.size > max + 1
        val shown = if (collapse) ranked.take(max) else ranked
        val rest = if (collapse) ranked.drop(max) else emptyList()

        val slices = shown.map { DonutSlice(it.id, it.name, it.value, it.color, it.value / total * 100, false, 1, it.hasPage) }.toMutableList()
        if (rest.isNotEmpty()) {
            val value = rest.sumOf { it.value }
            slices.add(DonutSlice(OTHERS_ID, othersName, value, othersColor, value / total * 100, true, rest.size, false))
        }
        return DonutResult(slices, total, ranked.size)
    }

    /** Start and sweep of each slice in degrees, clockwise from twelve o'clock (Canvas: subtract 90 from start). */
    fun angles(slices: List<DonutSlice>, gapDegrees: Double = 1.2): List<Pair<Double, Double>> {
        val gap = if (slices.size > 1) gapDegrees else 0.0
        var at = 0.0
        return slices.map { s ->
            val span = s.share / 100 * 360
            val pair = (at + gap / 2) to max(0.0, span - gap)
            at += span
            pair
        }
    }
}
