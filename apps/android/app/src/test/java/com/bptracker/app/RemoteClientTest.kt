package com.bptracker.app

import com.bptracker.app.data.local.MeasurementEntity
import com.bptracker.app.data.remote.BP_SCHEMA
import com.bptracker.app.data.remote.BpJson
import com.bptracker.app.data.remote.BpRemoteClient
import com.bptracker.app.data.remote.RemoteMeasurementDto
import io.ktor.client.HttpClient
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant

class RemoteClientTest {

    private fun makeDto(index: Int): RemoteMeasurementDto {
        val id = "01948c8a-0000-7000-8000-${index.toString().padStart(12, '0')}"
        return RemoteMeasurementDto(
            id = id,
            userId = "01948c8a-0000-7000-8000-000000000001",
            datetime = "2026-12-20T08:00:00Z",
            systolic = 120,
            diastolic = 80,
            pulse = 70,
            armUsed = "left",
            medicineDose = "full",
            medicineName = "Amlodipine",
            symptoms = listOf("none"),
            notes = "",
            createdAt = "2026-12-20T08:00:00Z",
            updatedAt = "2026-12-20T08:00:00Z",
            serverUpdatedAt = "2026-12-20T08:00:00Z",
            deletedAt = null,
        )
    }

    @Test
    fun pullMeasurementsKeyset_paginatesAcross500RowPages_withBpTrackerSchemaHeader() = runTest {
        var callCount = 0
        val seenProfiles = mutableListOf<String?>()
        val seenOrParams = mutableListOf<String?>()

        val engine = MockEngine { request ->
            callCount += 1
            seenProfiles.add(request.headers["Accept-Profile"])
            seenOrParams.add(request.url.parameters["or"])
            val page = if (callCount == 1) {
                (1..500).map { makeDto(it) }
            } else {
                (501..525).map { makeDto(it) }
            }
            respond(
                content = BpJson.encodeToString(page),
                status = HttpStatusCode.OK,
                headers = headersOf(HttpHeaders.ContentType, "application/json"),
            )
        }
        val http = HttpClient(engine) { install(ContentNegotiation) { json(BpJson) } }
        val client = BpRemoteClient(http, "https://example.supabase.co", "test-key")

        val result = client.pullMeasurementsKeyset("jwt", "01948c8a-0000-7000-8000-000000000001", null)

        assertEquals(2, callCount)
        assertEquals(listOf(BP_SCHEMA, BP_SCHEMA), seenProfiles)
        assertEquals(null, seenOrParams[0])
        assertTrue(seenOrParams[1]?.contains("01948c8a-0000-7000-8000-000000000500") == true)
        assertEquals(525, result.rows.size)
        assertNotNull(result.nextCursor)
        assertEquals("01948c8a-0000-7000-8000-000000000525", result.nextCursor!!.id)
    }

    @Test
    fun upsertProfileIfChanged_writesOnceUntilProfileChangesAndRetriesAfterFailure() = runTest {
        var postCount = 0
        val engine = MockEngine {
            postCount += 1
            respond("", if (postCount == 1) HttpStatusCode.InternalServerError else HttpStatusCode.Created)
        }
        val http = HttpClient(engine) { install(ContentNegotiation) { json(BpJson) } }
        val client = BpRemoteClient(http, "https://example.supabase.co", "test-key")

        assertTrue(runCatching { client.upsertProfileIfChanged("jwt", "u1", "a@example.com", "A") }.isFailure)
        client.upsertProfileIfChanged("jwt", "u1", "a@example.com", "A")
        client.upsertProfileIfChanged("jwt", "u1", "a@example.com", "A")
        assertEquals(2, postCount) // failed write retried, repeat skipped
        client.upsertProfileIfChanged("jwt", "u1", "a@example.com", "B")
        client.upsertProfileIfChanged("jwt", "u2", "a@example.com", "B")
        assertEquals(4, postCount)
    }

    @Test
    fun pushMeasurements_batchesInChunksOf200() = runTest {
        var postCount = 0
        val engine = MockEngine { request ->
            postCount += 1
            assertEquals(BP_SCHEMA, request.headers["Content-Profile"])
            respond("", HttpStatusCode.Created)
        }
        val http = HttpClient(engine) { install(ContentNegotiation) { json(BpJson) } }
        val client = BpRemoteClient(http, "https://example.supabase.co", "test-key")
        val now = Instant.parse("2026-12-20T08:00:00Z").toEpochMilli()
        val entities = (1..450).map { i ->
            MeasurementEntity(
                id = "01948c8a-0000-7000-8000-${i.toString().padStart(12, '0')}",
                datetimeMs = now,
                systolic = 120,
                diastolic = 80,
                pulse = 70,
                armUsed = "left",
                medicineDose = "none",
                medicineName = "",
                symptomsJson = "[\"none\"]",
                notes = "",
                createdAtMs = now,
                updatedAtMs = now,
                syncStatus = MeasurementEntity.SYNC_PENDING,
                deletedAtMs = null,
            )
        }

        client.pushMeasurements("jwt", "01948c8a-0000-7000-8000-000000000001", entities)
        assertEquals(3, postCount) // 200 + 200 + 50
    }

    @Test
    fun signUpsOpen_followsTheProjectSetting_andIsUnknownWhenItCannotBeAsked() = runTest {
        suspend fun ask(body: String, status: HttpStatusCode = HttpStatusCode.OK): Boolean? {
            val engine = MockEngine { request ->
                assertEquals("/auth/v1/settings", request.url.encodedPath)
                respond(body, status, headersOf(HttpHeaders.ContentType, "application/json"))
            }
            val http = HttpClient(engine) { install(ContentNegotiation) { json(BpJson) } }
            return BpRemoteClient(http, "https://example.supabase.co", "test-key").signUpsOpen()
        }
        assertEquals(false, ask("""{"disable_signup":true,"external":{}}"""))
        assertEquals(true, ask("""{"disable_signup":false}"""))
        assertEquals(null, ask("{}"))
        assertEquals(null, ask("{}", HttpStatusCode.InternalServerError))
    }
}
