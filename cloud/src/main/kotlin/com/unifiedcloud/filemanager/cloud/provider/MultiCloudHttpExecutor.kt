package com.unifiedcloud.filemanager.cloud.provider

import com.unifiedcloud.filemanager.cloud.google.drive.DriveErrors
import com.unifiedcloud.filemanager.cloud.google.quota.QuotaGovernor
import com.unifiedcloud.filemanager.domain.error.AppError
import com.unifiedcloud.filemanager.domain.error.QuotaScope
import com.unifiedcloud.filemanager.domain.error.TransportCause
import com.unifiedcloud.filemanager.domain.model.CloudFile
import com.unifiedcloud.filemanager.domain.model.ContentSource
import com.unifiedcloud.filemanager.domain.model.FileRef
import com.unifiedcloud.filemanager.domain.model.LocalAccountId
import com.unifiedcloud.filemanager.domain.model.ProviderFileId
import com.unifiedcloud.filemanager.domain.model.ProviderId
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.FilterInputStream
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter

/**
 * Handles token provisioning, `401` refresh retries, [QuotaGovernor] queuing,
 * streaming downloads, and HTTP error mapping for Google Drive requests.
 */
internal class MultiCloudHttpExecutor(
    private val providerId: ProviderId,
    private val endpoints: ProviderEndpoints,
    private val httpClient: OkHttpClient,
    private val tokenProvider: AccountAccessTokenProvider,
    private val quotaGovernor: QuotaGovernor,
    private val tokenRefresher: (suspend (LocalAccountId) -> Result<String>)? = null,
) {
    private val json = Json { ignoreUnknownKeys = true }

    suspend fun downloadStream(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        requestBuilder: (String) -> Request,
    ): Result<ContentSource> =
        executeGoverned(accountId = accountId) { token ->
            val callResult = executeCallWithOptionalRefresh(accountId, token, requestBuilder)
            val response = callResult.getOrElse { err -> return@executeGoverned Result.failure(err) }

            if (!response.isSuccessful) {
                val errBody = response.use { it.body?.string().orEmpty() }
                val retryAfter = parseRetryAfterMillis(response.header("Retry-After"))
                return@executeGoverned failureResult(accountId, fileId, response.code, errBody, retryAfter)
            }
            val body = response.body
            if (body == null) {
                response.close()
                return@executeGoverned Result.failure(
                    AppErrorException(AppError.Unknown(message = "Empty response body", cause = null)),
                )
            }
            val contentLength = body.contentLength().takeIf { it >= 0L }
            val etag = response.header("ETag")
            val acceptRanges = response.header("Accept-Ranges")
            val stream =
                object : FilterInputStream(body.byteStream()) {
                    override fun close() {
                        try {
                            super.close()
                        } finally {
                            response.close()
                        }
                    }
                }
            val ref = FileRef(provider = providerId, accountId = accountId, fileId = fileId)
            Result.success(
                ContentSource(
                    ref = ref,
                    lengthBytes = contentLength,
                    stream = stream,
                ).apply {
                    this.etag = etag
                    this.supportsRangeRequests = acceptRanges?.lowercase() != "none"
                },
            )
        }

    suspend fun copyFile(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        newParentFolderId: ProviderFileId?,
    ): Result<CloudFile> =
        executeJsonObject(accountId = accountId, fileId = fileId) { token ->
            MultiCloudRequestBuilder.copy(
                apiBaseUrl = endpoints.apiBaseUrl,
                token = token,
                fileId = fileId,
                newParentFolderId = newParentFolderId,
            )
        }.map { obj -> MultiCloudResponseParser.parseCloudFile(providerId, accountId, obj) }

    suspend fun patchDriveFile(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        body: JsonObject,
    ): Result<CloudFile> =
        executeJsonObject(accountId = accountId, fileId = fileId) { token ->
            val url =
                "${endpoints.apiBaseUrl}/files/${fileId.value}".toHttpUrl().newBuilder()
                    .addQueryParameter("fields", MultiCloudRequestBuilder.SINGLE_FILE_FIELDS)
                    .build()
            Request.Builder()
                .url(url)
                .header("Authorization", "Bearer $token")
                .patch(body.toString().toRequestBody(MultiCloudRequestBuilder.JSON_MEDIA_TYPE))
                .build()
        }.map { obj -> MultiCloudResponseParser.parseCloudFile(providerId, accountId, obj) }

    suspend fun executeJsonObject(
        accountId: LocalAccountId,
        fileId: ProviderFileId?,
        requestBuilder: (String) -> Request,
    ): Result<JsonObject> =
        executeGoverned(accountId = accountId) { token ->
            val response =
                executeCallWithOptionalRefresh(accountId, token, requestBuilder)
                    .getOrElse { err -> return@executeGoverned Result.failure(err) }
            response.use { res ->
                val bodyText = res.body?.string().orEmpty()
                if (!res.isSuccessful) {
                    val retryAfter = parseRetryAfterMillis(res.header("Retry-After"))
                    return@executeGoverned failureResult(accountId, fileId, res.code, bodyText, retryAfter)
                }
                val parsed =
                    runCatching { json.parseToJsonElement(bodyText).jsonObject }
                        .getOrElse { err ->
                            return@executeGoverned Result.failure(
                                AppErrorException(AppError.Unknown("Malformed provider JSON response", err)),
                            )
                        }
                Result.success(parsed)
            }
        }

    suspend fun executeUnit(
        accountId: LocalAccountId,
        fileId: ProviderFileId?,
        requestBuilder: (String) -> Request,
    ): Result<Unit> =
        executeGoverned(accountId = accountId) { token ->
            val response =
                executeCallWithOptionalRefresh(accountId, token, requestBuilder)
                    .getOrElse { err -> return@executeGoverned Result.failure(err) }
            response.use { res ->
                val bodyText = res.body?.string().orEmpty()
                if (!res.isSuccessful) {
                    val retryAfter = parseRetryAfterMillis(res.header("Retry-After"))
                    return@executeGoverned failureResult(accountId, fileId, res.code, bodyText, retryAfter)
                }
                Result.success(Unit)
            }
        }

    private suspend fun executeCallWithOptionalRefresh(
        accountId: LocalAccountId,
        initialToken: String,
        requestBuilder: (String) -> Request,
    ): Result<Response> {
        val firstResponse = httpClient.newCall(requestBuilder(initialToken)).execute()
        if (firstResponse.code != HTTP_UNAUTHORIZED || tokenRefresher == null) {
            return Result.success(firstResponse)
        }
        val firstBody = firstResponse.use { it.body?.string().orEmpty() }
        val refreshed = tokenRefresher.invoke(accountId)
        val newToken =
            refreshed.getOrElse {
                return Result.failure(
                    AppErrorException(
                        DriveErrors.map(
                            failure =
                                DriveErrors.DriveHttpFailure(
                                    httpStatus = HTTP_UNAUTHORIZED,
                                    reason = DriveErrors.reasonOf(firstBody),
                                    retryAfterMillis = null,
                                ),
                            context =
                                DriveErrors.DriveOperationContext(
                                    accountId = accountId,
                                    fileId = null,
                                    grantedScopesSuffice = true,
                                ),
                        ),
                    ),
                )
            }
        return Result.success(httpClient.newCall(requestBuilder(newToken)).execute())
    }

    private suspend fun <T> executeGoverned(
        accountId: LocalAccountId,
        block: suspend (String) -> Result<T>,
    ): Result<T> =
        withContext(Dispatchers.IO) {
            val tokenResult = tokenProvider.accessTokenFor(accountId)
            val token =
                tokenResult.getOrElse { err ->
                    return@withContext Result.failure(err)
                }
            val governed =
                quotaGovernor.withQueuedPermit(accountId) {
                    runCatching { block(token) }.getOrElse { error ->
                        val cause =
                            when (error) {
                                is SocketTimeoutException -> TransportCause.TIMEOUT
                                is UnknownHostException -> TransportCause.DNS_FAILURE
                                is IOException -> TransportCause.SOCKET_EXCEPTION
                                else -> TransportCause.UNKNOWN
                            }
                        Result.failure(
                            AppErrorException(DriveErrors.network(cause = cause, retryable = true)),
                        )
                    }
                }
            governed ?: Result.failure(
                AppErrorException(
                    AppError.QuotaExceeded(
                        providerId = providerId,
                        scope = QuotaScope.REQUEST_RATE,
                        limitBytes = null,
                        usedBytes = null,
                    ),
                ),
            )
        }

    private fun <T> failureResult(
        accountId: LocalAccountId,
        fileId: ProviderFileId?,
        httpStatus: Int,
        bodyText: String,
        retryAfterMillis: Long?,
    ): Result<T> {
        val mapped =
            DriveErrors.map(
                failure =
                    DriveErrors.DriveHttpFailure(
                        httpStatus = httpStatus,
                        reason = DriveErrors.reasonOf(bodyText),
                        retryAfterMillis = retryAfterMillis,
                    ),
                context =
                    DriveErrors.DriveOperationContext(
                        accountId = accountId,
                        fileId = fileId,
                        grantedScopesSuffice = true,
                    ),
            )
        return Result.failure(AppErrorException(mapped))
    }

    fun <T> unsupported(message: String): Result<T> =
        Result.failure(AppErrorException(AppError.Unknown(message = message, cause = null)))

    companion object {
        private const val HTTP_UNAUTHORIZED = 401
        private const val MILLIS_PER_SECOND = 1000L

        internal fun parseRetryAfterMillis(headerValue: String?): Long? {
            val raw = headerValue?.trim()?.takeIf { it.isNotEmpty() } ?: return null
            raw.toLongOrNull()?.let { seconds ->
                return (seconds * MILLIS_PER_SECOND).coerceAtLeast(0L)
            }
            return runCatching {
                val parsed = ZonedDateTime.parse(raw, DateTimeFormatter.RFC_1123_DATE_TIME)
                val targetMillis = parsed.toInstant().toEpochMilli()
                (targetMillis - System.currentTimeMillis()).coerceAtLeast(0L)
            }.getOrNull()
        }
    }
}
