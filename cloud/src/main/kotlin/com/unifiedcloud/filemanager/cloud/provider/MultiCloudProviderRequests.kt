package com.unifiedcloud.filemanager.cloud.provider

import com.unifiedcloud.filemanager.cloud.google.drive.DriveFields
import com.unifiedcloud.filemanager.domain.model.FileQuery
import com.unifiedcloud.filemanager.domain.model.ProgressSink
import com.unifiedcloud.filemanager.domain.model.ProviderFileId
import com.unifiedcloud.filemanager.domain.model.ProviderId
import com.unifiedcloud.filemanager.domain.model.SearchQuery
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.InputStream

internal data class ProviderEndpoints(
    val providerId: ProviderId,
    val apiBaseUrl: String,
    val uploadBaseUrl: String,
)

internal data class UploadRequestSpec(
    val endpoints: ProviderEndpoints,
    val token: String,
    val parentFolderId: ProviderFileId?,
    val name: String,
    val mimeType: String,
    val source: InputStream,
    val sizeBytes: Long?,
    val onProgress: ProgressSink?,
)

/**
 * Google Drive v3 request helpers split from [MultiCloudRequestBuilder] so each
 * file stays compact and respects Detekt's function-count limits.
 */
internal object MultiCloudProviderRequests {
    private const val FOLDER_MIME_TYPE = "application/vnd.google-apps.folder"
    const val SINGLE_FILE_FIELDS = DriveFields.FILE_METADATA
    val JSON_MEDIA_TYPE: MediaType = "application/json; charset=utf-8".toMediaType()
    private val RELATED_MEDIA_TYPE: MediaType = "multipart/related".toMediaType()

    fun buildDriveUpload(
        uploadBaseUrl: String,
        token: String,
        parentFolderId: ProviderFileId?,
        name: String,
        mimeType: String,
        streamingBody: RequestBody,
    ): Request {
        val metadata =
            buildJsonObject {
                put("name", name)
                put("mimeType", mimeType)
                if (parentFolderId != null) {
                    put("parents", buildJsonArray { add(JsonPrimitive(parentFolderId.value)) })
                }
            }.toString()
        val multipart =
            MultipartBody.Builder()
                .setType(RELATED_MEDIA_TYPE)
                .addPart(metadata.toRequestBody(JSON_MEDIA_TYPE))
                .addPart(streamingBody)
                .build()
        val url =
            "$uploadBaseUrl/files".toHttpUrl().newBuilder()
                .addQueryParameter("uploadType", "multipart")
                .addQueryParameter("fields", SINGLE_FILE_FIELDS)
                .build()
        return Request.Builder()
            .url(url)
            .header("Authorization", "Bearer $token")
            .post(multipart)
            .build()
    }

    fun buildDriveCreateFolder(
        apiBaseUrl: String,
        token: String,
        parentFolderId: ProviderFileId?,
        name: String,
    ): Request {
        val payload =
            buildJsonObject {
                put("name", name)
                put("mimeType", FOLDER_MIME_TYPE)
                if (parentFolderId != null) {
                    put("parents", buildJsonArray { add(JsonPrimitive(parentFolderId.value)) })
                }
            }
        val url =
            "$apiBaseUrl/files".toHttpUrl().newBuilder()
                .addQueryParameter("fields", SINGLE_FILE_FIELDS)
                .build()
        return postJson(url.toString(), token, payload.toString())
    }

    fun buildDriveCopy(
        apiBaseUrl: String,
        token: String,
        fileId: ProviderFileId,
        newParentFolderId: ProviderFileId?,
    ): Request {
        val payload =
            buildJsonObject {
                if (newParentFolderId != null) {
                    put("parents", buildJsonArray { add(JsonPrimitive(newParentFolderId.value)) })
                }
            }
        val url =
            "$apiBaseUrl/files/${fileId.value}/copy".toHttpUrl().newBuilder()
                .addQueryParameter("fields", SINGLE_FILE_FIELDS)
                .build()
        return postJson(url.toString(), token, payload.toString())
    }

    fun buildDriveList(
        apiBaseUrl: String,
        token: String,
        query: FileQuery,
    ): Request {
        val parentId = query.parentFolderId
        val escapedParent = (parentId?.value ?: "root").replace("'", "\\'")
        val urlBuilder =
            "$apiBaseUrl/files".toHttpUrl().newBuilder()
                .addQueryParameter("q", "'$escapedParent' in parents and trashed = false")
                .addQueryParameter("corpora", DriveFields.CORPORA_USER)
                .addQueryParameter("spaces", DriveFields.SPACES_DRIVE)
                .addQueryParameter("pageSize", query.pageSize.toString())
                .addQueryParameter("fields", DriveFields.FILE_LIST)
        query.pageToken?.let { urlBuilder.addQueryParameter("pageToken", it) }
        return getRequest(urlBuilder.build().toString(), token)
    }

    fun buildDriveRecent(
        apiBaseUrl: String,
        token: String,
        limit: Int,
    ): Request {
        val boundedLimit = limit.coerceIn(FileQuery.MIN_PAGE_SIZE, FileQuery.MAX_PAGE_SIZE)
        val url =
            "$apiBaseUrl/files".toHttpUrl().newBuilder()
                .addQueryParameter("q", "trashed = false and mimeType != '$FOLDER_MIME_TYPE'")
                .addQueryParameter("orderBy", "viewedByMeTime desc,modifiedTime desc")
                .addQueryParameter("corpora", DriveFields.CORPORA_USER)
                .addQueryParameter("spaces", DriveFields.SPACES_DRIVE)
                .addQueryParameter("pageSize", boundedLimit.toString())
                .addQueryParameter("fields", DriveFields.FILE_LIST)
                .build()
        return getRequest(url.toString(), token)
    }

    fun buildDriveSearch(
        apiBaseUrl: String,
        token: String,
        query: SearchQuery,
    ): Request {
        val escapedName = query.text.replace("\\", "\\\\").replace("'", "\\'")
        val urlBuilder =
            "$apiBaseUrl/files".toHttpUrl().newBuilder()
                .addQueryParameter("q", "name contains '$escapedName' and trashed = false")
                .addQueryParameter("corpora", DriveFields.CORPORA_USER)
                .addQueryParameter("spaces", DriveFields.SPACES_DRIVE)
                .addQueryParameter("pageSize", query.pageSize.toString())
                .addQueryParameter("fields", DriveFields.FILE_LIST)
        query.pageToken?.let { urlBuilder.addQueryParameter("pageToken", it) }
        return getRequest(urlBuilder.build().toString(), token)
    }

    fun getRequest(
        url: String,
        token: String,
    ): Request =
        Request.Builder()
            .url(url)
            .header("Authorization", "Bearer $token")
            .get()
            .build()

    fun deleteRequest(
        url: String,
        token: String,
    ): Request =
        Request.Builder()
            .url(url)
            .header("Authorization", "Bearer $token")
            .delete()
            .build()

    fun postJson(
        url: String,
        token: String,
        jsonBody: String,
    ): Request =
        Request.Builder()
            .url(url)
            .header("Authorization", "Bearer $token")
            .post(jsonBody.toRequestBody(JSON_MEDIA_TYPE))
            .build()

    fun patchJson(
        url: String,
        token: String,
        jsonBody: String,
    ): Request =
        Request.Builder()
            .url(url)
            .header("Authorization", "Bearer $token")
            .patch(jsonBody.toRequestBody(JSON_MEDIA_TYPE))
            .build()
}
