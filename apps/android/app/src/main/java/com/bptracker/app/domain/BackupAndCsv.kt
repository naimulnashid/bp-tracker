package com.bptracker.app.domain

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * Formula-injection-safe RFC 4180 CSV codec supporting BOTH:
 * 1. BP Tracker's own exported CSV format (round-trip preserving all fields)
 * 2. Legacy spreadsheet CSV exports (Date, Time, Hand/Arm, Systolic, Diastolic, Pulse)
 */
object CsvCodec {
    private val FORMULA_PREFIX = Regex("^[\\t\\r ]*[=+\\-@]|^[\\t\\r]")

    private val EXPORT_HEADERS = listOf(
        "id",
        "datetime",
        "systolic",
        "diastolic",
        "pulse",
        "bpCategory",
        "armUsed",
        "medicineDose",
        "medicineName",
        "symptoms",
        "notes",
        "createdAt",
        "updatedAt",
    )

    private val LEGACY_DATETIME_FORMATTERS = listOf(
        DateTimeFormatter.ofPattern("d/M/yyyy h:mm a", Locale.US),
        DateTimeFormatter.ofPattern("d/M/yyyy H:mm", Locale.US),
        DateTimeFormatter.ofPattern("d-M-yyyy h:mm a", Locale.US),
        DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm", Locale.US),
        DateTimeFormatter.ofPattern("yyyy-MM-dd H:mm", Locale.US),
        DateTimeFormatter.ofPattern("d/M/yy h:mm a", Locale.US),
    )

    fun sanitizeCell(value: Any?): String {
        if (value is Number || value is Boolean) return value.toString()
        val raw = value?.toString().orEmpty()
        return if (FORMULA_PREFIX.containsMatchIn(raw)) "'$raw" else raw
    }

    fun formatCell(value: Any?): String {
        val safe = sanitizeCell(value)
        return if (safe.any { it == ',' || it == '"' || it == '\n' || it == '\r' }) {
            "\"${safe.replace("\"", "\"\"")}\""
        } else {
            safe
        }
    }

    fun exportCsv(measurements: List<Measurement>): String {
        val sb = StringBuilder()
        sb.append(EXPORT_HEADERS.joinToString(","))
        for (m in measurements) {
            sb.append('\n')
            val cols = listOf<Any?>(
                m.id,
                m.datetimeIso,
                m.systolic,
                m.diastolic,
                m.pulse,
                classifyMeasurement(m).label,
                m.armUsed.wire,
                m.medicineDose.wire,
                m.medicineName,
                m.symptoms.joinToString("|") { it.wire },
                m.notes,
                m.createdAtIso,
                m.updatedAtIso,
            )
            sb.append(cols.joinToString(",") { formatCell(it) })
        }
        return sb.toString()
    }

    data class CsvRowError(val rowNumber: Int, val reason: String)
    data class CsvParseResult(val measurements: List<Measurement>, val errors: List<CsvRowError>)

    /** Full RFC 4180 parser handling quoted newlines inside notes cleanly. */
    fun parseRfc4180(input: String): List<List<String>> {
        val text = input.removePrefix("\uFEFF")
        val rows = mutableListOf<List<String>>()
        val currentRow = mutableListOf<String>()
        val field = StringBuilder()
        var inQuotes = false
        var i = 0
        while (i < text.length) {
            val ch = text[i]
            if (inQuotes) {
                if (ch == '"') {
                    if (i + 1 < text.length && text[i + 1] == '"') {
                        field.append('"')
                        i += 2
                        continue
                    } else {
                        inQuotes = false
                    }
                } else {
                    field.append(ch)
                }
            } else {
                when (ch) {
                    '"' -> inQuotes = true
                    ',' -> {
                        currentRow.add(field.toString())
                        field.setLength(0)
                    }
                    '\r' -> {
                        if (i + 1 < text.length && text[i + 1] == '\n') i++
                        currentRow.add(field.toString())
                        field.setLength(0)
                        if (currentRow.any { it.isNotBlank() }) rows.add(currentRow.toList())
                        currentRow.clear()
                    }
                    '\n' -> {
                        currentRow.add(field.toString())
                        field.setLength(0)
                        if (currentRow.any { it.isNotBlank() }) rows.add(currentRow.toList())
                        currentRow.clear()
                    }
                    else -> field.append(ch)
                }
            }
            i++
        }
        if (field.isNotEmpty() || currentRow.isNotEmpty()) {
            currentRow.add(field.toString())
            if (currentRow.any { it.isNotBlank() }) rows.add(currentRow.toList())
        }
        return rows
    }

    fun parseCsv(
        text: String,
        makeId: () -> String = { UuidV7.generate() },
        nowMs: Long = System.currentTimeMillis(),
        zone: ZoneId = ZoneId.systemDefault(),
    ): CsvParseResult {
        val rows = parseRfc4180(text)
        if (rows.size < 2) {
            return CsvParseResult(emptyList(), listOf(CsvRowError(1, "File has no data rows.")))
        }
        val norm = { s: String -> s.lowercase().replace(Regex("[\\s_-]+"), "") }
        val header = rows[0].map(norm)
        fun col(vararg names: String): Int = names.firstNotNullOfOrNull { n ->
            header.indexOf(n).takeIf { it >= 0 }
        } ?: -1

        val idxDatetime = col("datetime", "timestamp")
        val idxDate = col("date")
        val idxTime = col("time")
        val idxSys = col("systolic", "sys")
        val idxDia = col("diastolic", "dia")
        val idxPulse = col("pulse", "heartrate")
        val idxArm = col("armused", "hand", "arm")
        val idxDose = col("medicinedose", "dose")
        val idxMedName = col("medicinename", "medicine")
        val idxSymptoms = col("symptoms")
        val idxNotes = col("notes")
        val idxId = col("id")
        val idxCreatedAt = col("createdat")
        val idxUpdatedAt = col("updatedat")

        val hasDateCol = idxDatetime >= 0 || idxDate >= 0
        if (!hasDateCol || idxSys < 0 || idxDia < 0 || idxPulse < 0) {
            return CsvParseResult(
                emptyList(),
                listOf(CsvRowError(1, "Missing required columns (datetime or date, systolic, diastolic, pulse).")),
            )
        }

        val measurements = mutableListOf<Measurement>()
        val errors = mutableListOf<CsvRowError>()
        val seenKeys = HashSet<String>()

        for (r in 1 until rows.size) {
            val cells = rows[r]
            fun at(idx: Int): String = if (idx in cells.indices) cells[idx].trim() else ""

            val datetimeMs = if (idxDatetime >= 0 && at(idxDatetime).isNotEmpty()) {
                parseIsoOrLegacy(at(idxDatetime), "", zone)
            } else {
                parseIsoOrLegacy(at(idxDate), at(idxTime), zone)
            }
            if (datetimeMs == null) {
                errors.add(CsvRowError(r + 1, "Unrecognised date/time."))
                continue
            }

            val sys = at(idxSys).toIntOrNull()?.takeIf { it in BpLimits.SYSTOLIC_MIN..BpLimits.SYSTOLIC_MAX }
            val dia = at(idxDia).toIntOrNull()?.takeIf { it in BpLimits.DIASTOLIC_MIN..BpLimits.DIASTOLIC_MAX }
            val pulse = at(idxPulse).toIntOrNull()?.takeIf { it in BpLimits.PULSE_MIN..BpLimits.PULSE_MAX }
            if (sys == null || dia == null || pulse == null) {
                errors.add(CsvRowError(r + 1, "Systolic, diastolic, or pulse is missing or out of range."))
                continue
            }

            val arm = if (norm(at(idxArm)).startsWith("r")) ArmUsed.Right else ArmUsed.Left
            val dose = MedicineDose.fromWire(at(idxDose).ifEmpty { null })
            val medName = stripCsvQuotePrefix(at(idxMedName)).take(BpLimits.MEDICINE_NAME_MAX)
            val notes = stripCsvQuotePrefix(at(idxNotes)).take(BpLimits.NOTES_MAX)
            val rawSymptoms = at(idxSymptoms)
            val symptoms = if (rawSymptoms.isEmpty()) {
                listOf(Symptom.None)
            } else {
                rawSymptoms.split('|', ';')
                    .mapNotNull { Symptom.fromWireOrNull(it) }
                    .distinct()
                    .ifEmpty { listOf(Symptom.None) }
            }

            val existingId = at(idxId).takeIf { isUuid(it) }
            val createdMs = parseInstantOrNull(at(idxCreatedAt)) ?: nowMs
            val updatedMs = parseInstantOrNull(at(idxUpdatedAt)) ?: nowMs

            val candidate = Measurement(
                id = existingId ?: makeId(),
                datetimeMs = datetimeMs,
                systolic = sys,
                diastolic = dia,
                pulse = pulse,
                armUsed = arm,
                medicineDose = dose,
                medicineName = medName,
                symptoms = symptoms,
                notes = notes,
                createdAtMs = createdMs,
                updatedAtMs = updatedMs,
            )
            val dedupeKey = dedupeKey(candidate)
            if (seenKeys.add(dedupeKey)) {
                measurements.add(candidate)
            }
        }
        return CsvParseResult(measurements, errors)
    }

    fun dedupeKey(m: Measurement): String {
        val minuteBucket = m.datetimeMs / 60_000L
        return "$minuteBucket|${m.armUsed.wire}|${m.systolic}|${m.diastolic}|${m.pulse}"
    }

    private fun stripCsvQuotePrefix(s: String): String =
        if (s.startsWith("'") && s.length > 1 && FORMULA_PREFIX.containsMatchIn(s.substring(1))) {
            s.substring(1)
        } else s

    private fun parseInstantOrNull(s: String): Long? =
        if (s.isBlank()) null else runCatching { DateFormatting.parseIsoTimestampMs(s) }.getOrNull()

    private fun parseIsoOrLegacy(dateStr: String, timeStr: String, zone: ZoneId): Long? {
        parseInstantOrNull(dateStr)?.let { return it }
        val combined = "$dateStr $timeStr".trim()
        for (fmt in LEGACY_DATETIME_FORMATTERS) {
            val parsed = runCatching {
                LocalDateTime.parse(combined, fmt).atZone(zone).toInstant().toEpochMilli()
            }.getOrNull()
            if (parsed != null) return parsed
        }
        return null
    }

    private val UUID_REGEX = Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
    private fun isUuid(s: String): Boolean = UUID_REGEX.matches(s)
}

/**
 * Versioned JSON backup codec matching `@bp-tracker/schema`'s BackupFileSchema
 * (including legacy `medicineTaken` boolean upgrades).
 */
object BackupCodec {
    const val SCHEMA_VERSION = 1

    private val json = Json {
        prettyPrint = true
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    @Serializable
    data class BackupMeasurementDto(
        val id: String,
        val datetime: String,
        val systolic: Int,
        val diastolic: Int,
        val pulse: Int,
        val armUsed: String,
        val medicineDose: String,
        val medicineName: String = "",
        val symptoms: List<String> = listOf("none"),
        val notes: String = "",
        val createdAt: String,
        val updatedAt: String,
    )

    @Serializable
    data class BackupEnvelopeDto(
        val schemaVersion: Int,
        val exportedAt: String,
        val appVersion: String,
        val measurements: List<BackupMeasurementDto>,
    )

    fun exportJson(measurements: List<Measurement>, appVersion: String, nowMs: Long = System.currentTimeMillis()): String {
        val envelope = BackupEnvelopeDto(
            schemaVersion = SCHEMA_VERSION,
            exportedAt = Instant.ofEpochMilli(nowMs).toString(),
            appVersion = appVersion,
            measurements = measurements.map { m ->
                BackupMeasurementDto(
                    id = m.id,
                    datetime = m.datetimeIso,
                    systolic = m.systolic,
                    diastolic = m.diastolic,
                    pulse = m.pulse,
                    armUsed = m.armUsed.wire,
                    medicineDose = m.medicineDose.wire,
                    medicineName = m.medicineName,
                    symptoms = m.symptoms.map { it.wire },
                    notes = m.notes,
                    createdAt = m.createdAtIso,
                    updatedAt = m.updatedAtIso,
                )
            },
        )
        return json.encodeToString(BackupEnvelopeDto.serializer(), envelope)
    }

    fun parseJson(raw: String): Result<List<Measurement>> = runCatching {
        val root = json.parseToJsonElement(raw).jsonObject
        val version = root["schemaVersion"]?.jsonPrimitive?.intOrNull
            ?: error("Missing schemaVersion")
        require(version == SCHEMA_VERSION) { "Unsupported backup schema version: $version" }
        val arr: JsonArray = root["measurements"]?.jsonArray ?: error("Missing measurements array")
        arr.map { el ->
            val obj: JsonObject = el.jsonObject
            val id = obj["id"]?.jsonPrimitive?.contentOrNull ?: error("Missing id")
            val dt = DateFormatting.parseIsoTimestampMs(obj["datetime"]?.jsonPrimitive?.contentOrNull ?: error("Missing datetime"))
            val sys = obj["systolic"]?.jsonPrimitive?.intOrNull ?: error("Missing systolic")
            val dia = obj["diastolic"]?.jsonPrimitive?.intOrNull ?: error("Missing diastolic")
            val pulse = obj["pulse"]?.jsonPrimitive?.intOrNull ?: error("Missing pulse")
            require(sys in BpLimits.SYSTOLIC_MIN..BpLimits.SYSTOLIC_MAX) { "Systolic out of range" }
            require(dia in BpLimits.DIASTOLIC_MIN..BpLimits.DIASTOLIC_MAX) { "Diastolic out of range" }
            require(pulse in BpLimits.PULSE_MIN..BpLimits.PULSE_MAX) { "Pulse out of range" }
            val arm = ArmUsed.fromWire(obj["armUsed"]?.jsonPrimitive?.contentOrNull)
            val legacyTaken = obj["medicineTaken"]?.jsonPrimitive?.booleanOrNull
            val dose = MedicineDose.fromWire(obj["medicineDose"]?.jsonPrimitive?.contentOrNull, legacyTaken)
            val medName = obj["medicineName"]?.jsonPrimitive?.contentOrNull.orEmpty().take(BpLimits.MEDICINE_NAME_MAX)
            val symptoms = obj["symptoms"]?.jsonArray
                ?.mapNotNull { s -> s.jsonPrimitive.contentOrNull?.let { Symptom.fromWireOrNull(it) } }
                ?.distinct()
                ?.ifEmpty { listOf(Symptom.None) }
                ?: listOf(Symptom.None)
            val notes = obj["notes"]?.jsonPrimitive?.contentOrNull.orEmpty().take(BpLimits.NOTES_MAX)
            val createdAt = DateFormatting.parseIsoTimestampMs(obj["createdAt"]?.jsonPrimitive?.contentOrNull ?: error("Missing createdAt"))
            val updatedAt = DateFormatting.parseIsoTimestampMs(obj["updatedAt"]?.jsonPrimitive?.contentOrNull ?: error("Missing updatedAt"))
            Measurement(
                id = id,
                datetimeMs = dt,
                systolic = sys,
                diastolic = dia,
                pulse = pulse,
                armUsed = arm,
                medicineDose = dose,
                medicineName = medName,
                symptoms = symptoms,
                notes = notes,
                createdAtMs = createdAt,
                updatedAtMs = updatedAt,
            )
        }
    }
}
