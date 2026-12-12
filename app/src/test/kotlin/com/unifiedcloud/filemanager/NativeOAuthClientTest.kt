package com.unifiedcloud.filemanager

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class NativeOAuthClientTest {
    private lateinit var server: MockWebServer
    private lateinit var client: NativeOAuthClient
    private val json = Json { ignoreUnknownKeys = true }

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        client =
            NativeOAuthClient(
                httpClient = OkHttpClient(),
                clientIdOverride = "test-google-client-id.apps.googleusercontent.com",
                tokenEndpointOverride = server.url("/token").toString(),
            )
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun `rejects non-Google-Drive providers`() {
        val res = client.exchangeCode("DROPBOX", "code", "verifier", "com.unifiedcloud.filemanager://oauth2redirect")
        val obj = json.parseToJsonElement(res).jsonObject
        assertFalse(obj["ok"]?.jsonPrimitive?.booleanOrNull == true)
    }

    @Test
    fun `handles json null fields safely during OAuth token exchange`() {
        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody(
                    """
                    {
                      "access_token": "tok_123",
                      "id_token": null,
                      "refresh_token": null,
                      "expires_in": 3599,
                      "scope": "https://www.googleapis.com/auth/drive"
                    }
                    """.trimIndent(),
                ),
        )

        val res =
            client.exchangeCode(
                provider = "GOOGLE_DRIVE",
                code = "auth_code_1",
                codeVerifier = "pkce_verifier_1",
                redirectUri = "com.unifiedcloud.filemanager://oauth2redirect",
            )
        val obj = json.parseToJsonElement(res).jsonObject
        assertTrue(obj["ok"]?.jsonPrimitive?.booleanOrNull == true)
        assertEquals("tok_123", obj["accessToken"]?.jsonPrimitive?.content)
        assertEquals("", obj["refreshToken"]?.jsonPrimitive?.content)
        assertEquals("", obj["idToken"]?.jsonPrimitive?.content)
    }
}
