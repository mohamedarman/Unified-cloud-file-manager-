package com.unifiedcloud.filemanager

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.util.Log
import android.webkit.WebResourceResponse
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

internal data class NativeThumbResult(
    val statusCode: Int,
    val mimeType: String,
    val bytes: ByteArray,
)

/**
 * Intercepts `https://appassets.androidplatform.net/native-thumbs/{accountId}/{fileId}`
 * inside WebView to fetch, downscale (<= 480 px), extract video frames, and LRU-cache
 * thumbnails to disk off the JavaScript main thread with Keystore OAuth refresh retry.
 */
internal class NativeThumbnailHandler(
    private val cacheDir: File,
    private val tokenProvider: (accountId: Long, forceRefresh: Boolean) -> String?,
    private val httpClient: OkHttpClient = defaultHttpClient(),
    private val driveApiBaseUrl: String = DEFAULT_DRIVE_API_BASE,
    private val imageTranscoder: (ByteArray, String) -> ByteArray? = ::decodeAndScaleBitmap,
    private val videoFrameExtractor: (String, String) -> ByteArray? = ::extractRemoteVideoFrame,
    private val warnLogger: (String, Throwable?) -> Unit = { msg, err -> Log.w(TAG, msg, err) },
) {
    private val writeCounter = AtomicInteger(0)
    private val networkSemaphore = Semaphore(MAX_CONCURRENT_DOWNLOADS)
    private val inflight = ConcurrentHashMap<String, CompletableFuture<ByteArray?>>()

    init {
        if (!cacheDir.exists()) {
            cacheDir.mkdirs()
        }
    }

    fun handleRequest(uri: Uri): WebResourceResponse {
        val segments = uri.pathSegments
        if (segments.size < MIN_PATH_SEGMENTS || segments[0] != PATH_SEGMENT) {
            return notFoundResponse()
        }
        val accountId = segments[1].toLongOrNull() ?: return notFoundResponse()
        val fileId = segments[2]
        if (fileId.isBlank()) {
            return notFoundResponse()
        }
        val result =
            handleThumbnailRequest(
                accountId = accountId,
                fileId = fileId,
                mime = uri.getQueryParameter("mime").orEmpty(),
                thumbUrl = uri.getQueryParameter("thumb"),
                version = uri.getQueryParameter("v").orEmpty(),
            )
        val headers =
            mapOf(
                "Access-Control-Allow-Origin" to ASSET_ORIGIN,
                "Cache-Control" to "private, max-age=$CACHE_MAX_AGE_SECONDS",
            )
        return WebResourceResponse(
            result.mimeType,
            null,
            result.statusCode,
            if (result.statusCode == HTTP_OK) "OK" else "Not Found",
            headers,
            ByteArrayInputStream(result.bytes),
        )
    }

    internal fun handleThumbnailRequest(
        accountId: Long,
        fileId: String,
        mime: String,
        thumbUrl: String?,
        version: String = "",
    ): NativeThumbResult {
        if (accountId <= 0L || fileId.isBlank()) {
            return NativeThumbResult(HTTP_NOT_FOUND, MIME_PLAIN, ByteArray(0))
        }
        val cacheFile = File(cacheDir, buildCacheFileName(accountId, fileId, version))
        if (cacheFile.exists() && cacheFile.length() > 0L) {
            runCatching {
                if (System.currentTimeMillis() - cacheFile.lastModified() > LRU_TOUCH_INTERVAL_MS) {
                    cacheFile.setLastModified(System.currentTimeMillis())
                }
                FileInputStream(cacheFile).use { it.readBytes() }
            }.getOrNull()?.let { cached ->
                if (cached.isNotEmpty()) {
                    return NativeThumbResult(HTTP_OK, MIME_JPEG, cached)
                }
            }
        }

        val resolved =
            resolveOrDownloadDeduped(
                cacheFile = cacheFile,
                accountId = accountId,
                fileId = fileId,
                mime = mime,
                thumbUrl = thumbUrl,
            )
        return if (resolved != null && resolved.isNotEmpty()) {
            NativeThumbResult(HTTP_OK, MIME_JPEG, resolved)
        } else {
            NativeThumbResult(HTTP_NOT_FOUND, MIME_PLAIN, ByteArray(0))
        }
    }

    private fun resolveOrDownloadDeduped(
        cacheFile: File,
        accountId: Long,
        fileId: String,
        mime: String,
        thumbUrl: String?,
    ): ByteArray? {
        val key = cacheFile.name
        val newFuture = CompletableFuture<ByteArray?>()
        val existing = inflight.putIfAbsent(key, newFuture)
        if (existing != null) {
            return runCatching { existing.get(INFLIGHT_TIMEOUT_SECONDS, TimeUnit.SECONDS) }
                .onFailure { err -> warnLogger("Inflight thumbnail wait failed for $key", err) }
                .getOrNull()
        }

        return try {
            val result = fetchAndPersist(cacheFile, accountId, fileId, mime, thumbUrl)
            newFuture.complete(result)
            result
        } catch (err: Throwable) {
            warnLogger("Thumbnail generation failed for $key", err)
            newFuture.complete(null)
            null
        } finally {
            inflight.remove(key, newFuture)
        }
    }

    private fun fetchAndPersist(
        cacheFile: File,
        accountId: Long,
        fileId: String,
        mime: String,
        thumbUrl: String?,
    ): ByteArray? {
        networkSemaphore.acquire()
        return try {
            val encodedBytes =
                fetchThumbBytes(accountId, fileId, mime, thumbUrl)
                    ?: return null
            if (encodedBytes.isEmpty()) return null

            val tempFile = File(cacheDir, "${cacheFile.name}.tmp")
            runCatching {
                tempFile.writeBytes(encodedBytes)
                if (cacheFile.exists()) {
                    cacheFile.delete()
                }
                if (!tempFile.renameTo(cacheFile)) {
                    cacheFile.writeBytes(encodedBytes)
                    tempFile.delete()
                }
            }.onFailure { err ->
                warnLogger("Failed writing native thumbnail cache ${cacheFile.name}", err)
                tempFile.delete()
            }

            if (writeCounter.incrementAndGet() % PRUNE_CHECK_INTERVAL == 0) {
                pruneCacheLru()
            }
            encodedBytes
        } finally {
            networkSemaphore.release()
        }
    }

    private fun fetchThumbBytes(
        accountId: Long,
        fileId: String,
        mime: String,
        thumbUrl: String?,
    ): ByteArray? {
        if (!thumbUrl.isNullOrBlank() && isAllowedCdnThumbUrl(thumbUrl)) {
            val cdnBytes = fetchCdnThumbnail(thumbUrl, mime)
            if (cdnBytes != null && cdnBytes.isNotEmpty()) {
                return cdnBytes
            }
        }

        val token = tokenProvider(accountId, false)?.takeIf { it.isNotBlank() } ?: return null
        val encodedId = URLEncoder.encode(fileId, StandardCharsets.UTF_8.name())
        val driveUrl = "$driveApiBaseUrl/drive/v3/files/$encodedId?alt=media"

        return if (mime.lowercase().startsWith("video/")) {
            fetchVideoThumbnailWithRefresh(accountId, driveUrl, token)
        } else {
            fetchAuthenticatedDriveImage(accountId, driveUrl, mime, token)
        }
    }

    private fun fetchCdnThumbnail(
        thumbUrl: String,
        mime: String,
    ): ByteArray? =
        when (val first = executeCdnAttempt(thumbUrl, mime, allowRetry = true)) {
            is AuthFetchResult.Success -> first.bytes
            AuthFetchResult.BackoffAndRetry -> {
                Thread.sleep(CDN_RETRY_BACKOFF_MS)
                (executeCdnAttempt(thumbUrl, mime, allowRetry = false) as? AuthFetchResult.Success)?.bytes
            }
            else -> null
        }

    private fun executeCdnAttempt(
        thumbUrl: String,
        mime: String,
        allowRetry: Boolean,
    ): AuthFetchResult {
        val request =
            Request
                .Builder()
                .url(thumbUrl)
                .header("User-Agent", USER_AGENT)
                .get()
                .build()
        val response =
            runCatching { httpClient.newCall(request).execute() }
                .onFailure { err -> warnLogger("CDN thumbnail request error", err) }
                .getOrNull() ?: return AuthFetchResult.GiveUp
        return response.use { res ->
            val retryable = res.code == HTTP_TOO_MANY_REQUESTS || res.code == HTTP_UNAVAILABLE
            when {
                retryable && allowRetry -> AuthFetchResult.BackoffAndRetry
                res.isSuccessful -> {
                    val body = res.body?.bytes()
                    val encoded = if (body != null && body.isNotEmpty()) imageTranscoder(body, mime) else null
                    if (encoded != null) AuthFetchResult.Success(encoded) else AuthFetchResult.GiveUp
                }
                else -> AuthFetchResult.GiveUp
            }
        }
    }

    private fun fetchVideoThumbnailWithRefresh(
        accountId: Long,
        driveUrl: String,
        initialToken: String,
    ): ByteArray? {
        val firstAttempt =
            runCatching { videoFrameExtractor(driveUrl, initialToken) }
                .onFailure { err -> warnLogger("Primary native video frame extract failed", err) }
                .getOrNull()
        if (firstAttempt != null && firstAttempt.isNotEmpty()) {
            return firstAttempt
        }
        val refreshed = tokenProvider(accountId, true)?.takeIf { it.isNotBlank() } ?: return null
        if (refreshed == initialToken) return null
        return runCatching { videoFrameExtractor(driveUrl, refreshed) }
            .onFailure { err -> warnLogger("Retry native video frame extract failed", err) }
            .getOrNull()
    }

    private fun fetchAuthenticatedDriveImage(
        accountId: Long,
        driveUrl: String,
        mime: String,
        initialToken: String,
    ): ByteArray? =
        when (val first = executeDriveImageAttempt(driveUrl, mime, initialToken, attempt = 0)) {
            is AuthFetchResult.Success -> first.bytes
            AuthFetchResult.RefreshAndRetry -> {
                val nextToken = tokenProvider(accountId, true)?.takeIf { it.isNotBlank() }
                if (nextToken == null) {
                    null
                } else {
                    (executeDriveImageAttempt(driveUrl, mime, nextToken, attempt = 1) as? AuthFetchResult.Success)
                        ?.bytes
                }
            }
            AuthFetchResult.BackoffAndRetry -> {
                Thread.sleep(CDN_RETRY_BACKOFF_MS)
                (executeDriveImageAttempt(driveUrl, mime, initialToken, attempt = 1) as? AuthFetchResult.Success)?.bytes
            }
            AuthFetchResult.GiveUp -> null
        }

    private fun executeDriveImageAttempt(
        driveUrl: String,
        mime: String,
        accessToken: String,
        attempt: Int,
    ): AuthFetchResult {
        val req =
            Request
                .Builder()
                .url(driveUrl)
                .header("Authorization", "Bearer $accessToken")
                .get()
                .build()
        val res =
            runCatching { httpClient.newCall(req).execute() }
                .onFailure { err -> warnLogger("Drive thumbnail GET failed", err) }
                .getOrNull() ?: return AuthFetchResult.GiveUp
        return handleAuthenticatedResponse(res, mime, attempt)
    }

    private fun handleAuthenticatedResponse(
        res: okhttp3.Response,
        mime: String,
        attempt: Int,
    ): AuthFetchResult =
        res.use { response ->
            when {
                response.isSuccessful -> {
                    val bytes = response.body?.bytes()
                    val decoded = if (bytes != null && bytes.isNotEmpty()) imageTranscoder(bytes, mime) else null
                    if (decoded != null) AuthFetchResult.Success(decoded) else AuthFetchResult.GiveUp
                }
                response.code == HTTP_UNAUTHORIZED && attempt == 0 -> AuthFetchResult.RefreshAndRetry
                (response.code == HTTP_TOO_MANY_REQUESTS || response.code == HTTP_UNAVAILABLE) && attempt == 0 -> {
                    AuthFetchResult.BackoffAndRetry
                }
                else -> AuthFetchResult.GiveUp
            }
        }

    private fun pruneCacheLru() {
        val files = cacheDir.listFiles()?.filter { it.isFile && !it.name.endsWith(".tmp") } ?: return
        var totalSize = files.sumOf { it.length() }
        if (totalSize <= MAX_CACHE_BYTES) return
        val sorted = files.sortedBy { it.lastModified() }
        for (file in sorted) {
            if (totalSize <= MAX_CACHE_BYTES) break
            val len = file.length()
            if (file.delete()) {
                totalSize -= len
            }
        }
    }

    private sealed interface AuthFetchResult {
        class Success(
            val bytes: ByteArray,
        ) : AuthFetchResult

        data object RefreshAndRetry : AuthFetchResult

        data object BackoffAndRetry : AuthFetchResult

        data object GiveUp : AuthFetchResult
    }

    companion object {
        private const val TAG = "NativeThumbnailHandler"
        const val PATH_PREFIX = "/native-thumbs/"
        private const val PATH_SEGMENT = "native-thumbs"
        private const val CACHE_DIR_NAME = "drivehub_thumbs"
        private const val ASSET_ORIGIN = "https://appassets.androidplatform.net"
        private const val MIME_JPEG = "image/jpeg"
        private const val MIME_PLAIN = "text/plain"
        private const val USER_AGENT = "DriveHub-Android-NativeThumb/1.0"
        private const val DEFAULT_DRIVE_API_BASE = "https://www.googleapis.com"
        private const val MIN_PATH_SEGMENTS = 3
        private const val MAX_CONCURRENT_DOWNLOADS = 6
        private const val THUMB_MAX_EDGE = 480
        private const val JPEG_QUALITY = 84
        private const val CACHE_MAX_AGE_SECONDS = 604800
        private const val LRU_TOUCH_INTERVAL_MS = 3_600_000L
        private const val MAX_CACHE_BYTES = 64L * 1024L * 1024L
        private const val PRUNE_CHECK_INTERVAL = 20
        private const val HTTP_OK = 200
        private const val HTTP_UNAUTHORIZED = 401
        private const val HTTP_NOT_FOUND = 404
        private const val HTTP_TOO_MANY_REQUESTS = 429
        private const val HTTP_UNAVAILABLE = 503
        private const val CONNECT_TIMEOUT_SEC = 15L
        private const val READ_TIMEOUT_SEC = 30L
        private const val INFLIGHT_TIMEOUT_SECONDS = 45L
        private const val CDN_RETRY_BACKOFF_MS = 650L
        private const val VIDEO_FRAME_TIME_US = 500_000L
        private const val MAX_SAFE_FILENAME_CHARS = 80
        private const val MAX_SAFE_VERSION_CHARS = 24

        fun create(
            context: Context,
            nativeBridge: NativeCloudBridge,
        ): NativeThumbnailHandler =
            NativeThumbnailHandler(
                cacheDir = File(context.cacheDir, CACHE_DIR_NAME),
                tokenProvider = { accountId, forceRefresh ->
                    nativeBridge.getLiveAccessToken(accountId, forceRefresh)
                },
            )

        fun purgeAccountCache(
            context: Context,
            accountId: Long,
        ) {
            purgeAccountCacheDir(File(context.cacheDir, CACHE_DIR_NAME), accountId)
        }

        internal fun purgeAccountCacheDir(
            dir: File,
            accountId: Long,
        ) {
            if (!dir.exists()) return
            val prefix = "acct_${accountId}_"
            dir.listFiles()?.forEach { file ->
                if (file.name.startsWith(prefix)) {
                    file.delete()
                }
            }
        }

        private fun defaultHttpClient(): OkHttpClient =
            OkHttpClient
                .Builder()
                .connectTimeout(CONNECT_TIMEOUT_SEC, TimeUnit.SECONDS)
                .readTimeout(READ_TIMEOUT_SEC, TimeUnit.SECONDS)
                .build()

        private fun notFoundResponse(): WebResourceResponse =
            WebResourceResponse(
                MIME_PLAIN,
                "utf-8",
                HTTP_NOT_FOUND,
                "Not Found",
                mapOf("Access-Control-Allow-Origin" to ASSET_ORIGIN),
                ByteArrayInputStream(ByteArray(0)),
            )

        private fun buildCacheFileName(
            accountId: Long,
            fileId: String,
            version: String,
        ): String {
            val safeId = fileId.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(MAX_SAFE_FILENAME_CHARS)
            val safeVer = version.replace(Regex("[^a-zA-Z0-9_-]"), "").take(MAX_SAFE_VERSION_CHARS)
            return if (safeVer.isNotEmpty()) {
                "acct_${accountId}_${safeId}_$safeVer.jpg"
            } else {
                "acct_${accountId}_$safeId.jpg"
            }
        }

        private fun isAllowedCdnThumbUrl(rawUrl: String): Boolean {
            val uri = runCatching { java.net.URI(rawUrl) }.getOrNull() ?: return false
            val host = uri.host?.lowercase() ?: return false
            val scheme = uri.scheme?.lowercase() ?: return false
            return scheme == "https" &&
                (host.endsWith(".googleusercontent.com") || host.endsWith(".google.com"))
        }

        private fun decodeAndScaleBitmap(
            rawBytes: ByteArray,
            mime: String,
        ): ByteArray? {
            if (mime.equals("image/svg+xml", ignoreCase = true)) {
                return null
            }
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size, bounds)
            val srcWidth = bounds.outWidth
            val srcHeight = bounds.outHeight
            if (srcWidth <= 0 || srcHeight <= 0) return null

            var sampleSize = 1
            while ((srcWidth / (sampleSize * 2)) >= THUMB_MAX_EDGE ||
                (srcHeight / (sampleSize * 2)) >= THUMB_MAX_EDGE
            ) {
                sampleSize *= 2
            }

            val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
            val decoded = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size, decodeOpts) ?: return null
            return compressBitmapAsThumbnail(decoded)
        }

        private fun extractRemoteVideoFrame(
            mediaUrl: String,
            accessToken: String,
        ): ByteArray? {
            val retriever = MediaMetadataRetriever()
            return try {
                retriever.setDataSource(
                    mediaUrl,
                    mapOf("Authorization" to "Bearer $accessToken"),
                )
                val frame =
                    retriever.getFrameAtTime(
                        VIDEO_FRAME_TIME_US,
                        MediaMetadataRetriever.OPTION_CLOSEST_SYNC,
                    ) ?: retriever.getFrameAtTime(0L)
                frame?.let { compressBitmapAsThumbnail(it) }
            } finally {
                runCatching { retriever.release() }
            }
        }

        private fun compressBitmapAsThumbnail(source: Bitmap): ByteArray? {
            val maxEdge = maxOf(source.width, source.height)
            val target =
                if (maxEdge > THUMB_MAX_EDGE && maxEdge > 0) {
                    val scale = THUMB_MAX_EDGE.toFloat() / maxEdge.toFloat()
                    val w = maxOf(1, (source.width * scale).toInt())
                    val h = maxOf(1, (source.height * scale).toInt())
                    Bitmap.createScaledBitmap(source, w, h, true)
                } else {
                    source
                }
            return try {
                ByteArrayOutputStream().use { out ->
                    if (!target.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out)) {
                        return null
                    }
                    out.toByteArray()
                }
            } finally {
                if (target !== source) {
                    target.recycle()
                }
                source.recycle()
            }
        }
    }
}
