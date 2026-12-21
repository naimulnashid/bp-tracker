package com.bptracker.app.domain

import androidx.compose.runtime.Immutable
import java.time.Instant

enum class ArmUsed(val wire: String, val label: String) {
    Left("left", "Left Arm"),
    Right("right", "Right Arm");

    companion object {
        fun fromWire(value: String?): ArmUsed =
            if (value.equals("right", ignoreCase = true)) Right else Left
    }
}

enum class MedicineDose(val wire: String, val label: String) {
    Full("full", "Full"),
    Half("half", "Half"),
    None("none", "None");

    val wasTaken: Boolean get() = this != None

    companion object {
        fun fromWire(value: String?, legacyTaken: Boolean? = null): MedicineDose = when (value?.lowercase()) {
            "full" -> Full
            "half" -> Half
            "none" -> None
            else -> if (legacyTaken == true) Full else None
        }
    }
}

enum class Symptom(val wire: String, val label: String) {
    None("none", "None"),
    Headache("headache", "Headache"),
    Dizziness("dizziness", "Dizziness"),
    Weakness("weakness", "Weakness"),
    BlurredVision("blurred_vision", "Blurred vision"),
    ChestDiscomfort("chest_discomfort", "Chest discomfort"),
    Fatigue("fatigue", "Fatigue"),
    Other("other", "Other");

    companion object {
        private val byWire = entries.associateBy { it.wire }
        fun fromWireOrNull(value: String): Symptom? = byWire[value.lowercase().trim()]
    }
}

object BpLimits {
    const val SYSTOLIC_MIN = 40
    const val SYSTOLIC_MAX = 300
    const val DIASTOLIC_MIN = 20
    const val DIASTOLIC_MAX = 200
    const val PULSE_MIN = 20
    const val PULSE_MAX = 250
    const val MEDICINE_NAME_MAX = 100
    const val NOTES_MAX = 1000
    const val CLOCK_SKEW_MS = 60_000L
}

@Immutable
data class Measurement(
    val id: String,
    val datetimeMs: Long,
    val systolic: Int,
    val diastolic: Int,
    val pulse: Int,
    val armUsed: ArmUsed,
    val medicineDose: MedicineDose,
    val medicineName: String,
    val symptoms: List<Symptom>,
    val notes: String,
    val createdAtMs: Long,
    val updatedAtMs: Long,
) {
    val datetimeIso: String get() = Instant.ofEpochMilli(datetimeMs).toString()
    val createdAtIso: String get() = Instant.ofEpochMilli(createdAtMs).toString()
    val updatedAtIso: String get() = Instant.ofEpochMilli(updatedAtMs).toString()
}

data class MeasurementInput(
    val datetimeMs: Long,
    val systolic: Int,
    val diastolic: Int,
    val pulse: Int,
    val armUsed: ArmUsed,
    val medicineDose: MedicineDose,
    val medicineName: String,
    val symptoms: List<Symptom>,
    val notes: String,
)

data class MeasurementDraft(
    val datetimeMs: Long,
    val systolicText: String = "",
    val diastolicText: String = "",
    val pulseText: String = "",
    val armUsed: ArmUsed = ArmUsed.Left,
    val medicineDose: MedicineDose = MedicineDose.None,
    val medicineName: String = "",
    val symptoms: Set<Symptom> = setOf(Symptom.None),
    val notes: String = "",
)

data class ValidationErrors(
    val datetime: String? = null,
    val systolic: String? = null,
    val diastolic: String? = null,
    val pulse: String? = null,
    val medicineName: String? = null,
    val symptoms: String? = null,
    val notes: String? = null,
) {
    val hasAny: Boolean
        get() = listOf(datetime, systolic, diastolic, pulse, medicineName, symptoms, notes).any { it != null }
}

sealed interface DraftValidation {
    data class Valid(val input: MeasurementInput) : DraftValidation
    data class Invalid(val errors: ValidationErrors) : DraftValidation
}

fun validateMeasurementDraft(
    draft: MeasurementDraft,
    nowMs: Long = System.currentTimeMillis(),
): DraftValidation {
    val dtErr = if (draft.datetimeMs > nowMs + BpLimits.CLOCK_SKEW_MS) {
        "Date and time cannot be in the future"
    } else null

    val (sysVal, sysErr) = parseVital(draft.systolicText, "Systolic", BpLimits.SYSTOLIC_MIN, BpLimits.SYSTOLIC_MAX)
    val (diaVal, diaErr) = parseVital(draft.diastolicText, "Diastolic", BpLimits.DIASTOLIC_MIN, BpLimits.DIASTOLIC_MAX)
    val (pulVal, pulErr) = parseVital(draft.pulseText, "Pulse", BpLimits.PULSE_MIN, BpLimits.PULSE_MAX)

    val trimmedMed = draft.medicineName.trim()
    val medErr = if (trimmedMed.length > BpLimits.MEDICINE_NAME_MAX) "Medicine name is too long" else null

    val normalizedSymptoms = if (draft.symptoms.isEmpty()) listOf(Symptom.None) else draft.symptoms.toList()
    val symErr = if (normalizedSymptoms.contains(Symptom.None) && normalizedSymptoms.size > 1) {
        "Unselect 'None' before adding specific symptoms"
    } else null

    val notesErr = if (draft.notes.length > BpLimits.NOTES_MAX) "Notes are too long" else null

    val errors = ValidationErrors(
        datetime = dtErr,
        systolic = sysErr,
        diastolic = diaErr,
        pulse = pulErr,
        medicineName = medErr,
        symptoms = symErr,
        notes = notesErr,
    )
    if (errors.hasAny || sysVal == null || diaVal == null || pulVal == null) {
        return DraftValidation.Invalid(errors)
    }
    return DraftValidation.Valid(
        MeasurementInput(
            datetimeMs = draft.datetimeMs,
            systolic = sysVal,
            diastolic = diaVal,
            pulse = pulVal,
            armUsed = draft.armUsed,
            medicineDose = draft.medicineDose,
            medicineName = trimmedMed,
            symptoms = normalizedSymptoms,
            notes = draft.notes,
        ),
    )
}

private fun parseVital(raw: String, label: String, min: Int, max: Int): Pair<Int?, String?> {
    val s = raw.trim()
    if (s.isEmpty()) return null to "$label is required"
    if (!s.all { it.isDigit() }) return null to "$label must be a whole number"
    val n = s.toIntOrNull() ?: return null to "$label looks too high (above $max)"
    if (n < min) return null to "$label looks too low (below $min)"
    if (n > max) return null to "$label looks too high (above $max)"
    return n to null
}

fun toggleSymptomSelection(current: Set<Symptom>, tapped: Symptom): Set<Symptom> {
    if (tapped == Symptom.None) return setOf(Symptom.None)
    val withoutNone = current - Symptom.None
    val next = if (tapped in withoutNone) withoutNone - tapped else withoutNone + tapped
    return next.ifEmpty { setOf(Symptom.None) }
}

enum class GrantStatus(val wire: String) {
    Pending("pending"),
    Accepted("accepted"),
    Revoked("revoked");

    companion object {
        fun fromWire(value: String?): GrantStatus = when (value?.lowercase()) {
            "accepted" -> Accepted
            "revoked" -> Revoked
            else -> Pending
        }
    }
}

@Immutable
data class CaregiverGrant(
    val id: String,
    val patientId: String,
    val caregiverEmail: String,
    val caregiverUserId: String?,
    val status: GrantStatus,
    val createdAtIso: String,
    val acceptedAtIso: String?,
)

private val EMAIL_REGEX = Regex("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")

fun normalizeAndValidateEmail(raw: String): Result<String> {
    val email = raw.trim().lowercase()
    if (email.isEmpty()) return Result.failure(IllegalArgumentException("Enter an email address"))
    if (email.length > 254) return Result.failure(IllegalArgumentException("That email is too long"))
    if (!EMAIL_REGEX.matches(email)) return Result.failure(IllegalArgumentException("Enter a valid email address"))
    return Result.success(email)
}
