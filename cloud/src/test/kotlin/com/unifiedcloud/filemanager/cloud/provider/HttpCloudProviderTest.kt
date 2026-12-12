package com.unifiedcloud.filemanager.cloud.provider

import com.unifiedcloud.filemanager.cloud.google.quota.QuotaGovernor
import com.unifiedcloud.filemanager.domain.error.AppError
import com.unifiedcloud.filemanager.domain.model.ByteRange
import com.unifiedcloud.filemanager.domain.model.FileQuery
import com.unifiedcloud.filemanager.domain.model.LocalAccountId
import com.unifiedcloud.filemanager.domain.model.ProviderFileId
import com.unifiedcloud.filemanager.domain.model.ProviderId
import com.unifiedcloud.filemanager.domain.model.TransferDestination
import com.unifiedcloud.filemanager.domain.util.appErrorOrNull
import kotlinx.coroutines.test.runTest
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.ByteArrayInputStream
import java.util.concurrent.atomic.AtomicInteger

class HttpCloudProviderTest {
    private lateinit var server: MockWebServer
    private lateinit var provider: HttpCloudProvider
    private val account = LocalAccountId(1L)

    private val parents =
        mapOf(
            ProviderFileId("child_folder") to ProviderFileId("parent_folder"),
        )

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        provider =
            HttpCloudProvider(
                providerId = ProviderId.GOOGLE_DRIVE,
                httpClient = OkHttpClient(),
                tokenProvider = { Result.success("test_bearer_token") },
                quotaGovernor = QuotaGovernor(),
                baseUrlOverride = server.url("/drive/v3").toString(),
                parentLookup = { parents[it] },
            )
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun `getQuotaInfo parses live storageQuota response`() =
        runTest {
            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody("""{"storageQuota":{"usage":"5242880","limit":"104857600"}}"""),
            )

            val result = provider.getQuotaInfo(account)
            assertTrue(result.isSuccess)
            val quota = result.getOrThrow()
            assertEquals(5_242_880L, quota.usedBytes)
            assertEquals(104_857_600L, quota.limitBytes)
        }

    @Test
    fun `listFiles parses files and nextPageToken and handles json null fields`() =
        runTest {
            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody(
                        """
                        {
                          "nextPageToken": "page_2",
                          "files": [
                            {
                              "id": "file_1",
                              "name": "Q4_Report.pdf",
                              "mimeType": "application/pdf",
                              "size": "2048",
                              "starred": true,
                              "trashed": false,
                              "thumbnailLink": null,
                              "webViewLink": "https://drive.google.com/file/d/file_1/view"
                            }
                          ]
                        }
                        """.trimIndent(),
                    ),
            )

            val result = provider.listFiles(FileQuery(accountId = account, parentFolderId = null))
            assertTrue(result.isSuccess)
            val page = result.getOrThrow()
            assertEquals("page_2", page.nextPageToken)
            assertEquals(1, page.items.size)
            val file = page.items.first()
            assertEquals("Q4_Report.pdf", file.name)
            assertEquals(null, file.thumbnailLink)
            assertEquals("https://drive.google.com/file/d/file_1/view", file.webViewLink)

            val recorded = server.takeRequest()
            assertEquals("Bearer test_bearer_token", recorded.getHeader("Authorization"))
        }

    @Test
    fun `zero-byte upload uses multipart uploadType and completes cleanly`() =
        runTest {
            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody(
                        """
                        {
                          "id": "empty_1",
                          "name": "empty.txt",
                          "mimeType": "text/plain",
                          "size": "0"
                        }
                        """.trimIndent(),
                    ),
            )

            val progressUpdates = mutableListOf<Pair<Long, Long?>>()
            val result =
                provider.upload(
                    accountId = account,
                    source = ByteArrayInputStream(ByteArray(0)),
                    parentFolderId = ProviderFileId("parent_folder"),
                    name = "empty.txt",
                    mimeType = "text/plain",
                    sizeBytes = 0L,
                    onProgress = { transferred, total ->
                        progressUpdates.add(transferred to total)
                    },
                )

            assertTrue(result.isSuccess)
            assertEquals(0L, result.getOrThrow().sizeBytes)
            assertTrue(progressUpdates.contains(0L to 0L))

            val recorded = server.takeRequest()
            assertTrue(recorded.path?.contains("uploadType=multipart") == true)
            val bodyStr = recorded.body.readUtf8()
            assertTrue(bodyStr.contains("empty.txt"))
            assertTrue(bodyStr.contains("parent_folder"))
        }

    @Test
    fun `move rejects cycles and sends removeParents when moving to another parent`() =
        runTest {
            val parent = ProviderFileId("parent_folder")
            val child = ProviderFileId("child_folder")

            val selfMove = provider.move(account, parent, parent)
            assertFalse(selfMove.isSuccess)

            val descendantMove = provider.move(account, parent, child)
            assertFalse(descendantMove.isSuccess)
            assertEquals(0, server.requestCount)

            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody(
                        """{"id":"child_folder","name":"Child","mimeType":"application/vnd.google-apps.folder"}""",
                    ),
            )
            val rootMove = provider.move(account, child, null)
            assertTrue(rootMove.isSuccess)
            val recorded = server.takeRequest()
            assertTrue(recorded.path?.contains("addParents=root") == true)
            assertTrue(recorded.path?.contains("removeParents=parent_folder") == true)
        }

    @Test
    fun `download and downloadRange stream bytes and send Range header`() =
        runTest {
            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody("hello-cloud-bytes"),
            )
            server.enqueue(
                MockResponse()
                    .setResponseCode(206)
                    .setBody("cloud"),
            )

            val destination =
                object : TransferDestination {
                    override val logLabel: String = "test-sink"
                }
            val result = provider.download(account, ProviderFileId("file_1"), destination)
            assertTrue(result.isSuccess)
            val content = result.getOrThrow().use { it.openStream().readBytes().decodeToString() }
            assertEquals("hello-cloud-bytes", content)
            server.takeRequest()

            val rangeResult = provider.downloadRange(account, ProviderFileId("file_1"), ByteRange(6L, 10L))
            assertTrue(rangeResult.isSuccess)
            val rangedBytes = rangeResult.getOrThrow().use { it.openStream().readBytes().decodeToString() }
            assertEquals("cloud", rangedBytes)
            val rangedReq = server.takeRequest()
            assertEquals("bytes=6-10", rangedReq.getHeader("Range"))
        }

    @Test
    fun `getRecentFiles requests non-trashed files ordered by recency and getRevisionContent fetches revision`() =
        runTest {
            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody("""{"files":[{"id":"recent_1","name":"Deck.pdf","mimeType":"application/pdf"}]}"""),
            )
            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody("rev-1-bytes"),
            )

            val recent = provider.getRecentFiles(account, limit = 10)
            assertTrue(recent.isSuccess)
            assertEquals("Deck.pdf", recent.getOrThrow().first().name)
            val recentReq = server.takeRequest()
            assertTrue(recentReq.path?.contains("orderBy=") == true)

            val rev = provider.getRevisionContent(account, ProviderFileId("file_1"), "rev_42")
            assertTrue(rev.isSuccess)
            val revText = rev.getOrThrow().use { it.openStream().readBytes().decodeToString() }
            assertEquals("rev-1-bytes", revText)
            val revReq = server.takeRequest()
            assertTrue(revReq.path?.contains("/files/file_1/revisions/rev_42") == true)
        }

    @Test
    fun `401 triggers single token refresh retry and 429 preserves Retry-After`() =
        runTest {
            val refreshCalls = AtomicInteger(0)
            val refreshingProvider =
                HttpCloudProvider(
                    providerId = ProviderId.GOOGLE_DRIVE,
                    httpClient = OkHttpClient(),
                    tokenProvider = { Result.success("expired_token") },
                    quotaGovernor = QuotaGovernor(),
                    baseUrlOverride = server.url("/drive/v3").toString(),
                    tokenRefresher = {
                        refreshCalls.incrementAndGet()
                        Result.success("fresh_token")
                    },
                )

            server.enqueue(MockResponse().setResponseCode(401).setBody("""{"error":{"code":401}}"""))
            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody("""{"storageQuota":{"usage":"10","limit":"100"}}"""),
            )

            val quota = refreshingProvider.getQuotaInfo(account)
            assertTrue(quota.isSuccess)
            assertEquals(1, refreshCalls.get())
            assertEquals("Bearer expired_token", server.takeRequest().getHeader("Authorization"))
            assertEquals("Bearer fresh_token", server.takeRequest().getHeader("Authorization"))

            server.enqueue(
                MockResponse()
                    .setResponseCode(429)
                    .addHeader("Retry-After", "7")
                    .setBody("""{"error":{"errors":[{"reason":"userRateLimitExceeded"}]}}"""),
            )
            val rateLimited = refreshingProvider.getQuotaInfo(account)
            assertTrue(rateLimited.isFailure)
            val appError = rateLimited.appErrorOrNull()
            assertTrue(appError is AppError.RateLimited)
            assertEquals(7_000L, (appError as AppError.RateLimited).retryAfterMillis)
        }
}
