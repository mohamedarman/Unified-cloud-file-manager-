package com.unifiedcloud.filemanager

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import okhttp3.FormBody
import okhttp3.OkHttpClient
import okhttp3.Request

/**
 * Performs native Google OAuth 2.0 + PKCE code exchange and refresh-token HTTP requests
 * outside the WebView using [OkHttpClient] and configured [BuildConfig.GOOGLE_OAUTH_CLIENT_ID].
 */
internal class NativeOAuthClient(
    private val httpClient: OkHttpClient = OkHttpClient(),
    private val clientIdOverride: String? = null,
    private val tokenEndpointOverride: String? = null,
) {
    private val json = Json { ignoreUnknownKeys = true }

    private fun JsonElement?.stringOrNull(): String? = (this as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content

    private fun JsonElement?.longValueOrNull(): Long? =
        (this as? JsonPrimitive)?.takeUnless { it is JsonNull }?.longOrNull

    fun exchangeCode(
        provider: String,
        code: String,
        codeVerifier: String,
        redirectUri: String,
    ): String {
        val config =
            endpointFor(provider)
                ?: return errorJson("Google Drive OAuth client ID is not configured in BuildConfig")
        if (code.isBlank() || codeVerifier.isBlank()) {
            return errorJson("Missing OAuth authorization code or PKCE verifier")
        }
        val body =
            FormBody.Builder()
                .add("grant_type", "authorization_code")
                .add("client_id", config.clientId)
                .add("code", code)
                .add("code_verifier", codeVerifier)
                .add("redirect_uri", redirectUri)
                .build()
        return executeTokenRequest(config.tokenEndpoint, body)
    }

    fun refreshToken(
        provider: String,
        refreshToken: String,
    ): String {
        val config =
            endpointFor(provider)
                ?: return errorJson("Google Drive OAuth client ID is not configured in BuildConfig")
        if (refreshToken.isBlank()) {
            return errorJson("Missing refresh token")
        }
        val body =
            FormBody.Builder()
                .add("grant_type", "refresh_token")
                .add("client_id", config.clientId)
                .add("refresh_token", refreshToken)
                .build()
        return executeTokenRequest(config.tokenEndpoint, body)
    }

    private fun executeTokenRequest(
        tokenEndpoint: String,
        body: FormBody,
    ): String =
        runCatching {
            val request =
                Request.Builder()
                    .url(tokenEndpoint)
                    .post(body)
                    .build()
            httpClient.newCall(request).execute().use { response ->
                val rawBody = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    return errorJson("OAuth token endpoint returned HTTP ${response.code}")
                }
                val parsed = json.parseToJsonElement(rawBody).jsonObject
                buildJsonObject {
                    put("ok", true)
                    put("accessToken", parsed["access_token"].stringOrNull().orEmpty())
                    put("idToken", parsed["id_token"].stringOrNull().orEmpty())
                    put("refreshToken", parsed["refresh_token"].stringOrNull().orEmpty())
                    put(
                        "expiresInSeconds",
                        parsed["expires_in"].longValueOrNull() ?: DEFAULT_EXPIRES_SEC,
                    )
                    put("scope", parsed["scope"].stringOrNull().orEmpty())
                }.toString()
            }
        }.getOrElse { err ->
            errorJson(err.message ?: "OAuth token network error")
        }

    private fun endpointFor(provider: String): OAuthProviderEndpoint? {
        if (provider.uppercase() != GOOGLE_DRIVE_PROVIDER) return null
        val clientId =
            (clientIdOverride ?: BuildConfig.GOOGLE_OAUTH_CLIENT_ID).takeIf { it.isNotBlank() }
                ?: return null
        val endpoint = tokenEndpointOverride ?: GOOGLE_TOKEN_ENDPOINT
        return OAuthProviderEndpoint(clientId, endpoint)
    }

    private fun errorJson(message: String): String =
        buildJsonObject {
            put("ok", false)
            put("error", message)
        }.toString()

    private data class OAuthProviderEndpoint(
        val clientId: String,
        val tokenEndpoint: String,
    )

    companion object {
        private const val DEFAULT_EXPIRES_SEC = 3600L
        private const val GOOGLE_DRIVE_PROVIDER = "GOOGLE_DRIVE"
        private const val GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
    }
}
