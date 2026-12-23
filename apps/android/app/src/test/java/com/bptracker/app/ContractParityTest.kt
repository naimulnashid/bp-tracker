package com.bptracker.app

import com.bptracker.app.domain.ArmUsed
import com.bptracker.app.domain.BP_CATEGORIES
import com.bptracker.app.domain.BackupCodec
import com.bptracker.app.domain.BpCategoryId
import com.bptracker.app.domain.BpLimits
import com.bptracker.app.domain.CsvCodec
import com.bptracker.app.domain.DraftValidation
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.MeasurementDraft
import com.bptracker.app.domain.MedicineDose
import com.bptracker.app.domain.PULSE_CATEGORIES
import com.bptracker.app.domain.PulseCategoryId
import com.bptracker.app.domain.PulsePressureBand
import com.bptracker.app.domain.Summary
import com.bptracker.app.domain.Symptom
import com.bptracker.app.domain.UuidV7
import com.bptracker.app.domain.classifyBloodPressure
import com.bptracker.app.domain.classifyPulse
import com.bptracker.app.domain.classifyPulsePressure
import com.bptracker.app.domain.computeStatistics
import com.bptracker.app.domain.pulsePressureOf
import com.bptracker.app.domain.summarize
import com.bptracker.app.domain.validateMeasurementDraft
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/**
 * Executes the exact shared JSON test vectors from `packages/contract/test-vectors.json`
 * plus WCAG 2.1 AA contrast assertions, CSV formula safety & round-trip, and JSON backup tests.
 */
class ContractParityTest {

    @Serializable
    private data class LimitRange(val min: Int, val max: Int)

    @Serializable
    private data class LimitsDto(val systolic: LimitRange, val diastolic: LimitRange, val pulse: LimitRange)

    @Serializable
    private data class BpCase(val name: String, val systolic: Int, val diastolic: Int, val expected: String)

    @Serializable
    private data class PulseCase(val name: String, val pulse: Int, val expected: String)

    @Serializable
    private data class SummaryDto(
        val count: Int,
        val mean: Double,
        val min: Int,
        val max: Int,
        val median: Double,
        val stdDev: Double,
        val p25: Double,
        val p75: Double,
    )

    @Serializable
    private data class SummarizeCase(val name: String, val values: List<Int>, val expected: SummaryDto?)

    @Serializable
    private data class ContractVectors(
        val bpLimits: LimitsDto,
        val bpClassification: List<BpCase>,
        val pulseClassification: List<PulseCase>,
        val summarize: List<SummarizeCase>,
    )

    private val json = Json { ignoreUnknownKeys = true }

    private fun loadVectors(): ContractVectors {
        // Gradle runs app unit tests with cwd = apps/android/app
        val candidates = listOf(
            File("../../../packages/contract/test-vectors.json"),
            File("../../packages/contract/test-vectors.json"),
            File("packages/contract/test-vectors.json"),
        )
        val file = candidates.firstOrNull { it.exists() }
            ?: error("Could not locate packages/contract/test-vectors.json from ${File(".").absolutePath}")
        return json.decodeFromString(ContractVectors.serializer(), file.readText())
    }

    @Test
    fun parity_bpLimits_matchContract() {
        val v = loadVectors()
        assertEquals(v.bpLimits.systolic.min, BpLimits.SYSTOLIC_MIN)
        assertEquals(v.bpLimits.systolic.max, BpLimits.SYSTOLIC_MAX)
        assertEquals(v.bpLimits.diastolic.min, BpLimits.DIASTOLIC_MIN)
        assertEquals(v.bpLimits.diastolic.max, BpLimits.DIASTOLIC_MAX)
        assertEquals(v.bpLimits.pulse.min, BpLimits.PULSE_MIN)
        assertEquals(v.bpLimits.pulse.max, BpLimits.PULSE_MAX)
    }

    @Test
    fun parity_bpClassification_matchesEveryVector() {
        val v = loadVectors()
        assertTrue(v.bpClassification.isNotEmpty())
        for (c in v.bpClassification) {
            val actual = classifyBloodPressure(c.systolic, c.diastolic).id.wire
            assertEquals("Failed case: ${c.name}", c.expected, actual)
        }
    }

    @Test
    fun parity_pulseClassification_matchesEveryVector() {
        val v = loadVectors()
        assertTrue(v.pulseClassification.isNotEmpty())
        for (c in v.pulseClassification) {
            val actual = classifyPulse(c.pulse).id.wire
            assertEquals("Failed case: ${c.name}", c.expected, actual)
        }
    }

    @Test
    fun parity_summarize_matchesEveryVector() {
        val v = loadVectors()
        for (c in v.summarize) {
            val actual = summarize(c.values)
            val expected = c.expected?.let {
                Summary(it.count, it.mean, it.min, it.max, it.median, it.stdDev, it.p25, it.p75)
            }
            assertEquals("Failed summarize case: ${c.name}", expected, actual)
        }
    }

    @Test
    fun wcagContrast_allBadgesClearAA() {
        for (id in BpCategoryId.entries) {
            val meta = BP_CATEGORIES.getValue(id)
            assertTrue("BP $id light contrast < 4.5", contrastRatio(meta.light.onArgb, meta.light.fillArgb) >= 4.5)
            assertTrue("BP $id dark contrast < 4.5", contrastRatio(meta.dark.onArgb, meta.dark.fillArgb) >= 4.5)
        }
        for (id in PulseCategoryId.entries) {
            val meta = PULSE_CATEGORIES.getValue(id)
            assertTrue("Pulse $id light contrast < 4.5", contrastRatio(meta.light.onArgb, meta.light.fillArgb) >= 4.5)
            assertTrue("Pulse $id dark contrast < 4.5", contrastRatio(meta.dark.onArgb, meta.dark.fillArgb) >= 4.5)
        }
    }

    @Test
    fun csvCodec_roundTripsOwnExport_handlesMultilineNotes_andSanitizesFormulas() {
        val m = Measurement(
            id = UuidV7.generate(),
            datetimeMs = Instant.parse("2026-12-20T08:30:00Z").toEpochMilli(),
            systolic = 128,
            diastolic = 82,
            pulse = 72,
            armUsed = ArmUsed.Right,
            medicineDose = MedicineDose.Half,
            medicineName = "=Amlodipine",
            symptoms = listOf(Symptom.Headache, Symptom.Fatigue),
            notes = "Line 1\nLine 2, \"quoted\"",
            createdAtMs = Instant.parse("2026-12-20T08:30:00Z").toEpochMilli(),
            updatedAtMs = Instant.parse("2026-12-20T08:30:00Z").toEpochMilli(),
        )
        val csv = CsvCodec.exportCsv(listOf(m))
        assertTrue("Formula must be prefixed with apostrophe", csv.contains("'=Amlodipine"))

        val parsed = CsvCodec.parseCsv(csv)
        assertTrue("Expected zero parse errors, got ${parsed.errors}", parsed.errors.isEmpty())
        assertEquals(1, parsed.measurements.size)
        val restored = parsed.measurements[0]
        assertEquals(m.id, restored.id)
        assertEquals(m.systolic, restored.systolic)
        assertEquals(m.diastolic, restored.diastolic)
        assertEquals(m.pulse, restored.pulse)
        assertEquals(m.armUsed, restored.armUsed)
        assertEquals(m.medicineDose, restored.medicineDose)
        assertEquals("=Amlodipine", restored.medicineName)
        assertEquals(m.symptoms, restored.symptoms)
        assertEquals(m.notes, restored.notes)
    }

    @Test
    fun csvCodec_parsesLegacySpreadsheetFormat() {
        val legacy = """
            Date,Time,Hand,Systolic,Diastolic,Pulse
            14/4/2026,8:50 AM,Left,120,79,68
            14/4/2026,9:15 PM,Right,135,86,74
        """.trimIndent()
        val parsed = CsvCodec.parseCsv(legacy, zone = ZoneOffset.UTC)
        assertTrue(parsed.errors.isEmpty())
        assertEquals(2, parsed.measurements.size)
        assertEquals(ArmUsed.Left, parsed.measurements[0].armUsed)
        assertEquals(ArmUsed.Right, parsed.measurements[1].armUsed)
    }

    @Test
    fun backupCodec_upgradesLegacyMedicineTakenBoolean() {
        val raw = """
            {
              "schemaVersion": 1,
              "exportedAt": "2026-07-09T08:30:00.000Z",
              "appVersion": "1.0.0",
              "measurements": [
                {
                  "id": "01948c8a-7f2a-7b3c-8d4e-5f6a7b8c9d0e",
                  "datetime": "2026-07-09T08:30:00.000Z",
                  "systolic": 124,
                  "diastolic": 81,
                  "pulse": 70,
                  "armUsed": "left",
                  "medicineTaken": true,
                  "symptoms": ["none"],
                  "notes": "",
                  "createdAt": "2026-07-09T08:30:00.000Z",
                  "updatedAt": "2026-07-09T08:30:00.000Z"
                }
              ]
            }
        """.trimIndent()
        val list = BackupCodec.parseJson(raw).getOrThrow()
        assertEquals(1, list.size)
        assertEquals(MedicineDose.Full, list[0].medicineDose)
    }

    @Test
    fun validation_and_stats_saturdayWeekStart() {
        val nowMs = Instant.parse("2026-12-20T12:00:00Z").toEpochMilli() // Sunday
        val bad = validateMeasurementDraft(
            MeasurementDraft(datetimeMs = nowMs, systolicText = "400", diastolicText = "80", pulseText = "70"),
            nowMs = nowMs,
        )
        assertTrue(bad is DraftValidation.Invalid)

        val satReading = Measurement(
            id = UuidV7.generate(),
            datetimeMs = Instant.parse("2026-12-19T10:00:00Z").toEpochMilli(), // Saturday (same week)
            systolic = 120,
            diastolic = 80,
            pulse = 70,
            armUsed = ArmUsed.Left,
            medicineDose = MedicineDose.Full,
            medicineName = "",
            symptoms = listOf(Symptom.None),
            notes = "",
            createdAtMs = nowMs,
            updatedAtMs = nowMs,
        )
        val friReading = satReading.copy(
            id = UuidV7.generate(),
            datetimeMs = Instant.parse("2026-12-18T10:00:00Z").toEpochMilli(), // Friday (previous week)
        )
        assertNotEquals(satReading.id, friReading.id)
        val stats = computeStatistics(listOf(satReading, friReading), today = LocalDate.of(2026, 12, 20), zone = ZoneOffset.UTC)
        assertEquals(1, stats.thisWeek) // Only Saturday counts in Saturday-start week for Sunday Dec 20
        assertEquals(2, stats.total)
    }

    @Test
    fun pulsePressure_classificationAndBounds() {
        assertEquals(44, pulsePressureOf(124, 80))
        assertEquals(PulsePressureBand.Narrow, classifyPulsePressure(24))
        assertEquals(PulsePressureBand.Normal, classifyPulsePressure(25))
        assertEquals(PulsePressureBand.Normal, classifyPulsePressure(44))
        assertEquals(PulsePressureBand.Normal, classifyPulsePressure(60))
        assertEquals(PulsePressureBand.Wide, classifyPulsePressure(61))
    }

    private fun relativeLuminance(argb: Long): Double {
        fun ch(shift: Int): Double {
            val v = ((argb shr shift) and 0xFFL).toDouble() / 255.0
            return if (v <= 0.03928) v / 12.92 else ((v + 0.055) / 1.055).pow(2.4)
        }
        return 0.2126 * ch(16) + 0.7152 * ch(8) + 0.0722 * ch(0)
    }

    private fun contrastRatio(fg: Long, bg: Long): Double {
        val l1 = relativeLuminance(fg)
        val l2 = relativeLuminance(bg)
        return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)
    }
}
