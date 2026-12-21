package com.bptracker.app.data.local

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import com.bptracker.app.domain.ArmUsed
import com.bptracker.app.domain.Measurement
import com.bptracker.app.domain.MedicineDose
import com.bptracker.app.domain.Symptom
import kotlinx.serialization.json.Json

@Entity(
    tableName = "measurements",
    indices = [
        Index(value = ["deleted_at_ms", "datetime_ms"]),
        Index(value = ["sync_status"]),
    ],
)
data class MeasurementEntity(
    @PrimaryKey val id: String,
    @ColumnInfo(name = "datetime_ms") val datetimeMs: Long,
    val systolic: Int,
    val diastolic: Int,
    val pulse: Int,
    @ColumnInfo(name = "arm_used") val armUsed: String,
    @ColumnInfo(name = "medicine_dose") val medicineDose: String,
    @ColumnInfo(name = "medicine_name") val medicineName: String,
    @ColumnInfo(name = "symptoms_json") val symptomsJson: String,
    val notes: String,
    @ColumnInfo(name = "created_at_ms") val createdAtMs: Long,
    @ColumnInfo(name = "updated_at_ms") val updatedAtMs: Long,
    @ColumnInfo(name = "sync_status") val syncStatus: String,
    @ColumnInfo(name = "deleted_at_ms") val deletedAtMs: Long?,
) {
    fun toDomain(): Measurement = Measurement(
        id = id,
        datetimeMs = datetimeMs,
        systolic = systolic,
        diastolic = diastolic,
        pulse = pulse,
        armUsed = ArmUsed.fromWire(armUsed),
        medicineDose = MedicineDose.fromWire(medicineDose),
        medicineName = medicineName,
        symptoms = decodeSymptoms(symptomsJson),
        notes = notes,
        createdAtMs = createdAtMs,
        updatedAtMs = updatedAtMs,
    )

    companion object {
        const val SYNC_PENDING = "pending"
        const val SYNC_SYNCED = "synced"

        private val json = Json { ignoreUnknownKeys = true }

        fun fromDomain(
            m: Measurement,
            syncStatus: String = SYNC_PENDING,
            deletedAtMs: Long? = null,
        ): MeasurementEntity = MeasurementEntity(
            id = m.id,
            datetimeMs = m.datetimeMs,
            systolic = m.systolic,
            diastolic = m.diastolic,
            pulse = m.pulse,
            armUsed = m.armUsed.wire,
            medicineDose = m.medicineDose.wire,
            medicineName = m.medicineName,
            symptomsJson = json.encodeToString(m.symptoms.map { it.wire }),
            notes = m.notes,
            createdAtMs = m.createdAtMs,
            updatedAtMs = m.updatedAtMs,
            syncStatus = syncStatus,
            deletedAtMs = deletedAtMs,
        )

        fun decodeSymptoms(raw: String): List<Symptom> = runCatching {
            json.decodeFromString<List<String>>(raw)
                .mapNotNull { Symptom.fromWireOrNull(it) }
                .distinct()
                .ifEmpty { listOf(Symptom.None) }
        }.getOrElse { listOf(Symptom.None) }
    }
}
