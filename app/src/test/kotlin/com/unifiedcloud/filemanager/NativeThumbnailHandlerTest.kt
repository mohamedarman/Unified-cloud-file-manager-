package com.unifiedcloud.filemanager

import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class NativeThumbnailHandlerTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var server: MockWebServer
    private lateinit var cacheDir: File

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        cacheDir = tempFolder.newFolder("thumbs")
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun `downloads image once persists disk cache and serves cache hit without network`() {
        server.enqueue(
            MockResponse()
                .setResponseCode(HTTP_OK)
                .setBody(Buffer().write(SAMPLE_JPEG_BYTES)),
        )

        val handler =
            NativeThumbnailHandler(
                cacheDir = cacheDir,
                tokenProvider = { _, _ -> "live_tok_1" },
                httpClient = OkHttpClient(),
                driveApiBaseUrl = server.url("").toString().trimEnd('/'),
                imageTranscoder = { raw, _ -> raw },
                warnLogger = { _, _ -> },
            )

        val first = handler.handleThumbnailRequest(ACCOUNT_PRIMARY, "photo_1", "image/jpeg", null, "123")
        assertEquals(HTTP_OK, first.statusCode)
        assertArrayEquals(SAMPLE_JPEG_BYTES, first.bytes)
        assertEquals(1, server.requestCount)

        val recorded = server.takeRequest()
        assertEquals("Bearer live_tok_1", recorded.getHeader("Authorization"))
        assertTrue(recorded.path?.contains("/drive/v3/files/photo_1?alt=media") == true)

        val second = handler.handleThumbnailRequest(ACCOUNT_PRIMARY, "photo_1", "image/jpeg", null, "123")
        assertEquals(HTTP_OK, second.statusCode)
        assertArrayEquals(SAMPLE_JPEG_BYTES, second.bytes)
        assertEquals(1, server.requestCount)
    }

    @Test
    fun `forces token refresh and retries when Drive API returns 401`() {
        server.enqueue(MockResponse().setResponseCode(HTTP_UNAUTHORIZED))
        server.enqueue(MockResponse().setResponseCode(HTTP_OK).setBody(Buffer().write(SAMPLE_RECOVERY_BYTES)))

        var refreshCalls = 0
        val handler =
            NativeThumbnailHandler(
                cacheDir = cacheDir,
                tokenProvider = { _, forceRefresh ->
                    if (forceRefresh) {
                        refreshCalls += 1
                        "refreshed_tok_2"
                    } else {
                        "stale_tok_1"
                    }
                },
                httpClient = OkHttpClient(),
                driveApiBaseUrl = server.url("").toString().trimEnd('/'),
                imageTranscoder = { raw, _ -> raw },
                warnLogger = { _, _ -> },
            )

        val res = handler.handleThumbnailRequest(ACCOUNT_SECONDARY, "img_401", "image/png", null)
        assertEquals(HTTP_OK, res.statusCode)
        assertArrayEquals(SAMPLE_RECOVERY_BYTES, res.bytes)
        assertEquals(1, refreshCalls)
        assertEquals(2, server.requestCount)
        assertEquals("Bearer stale_tok_1", server.takeRequest().getHeader("Authorization"))
        assertEquals("Bearer refreshed_tok_2", server.takeRequest().getHeader("Authorization"))
    }

    @Test
    fun `purges only disconnected account thumbnails on disk`() {
        val fileAcct1 = File(cacheDir, "acct_${ACCOUNT_PRIMARY}_fileA.jpg").apply { writeBytes(SAMPLE_JPEG_BYTES) }
        val fileAcct2 = File(cacheDir, "acct_${ACCOUNT_SECONDARY}_fileA.jpg").apply { writeBytes(SAMPLE_JPEG_BYTES) }

        NativeThumbnailHandler.purgeAccountCacheDir(cacheDir, ACCOUNT_PRIMARY)

        assertFalse(fileAcct1.exists())
        assertTrue(fileAcct2.exists())
    }

    private companion object {
        const val HTTP_OK = 200
        const val HTTP_UNAUTHORIZED = 401
        const val ACCOUNT_PRIMARY = 10L
        const val ACCOUNT_SECONDARY = 22L
        val SAMPLE_JPEG_BYTES = byteArrayOf(0x01, 0x02, 0x03, 0x04)
        val SAMPLE_RECOVERY_BYTES = byteArrayOf(0x05, 0x04, 0x03, 0x02, 0x01)
    }
}
