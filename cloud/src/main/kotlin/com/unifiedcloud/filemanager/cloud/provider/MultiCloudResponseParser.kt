package com.unifiedcloud.filemanager.cloud.provider

import com.unifiedcloud.filemanager.domain.model.CloudFile
import com.unifiedcloud.filemanager.domain.model.FileRef
import com.unifiedcloud.filemanager.domain.model.LocalAccountId
import com.unifiedcloud.filemanager.domain.model.Page
import com.unifiedcloud.filemanager.domain.model.ProviderFileId
import com.unifiedcloud.filemanager.domain.model.ProviderId
import com.unifiedcloud.filemanager.domain.model.QuotaUsage
import com.unifiedcloud.filemanager.domain.model.Revision
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.longOrNull
import java.time.Instant

/**
 * Parses Google Drive v3 JSON payloads into domain models safely without tripping on [JsonNull].
 */
internal object MultiCloudResponseParser {
    private const val FOLDER_MIME_TYPE = "application/vnd.google-apps.folder"
    private const val DEFAULT_MIME_TYPE = "application/octet-stream"

    private fun JsonElement?.asObjectOrNull(): JsonObject? = this as? JsonObject

    private fun JsonElement?.asArrayOrNull(): JsonArray? = this as? JsonArray

    private fun JsonElement?.asPrimitiveOrNull(): JsonPrimitive? =
        (this as? JsonPrimitive)?.takeUnless { it is JsonNull }

    private fun JsonObject.stringOrNull(key: String): String? =
        this[key].asPrimitiveOrNull()?.content?.takeIf { it.isNotEmpty() }

    private fun JsonObject.longValueOrNull(key: String): Long? = this[key].asPrimitiveOrNull()?.longOrNull

    private fun JsonObject.boolValueOrNull(key: String): Boolean? = this[key].asPrimitiveOrNull()?.booleanOrNull

    fun parseQuota(
        providerId: ProviderId,
        root: JsonObject,
    ): QuotaUsage {
        val storageQuota = root["storageQuota"].asObjectOrNull()
        val used = storageQuota?.longValueOrNull("usage") ?: 0L
        val limit = storageQuota?.longValueOrNull("limit")
        return QuotaUsage(
            providerId = providerId,
            usedBytes = used.coerceAtLeast(0L),
            limitBytes = limit?.takeIf { it > 0L },
            manageUrl = null,
        )
    }

    fun parseFilePage(
        providerId: ProviderId,
        accountId: LocalAccountId,
        root: JsonObject,
    ): Page<CloudFile> {
        val rawItems = root["files"].asArrayOrNull() ?: JsonArray(emptyList())
        val items =
            rawItems.mapNotNull { elem ->
                elem.asObjectOrNull()?.let { obj -> parseCloudFile(providerId, accountId, obj) }
            }
        val nextToken = root.stringOrNull("nextPageToken")?.takeIf { it.isNotBlank() }
        return Page(items = items, nextPageToken = nextToken)
    }

    fun parseCloudFile(
        providerId: ProviderId,
        accountId: LocalAccountId,
        obj: JsonObject,
    ): CloudFile {
        val id = obj.stringOrNull("id") ?: "unknown"
        val name = obj.stringOrNull("name") ?: "Untitled"
        val rawMime = obj.stringOrNull("mimeType")
        val isFolder = rawMime == FOLDER_MIME_TYPE
        val mimeType = if (isFolder) FOLDER_MIME_TYPE else (rawMime ?: DEFAULT_MIME_TYPE)
        val sizeBytes = if (isFolder) null else obj.longValueOrNull("size")
        val modifiedMillis = extractModifiedMillis(obj)
        val parentId = extractParentId(obj)
        return CloudFile(
            ref =
                FileRef(
                    provider = providerId,
                    accountId = accountId,
                    fileId = ProviderFileId(id),
                ),
            name = name,
            mimeType = mimeType,
            sizeBytes = sizeBytes,
            modifiedTimeMillis = modifiedMillis,
            isFolder = isFolder,
            parentFolderId = parentId,
            isShared = obj.boolValueOrNull("shared") ?: false,
            isOwnedByUser = obj.boolValueOrNull("ownedByMe") ?: true,
            isStarred = obj.boolValueOrNull("starred") ?: false,
            isTrashed = obj.boolValueOrNull("trashed") ?: false,
            webViewLink = obj.stringOrNull("webViewLink"),
            thumbnailLink = obj.stringOrNull("thumbnailLink"),
        )
    }

    fun parseRevisions(
        fileId: ProviderFileId,
        root: JsonObject,
    ): Page<Revision> {
        val items = root["revisions"].asArrayOrNull() ?: JsonArray(emptyList())
        val parsed =
            items.mapIndexedNotNull { idx, elem ->
                val item = elem.asObjectOrNull() ?: return@mapIndexedNotNull null
                val revId = item.stringOrNull("id") ?: return@mapIndexedNotNull null
                val modifiedMillis = extractModifiedMillis(item) ?: 0L
                Revision(
                    fileId = fileId,
                    revisionId = revId,
                    modifiedTimeMillis = modifiedMillis,
                    sizeBytes = item.longValueOrNull("size"),
                    mimeType = item.stringOrNull("mimeType"),
                    isCurrent = idx == items.lastIndex,
                )
            }
        val nextToken = root.stringOrNull("nextPageToken")?.takeIf { it.isNotBlank() }
        return Page(items = parsed, nextPageToken = nextToken)
    }

    private fun extractModifiedMillis(obj: JsonObject): Long? {
        val modifiedStr = obj.stringOrNull("modifiedTime")
        return modifiedStr?.let {
            runCatching { Instant.parse(it).toEpochMilli() }.getOrNull()
        }
    }

    private fun extractParentId(obj: JsonObject): ProviderFileId? {
        val raw =
            obj["parents"]
                .asArrayOrNull()
                ?.firstOrNull()
                .asPrimitiveOrNull()
                ?.content
        return raw?.takeIf { it.isNotBlank() }?.let(::ProviderFileId)
    }
}
