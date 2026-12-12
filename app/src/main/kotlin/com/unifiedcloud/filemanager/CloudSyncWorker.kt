package com.unifiedcloud.filemanager

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.ServiceInfo
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.work.CoroutineWorker
import androidx.work.ForegroundInfo
import androidx.work.WorkerParameters
import com.unifiedcloud.filemanager.cloud.google.quota.QuotaGovernor
import com.unifiedcloud.filemanager.cloud.provider.HttpCloudProvider
import com.unifiedcloud.filemanager.data.db.AppDatabase
import com.unifiedcloud.filemanager.data.db.dao.PendingOperationDao
import com.unifiedcloud.filemanager.data.db.entity.PendingOperationEntity
import com.unifiedcloud.filemanager.data.security.DecryptedTokenPayload
import com.unifiedcloud.filemanager.data.security.KeystoreTokenVault
import com.unifiedcloud.filemanager.domain.model.LocalAccountId
import com.unifiedcloud.filemanager.domain.model.ProviderFileId
import com.unifiedcloud.filemanager.domain.model.ProviderId
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.longOrNull
import okhttp3.OkHttpClient

/**
 * WorkManager foreground worker that drains queued Google Drive mutations stored in
 * Room's `pending_operation` table using Keystore-encrypted account credentials.
 */
class CloudSyncWorker(
    appContext: Context,
    workerParams: WorkerParameters,
) : CoroutineWorker(appContext, workerParams) {
    private val database by lazy { AppDatabase.getInstance(applicationContext) }
    private val tokenVault by lazy { KeystoreTokenVault() }
    private val httpClient by lazy { OkHttpClient() }
    private val oauthClient by lazy { NativeOAuthClient(httpClient) }
    private val quotaGovernor by lazy { QuotaGovernor() }
    private val json = Json { ignoreUnknownKeys = true }

    private fun JsonElement?.stringOrNull(): String? = (this as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content

    private fun JsonElement?.longValueOrNull(): Long? =
        (this as? JsonPrimitive)?.takeUnless { it is JsonNull }?.longOrNull

    private fun JsonElement?.boolValueOrNull(): Boolean? =
        (this as? JsonPrimitive)?.takeUnless { it is JsonNull }?.booleanOrNull

    override suspend fun getForegroundInfo(): ForegroundInfo = createForegroundInfo()

    override suspend fun doWork(): Result {
        runCatching { setForeground(createForegroundInfo()) }
            .onFailure { err -> Log.w(TAG, "Foreground promo unavailable: ${err.message}") }

        val pendingDao = database.pendingOperationDao()
        val pendingOps = pendingDao.findByState(PendingOperationDao.STATE_PENDING)
        val retryableFailedOps =
            pendingDao.findByState(PendingOperationDao.STATE_FAILED)
                .filter { it.attemptCount < MAX_RETRY_ATTEMPTS }
        val opsToRun = pendingOps + retryableFailedOps
        if (opsToRun.isEmpty()) {
            return Result.success()
        }

        var hadRetryableFailure = false
        for (op in opsToRun) {
            val outcome = executePendingOperation(op)
            if (outcome.isSuccess) {
                pendingDao.recordAttempt(
                    id = op.id,
                    state = PendingOperationDao.STATE_COMPLETED,
                    at = System.currentTimeMillis(),
                )
            } else {
                pendingDao.recordAttempt(
                    id = op.id,
                    state = PendingOperationDao.STATE_FAILED,
                    at = System.currentTimeMillis(),
                )
                if (op.attemptCount + 1 < MAX_RETRY_ATTEMPTS) {
                    hadRetryableFailure = true
                }
            }
        }
        return if (hadRetryableFailure) Result.retry() else Result.success()
    }

    private suspend fun executePendingOperation(op: PendingOperationEntity): kotlin.Result<Unit> {
        val account =
            database.accountDao().findById(op.accountId)
                ?: return kotlin.Result.failure(IllegalStateException("Account missing"))
        if (account.provider != ProviderId.GOOGLE_DRIVE.value) {
            return kotlin.Result.failure(IllegalStateException("Unsupported provider ${account.provider}"))
        }
        val initialToken =
            resolveValidAccessToken(op.accountId, forceRefresh = false)
                .getOrElse { err -> return kotlin.Result.failure(err) }

        val cloudProvider =
            HttpCloudProvider(
                providerId = ProviderId.GOOGLE_DRIVE,
                httpClient = httpClient,
                tokenProvider = { resolveValidAccessToken(op.accountId, forceRefresh = false) },
                quotaGovernor = quotaGovernor,
                tokenRefresher = { acctId -> resolveValidAccessToken(acctId.value, forceRefresh = true) },
            )
        check(initialToken.isNotBlank()) { "Access token is blank" }
        return dispatchOperation(cloudProvider, op)
    }

    private suspend fun resolveValidAccessToken(
        accountId: Long,
        forceRefresh: Boolean,
    ): kotlin.Result<String> {
        val localAccountId = LocalAccountId(accountId)
        return tokenVault.refreshMutexFor(localAccountId).withLock {
            val tokenRow =
                database.accountDao().findCurrentToken(accountId)
                    ?: return@withLock kotlin.Result.failure(IllegalStateException("Token missing"))
            val decrypted =
                runCatching { tokenVault.decrypt(tokenRow) }
                    .getOrElse { err -> return@withLock kotlin.Result.failure(err) }

            val now = System.currentTimeMillis()
            val expiresAt = decrypted.expiresAtEpochMillis ?: 0L
            val expiredOrExpiring = expiresAt in 1..(now + TOKEN_REFRESH_LEAD_MILLIS)
            if (!forceRefresh && !expiredOrExpiring) {
                return@withLock kotlin.Result.success(decrypted.accessToken)
            }
            val refreshToken =
                decrypted.refreshToken?.takeIf { it.isNotBlank() }
                    ?: return@withLock if (forceRefresh) {
                        kotlin.Result.failure(IllegalStateException("Refresh token unavailable"))
                    } else {
                        kotlin.Result.success(decrypted.accessToken)
                    }

            val raw = oauthClient.refreshToken(ProviderId.GOOGLE_DRIVE.value, refreshToken)
            val parsed = runCatching { json.parseToJsonElement(raw).jsonObject }.getOrNull()
            if (parsed == null || parsed["ok"].boolValueOrNull() != true) {
                val msg = parsed?.get("error").stringOrNull() ?: "OAuth refresh failed"
                return@withLock kotlin.Result.failure(IllegalStateException(msg))
            }
            val newAccess = parsed["accessToken"].stringOrNull().orEmpty()
            if (newAccess.isBlank()) {
                return@withLock kotlin.Result.failure(IllegalStateException("Empty refreshed token"))
            }
            val newRefresh = parsed["refreshToken"].stringOrNull()?.takeIf { it.isNotBlank() } ?: refreshToken
            val expiresSec = parsed["expiresInSeconds"].longValueOrNull() ?: DEFAULT_EXPIRES_SEC
            val updatedPayload =
                DecryptedTokenPayload(
                    accessToken = newAccess,
                    refreshToken = newRefresh,
                    expiresAtEpochMillis = now + expiresSec * MILLIS_PER_SECOND,
                    grantedScopes = decrypted.grantedScopes,
                )
            val encrypted = tokenVault.encrypt(localAccountId, updatedPayload, now)
            database.accountDao().rotateToken(encrypted)
            kotlin.Result.success(newAccess)
        }
    }

    private suspend fun dispatchOperation(
        provider: HttpCloudProvider,
        op: PendingOperationEntity,
    ): kotlin.Result<Unit> {
        val localAccountId = LocalAccountId(op.accountId)
        val targetFileId = op.fileId?.takeIf { it.isNotBlank() }?.let(::ProviderFileId)
        val payloadObj = parsePayloadObject(op.payload)

        return when (op.operation) {
            PendingOperationDao.OP_RENAME ->
                dispatchRename(provider, localAccountId, targetFileId, payloadObj)
            PendingOperationDao.OP_MOVE ->
                dispatchMoveOrCopy(provider, localAccountId, targetFileId, payloadObj, isMove = true)
            PendingOperationDao.OP_COPY ->
                dispatchMoveOrCopy(provider, localAccountId, targetFileId, payloadObj, isMove = false)
            PendingOperationDao.OP_TRASH ->
                requireTargetFile(targetFileId, "trash") { provider.trash(localAccountId, it) }
            PendingOperationDao.OP_RESTORE ->
                requireTargetFile(targetFileId, "restore") { provider.restore(localAccountId, it) }
            PendingOperationDao.OP_DELETE_PERMANENTLY ->
                requireTargetFile(targetFileId, "delete") {
                    provider.deletePermanently(localAccountId, it)
                }
            PendingOperationDao.OP_CREATE_FOLDER ->
                dispatchCreateFolder(provider, localAccountId, targetFileId, payloadObj)
            else ->
                kotlin.Result.failure(
                    IllegalStateException("Unsupported background operation ${op.operation}"),
                )
        }
    }

    private fun parsePayloadObject(rawPayload: String?) =
        rawPayload?.takeIf { it.isNotBlank() }?.let {
            runCatching { json.parseToJsonElement(it).jsonObject }.getOrNull()
        }

    private suspend fun dispatchRename(
        provider: HttpCloudProvider,
        accountId: LocalAccountId,
        targetFileId: ProviderFileId?,
        payloadObj: JsonObject?,
    ): kotlin.Result<Unit> {
        val newName = payloadObj?.get("newName").stringOrNull().orEmpty()
        if (targetFileId == null || newName.isBlank()) {
            return kotlin.Result.failure(IllegalArgumentException("Missing rename arguments"))
        }
        return provider.rename(accountId, targetFileId, newName).map { }
    }

    private suspend fun dispatchMoveOrCopy(
        provider: HttpCloudProvider,
        accountId: LocalAccountId,
        targetFileId: ProviderFileId?,
        payloadObj: JsonObject?,
        isMove: Boolean,
    ): kotlin.Result<Unit> {
        if (targetFileId == null) {
            val action = if (isMove) "move" else "copy"
            return kotlin.Result.failure(IllegalArgumentException("Missing fileId for $action"))
        }
        val destId = payloadObj?.get("targetParentId").stringOrNull()?.takeIf { it.isNotBlank() }?.let(::ProviderFileId)
        val result =
            if (isMove) {
                provider.move(accountId, targetFileId, destId)
            } else {
                provider.copy(accountId, targetFileId, destId)
            }
        return result.map { }
    }

    private suspend fun dispatchCreateFolder(
        provider: HttpCloudProvider,
        accountId: LocalAccountId,
        parentFolderId: ProviderFileId?,
        payloadObj: JsonObject?,
    ): kotlin.Result<Unit> {
        val name = payloadObj?.get("name").stringOrNull().orEmpty()
        if (name.isBlank()) {
            return kotlin.Result.failure(IllegalArgumentException("Missing folder name"))
        }
        return provider.createFolder(accountId, parentFolderId, name).map { }
    }

    private inline fun requireTargetFile(
        targetFileId: ProviderFileId?,
        action: String,
        block: (ProviderFileId) -> kotlin.Result<Unit>,
    ): kotlin.Result<Unit> =
        if (targetFileId == null) {
            kotlin.Result.failure(IllegalArgumentException("Missing fileId for $action"))
        } else {
            block(targetFileId)
        }

    private fun createForegroundInfo(): ForegroundInfo {
        ensureNotificationChannel()
        val notification =
            NotificationCompat.Builder(applicationContext, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_upload)
                .setContentTitle("DriveHub Manager")
                .setContentText("Synchronizing queued Google Drive operations")
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build()
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ForegroundInfo(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC,
            )
        } else {
            ForegroundInfo(NOTIFICATION_ID, notification)
        }
    }

    private fun ensureNotificationChannel() {
        val manager =
            applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return
        val existing = manager.getNotificationChannel(CHANNEL_ID)
        if (existing == null) {
            val channel =
                NotificationChannel(
                    CHANNEL_ID,
                    "Drive Synchronization",
                    NotificationManager.IMPORTANCE_LOW,
                )
            manager.createNotificationChannel(channel)
        }
    }

    companion object {
        private const val TAG = "CloudSyncWorker"
        private const val CHANNEL_ID = "ucfm_sync_channel"
        private const val NOTIFICATION_ID = 4001
        private const val MAX_RETRY_ATTEMPTS = 5
        private const val TOKEN_REFRESH_LEAD_MILLIS = 60_000L
        private const val DEFAULT_EXPIRES_SEC = 3600L
        private const val MILLIS_PER_SECOND = 1000L
    }
}
