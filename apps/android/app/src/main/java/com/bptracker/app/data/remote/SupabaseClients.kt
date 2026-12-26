package com.bptracker.app.data.remote

import com.bptracker.app.BuildConfig
import com.bptracker.app.data.local.MeasurementEntity
import com.bptracker.app.data.local.SyncCursor
import com.bptracker.app.domain.ArmUsed
import com.bptracker.app.domain.CaregiverGrant
import com.bptracker.app.domain.DateFormatting
import com.bptracker.app.domain.GrantStatus
import com.bptracker.app.domain.MedicineDose
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.FlowType
import io.github.jan.supabase.auth.SessionManager
import io.github.jan.supabase.createSupabaseClient
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.engine.okhttp.OkHttp
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.delete
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.parameter
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.time.Instant

/** False in the public build, which has no database: every reading stays on the phone. */
val CLOUD_SYNC_AVAILABLE: Boolean =
    BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_PUBLISHABLE_KEY.isNotBlank()

const val BP_SCHEMA = "bp_tracker"
private const val PUSH_BATCH_SIZE = 200
private const val PULL_PAGE_SIZE = 500

val BpJson = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
}

fun createBpSupabaseClient(sessionManager: SessionManager): SupabaseClient {
    val url = BuildConfig.SUPABASE_URL.ifBlank { "https://unconfigured.supabase.co" }
    val key = BuildConfig.SUPABASE_PUBLISHABLE_KEY.ifBlank { "unconfigured" }
    return createSupabaseClient(supabaseUrl = url, supabaseKey = key) {
        install(Auth) {
            this.sessionManager = sessionManager
            flowType = FlowType.PKCE
            scheme = "bptracker"
            host = "auth-callback"
            alwaysAutoRefresh = CLOUD_SYNC_AVAILABLE
            autoLoadFromStorage = CLOUD_SYNC_AVAILABLE
        }
    }
}

fun createBpHttpClient(): HttpClient = HttpClient(OkHttp) {
    install(ContentNegotiation) {
        json(BpJson)
    }
}

@Serializable
data class RemoteMeasurementDto(
    val id: String,
    @SerialName("user_id") val userId: String,
    val datetime: String,
    val systolic: Int,
    val diastolic: Int,
    val pulse: Int,
    @SerialName("arm_used") val armUsed: String,
    @SerialName("medicine_dose") val medicineDose: String = "none",
    @SerialName("medicine_name") val medicineName: String = "",
    val symptoms: List<String> = listOf("none"),
    val notes: String = "",
    @SerialName("created_at") val createdAt: String,
    @SerialName("updated_at") val updatedAt: String,
    @SerialName("server_updated_at") val serverUpdatedAt: String? = null,
    @SerialName("deleted_at") val deletedAt: String? = null,
)

@Serializable
data class ProfileUpsertDto(
    val id: String,
    @SerialName("display_name") val displayName: String,
    val email: String,
)

@Serializable
data class RemoteGrantDto(
    val id: String,
    @SerialName("patient_id") val patientId: String,
    @SerialName("caregiver_email") val caregiverEmail: String,
    @SerialName("caregiver_user_id") val caregiverUserId: String? = null,
    val status: String = "pending",
    @SerialName("created_at") val createdAt: String,
    @SerialName("accepted_at") val acceptedAt: String? = null,
)

@Serializable
data class CreateGrantDto(
    @SerialName("patient_id") val patientId: String,
    @SerialName("caregiver_email") val caregiverEmail: String,
    val status: String = "pending",
)

@Serializable
private data class AuthSettingsDto(
    @SerialName("disable_signup") val disableSignup: Boolean? = null,
)

data class PullResult(
    val rows: List<MeasurementEntity>,
    val nextCursor: SyncCursor?,
)

/**
 * Direct PostgREST client against the dedicated `bp_tracker` schema using the
 * verified caller's JWT (RLS enforced).
 *
 * Fixes AUDIT D2 & D9:
 * - Pushes in 200-row chunks.
 * - Pulls in 500-row keyset pages `(server_updated_at, id) > (cursorTs, cursorId)`
 *   so PostgREST's 1,000-row cap and shared bulk timestamps never skip rows.
 */
class BpRemoteClient(
    private val http: HttpClient,
    private val supabaseUrl: String = BuildConfig.SUPABASE_URL,
    private val apiKey: String = BuildConfig.SUPABASE_PUBLISHABLE_KEY,
) {
    private val restBase: String get() = "${supabaseUrl.trimEnd('/')}/rest/v1"

    val isConfigured: Boolean
        get() = supabaseUrl.startsWith("https://") && apiKey.isNotBlank() && !supabaseUrl.contains("unconfigured")

    private var lastSyncedProfile: ProfileUpsertDto? = null

    /** Whether anybody may create an account on this project, or null when it could not be asked. */
    suspend fun signUpsOpen(): Boolean? = runCatching {
        val resp = http.get("${supabaseUrl.trimEnd('/')}/auth/v1/settings") { header("apikey", apiKey) }
        if (resp.status.isSuccess()) resp.body<AuthSettingsDto>().disableSignup?.not() else null
    }.getOrNull()

    /**
     * Writes the profile once per process, then again only when it changes. The
     * profile rarely moves, but every sync pass asks for it to be written.
     */
    suspend fun upsertProfileIfChanged(accessToken: String, userId: String, email: String, displayName: String) {
        val profile = profileDto(userId, email, displayName)
        if (profile == lastSyncedProfile) return
        upsertProfile(accessToken, profile)
        lastSyncedProfile = profile
    }

    private fun profileDto(userId: String, email: String, displayName: String) = ProfileUpsertDto(
        id = userId,
        displayName = displayName.trim().take(120),
        email = email.trim().lowercase(),
    )

    private suspend fun upsertProfile(accessToken: String, profile: ProfileUpsertDto) {
        val resp = http.post("$restBase/profiles") {
            header("apikey", apiKey)
            header(HttpHeaders.Authorization, "Bearer $accessToken")
            header("Content-Profile", BP_SCHEMA)
            header("Accept-Profile", BP_SCHEMA)
            header("Prefer", "resolution=merge-duplicates,return=minimal")
            parameter("on_conflict", "id")
            contentType(ContentType.Application.Json)
            setBody(profile)
        }
        if (!resp.status.isSuccess()) {
            throw RemoteApiException(resp.status.value, "Profile sync failed (${resp.status.value})")
        }
    }

    suspend fun pushMeasurements(accessToken: String, userId: String, entities: List<MeasurementEntity>) {
        if (entities.isEmpty()) return
        val dtos = entities.map { e ->
            RemoteMeasurementDto(
                id = e.id,
                userId = userId,
                datetime = Instant.ofEpochMilli(e.datetimeMs).toString(),
                systolic = e.systolic,
                diastolic = e.diastolic,
                pulse = e.pulse,
                armUsed = ArmUsed.fromWire(e.armUsed).wire,
                medicineDose = MedicineDose.fromWire(e.medicineDose).wire,
                medicineName = e.medicineName,
                symptoms = MeasurementEntity.decodeSymptoms(e.symptomsJson).map { it.wire },
                notes = e.notes,
                createdAt = Instant.ofEpochMilli(e.createdAtMs).toString(),
                updatedAt = Instant.ofEpochMilli(e.updatedAtMs).toString(),
                deletedAt = e.deletedAtMs?.let { Instant.ofEpochMilli(it).toString() },
            )
        }
        for (chunk in dtos.chunked(PUSH_BATCH_SIZE)) {
            val resp = http.post("$restBase/measurements") {
                header("apikey", apiKey)
                header(HttpHeaders.Authorization, "Bearer $accessToken")
                header("Content-Profile", BP_SCHEMA)
                header("Accept-Profile", BP_SCHEMA)
                header("Prefer", "resolution=merge-duplicates,return=minimal")
                parameter("on_conflict", "id")
                contentType(ContentType.Application.Json)
                setBody(chunk)
            }
            if (!resp.status.isSuccess()) {
                throw RemoteApiException(resp.status.value, "Push failed (${resp.status.value}): ${resp.bodyAsText().take(200)}")
            }
        }
    }

    suspend fun pullMeasurementsKeyset(
        accessToken: String,
        userId: String,
        initialCursor: SyncCursor?,
    ): PullResult {
        val collected = mutableListOf<MeasurementEntity>()
        var cursor = initialCursor

        while (true) {
            val resp = http.get("$restBase/measurements") {
                header("apikey", apiKey)
                header(HttpHeaders.Authorization, "Bearer $accessToken")
                header("Accept-Profile", BP_SCHEMA)
                parameter(
                    "select",
                    "id,user_id,datetime,systolic,diastolic,pulse,arm_used,medicine_dose,medicine_name,symptoms,notes,created_at,updated_at,server_updated_at,deleted_at",
                )
                parameter("user_id", "eq.$userId")
                parameter("order", "server_updated_at.asc,id.asc")
                parameter("limit", PULL_PAGE_SIZE.toString())
                if (cursor != null) {
                    parameter(
                        "or",
                        "(server_updated_at.gt.${cursor.serverUpdatedAt},and(server_updated_at.eq.${cursor.serverUpdatedAt},id.gt.${cursor.id}))",
                    )
                }
            }
            if (!resp.status.isSuccess()) {
                throw RemoteApiException(resp.status.value, "Pull failed (${resp.status.value})")
            }
            val page: List<RemoteMeasurementDto> = resp.body()
            for (dto in page) {
                collected.add(dto.toEntity())
            }
            val last = page.lastOrNull()
            if (last?.serverUpdatedAt != null) {
                cursor = SyncCursor(serverUpdatedAt = last.serverUpdatedAt, id = last.id)
            }
            if (page.size < PULL_PAGE_SIZE) break
        }
        return PullResult(rows = collected, nextCursor = cursor)
    }

    suspend fun listCaregivers(accessToken: String, patientId: String): List<CaregiverGrant> {
        val resp = http.get("$restBase/caregiver_grants") {
            header("apikey", apiKey)
            header(HttpHeaders.Authorization, "Bearer $accessToken")
            header("Accept-Profile", BP_SCHEMA)
            parameter("select", "id,patient_id,caregiver_email,caregiver_user_id,status,created_at,accepted_at")
            parameter("patient_id", "eq.$patientId")
            parameter("order", "created_at.asc")
        }
        if (!resp.status.isSuccess()) {
            throw RemoteApiException(resp.status.value, "Could not load caregivers (${resp.status.value})")
        }
        return resp.body<List<RemoteGrantDto>>().map { it.toDomain() }
    }

    suspend fun addCaregiver(accessToken: String, patientId: String, normalizedEmail: String): CaregiverGrant {
        val resp = http.post("$restBase/caregiver_grants") {
            header("apikey", apiKey)
            header(HttpHeaders.Authorization, "Bearer $accessToken")
            header("Content-Profile", BP_SCHEMA)
            header("Accept-Profile", BP_SCHEMA)
            header("Prefer", "return=representation")
            contentType(ContentType.Application.Json)
            setBody(CreateGrantDto(patientId = patientId, caregiverEmail = normalizedEmail))
        }
        if (resp.status.value == 409) {
            throw IllegalStateException("That caregiver is already invited.")
        }
        if (!resp.status.isSuccess()) {
            throw RemoteApiException(resp.status.value, "Could not invite caregiver (${resp.status.value})")
        }
        return resp.body<List<RemoteGrantDto>>().first().toDomain()
    }

    suspend fun removeCaregiver(accessToken: String, grantId: String) {
        val resp = http.delete("$restBase/caregiver_grants") {
            header("apikey", apiKey)
            header(HttpHeaders.Authorization, "Bearer $accessToken")
            header("Content-Profile", BP_SCHEMA)
            header("Accept-Profile", BP_SCHEMA)
            parameter("id", "eq.$grantId")
        }
        if (!resp.status.isSuccess()) {
            throw RemoteApiException(resp.status.value, "Could not remove caregiver (${resp.status.value})")
        }
    }

    private fun RemoteMeasurementDto.toEntity(): MeasurementEntity = MeasurementEntity(
        id = id,
        datetimeMs = DateFormatting.parseIsoTimestampMs(datetime),
        systolic = systolic,
        diastolic = diastolic,
        pulse = pulse,
        armUsed = ArmUsed.fromWire(armUsed).wire,
        medicineDose = MedicineDose.fromWire(medicineDose).wire,
        medicineName = medicineName,
        symptomsJson = BpJson.encodeToString(symptoms),
        notes = notes,
        createdAtMs = DateFormatting.parseIsoTimestampMs(createdAt),
        updatedAtMs = DateFormatting.parseIsoTimestampMs(updatedAt),
        syncStatus = MeasurementEntity.SYNC_SYNCED,
        deletedAtMs = deletedAt?.let { DateFormatting.parseIsoTimestampMs(it) },
    )

    private fun RemoteGrantDto.toDomain(): CaregiverGrant = CaregiverGrant(
        id = id,
        patientId = patientId,
        caregiverEmail = caregiverEmail,
        caregiverUserId = caregiverUserId,
        status = GrantStatus.fromWire(status),
        createdAtIso = createdAt,
        acceptedAtIso = acceptedAt,
    )
}

class RemoteApiException(val statusCode: Int, message: String) : Exception(message)
