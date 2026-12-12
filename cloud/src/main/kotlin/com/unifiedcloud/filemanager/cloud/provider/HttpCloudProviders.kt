package com.unifiedcloud.filemanager.cloud.provider

import com.unifiedcloud.filemanager.cloud.google.quota.QuotaGovernor
import com.unifiedcloud.filemanager.domain.error.AppError
import com.unifiedcloud.filemanager.domain.error.AppErrorCarrier
import com.unifiedcloud.filemanager.domain.model.AccountRef
import com.unifiedcloud.filemanager.domain.model.ByteRange
import com.unifiedcloud.filemanager.domain.model.CloudFile
import com.unifiedcloud.filemanager.domain.model.ContentSource
import com.unifiedcloud.filemanager.domain.model.FileQuery
import com.unifiedcloud.filemanager.domain.model.FolderHierarchyValidator
import com.unifiedcloud.filemanager.domain.model.LocalAccountId
import com.unifiedcloud.filemanager.domain.model.MatchLocation
import com.unifiedcloud.filemanager.domain.model.Page
import com.unifiedcloud.filemanager.domain.model.ProgressSink
import com.unifiedcloud.filemanager.domain.model.ProviderCapabilities
import com.unifiedcloud.filemanager.domain.model.ProviderFileId
import com.unifiedcloud.filemanager.domain.model.ProviderId
import com.unifiedcloud.filemanager.domain.model.QuotaUsage
import com.unifiedcloud.filemanager.domain.model.Revision
import com.unifiedcloud.filemanager.domain.model.SearchHit
import com.unifiedcloud.filemanager.domain.model.SearchQuery
import com.unifiedcloud.filemanager.domain.model.SearchResultPage
import com.unifiedcloud.filemanager.domain.model.TransferDestination
import com.unifiedcloud.filemanager.domain.provider.CloudProvider
import com.unifiedcloud.filemanager.domain.provider.ConflictStrategy
import com.unifiedcloud.filemanager.domain.provider.FileChange
import com.unifiedcloud.filemanager.domain.util.flatMapCatching
import com.unifiedcloud.filemanager.domain.util.mapCatching
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.emptyFlow
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.InputStream

/**
 * Carries a domain [AppError] inside a standard Kotlin [Result.failure].
 */
class AppErrorException(override val appError: AppError) :
    Exception(appError.toString()),
    AppErrorCarrier

/**
 * Supplies a valid Bearer access token for a given [LocalAccountId].
 */
fun interface AccountAccessTokenProvider {
    suspend fun accessTokenFor(accountId: LocalAccountId): Result<String>
}

/**
 * Google Drive v3 HTTP implementation of [CloudProvider] backed by [OkHttpClient]
 * and bounded per-account by [QuotaGovernor].
 */
class HttpCloudProvider(
    val providerId: ProviderId = ProviderId.GOOGLE_DRIVE,
    httpClient: OkHttpClient,
    tokenProvider: AccountAccessTokenProvider,
    quotaGovernor: QuotaGovernor,
    baseUrlOverride: String? = null,
    private val accountsSupplier: suspend () -> List<AccountRef> = { emptyList() },
    private val parentLookup: (ProviderFileId) -> ProviderFileId? = { null },
    tokenRefresher: (suspend (LocalAccountId) -> Result<String>)? = null,
) : CloudProvider {
    private val apiBaseUrl: String =
        baseUrlOverride?.trimEnd('/') ?: DRIVE_API_BASE_URL

    private val endpoints =
        ProviderEndpoints(
            providerId = providerId,
            apiBaseUrl = apiBaseUrl,
            uploadBaseUrl = baseUrlOverride?.trimEnd('/') ?: DRIVE_UPLOAD_BASE_URL,
        )

    private val executor =
        MultiCloudHttpExecutor(
            providerId = providerId,
            endpoints = endpoints,
            httpClient = httpClient,
            tokenProvider = tokenProvider,
            quotaGovernor = quotaGovernor,
            tokenRefresher = tokenRefresher,
        )

    override suspend fun listAccounts(): Result<List<AccountRef>> = runCatching { accountsSupplier() }

    override suspend fun getCapabilities(accountId: LocalAccountId): Result<ProviderCapabilities> =
        getQuotaInfo(accountId).map {
            ProviderCapabilities.forProvider(
                provider = providerId,
                hasWriteScope = true,
                hasOfflineRefresh = true,
            )
        }

    override suspend fun getQuotaInfo(accountId: LocalAccountId): Result<QuotaUsage> =
        executor.executeJsonObject(accountId = accountId, fileId = null) { token ->
            MultiCloudRequestBuilder.quota(apiBaseUrl, token)
        }.map { root -> MultiCloudResponseParser.parseQuota(providerId, root) }

    override suspend fun listFiles(query: FileQuery): Result<Page<CloudFile>> =
        executor.executeJsonObject(accountId = query.accountId, fileId = query.parentFolderId) { token ->
            MultiCloudRequestBuilder.listFiles(apiBaseUrl, token, query)
        }.map { root -> MultiCloudResponseParser.parseFilePage(providerId, query.accountId, root) }

    override suspend fun getFileMetadata(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
    ): Result<CloudFile> =
        executor.executeJsonObject(accountId = accountId, fileId = fileId) { token ->
            MultiCloudRequestBuilder.fileMetadata(apiBaseUrl, token, fileId)
        }.map { obj -> MultiCloudResponseParser.parseCloudFile(providerId, accountId, obj) }

    override suspend fun search(query: SearchQuery): Result<SearchResultPage> =
        executor.executeJsonObject(accountId = query.accountId, fileId = null) { token ->
            MultiCloudRequestBuilder.search(apiBaseUrl, token, query)
        }.map { root ->
            val page = MultiCloudResponseParser.parseFilePage(providerId, query.accountId, root)
            val hits =
                page.items.map { file ->
                    SearchHit(
                        file = file,
                        matchSnippet = file.name,
                        matchLocation = MatchLocation.NAME,
                    )
                }
            SearchResultPage(
                query = query,
                items = hits,
                nextPageToken = page.nextPageToken,
            )
        }

    override suspend fun getRecentFiles(
        accountId: LocalAccountId,
        limit: Int,
    ): Result<List<CloudFile>> =
        executor.executeJsonObject(accountId = accountId, fileId = null) { token ->
            MultiCloudRequestBuilder.recentFiles(apiBaseUrl, token, limit)
        }.map { root -> MultiCloudResponseParser.parseFilePage(providerId, accountId, root).items }

    override suspend fun getStarredFiles(
        accountId: LocalAccountId,
        pageToken: String?,
        pageSize: Int,
    ): Result<Page<CloudFile>> =
        listFilteredDriveFiles(
            accountId = accountId,
            filterQuery = "starred = true and trashed = false",
            pageToken = pageToken,
            pageSize = pageSize,
        )

    override suspend fun getSharedWithMe(
        accountId: LocalAccountId,
        pageToken: String?,
        pageSize: Int,
    ): Result<Page<CloudFile>> =
        listFilteredDriveFiles(
            accountId = accountId,
            filterQuery = "sharedWithMe = true and trashed = false",
            pageToken = pageToken,
            pageSize = pageSize,
        )

    override suspend fun getSharedByMe(
        accountId: LocalAccountId,
        pageToken: String?,
        pageSize: Int,
    ): Result<Page<CloudFile>> =
        listFilteredDriveFiles(
            accountId = accountId,
            filterQuery = "'me' in owners and shared = true and trashed = false",
            pageToken = pageToken,
            pageSize = pageSize,
        )

    private suspend fun listFilteredDriveFiles(
        accountId: LocalAccountId,
        filterQuery: String,
        pageToken: String?,
        pageSize: Int,
    ): Result<Page<CloudFile>> =
        executor.executeJsonObject(accountId = accountId, fileId = null) { token ->
            val bounded = pageSize.coerceIn(FileQuery.MIN_PAGE_SIZE, FileQuery.MAX_PAGE_SIZE)
            val urlBuilder =
                "$apiBaseUrl/files".toHttpUrl().newBuilder()
                    .addQueryParameter("q", filterQuery)
                    .addQueryParameter("pageSize", bounded.toString())
                    .addQueryParameter(
                        "fields",
                        "nextPageToken,files(${MultiCloudRequestBuilder.SINGLE_FILE_FIELDS})",
                    )
            pageToken?.let { urlBuilder.addQueryParameter("pageToken", it) }
            MultiCloudProviderRequests.getRequest(urlBuilder.build().toString(), token)
        }.map { root -> MultiCloudResponseParser.parseFilePage(providerId, accountId, root) }

    override suspend fun createFolder(
        accountId: LocalAccountId,
        parentFolderId: ProviderFileId?,
        name: String,
    ): Result<CloudFile> =
        executor.executeJsonObject(accountId = accountId, fileId = parentFolderId) { token ->
            MultiCloudRequestBuilder.createFolder(apiBaseUrl, token, parentFolderId, name)
        }.map { obj -> MultiCloudResponseParser.parseCloudFile(providerId, accountId, obj) }

    override suspend fun rename(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        newName: String,
    ): Result<CloudFile> =
        executor.executeJsonObject(accountId = accountId, fileId = fileId) { token ->
            MultiCloudRequestBuilder.rename(apiBaseUrl, token, fileId, newName)
        }.map { obj -> MultiCloudResponseParser.parseCloudFile(providerId, accountId, obj) }

    override suspend fun move(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        newParentFolderId: ProviderFileId?,
        conflictStrategy: ConflictStrategy,
    ): Result<CloudFile> {
        if (FolderHierarchyValidator.wouldCreateCycle(fileId, newParentFolderId, parentLookup)) {
            return Result.failure(
                AppErrorException(
                    AppError.Unknown(
                        message = "Cannot move a folder into itself or one of its descendants",
                        cause = null,
                    ),
                ),
            )
        }
        val knownParent = parentLookup(fileId)?.value
        val previousParents =
            if (knownParent != null) {
                listOf(knownParent)
            } else {
                listOfNotNull(getFileMetadata(accountId, fileId).getOrNull()?.parentFolderId?.value)
            }
        return executor.executeJsonObject(accountId = accountId, fileId = fileId) { token ->
            MultiCloudRequestBuilder.move(
                apiBaseUrl = apiBaseUrl,
                token = token,
                fileId = fileId,
                newParentFolderId = newParentFolderId,
                previousParentIds = previousParents,
            )
        }.map { obj -> MultiCloudResponseParser.parseCloudFile(providerId, accountId, obj) }
    }

    override suspend fun copy(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        newParentFolderId: ProviderFileId?,
        conflictStrategy: ConflictStrategy,
    ): Result<CloudFile> = executor.copyFile(accountId, fileId, newParentFolderId)

    override suspend fun trash(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
    ): Result<Unit> = executor.patchDriveFile(accountId, fileId, buildJsonObject { put("trashed", true) }).map { }

    override suspend fun restore(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
    ): Result<Unit> = executor.patchDriveFile(accountId, fileId, buildJsonObject { put("trashed", false) }).map { }

    override suspend fun deletePermanently(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
    ): Result<Unit> =
        executor.executeUnit(accountId = accountId, fileId = fileId) { token ->
            MultiCloudRequestBuilder.deletePermanently(apiBaseUrl, token, fileId)
        }

    override suspend fun emptyTrash(accountId: LocalAccountId): Result<Unit> =
        executor.executeUnit(accountId = accountId, fileId = null) { token ->
            Request.Builder()
                .url("$apiBaseUrl/files/trash")
                .header("Authorization", "Bearer $token")
                .delete()
                .build()
        }

    override suspend fun setStarred(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        starred: Boolean,
    ): Result<Unit> = executor.patchDriveFile(accountId, fileId, buildJsonObject { put("starred", starred) }).map { }

    override suspend fun download(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        destination: TransferDestination,
    ): Result<ContentSource> =
        executor.downloadStream(accountId, fileId) { token ->
            MultiCloudRequestBuilder.download(
                apiBaseUrl = apiBaseUrl,
                token = token,
                fileId = fileId,
                rangeHeader = null,
            )
        }

    override suspend fun downloadRange(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        range: ByteRange,
    ): Result<ContentSource> =
        executor.downloadStream(accountId, fileId) { token ->
            MultiCloudRequestBuilder.download(
                apiBaseUrl = apiBaseUrl,
                token = token,
                fileId = fileId,
                rangeHeader = "bytes=${range.start}-${range.endInclusive}",
            )
        }

    override suspend fun upload(
        accountId: LocalAccountId,
        source: InputStream,
        parentFolderId: ProviderFileId?,
        name: String,
        mimeType: String,
        sizeBytes: Long?,
        onProgress: ProgressSink?,
    ): Result<CloudFile> =
        executor.executeJsonObject(accountId = accountId, fileId = parentFolderId) { token ->
            MultiCloudRequestBuilder.upload(
                UploadRequestSpec(
                    endpoints = endpoints,
                    token = token,
                    parentFolderId = parentFolderId,
                    name = name,
                    mimeType = mimeType,
                    source = source,
                    sizeBytes = sizeBytes,
                    onProgress = onProgress,
                ),
            )
        }.map { obj -> MultiCloudResponseParser.parseCloudFile(providerId, accountId, obj) }

    override suspend fun getRevisions(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        pageToken: String?,
        pageSize: Int,
    ): Result<Page<Revision>> =
        executor.executeJsonObject(accountId = accountId, fileId = fileId) { token ->
            MultiCloudRequestBuilder.revisions(apiBaseUrl, token, fileId, pageToken, pageSize)
        }.map { root -> MultiCloudResponseParser.parseRevisions(fileId, root) }

    override suspend fun getRevisionContent(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        revisionId: String,
    ): Result<ContentSource> =
        executor.downloadStream(accountId, fileId) { token ->
            MultiCloudRequestBuilder.revisionContent(apiBaseUrl, token, fileId, revisionId)
        }

    override suspend fun restoreRevision(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        revisionId: String,
    ): Result<CloudFile> =
        getFileMetadata(accountId, fileId).flatMapCatching { current ->
            if (current.mimeType.startsWith(WORKSPACE_MIME_PREFIX)) {
                executor.unsupported("Google Workspace document revisions must be restored in Drive web UI")
            } else {
                getRevisionContent(accountId, fileId, revisionId)
                    .mapCatching { source -> source.use { it.openStream().readBytes() } }
                    .flatMapCatching { bytes ->
                        executor.executeJsonObject(accountId = accountId, fileId = fileId) { token ->
                            MultiCloudRequestBuilder.updateContent(
                                uploadBaseUrl = endpoints.uploadBaseUrl,
                                token = token,
                                fileId = fileId,
                                mimeType = current.mimeType,
                                bytes = bytes,
                            )
                        }.map { obj -> MultiCloudResponseParser.parseCloudFile(providerId, accountId, obj) }
                    }
            }
        }

    override suspend fun export(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
        targetMimeType: String,
        destination: TransferDestination,
    ): Result<ContentSource> =
        executor.downloadStream(accountId, fileId) { token ->
            val url =
                "$apiBaseUrl/files/${fileId.value}/export".toHttpUrl().newBuilder()
                    .addQueryParameter("mimeType", targetMimeType)
                    .build()
            Request.Builder()
                .url(url)
                .header("Authorization", "Bearer $token")
                .get()
                .build()
        }

    override fun watchForChanges(accountId: LocalAccountId): Flow<Unit> = emptyFlow()

    override fun watchFile(
        accountId: LocalAccountId,
        fileId: ProviderFileId,
    ): Flow<FileChange> = emptyFlow()

    companion object {
        private const val DRIVE_API_BASE_URL = "https://www.googleapis.com/drive/v3"
        private const val DRIVE_UPLOAD_BASE_URL = "https://www.googleapis.com/upload/drive/v3"
        private const val WORKSPACE_MIME_PREFIX = "application/vnd.google-apps."
    }
}
