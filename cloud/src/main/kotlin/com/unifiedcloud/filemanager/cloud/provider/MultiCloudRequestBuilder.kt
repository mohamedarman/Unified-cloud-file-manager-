package com.unifiedcloud.filemanager.cloud.provider

import com.unifiedcloud.filemanager.cloud.google.drive.DriveFields
import com.unifiedcloud.filemanager.domain.model.FileQuery
import com.unifiedcloud.filemanager.domain.model.ProgressSink
import com.unifiedcloud.filemanager.domain.model.ProviderFileId
import com.unifiedcloud.filemanager.domain.model.SearchQuery
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okio.BufferedSink
import java.io.InputStream

/**
 * Builds Google Drive v3 HTTP requests across metadata, upload, download, and revision endpoints.
 */
internal object MultiCloudRequestBuilder {
    private const val STREAM_BUFFER_BYTES = 8192
    const val SINGLE_FILE_FIELDS = MultiCloudProviderRequests.SINGLE_FILE_FIELDS
    val JSON_MEDIA_TYPE: MediaType = MultiCloudProviderRequests.JSON_MEDIA_TYPE
    private val OCTET_MEDIA_TYPE: MediaType = "application/octet-stream".toMediaType()

    fun quota(
        apiBaseUrl: String,
        token: String,
    ): Request {
        val url =
            "$apiBaseUrl/about".toHttpUrl().newBuilder()
                .addQueryParameter("fields", DriveFields.ABOUT)
                .build()
        return MultiCloudProviderRequests.getRequest(url.toString(), token)
    }

    fun listFiles(
        apiBaseUrl: String,
        token: String,
        query: FileQuery,
    ): Request = MultiCloudProviderRequests.buildDriveList(apiBaseUrl, token, query)

    fun recentFiles(
        apiBaseUrl: String,
        token: String,
        limit: Int,
    ): Request = MultiCloudProviderRequests.buildDriveRecent(apiBaseUrl, token, limit)

    fun fileMetadata(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
    ): Request {
        val url =
            "$apiBaseUrl/files/${fileId.value}".toHttpUrl().newBuilder()
                .addQueryParameter("fields", SINGLE_FILE_FIELDS)
                .build()
        return MultiCloudProviderRequests.getRequest(url.toString(), token)
    }

    fun search(
        apiBaseUrl: String,
        token: String,
        query: SearchQuery,
    ): Request = MultiCloudProviderRequests.buildDriveSearch(apiBaseUrl, token, query)

    fun createFolder(
        apiBaseUrl: String,
        token: String,
        parentFolderId: ProviderFileId?,
        name: String,
    ): Request = MultiCloudProviderRequests.buildDriveCreateFolder(apiBaseUrl, token, parentFolderId, name)

    fun rename(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
        newName: String,
    ): Request {
        val url =
            "$apiBaseUrl/files/${fileId.value}".toHttpUrl().newBuilder()
                .addQueryParameter("fields", SINGLE_FILE_FIELDS)
                .build()
        return MultiCloudProviderRequests.patchJson(
            url.toString(),
            token,
            buildJsonObject { put("name", newName) }.toString(),
        )
    }

    fun move(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
        newParentFolderId: ProviderFileId?,
        previousParentIds: List<String> = emptyList(),
    ): Request {
        val urlBuilder =
            "$apiBaseUrl/files/${fileId.value}".toHttpUrl().newBuilder()
                .addQueryParameter("fields", SINGLE_FILE_FIELDS)
                .addQueryParameter("addParents", newParentFolderId?.value ?: "root")
        val removeList = previousParentIds.filter { it.isNotBlank() && it != newParentFolderId?.value }
        if (removeList.isNotEmpty()) {
            urlBuilder.addQueryParameter("removeParents", removeList.joinToString(","))
        }
        return MultiCloudProviderRequests.patchJson(urlBuilder.build().toString(), token, "{}")
    }

    fun copy(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
        newParentFolderId: ProviderFileId?,
    ): Request = MultiCloudProviderRequests.buildDriveCopy(apiBaseUrl, token, fileId, newParentFolderId)

    fun deletePermanently(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
    ): Request = MultiCloudProviderRequests.deleteRequest("$apiBaseUrl/files/${fileId.value}", token)

    fun download(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
        rangeHeader: String?,
    ): Request {
        val url =
            "$apiBaseUrl/files/${fileId.value}".toHttpUrl().newBuilder()
                .addQueryParameter("alt", "media")
                .build()
        val baseRequest = MultiCloudProviderRequests.getRequest(url.toString(), token)
        return if (rangeHeader != null) {
            baseRequest.newBuilder().header("Range", rangeHeader).build()
        } else {
            baseRequest
        }
    }

    fun revisionContent(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
        revisionId: String,
    ): Request {
        val url =
            "$apiBaseUrl/files/${fileId.value}/revisions/$revisionId".toHttpUrl().newBuilder()
                .addQueryParameter("alt", "media")
                .build()
        return MultiCloudProviderRequests.getRequest(url.toString(), token)
    }

    fun upload(spec: UploadRequestSpec): Request {
        val mediaType = runCatching { spec.mimeType.toMediaType() }.getOrElse { OCTET_MEDIA_TYPE }
        val streamingBody =
            createStreamingRequestBody(
                source = spec.source,
                sizeBytes = spec.sizeBytes,
                mediaType = mediaType,
                onProgress = spec.onProgress,
            )
        return MultiCloudProviderRequests.buildDriveUpload(
            uploadBaseUrl = spec.endpoints.uploadBaseUrl,
            token = spec.token,
            parentFolderId = spec.parentFolderId,
            name = spec.name,
            mimeType = spec.mimeType,
            streamingBody = streamingBody,
        )
    }

    fun updateContent(
        uploadBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
        mimeType: String,
        bytes: ByteArray,
    ): Request {
        val mediaType = runCatching { mimeType.toMediaType() }.getOrElse { OCTET_MEDIA_TYPE }
        val url =
            "$uploadBaseUrl/files/${fileId.value}".toHttpUrl().newBuilder()
                .addQueryParameter("uploadType", "media")
                .addQueryParameter("fields", SINGLE_FILE_FIELDS)
                .build()
        return Request.Builder()
            .url(url)
            .header("Authorization", "Bearer $token")
            .patch(bytes.toRequestBody(mediaType))
            .build()
    }

    fun revisions(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
        pageToken: String?,
        pageSize: Int,
    ): Request {
        val urlBuilder =
            "$apiBaseUrl/files/${fileId.value}/revisions".toHttpUrl().newBuilder()
                .addQueryParameter("pageSize", pageSize.toString())
                .addQueryParameter("fields", "nextPageToken,revisions(id,modifiedTime,size,mimeType,keepForever)")
        if (pageToken != null) {
            urlBuilder.addQueryParameter("pageToken", pageToken)
        }
        return MultiCloudProviderRequests.getRequest(urlBuilder.build().toString(), token)
    }

    private fun createStreamingRequestBody(
        source: InputStream,
        sizeBytes: Long?,
        mediaType: MediaType,
        onProgress: ProgressSink?,
    ): RequestBody =
        object : RequestBody() {
            override fun contentType(): MediaType = mediaType

            override fun contentLength(): Long = sizeBytes ?: -1L

            override fun isOneShot(): Boolean = true

            override fun writeTo(sink: BufferedSink) {
                onProgress?.onProgress(0L, sizeBytes)
                val buffer = ByteArray(STREAM_BUFFER_BYTES)
                var transferred = 0L
                source.use { input ->
                    while (true) {
                        val read = input.read(buffer)
                        if (read == -1) break
                        sink.write(buffer, 0, read)
                        transferred += read.toLong()
                        onProgress?.onProgress(transferred, sizeBytes ?: transferred)
                    }
                }
                if (transferred == 0L) {
                    onProgress?.onProgress(0L, 0L)
                }
            }
        }
}
