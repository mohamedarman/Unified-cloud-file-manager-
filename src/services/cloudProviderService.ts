import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { firebaseAppConfig, getDriveLinkerAuth } from '../firebase';
import { thumbnailCacheService } from './thumbnailCacheService';
import {
  AccountRef,
  CloudFile,
  FileRevision,
  LocalAccountId,
  PROVIDERS,
  ProviderCapabilities,
  ProviderId,
  QuotaUsage,
} from '../types';

export interface VerifiedProviderAccount {
  provider: ProviderId;
  providerAccountId: string;
  displayEmail: string;
  displayName: string;
  accessToken: string;
  refreshToken?: string;
  expiresAtMillis?: number;
  grantedScopes: string[];
  quota: {
    usedBytes: number;
    limitBytes: number | null;
  };
}

export interface StoredTokenEntry {
  accessToken: string;
  refreshToken?: string;
  expiresAtMillis?: number;
  grantedScopes: string[];
  provider?: ProviderId;
  providerAccountId?: string;
  displayEmail?: string;
}

interface PendingPkceState {
  provider: ProviderId;
  badgeLabel: string;
  verifier: string;
  redirectUri: string;
  scopes: string[];
  state: string;
}

export interface RemoteMutationRequest {
  operation: 'CREATE_FOLDER' | 'RENAME' | 'MOVE' | 'COPY' | 'TRASH' | 'RESTORE' | 'STAR';
  fileId: string | null;
  name?: string;
  targetFolderId?: string | null;
  previousParentId?: string | null;
  starred?: boolean;
}

export interface FileMediaMetadataPatch {
  thumbnailLink?: string;
  hasThumbnail?: boolean;
  durationSeconds?: number;
  dimensions?: { width: number; height: number };
}

export class OAuthPendingExternalFlowError extends Error {
  public readonly isPendingExternalFlow = true;
  constructor(message: string) {
    super(message);
    this.name = 'OAuthPendingExternalFlowError';
  }
}

export class OAuthSessionExpiredError extends Error {
  public readonly isSessionExpired = true;
  constructor(message: string) {
    super(message);
    this.name = 'OAuthSessionExpiredError';
  }
}

const TOKEN_STORAGE_PREFIX = 'ucfm_oauth_token_v2_';
const DELTA_TOKEN_PREFIX = 'ucfm_delta_cursor_v2_';
const INDEX_SCHEMA_VERSION_PREFIX = 'ucfm_drive_index_schema_v_';
const CURRENT_DRIVE_INDEX_SCHEMA_VERSION = '4';
const PKCE_STATE_KEY = 'ucfm_pkce_state_v1';
const FIREBASE_LOGIN_PKCE_STATE_KEY = 'ucfm_firebase_login_pkce_v1';
const ANDROID_OAUTH_REDIRECT_URI = 'com.unifiedcloud.filemanager:/oauth2redirect';
const MAX_DRIVE_INDEX_ITEMS = 5000;
const DRIVE_PAGE_SIZE = 500;
const MAX_IMAGE_CACHE_ENTRIES = 32;
const MAX_VIDEO_CACHE_ENTRIES = 6;
const MAX_CONCURRENT_IMAGE_FETCHES = 4;
const VIDEO_RANGE_CHUNK_BYTES = 4 * 1024 * 1024;
const MAX_VIDEO_POSTER_FETCH_BYTES = 40 * 1024 * 1024;
const MAX_VIDEO_STREAM_BUFFER_BYTES = 250 * 1024 * 1024;
const METADATA_REFRESH_TTL_MS = 5 * 60 * 1000;
const DRIVE_FILE_FIELDS =
  'id,name,mimeType,size,modifiedTime,thumbnailLink,hasThumbnail,webViewLink,parents,trashed,starred,ownedByMe,shared,imageMediaMetadata(width,height),videoMediaMetadata(width,height,durationMillis)';

/**
 * Computes real capabilities for a Google Drive OAuth credential and scope grant.
 * Read-only scopes disable all write/mutation flags (`canWriteFiles`, `canCreateFolders`,
 * `canRename`, `canTrash`, `canStar`).
 */
export function buildCapabilitiesForProvider(
  _provider: ProviderId,
  grantedScopes: string[]
): ProviderCapabilities {
  const joined = grantedScopes.join(' ').toLowerCase();
  const hasExplicitWriteScope =
    joined.includes('write') ||
    joined.includes('drive.file') ||
    joined.includes('auth/drive');
  const isReadOnly =
    grantedScopes.length > 0 &&
    (!hasExplicitWriteScope || joined.includes('readonly'));
  const hasWrite = !isReadOnly;

  return {
    canReadFiles: true,
    canWriteFiles: hasWrite,
    canCreateFolders: hasWrite,
    canRename: hasWrite,
    canTrash: hasWrite,
    canSearch: true,
    canReadRevisions: true,
    canStar: hasWrite,
    canDownloadBytes: true,
    grantsOfflineAccess: true,
    canExport: true,
  };
}

function getNativeBridgeCapabilities(): Record<string, unknown> | null {
  if (typeof window === 'undefined' || !window.UnifiedCloudBridge?.getBridgeCapabilitiesJson) {
    return null;
  }
  try {
    return JSON.parse(window.UnifiedCloudBridge.getBridgeCapabilitiesJson()) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }
}

function getConfiguredClientId(): string {
  const bridgeCaps = getNativeBridgeCapabilities();
  if (bridgeCaps && typeof bridgeCaps.googleClientId === 'string' && bridgeCaps.googleClientId) {
    return bridgeCaps.googleClientId;
  }
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
  if (env.VITE_GOOGLE_OAUTH_CLIENT_ID) {
    return env.VITE_GOOGLE_OAUTH_CLIENT_ID;
  }
  if (firebaseAppConfig.oAuthClientId) {
    return firebaseAppConfig.oAuthClientId;
  }
  return '';
}

export function isProviderOAuthConfigured(provider: ProviderId = 'GOOGLE_DRIVE'): boolean {
  if (provider !== 'GOOGLE_DRIVE') return false;
  const bridgeCaps = getNativeBridgeCapabilities();
  if (bridgeCaps) {
    return Boolean(bridgeCaps.googleClientIdConfigured || bridgeCaps.googleClientId);
  }
  if (getConfiguredClientId()) {
    return true;
  }
  return true;
}

function generateSecureUuid(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function generatePkceChallenge(): Promise<{ verifier: string; challenge: string }> {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues || !cryptoObj?.subtle) {
    throw new Error('Web Crypto API is unavailable for PKCE challenge generation.');
  }
  const random = new Uint8Array(32);
  cryptoObj.getRandomValues(random);
  const verifier = Array.from(random, (b) => b.toString(16).padStart(2, '0')).join('');
  const digest = await cryptoObj.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const base64 = btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return { verifier, challenge: base64 };
}

function parseDriveMediaMetadata(item: Record<string, unknown>): FileMediaMetadataPatch {
  const imgMeta = item.imageMediaMetadata as { width?: unknown; height?: unknown } | undefined;
  const vidMeta = item.videoMediaMetadata as
    | { width?: unknown; height?: unknown; durationMillis?: unknown }
    | undefined;
  const rawDurationMs = vidMeta?.durationMillis;
  const durationMsNum =
    rawDurationMs !== undefined && rawDurationMs !== null ? Number(rawDurationMs) : NaN;
  const durationSeconds =
    Number.isFinite(durationMsNum) && durationMsNum > 0 ? durationMsNum / 1000 : undefined;

  const widthNum = Number(vidMeta?.width ?? imgMeta?.width);
  const heightNum = Number(vidMeta?.height ?? imgMeta?.height);
  const dimensions =
    Number.isFinite(widthNum) && widthNum > 0 && Number.isFinite(heightNum) && heightNum > 0
      ? { width: widthNum, height: heightNum }
      : undefined;

  return {
    thumbnailLink: item.thumbnailLink ? String(item.thumbnailLink) : undefined,
    hasThumbnail: typeof item.hasThumbnail === 'boolean' ? item.hasThumbnail : undefined,
    durationSeconds,
    dimensions,
  };
}

function mapDriveFileItem(
  accountId: LocalAccountId,
  item: Record<string, unknown>,
  isRootListing = false
): CloudFile {
  const isFolder = item.mimeType === 'application/vnd.google-apps.folder';
  const mediaMeta = parseDriveMediaMetadata(item);
  return {
    ref: {
      provider: 'GOOGLE_DRIVE',
      accountId,
      fileId: String(item.id),
    },
    name: String(item.name || 'Untitled'),
    mimeType: String(item.mimeType || 'application/octet-stream'),
    sizeBytes: isFolder
      ? null
      : item.size !== undefined && item.size !== null
      ? Number(item.size)
      : null,
    modifiedTimeMillis: item.modifiedTime
      ? new Date(String(item.modifiedTime)).getTime()
      : Date.now(),
    isFolder,
    parentFolderId: isRootListing
      ? null
      : Array.isArray(item.parents) && item.parents[0]
      ? String(item.parents[0])
      : null,
    isShared: Boolean(item.shared),
    isOwnedByUser: item.ownedByMe !== false,
    isStarred: Boolean(item.starred),
    isTrashed: Boolean(item.trashed),
    webViewLink: item.webViewLink ? String(item.webViewLink) : undefined,
    thumbnailLink: mediaMeta.thumbnailLink,
    dimensions: mediaMeta.dimensions,
    durationSeconds: mediaMeta.durationSeconds,
  };
}

class CloudProviderService {
  private tokensByAccount = new Map<LocalAccountId, StoredTokenEntry>();
  private rootFolderIdsByAccount = new Map<LocalAccountId, string>();
  private imageBlobUrlCache = new Map<string, string>();
  private imageFetchInFlight = new Map<string, Promise<string | null>>();
  private videoBlobUrlCache = new Map<string, { url: string; totalBytes: number }>();
  private videoFetchInFlight = new Map<
    string,
    Promise<{ url: string; totalBytes: number } | null>
  >();
  private videoPosterInFlight = new Map<
    string,
    Promise<{
      thumbnailUrl: string | null;
      durationSeconds?: number;
      dimensions?: { width: number; height: number };
    }>
  >();
  private mediaMetadataCache = new Map<
    string,
    { fetchedAt: number; data: FileMediaMetadataPatch | null }
  >();
  private mediaMetadataInFlight = new Map<string, Promise<FileMediaMetadataPatch | null>>();
  private imageCacheListeners = new Map<string, Set<(url: string) => void>>();
  private tokenRefreshInFlight = new Map<LocalAccountId, Promise<string | null>>();
  private activeImageFetches = 0;
  private imageFetchWaiters: Array<() => void> = [];

  private savePkceState(storageKey: string, payload: unknown): void {
    const serialized = JSON.stringify(payload);
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(storageKey, serialized);
      } catch {
        // ignore storage quota errors
      }
    }
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(
          `${storageKey}_backup`,
          JSON.stringify({ payload, savedAt: Date.now() })
        );
      } catch {
        // ignore storage quota errors
      }
    }
  }

  private readPkceStateRaw(storageKey: string): string | null {
    if (typeof sessionStorage !== 'undefined') {
      const fromSession = sessionStorage.getItem(storageKey);
      if (fromSession) return fromSession;
    }
    if (typeof localStorage !== 'undefined') {
      try {
        const rawBackup = localStorage.getItem(`${storageKey}_backup`);
        if (rawBackup) {
          const parsed = JSON.parse(rawBackup) as { payload?: unknown; savedAt?: number };
          const maxAgeMs = 15 * 60 * 1000;
          if (parsed?.payload && (!parsed.savedAt || Date.now() - parsed.savedAt < maxAgeMs)) {
            return JSON.stringify(parsed.payload);
          }
          localStorage.removeItem(`${storageKey}_backup`);
        }
      } catch {
        // ignore parse errors
      }
    }
    return null;
  }

  private clearPkceState(storageKey: string): void {
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
    }
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(`${storageKey}_backup`);
      } catch {
        // ignore
      }
    }
  }

  private async withImageFetchSlot<T>(task: () => Promise<T>): Promise<T> {
    if (this.activeImageFetches >= MAX_CONCURRENT_IMAGE_FETCHES) {
      await new Promise<void>((resolve) => {
        this.imageFetchWaiters.push(resolve);
      });
    }
    this.activeImageFetches += 1;
    try {
      return await task();
    } finally {
      this.activeImageFetches = Math.max(0, this.activeImageFetches - 1);
      const next = this.imageFetchWaiters.shift();
      if (next) next();
    }
  }

  public getCachedImageUrl(file: CloudFile): string | null {
    if (file.contentDataUrl) return file.contentDataUrl;
    const key = `${file.ref.provider}:${file.ref.accountId}:${file.ref.fileId}`;
    return (
      this.imageBlobUrlCache.get(key) ??
      thumbnailCacheService.getFastMemoryThumbnailUrl(file)
    );
  }

  public getCachedVideoUrl(file: CloudFile): { url: string; totalBytes: number } | null {
    if (file.contentDataUrl && file.mimeType.startsWith('video/')) {
      return { url: file.contentDataUrl, totalBytes: file.sizeBytes ?? 0 };
    }
    const key = `${file.ref.provider}:${file.ref.accountId}:${file.ref.fileId}`;
    return this.videoBlobUrlCache.get(key) ?? null;
  }

  public clearCachedImageUrlsForAccount(accountId: LocalAccountId): void {
    const prefix = `GOOGLE_DRIVE:${accountId}:`;
    for (const [key, url] of this.imageBlobUrlCache.entries()) {
      if (key.startsWith(prefix)) {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function' && url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
        this.imageBlobUrlCache.delete(key);
      }
    }
    for (const [key, entry] of this.videoBlobUrlCache.entries()) {
      if (key.startsWith(prefix)) {
        if (
          typeof URL !== 'undefined' &&
          typeof URL.revokeObjectURL === 'function' &&
          entry.url.startsWith('blob:')
        ) {
          URL.revokeObjectURL(entry.url);
        }
        this.videoBlobUrlCache.delete(key);
      }
    }
    for (const key of this.mediaMetadataCache.keys()) {
      if (key.startsWith(prefix)) {
        this.mediaMetadataCache.delete(key);
      }
    }
    void thumbnailCacheService.purgeAccountThumbnails(accountId);
  }

  public subscribeImageCache(file: CloudFile, listener: (url: string) => void): () => void {
    const key = `${file.ref.provider}:${file.ref.accountId}:${file.ref.fileId}`;
    let listeners = this.imageCacheListeners.get(key);
    if (!listeners) {
      listeners = new Set();
      this.imageCacheListeners.set(key, listeners);
    }
    listeners.add(listener);
    return () => {
      const set = this.imageCacheListeners.get(key);
      if (!set) return;
      set.delete(listener);
      if (set.size === 0) {
        this.imageCacheListeners.delete(key);
      }
    };
  }

  private notifyImageCacheListeners(key: string, objectUrl: string): void {
    const listeners = this.imageCacheListeners.get(key);
    if (listeners) {
      listeners.forEach((cb) => cb(objectUrl));
    }
  }

  private storeImageCacheEntry(key: string, objectUrl: string): void {
    if (this.imageBlobUrlCache.size >= MAX_IMAGE_CACHE_ENTRIES) {
      const oldestKey = this.imageBlobUrlCache.keys().next().value;
      if (oldestKey) {
        const oldestUrl = this.imageBlobUrlCache.get(oldestKey);
        if (oldestUrl && oldestUrl.startsWith('blob:') && typeof URL !== 'undefined') {
          URL.revokeObjectURL(oldestUrl);
        }
        this.imageBlobUrlCache.delete(oldestKey);
      }
    }
    this.imageBlobUrlCache.set(key, objectUrl);
    this.notifyImageCacheListeners(key, objectUrl);
  }

  private storeVideoCacheEntry(key: string, url: string, totalBytes: number): void {
    if (this.videoBlobUrlCache.size >= MAX_VIDEO_CACHE_ENTRIES) {
      const oldestKey = this.videoBlobUrlCache.keys().next().value;
      if (oldestKey) {
        const oldest = this.videoBlobUrlCache.get(oldestKey);
        if (oldest?.url.startsWith('blob:') && typeof URL !== 'undefined') {
          URL.revokeObjectURL(oldest.url);
        }
        this.videoBlobUrlCache.delete(oldestKey);
      }
    }
    this.videoBlobUrlCache.set(key, { url, totalBytes });
  }

  public async refreshFileMediaMetadata(
    account: AccountRef | undefined,
    file: CloudFile,
    force = false
  ): Promise<FileMediaMetadataPatch | null> {
    if (!account) return null;
    const key = `${file.ref.provider}:${file.ref.accountId}:${file.ref.fileId}`;
    const cached = this.mediaMetadataCache.get(key);
    if (!force && cached && Date.now() - cached.fetchedAt < METADATA_REFRESH_TTL_MS) {
      return cached.data;
    }

    const existingInFlight = this.mediaMetadataInFlight.get(key);
    if (existingInFlight) {
      return existingInFlight;
    }

    const task = this.withImageFetchSlot(async (): Promise<FileMediaMetadataPatch | null> => {
      try {
        const fields = encodeURIComponent(
          'id,thumbnailLink,hasThumbnail,imageMediaMetadata(width,height),videoMediaMetadata(width,height,durationMillis)'
        );
        const res = await this.fetchWithAuthRetry(account, (token) => ({
          url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.ref.fileId)}?supportsAllDrives=true&fields=${fields}`,
          init: { headers: { Authorization: `Bearer ${token}` } },
        }));
        if (!res || !res.ok) {
          return null;
        }
        const raw = (await res.json()) as Record<string, unknown>;
        const parsed = parseDriveMediaMetadata(raw);
        this.mediaMetadataCache.set(key, { fetchedAt: Date.now(), data: parsed });
        return parsed;
      } catch {
        return null;
      } finally {
        this.mediaMetadataInFlight.delete(key);
      }
    });

    this.mediaMetadataInFlight.set(key, task);
    return task;
  }

  public async fetchAuthenticatedImageUrl(
    account: AccountRef | undefined,
    file: CloudFile,
    options?: { maxBytes?: number; signal?: AbortSignal; forThumbnail?: boolean }
  ): Promise<string | null> {
    if (file.contentDataUrl) return file.contentDataUrl;
    if (!account || !file.mimeType.startsWith('image/')) return null;
    if (typeof file.sizeBytes === 'number' && file.sizeBytes <= 0) return null;

    const key = `${file.ref.provider}:${file.ref.accountId}:${file.ref.fileId}`;
    const fullResCached = this.imageBlobUrlCache.get(key);
    if (fullResCached) {
      this.imageBlobUrlCache.delete(key);
      this.imageBlobUrlCache.set(key, fullResCached);
      return fullResCached;
    }

    if (options?.forThumbnail) {
      const cachedThumb = await thumbnailCacheService.getCachedThumbnailUrl(file);
      if (cachedThumb) {
        return cachedThumb;
      }
    }

    if (
      options?.maxBytes &&
      typeof file.sizeBytes === 'number' &&
      file.sizeBytes > options.maxBytes
    ) {
      return null;
    }

    const cacheKeyInFlight = options?.forThumbnail ? `${key}:thumb` : key;
    const existingInFlight = this.imageFetchInFlight.get(cacheKeyInFlight);
    if (existingInFlight) {
      return existingInFlight;
    }

    const fetchPromise = this.withImageFetchSlot(async () => {
      try {
        const res = await this.fetchWithAuthRetry(account, (token) => ({
          url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.ref.fileId)}?alt=media`,
          init: {
            headers: { Authorization: `Bearer ${token}` },
            signal: options?.signal,
          },
        }));
        if (!res || !res.ok) {
          return null;
        }
        const blob = await res.blob();
        if (!blob || blob.size === 0) return null;

        if (options?.forThumbnail) {
          const thumbUrl = await thumbnailCacheService.saveThumbnailBlob(file, blob);
          if (thumbUrl) {
            this.notifyImageCacheListeners(key, thumbUrl);
            return thumbUrl;
          }
        }

        if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
          return null;
        }
        const objectUrl = URL.createObjectURL(blob);
        this.storeImageCacheEntry(key, objectUrl);
        return objectUrl;
      } catch {
        return null;
      } finally {
        this.imageFetchInFlight.delete(cacheKeyInFlight);
      }
    });

    this.imageFetchInFlight.set(cacheKeyInFlight, fetchPromise);
    return fetchPromise;
  }

  /**
   * Streams an authenticated Google Drive video into an in-memory Blob URL using
   * HTTP `Range` requests with automatic `401` token refresh retry and progress updates.
   */
  public async fetchAuthenticatedVideoUrl(
    account: AccountRef | undefined,
    file: CloudFile,
    options?: {
      signal?: AbortSignal;
      onProgress?: (loadedBytes: number, totalBytes: number) => void;
      chunkSizeBytes?: number;
      maxBytes?: number;
    }
  ): Promise<{ url: string; totalBytes: number } | null> {
    if (file.contentDataUrl) {
      return { url: file.contentDataUrl, totalBytes: file.sizeBytes ?? 0 };
    }
    if (!account || !file.mimeType.startsWith('video/')) return null;
    if (typeof file.sizeBytes === 'number' && file.sizeBytes <= 0) return null;

    const key = `${file.ref.provider}:${file.ref.accountId}:${file.ref.fileId}`;
    const cached = this.videoBlobUrlCache.get(key);
    if (cached) {
      this.videoBlobUrlCache.delete(key);
      this.videoBlobUrlCache.set(key, cached);
      return cached;
    }

    const maxBytes = options?.maxBytes ?? MAX_VIDEO_STREAM_BUFFER_BYTES;
    if (typeof file.sizeBytes === 'number' && file.sizeBytes > maxBytes) {
      throw new Error(
        `Video size (${Math.round(file.sizeBytes / (1024 * 1024))} MB) exceeds in-browser stream limit (${Math.round(maxBytes / (1024 * 1024))} MB). Download or open in Google Drive.`
      );
    }

    const existing = this.videoFetchInFlight.get(key);
    if (existing && !options?.onProgress && !options?.signal) {
      return existing;
    }

    const chunkSize = options?.chunkSizeBytes ?? VIDEO_RANGE_CHUNK_BYTES;
    const loadPromise = (async (): Promise<{ url: string; totalBytes: number } | null> => {
      try {
        const mediaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.ref.fileId)}?alt=media`;
        const chunks: Uint8Array[] = [];
        let offset = 0;
        let totalBytes = typeof file.sizeBytes === 'number' && file.sizeBytes > 0 ? file.sizeBytes : 0;

        while (true) {
          if (options?.signal?.aborted) {
            throw new DOMException('Video load aborted', 'AbortError');
          }
          const rangeEnd =
            totalBytes > 0
              ? Math.min(totalBytes - 1, offset + chunkSize - 1)
              : offset + chunkSize - 1;

          let res: Response | null = null;
          let lastChunkErr: unknown = null;
          for (let attempt = 0; attempt < 3; attempt += 1) {
            if (options?.signal?.aborted) {
              throw new DOMException('Video load aborted', 'AbortError');
            }
            try {
              res = await this.fetchWithAuthRetry(account, (token) => ({
                url: mediaUrl,
                init: {
                  headers: {
                    Authorization: `Bearer ${token}`,
                    Range: `bytes=${offset}-${rangeEnd}`,
                  },
                  signal: options?.signal,
                },
              }));
              lastChunkErr = null;
              break;
            } catch (chunkErr) {
              if (chunkErr instanceof DOMException && chunkErr.name === 'AbortError') {
                throw chunkErr;
              }
              lastChunkErr = chunkErr;
              await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
            }
          }
          if (lastChunkErr) {
            throw lastChunkErr;
          }
          if (!res) return null;
          if (!res.ok) {
            if (res.status === 416) {
              break;
            }
            throw new Error(`Google Drive video request failed (HTTP ${res.status})`);
          }

          const contentRange = res.headers?.get?.('Content-Range');
          if (contentRange) {
            const match = contentRange.match(/bytes\s+\d+-\d+\/(\d+)/i);
            if (match?.[1]) {
              const parsedTotal = Number(match[1]);
              if (Number.isFinite(parsedTotal) && parsedTotal > 0) {
                totalBytes = parsedTotal;
              }
            }
          }

          if (totalBytes > maxBytes) {
            throw new Error(
              `Video size exceeds in-browser stream limit (${Math.round(maxBytes / (1024 * 1024))} MB).`
            );
          }

          const buf = new Uint8Array(await res.arrayBuffer());
          if (buf.byteLength === 0) break;
          chunks.push(buf);
          offset += buf.byteLength;
          options?.onProgress?.(offset, totalBytes || offset);

          if (res.status === 200) {
            totalBytes = offset;
            break;
          }
          if (totalBytes > 0 && offset >= totalBytes) {
            break;
          }
          if (buf.byteLength < chunkSize && totalBytes === 0) {
            totalBytes = offset;
            break;
          }
        }

        if (chunks.length === 0 || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
          return null;
        }
        const videoBlob = new Blob(chunks as BlobPart[], {
          type: file.mimeType || 'video/mp4',
        });
        const objectUrl = URL.createObjectURL(videoBlob);
        this.storeVideoCacheEntry(key, objectUrl, totalBytes || videoBlob.size);
        return { url: objectUrl, totalBytes: totalBytes || videoBlob.size };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return null;
        }
        throw err;
      } finally {
        this.videoFetchInFlight.delete(key);
      }
    })();

    if (!options?.signal) {
      this.videoFetchInFlight.set(key, loadPromise);
    }
    return loadPromise;
  }

  private async extractVideoPosterFromUrl(
    file: CloudFile,
    key: string,
    videoUrl: string
  ): Promise<{
    thumbnailUrl: string | null;
    durationSeconds?: number;
    dimensions?: { width: number; height: number };
  }> {
    return await new Promise((resolve) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';

      let settled = false;
      const finish = (res: {
        thumbnailUrl: string | null;
        durationSeconds?: number;
        dimensions?: { width: number; height: number };
      }) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        video.onloadedmetadata = null;
        video.onseeked = null;
        video.onloadeddata = null;
        video.onerror = null;
        video.src = '';
        resolve(res);
      };

      const timeoutId = window.setTimeout(() => finish({ thumbnailUrl: null }), 12000);

      const captureFrame = () => {
        try {
          const w = video.videoWidth || 320;
          const h = video.videoHeight || 180;
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 480 / Math.max(w, h));
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish({
              thumbnailUrl: null,
              durationSeconds:
                Number.isFinite(video.duration) && video.duration > 0
                  ? video.duration
                  : undefined,
            });
            return;
          }
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              const durationSeconds =
                Number.isFinite(video.duration) && video.duration > 0
                  ? video.duration
                  : undefined;
              const dimensions =
                video.videoWidth > 0 && video.videoHeight > 0
                  ? { width: video.videoWidth, height: video.videoHeight }
                  : undefined;
              if (!blob) {
                finish({ thumbnailUrl: null, durationSeconds, dimensions });
                return;
              }
              void thumbnailCacheService
                .saveThumbnailBlob(file, blob, { downscale: false })
                .then((savedUrl) => {
                  const posterUrl = savedUrl || URL.createObjectURL(blob);
                  this.notifyImageCacheListeners(key, posterUrl);
                  finish({ thumbnailUrl: posterUrl, durationSeconds, dimensions });
                })
                .catch(() => {
                  const posterUrl = URL.createObjectURL(blob);
                  this.notifyImageCacheListeners(key, posterUrl);
                  finish({ thumbnailUrl: posterUrl, durationSeconds, dimensions });
                });
            },
            'image/jpeg',
            0.84
          );
        } catch {
          finish({ thumbnailUrl: null });
        }
      };

      video.onloadedmetadata = () => {
        const dur = video.duration;
        const targetTime = Number.isFinite(dur) && dur > 0 ? Math.min(0.5, dur * 0.2) : 0;
        if (targetTime > 0) {
          try {
            video.currentTime = targetTime;
            return;
          } catch {
            // fall back to loadeddata
          }
        }
        captureFrame();
      };
      video.onseeked = captureFrame;
      video.onloadeddata = () => {
        if (video.readyState >= 2 && !video.seeking) {
          captureFrame();
        }
      };
      video.onerror = () => finish({ thumbnailUrl: null });
      video.src = videoUrl;
    });
  }

  /**
   * Captures a real first-frame JPEG thumbnail and video duration from an authenticated
   * video stream when Google Drive's external `thumbnailLink` is unavailable or blocked.
   */
  public async fetchAuthenticatedVideoPosterUrl(
    account: AccountRef | undefined,
    file: CloudFile,
    options?: { maxBytes?: number; signal?: AbortSignal }
  ): Promise<{
    thumbnailUrl: string | null;
    durationSeconds?: number;
    dimensions?: { width: number; height: number };
  }> {
    const key = `${file.ref.provider}:${file.ref.accountId}:${file.ref.fileId}`;
    const existingThumb =
      thumbnailCacheService.getFastMemoryThumbnailUrl(file) ?? this.imageBlobUrlCache.get(key);
    if (existingThumb) {
      return { thumbnailUrl: existingThumb };
    }
    const persistedThumb = await thumbnailCacheService.getCachedThumbnailUrl(file);
    if (persistedThumb) {
      return { thumbnailUrl: persistedThumb };
    }
    if (
      !account ||
      !file.mimeType.startsWith('video/') ||
      (typeof file.sizeBytes === 'number' && file.sizeBytes <= 0) ||
      typeof document === 'undefined'
    ) {
      return { thumbnailUrl: null };
    }

    const maxBytes = options?.maxBytes ?? MAX_VIDEO_POSTER_FETCH_BYTES;
    const existingTask = this.videoPosterInFlight.get(key);
    if (existingTask) return existingTask;

    const task = this.withImageFetchSlot(async () => {
      try {
        const mimeLower = file.mimeType.toLowerCase();
        const supportsOpeningRange =
          mimeLower.includes('mp4') ||
          mimeLower.includes('quicktime') ||
          mimeLower.includes('webm');

        // For large MP4/MOV/WebM videos, attempt opening 4 MB keyframe extraction first
        if (supportsOpeningRange && (file.sizeBytes ?? 0) > VIDEO_RANGE_CHUNK_BYTES) {
          const headRes = await this.fetchWithAuthRetry(account, (token) => ({
            url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.ref.fileId)}?alt=media`,
            init: {
              headers: {
                Authorization: `Bearer ${token}`,
                Range: `bytes=0-${VIDEO_RANGE_CHUNK_BYTES - 1}`,
              },
              signal: options?.signal,
            },
          }));
          if (headRes && headRes.ok) {
            const headBuffer = await headRes.arrayBuffer();
            if (headBuffer.byteLength > 0) {
              const headUrl = URL.createObjectURL(
                new Blob([headBuffer], { type: file.mimeType || 'video/mp4' })
              );
              try {
                const headResult = await this.extractVideoPosterFromUrl(file, key, headUrl);
                if (headResult.thumbnailUrl) {
                  return headResult;
                }
              } finally {
                URL.revokeObjectURL(headUrl);
              }
            }
          }
        }

        if (typeof file.sizeBytes === 'number' && file.sizeBytes > maxBytes) {
          return { thumbnailUrl: null };
        }

        const videoData = await this.fetchAuthenticatedVideoUrl(account, file, {
          maxBytes,
          signal: options?.signal,
        });
        if (!videoData?.url) {
          return { thumbnailUrl: null };
        }

        return await this.extractVideoPosterFromUrl(file, key, videoData.url);
      } catch {
        return { thumbnailUrl: null };
      } finally {
        this.videoPosterInFlight.delete(key);
      }
    });

    this.videoPosterInFlight.set(key, task);
    return task;
  }

  public storeTokenForAccount(accountId: LocalAccountId, entry: StoredTokenEntry): void {
    const normalized: StoredTokenEntry = { ...entry, provider: 'GOOGLE_DRIVE' };
    this.tokensByAccount.set(accountId, normalized);
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(`${TOKEN_STORAGE_PREFIX}${accountId}`, JSON.stringify(normalized));
      } catch {
        // ignore storage quota errors
      }
    }
    if (typeof window === 'undefined') return;
    if (window.UnifiedCloudBridge?.storeAccountTokenJson) {
      try {
        window.UnifiedCloudBridge.storeAccountTokenJson(
          JSON.stringify({
            accountId,
            provider: 'GOOGLE_DRIVE',
            providerAccountId: normalized.providerAccountId || `acct_${accountId}`,
            displayEmail: normalized.displayEmail || null,
            accessToken: normalized.accessToken,
            refreshToken: normalized.refreshToken || null,
            expiresAtMillis: normalized.expiresAtMillis || 0,
            scopesCsv: normalized.grantedScopes.join(','),
          })
        );
        return;
      } catch (e) {
        console.warn('Native Account token store warning:', e);
      }
    }
    if (window.UnifiedCloudBridge?.storeEncryptedToken) {
      try {
        window.UnifiedCloudBridge.storeEncryptedToken(
          accountId,
          normalized.accessToken,
          normalized.refreshToken || null,
          normalized.expiresAtMillis || 0,
          normalized.grantedScopes.join(',')
        );
      } catch (e) {
        console.warn('Native Keystore token store warning:', e);
      }
    }
  }

  private isEntryExpiredWithoutRefresh(entry: StoredTokenEntry | null | undefined): boolean {
    if (!entry?.accessToken) return true;
    if (
      entry.expiresAtMillis &&
      entry.expiresAtMillis > 0 &&
      Date.now() >= entry.expiresAtMillis - 5_000 &&
      !entry.refreshToken
    ) {
      return true;
    }
    return false;
  }

  private invalidateDeadToken(accountId: LocalAccountId): void {
    this.tokensByAccount.delete(accountId);
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem(`${TOKEN_STORAGE_PREFIX}${accountId}`);
      } catch {
        // ignore
      }
    }
  }

  public getTokenEntry(accountId: LocalAccountId): StoredTokenEntry | null {
    const inMem = this.tokensByAccount.get(accountId);
    if (inMem?.accessToken) {
      if (this.isEntryExpiredWithoutRefresh(inMem)) {
        this.invalidateDeadToken(accountId);
        return null;
      }
      return inMem;
    }
    if (typeof sessionStorage !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(`${TOKEN_STORAGE_PREFIX}${accountId}`);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredTokenEntry;
          if (parsed?.accessToken && !this.isEntryExpiredWithoutRefresh(parsed)) {
            this.tokensByAccount.set(accountId, parsed);
            return parsed;
          }
          if (parsed?.accessToken && this.isEntryExpiredWithoutRefresh(parsed)) {
            sessionStorage.removeItem(`${TOKEN_STORAGE_PREFIX}${accountId}`);
          }
        }
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined' && window.UnifiedCloudBridge?.restoreAccountSessionJson) {
      try {
        const rawNative = window.UnifiedCloudBridge.restoreAccountSessionJson(accountId);
        const parsed = JSON.parse(rawNative) as {
          hasToken?: boolean;
          accessToken?: string;
          refreshToken?: string;
          expiresAtMillis?: number;
        };
        if (parsed.hasToken && parsed.accessToken) {
          const restored: StoredTokenEntry = {
            accessToken: parsed.accessToken,
            refreshToken: parsed.refreshToken || undefined,
            expiresAtMillis: parsed.expiresAtMillis || undefined,
            grantedScopes: [],
            provider: 'GOOGLE_DRIVE',
          };
          if (!this.isEntryExpiredWithoutRefresh(restored)) {
            this.tokensByAccount.set(accountId, restored);
            return restored;
          }
        }
      } catch {
        // ignore native restore errors
      }
    }
    return null;
  }

  public getTokenForAccount(accountId: LocalAccountId): string | null {
    return this.getTokenEntry(accountId)?.accessToken ?? null;
  }

  public hasLiveToken(accountId: LocalAccountId): boolean {
    return Boolean(this.getTokenForAccount(accountId));
  }

  public isIndexSchemaCurrent(accountId: LocalAccountId): boolean {
    if (typeof localStorage === 'undefined') return true;
    try {
      return localStorage.getItem(`${INDEX_SCHEMA_VERSION_PREFIX}${accountId}`) === CURRENT_DRIVE_INDEX_SCHEMA_VERSION;
    } catch {
      return true;
    }
  }

  private markIndexSchemaCurrent(accountId: LocalAccountId): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(`${INDEX_SCHEMA_VERSION_PREFIX}${accountId}`, CURRENT_DRIVE_INDEX_SCHEMA_VERSION);
    } catch {
      // ignore
    }
  }

  public isOAuthConfigured(provider: ProviderId = 'GOOGLE_DRIVE'): boolean {
    return isProviderOAuthConfigured(provider);
  }

  public getCapabilities(provider: ProviderId, grantedScopes: string[]): ProviderCapabilities {
    return buildCapabilitiesForProvider(provider, grantedScopes);
  }

  public async refreshAccountToken(account: AccountRef): Promise<string | null> {
    const existingRefresh = this.tokenRefreshInFlight.get(account.localId);
    if (existingRefresh) {
      return existingRefresh;
    }

    const entry = this.getTokenEntry(account.localId);
    if (!entry?.refreshToken) {
      return entry?.accessToken ?? null;
    }

    const refreshTask = (async (): Promise<string | null> => {
      try {
        const tokenData = await this.performRefreshGrant(entry.refreshToken!);
        if (!tokenData?.accessToken) {
          return null;
        }

        const updated: StoredTokenEntry = {
          ...entry,
          accessToken: tokenData.accessToken,
          refreshToken: tokenData.refreshToken || entry.refreshToken,
          expiresAtMillis: tokenData.expiresAtMillis || entry.expiresAtMillis,
          provider: 'GOOGLE_DRIVE',
          providerAccountId: account.providerAccountId,
          displayEmail: account.displayEmail,
        };
        this.storeTokenForAccount(account.localId, updated);
        return updated.accessToken;
      } finally {
        this.tokenRefreshInFlight.delete(account.localId);
      }
    })();

    this.tokenRefreshInFlight.set(account.localId, refreshTask);
    return refreshTask;
  }

  private async ensureValidToken(account: AccountRef): Promise<string | null> {
    const entry = this.getTokenEntry(account.localId);
    if (!entry?.accessToken) return null;
    if (entry.expiresAtMillis && entry.expiresAtMillis > 0 && Date.now() > entry.expiresAtMillis - 60_000) {
      const refreshed = await this.refreshAccountToken(account);
      return refreshed || (entry.refreshToken ? entry.accessToken : null);
    }
    return entry.accessToken;
  }

  private async fetchWithAuthRetry(
    account: AccountRef,
    buildInit: (token: string) => { url: string; init?: RequestInit }
  ): Promise<Response | null> {
    const token = await this.ensureValidToken(account);
    if (!token) return null;
    const firstReq = buildInit(token);
    const firstRes = await fetch(firstReq.url, firstReq.init);
    if (firstRes.status !== 401) {
      return firstRes;
    }
    const refreshed = await this.refreshAccountToken(account);
    if (!refreshed || refreshed === token) {
      this.invalidateDeadToken(account.localId);
      return firstRes;
    }
    const retryReq = buildInit(refreshed);
    const retryRes = await fetch(retryReq.url, retryReq.init);
    if (retryRes.status === 401) {
      this.invalidateDeadToken(account.localId);
    }
    return retryRes;
  }

  public resolveProviderOAuthScopes(_provider: ProviderId, requestedScopes: string[]): string[] {
    const joined = requestedScopes.join(' ').toLowerCase();
    const wantsWrite =
      joined.includes('write') ||
      joined.includes('drive.file') ||
      (joined.includes('auth/drive') && !joined.includes('readonly'));

    return wantsWrite
      ? [
          'https://www.googleapis.com/auth/drive',
          'https://www.googleapis.com/auth/userinfo.email',
          'https://www.googleapis.com/auth/userinfo.profile',
        ]
      : [
          'https://www.googleapis.com/auth/drive.readonly',
          'https://www.googleapis.com/auth/userinfo.email',
          'https://www.googleapis.com/auth/userinfo.profile',
        ];
  }

  public async authorizeAndVerifyAccount(
    _provider: ProviderId,
    requestedScopes: string[],
    explicitAccessToken?: string,
    badgeLabel?: string
  ): Promise<VerifiedProviderAccount> {
    let accessToken = explicitAccessToken?.trim() || '';
    let refreshToken: string | undefined;
    let expiresAtMillis: number | undefined;
    const providerOAuthScopes = this.resolveProviderOAuthScopes('GOOGLE_DRIVE', requestedScopes);

    if (!accessToken) {
      const isAndroidWebView =
        typeof window !== 'undefined' &&
        (window.location?.hostname === 'appassets.androidplatform.net' ||
          Boolean(window.UnifiedCloudBridge?.startExternalOAuthFlow));

      if (!isAndroidWebView) {
        const linkerAuth = getDriveLinkerAuth();
        if (!linkerAuth) {
          throw new Error(
            'DriveHub Firebase authentication is not configured yet. Configure the dedicated DriveHub Firebase web config (VITE_FIREBASE_*) or paste an OAuth 2.0 bearer token.'
          );
        }
        const googleProvider = new GoogleAuthProvider();
        providerOAuthScopes.forEach((s) => googleProvider.addScope(s));
        googleProvider.setCustomParameters({ prompt: 'select_account consent' });
        const result = await signInWithPopup(linkerAuth, googleProvider);
        const credential = GoogleAuthProvider.credentialFromResult(result);
        void signOut(linkerAuth).catch(() => {});
        if (!credential?.accessToken) {
          throw new Error('Google OAuth did not return a Drive API access token.');
        }
        accessToken = credential.accessToken;
      } else {
        const clientId = getConfiguredClientId();
        const canLaunchNative =
          typeof window !== 'undefined' && Boolean(window.UnifiedCloudBridge?.startExternalOAuthFlow);
        if (!clientId) {
          throw new Error(
            'Embedded WebView OAuth popups are blocked by Google policy (RFC 8252). Configure GOOGLE_OAUTH_CLIENT_ID for Chrome Custom Tabs PKCE or paste a verified Google OAuth Bearer token.'
          );
        }

        const { verifier, challenge } = await generatePkceChallenge();
        const state = generateSecureUuid();
        const bridgeCaps = getNativeBridgeCapabilities();
        const redirectUri =
          typeof bridgeCaps?.oauthRedirectUri === 'string' && bridgeCaps.oauthRedirectUri
            ? bridgeCaps.oauthRedirectUri
            : ANDROID_OAUTH_REDIRECT_URI;

        const pkcePayload: PendingPkceState = {
          provider: 'GOOGLE_DRIVE',
          badgeLabel: badgeLabel || 'Drive',
          verifier,
          redirectUri,
          scopes: requestedScopes,
          state,
        };
        this.savePkceState(PKCE_STATE_KEY, pkcePayload);

        const authUrl = this.buildPkceAuthorizationUrl(
          clientId,
          redirectUri,
          providerOAuthScopes,
          challenge,
          state
        );

        if (canLaunchNative && typeof window !== 'undefined' && window.UnifiedCloudBridge?.startExternalOAuthFlow) {
          const launched = window.UnifiedCloudBridge.startExternalOAuthFlow(authUrl);
          if (!launched) {
            throw new Error('Unable to open Chrome Custom Tabs for Google Drive sign-in.');
          }
          throw new OAuthPendingExternalFlowError(
            'Chrome Custom Tabs opened for Google OAuth 2.0 + PKCE. Complete sign-in in your browser; your Drive account will appear automatically on return.'
          );
        }

        if (typeof window !== 'undefined' && window.location) {
          window.location.assign(authUrl);
        }
        throw new OAuthPendingExternalFlowError('Redirecting to Google OAuth 2.0 + PKCE...');
      }
    }

    const verified = await this.verifyLiveAccessToken('GOOGLE_DRIVE', accessToken, requestedScopes);
    return {
      ...verified,
      refreshToken,
      expiresAtMillis,
    };
  }

  /**
   * Checks if native Chrome Custom Tabs PKCE Google Sign-In is configured on Android.
   */
  public canUseNativeGoogleLoginPkce(): boolean {
    if (typeof window === 'undefined' || !window.UnifiedCloudBridge?.startExternalOAuthFlow) {
      return false;
    }
    return Boolean(getConfiguredClientId());
  }

  /**
   * Launches Chrome Custom Tabs OAuth 2.0 + PKCE with minimal non-sensitive scopes
   * (`openid email profile`) to sign into DriveHub Workspace via Firebase Auth on Android.
   */
  public async startNativeFirebaseGoogleLoginPkce(): Promise<never> {
    const clientId = getConfiguredClientId();
    if (!clientId || typeof window === 'undefined' || !window.UnifiedCloudBridge?.startExternalOAuthFlow) {
      throw new Error(
        'Native Android Google Sign-In requires GOOGLE_OAUTH_CLIENT_ID configured in the APK build. Use Email & Password below or configure the Android OAuth client ID.'
      );
    }

    const { verifier, challenge } = await generatePkceChallenge();
    const state = generateSecureUuid();
    const bridgeCaps = getNativeBridgeCapabilities();
    const redirectUri =
      typeof bridgeCaps?.oauthRedirectUri === 'string' && bridgeCaps.oauthRedirectUri
        ? bridgeCaps.oauthRedirectUri
        : ANDROID_OAUTH_REDIRECT_URI;

    this.savePkceState(FIREBASE_LOGIN_PKCE_STATE_KEY, { verifier, redirectUri, state });

    const authUrl = this.buildPkceAuthorizationUrl(
      clientId,
      redirectUri,
      ['openid', 'email', 'profile'],
      challenge,
      state
    );
    const launched = window.UnifiedCloudBridge.startExternalOAuthFlow(authUrl);
    if (!launched) {
      throw new Error('Unable to open Chrome Custom Tabs for Google Sign-In.');
    }
    throw new OAuthPendingExternalFlowError(
      'Chrome Custom Tabs opened for Google Sign-In. Complete sign-in in your browser; DriveHub will finish signing in automatically.'
    );
  }

  private consumePendingPkceCallback<T extends { verifier: string; redirectUri: string; state: string }>(
    storageKey: string
  ): { code: string; saved: T } | null {
    if (typeof window === 'undefined') return null;
    const rawState = this.readPkceStateRaw(storageKey);
    if (!rawState) return null;

    let callbackUrlString: string | null = null;
    if (window.UnifiedCloudBridge?.consumePendingOAuthCallbackJson) {
      try {
        const raw = window.UnifiedCloudBridge.consumePendingOAuthCallbackJson();
        const parsed = JSON.parse(raw) as { hasCallback?: boolean; callbackUrl?: string };
        if (parsed.hasCallback && parsed.callbackUrl) {
          callbackUrlString = parsed.callbackUrl;
        }
      } catch {
        // ignore parse errors
      }
    }

    if (!callbackUrlString && window.location.search.includes('code=')) {
      callbackUrlString = window.location.href;
    }

    if (!callbackUrlString) return null;

    const url = new URL(callbackUrlString);
    const oauthError = url.searchParams.get('error');
    if (oauthError) {
      this.clearPkceState(storageKey);
      throw new Error(`OAuth consent failed: ${url.searchParams.get('error_description') || oauthError}`);
    }

    const code = url.searchParams.get('code');
    if (!code) return null;

    const saved = JSON.parse(rawState) as T;
    const returnedState = url.searchParams.get('state');
    if (returnedState && saved.state && returnedState !== saved.state) {
      this.clearPkceState(storageKey);
      throw new Error('OAuth state mismatch rejected for security.');
    }

    this.clearPkceState(storageKey);
    if (window.location.search.includes('code=')) {
      window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
    }

    return { code, saved };
  }

  /**
   * Completes a pending Android Chrome Custom Tabs Firebase Google Sign-In PKCE flow.
   */
  public async completePendingFirebaseGoogleLogin(): Promise<{ idToken: string } | null> {
    const callback = this.consumePendingPkceCallback<{
      verifier: string;
      redirectUri: string;
      state: string;
    }>(FIREBASE_LOGIN_PKCE_STATE_KEY);
    if (!callback) return null;

    const tokens = await this.exchangeAuthorizationCode(
      callback.code,
      callback.saved.verifier,
      callback.saved.redirectUri
    );
    if (!tokens.idToken) {
      throw new Error('Google OAuth token exchange did not return an ID token for Firebase login.');
    }
    return { idToken: tokens.idToken };
  }

  /**
   * Consumes an OAuth 2.0 authorization code callback returned from Chrome Custom Tabs or
   * browser redirect, validates the PKCE state, exchanges code -> token, and verifies the live account.
   */
  public async completePendingOAuthCallback(): Promise<{
    account: VerifiedProviderAccount;
    badgeLabel: string;
  } | null> {
    if (this.readPkceStateRaw(FIREBASE_LOGIN_PKCE_STATE_KEY)) {
      return null;
    }
    const callback = this.consumePendingPkceCallback<PendingPkceState>(PKCE_STATE_KEY);
    if (!callback) return null;

    const tokens = await this.exchangeAuthorizationCode(
      callback.code,
      callback.saved.verifier,
      callback.saved.redirectUri
    );
    const verified = await this.verifyLiveAccessToken(
      'GOOGLE_DRIVE',
      tokens.accessToken,
      callback.saved.scopes
    );
    return {
      account: {
        ...verified,
        refreshToken: tokens.refreshToken,
        expiresAtMillis: tokens.expiresAtMillis,
      },
      badgeLabel: callback.saved.badgeLabel,
    };
  }

  private async exchangeAuthorizationCode(
    code: string,
    codeVerifier: string,
    redirectUri: string
  ): Promise<{ accessToken: string; idToken?: string; refreshToken?: string; expiresAtMillis?: number }> {
    if (typeof window !== 'undefined' && window.UnifiedCloudBridge?.exchangeOAuthCodeJson) {
      const raw = window.UnifiedCloudBridge.exchangeOAuthCodeJson(
        'GOOGLE_DRIVE',
        code,
        codeVerifier,
        redirectUri
      );
      const parsed = JSON.parse(raw) as {
        accessToken?: string;
        idToken?: string;
        refreshToken?: string;
        expiresInSeconds?: number;
        expiresIn?: number;
        error?: string;
      };
      if (parsed.error || !parsed.accessToken) {
        throw new Error(parsed.error || 'Native OAuth code exchange failed.');
      }
      const ttlSeconds = parsed.expiresInSeconds ?? parsed.expiresIn;
      return {
        accessToken: parsed.accessToken,
        idToken: parsed.idToken || undefined,
        refreshToken: parsed.refreshToken,
        expiresAtMillis: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined,
      };
    }

    const clientId = getConfiguredClientId();
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const data = await res.json();
    if (!res.ok || !data?.access_token) {
      throw new Error(
        data?.error_description || data?.error || `Token exchange failed (HTTP ${res.status})`
      );
    }
    return {
      accessToken: String(data.access_token),
      idToken: data.id_token ? String(data.id_token) : undefined,
      refreshToken: data.refresh_token ? String(data.refresh_token) : undefined,
      expiresAtMillis: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : undefined,
    };
  }

  private async performRefreshGrant(
    refreshToken: string
  ): Promise<{ accessToken: string; refreshToken?: string; expiresAtMillis?: number } | null> {
    if (typeof window !== 'undefined' && window.UnifiedCloudBridge?.refreshOAuthTokenJson) {
      try {
        const raw = window.UnifiedCloudBridge.refreshOAuthTokenJson('GOOGLE_DRIVE', refreshToken);
        const parsed = JSON.parse(raw) as {
          accessToken?: string;
          refreshToken?: string;
          expiresInSeconds?: number;
          expiresIn?: number;
        };
        const ttlSeconds = parsed.expiresInSeconds ?? parsed.expiresIn;
        if (parsed.accessToken) {
          return {
            accessToken: parsed.accessToken,
            refreshToken: parsed.refreshToken,
            expiresAtMillis: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined,
          };
        }
      } catch {
        return null;
      }
    }

    const clientId = getConfiguredClientId();
    if (!clientId) return null;
    try {
      const body = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: clientId,
      });
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.access_token) return null;
      return {
        accessToken: String(data.access_token),
        refreshToken: data.refresh_token ? String(data.refresh_token) : refreshToken,
        expiresAtMillis: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : undefined,
      };
    } catch {
      return null;
    }
  }

  private buildPkceAuthorizationUrl(
    clientId: string,
    redirectUri: string,
    scopes: string[],
    codeChallenge: string,
    state: string
  ): string {
    const scopeStr = encodeURIComponent(scopes.join(' '));
    const stateParam = `&state=${encodeURIComponent(state)}`;
    return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scopeStr}&code_challenge=${codeChallenge}&code_challenge_method=S256&access_type=offline&prompt=select_account%20consent${stateParam}`;
  }

  public async verifyLiveAccessToken(
    _provider: ProviderId,
    accessToken: string,
    grantedScopes: string[]
  ): Promise<VerifiedProviderAccount> {
    const response = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(permissionId,emailAddress,displayName),storageQuota(usage,limit)',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!response.ok) {
      throw new Error(`Google Drive API verification failed (HTTP ${response.status}).`);
    }
    const data = await response.json();
    const usedBytes = Number(data?.storageQuota?.usage ?? 0);
    const limitBytes = data?.storageQuota?.limit ? Number(data.storageQuota.limit) : null;
    return {
      provider: 'GOOGLE_DRIVE',
      providerAccountId: data?.user?.permissionId || data?.user?.emailAddress || generateSecureUuid(),
      displayEmail: data?.user?.emailAddress || 'verified-drive-user@gmail.com',
      displayName: data?.user?.displayName || 'Google Drive Account',
      accessToken,
      grantedScopes,
      quota: { usedBytes, limitBytes },
    };
  }

  public async fetchLiveQuota(account: AccountRef): Promise<QuotaUsage | null> {
    const res = await this.fetchWithAuthRetry(account, (token) => ({
      url: 'https://www.googleapis.com/drive/v3/about?fields=storageQuota(usage,limit)',
      init: { headers: { Authorization: `Bearer ${token}` } },
    }));
    if (!res) return null;
    if (!res.ok) {
      throw new Error(`Google Drive quota check failed (HTTP ${res.status}).`);
    }
    const data = await res.json();
    const usedBytes = Number(data?.storageQuota?.usage ?? 0);
    const limitBytes = data?.storageQuota?.limit ? Number(data.storageQuota.limit) : null;
    return {
      providerId: 'GOOGLE_DRIVE',
      accountId: account.localId,
      usedBytes,
      limitBytes,
      manageUrl: PROVIDERS.GOOGLE_DRIVE.manageUrl,
    };
  }

  private async queryDriveFilesPaginated(
    account: AccountRef,
    query: string,
    isRootListing: boolean,
    maxPages = 10,
    onPage?: (pageItems: CloudFile[]) => void,
    orderBy = 'folder,modifiedTime desc'
  ): Promise<CloudFile[] | null> {
    const q = encodeURIComponent(query);
    const fields = encodeURIComponent(`nextPageToken,files(${DRIVE_FILE_FIELDS})`);
    const encodedOrderBy = encodeURIComponent(orderBy);
    const collected: CloudFile[] = [];
    let pageToken: string | undefined;

    for (let page = 0; page < maxPages; page += 1) {
      const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const res = await this.fetchWithAuthRetry(account, (token) => ({
        url: `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=${DRIVE_PAGE_SIZE}&corpora=user&spaces=drive&includeItemsFromAllDrives=true&supportsAllDrives=true&orderBy=${encodedOrderBy}&fields=${fields}${pageParam}`,
        init: { headers: { Authorization: `Bearer ${token}` } },
      }));
      if (!res) {
        return page === 0 ? null : collected;
      }
      if (res.status === 401) {
        throw new OAuthSessionExpiredError(
          `Google Drive OAuth session expired for ${account.displayEmail}. Reconnect this Gmail Drive.`
        );
      }
      if (!res.ok) {
        throw new Error(`Google Drive listFiles failed (HTTP ${res.status})`);
      }
      const data = await res.json();
      const rawFiles = Array.isArray(data?.files) ? data.files : [];
      const pageItems: CloudFile[] = [];
      for (const item of rawFiles as Array<Record<string, unknown>>) {
        if (isRootListing && Array.isArray(item.parents) && item.parents[0]) {
          this.rootFolderIdsByAccount.set(account.localId, String(item.parents[0]));
        }
        const mapped = mapDriveFileItem(account.localId, item, isRootListing);
        collected.push(mapped);
        pageItems.push(mapped);
      }
      if (onPage && pageItems.length > 0) {
        onPage(pageItems);
      }
      const next = typeof data?.nextPageToken === 'string' ? data.nextPageToken : '';
      if (!next || collected.length >= MAX_DRIVE_INDEX_ITEMS) {
        break;
      }
      pageToken = next;
    }

    return collected;
  }

  public async listRemoteFiles(
    account: AccountRef,
    parentFolderId: string | null = null
  ): Promise<CloudFile[] | null> {
    const parentClause = parentFolderId
      ? `'${parentFolderId.replace(/'/g, "\\'")}' in parents`
      : `'root' in parents`;
    return this.queryDriveFilesPaginated(
      account,
      `${parentClause} and trashed = false`,
      parentFolderId === null,
      4
    );
  }

  /**
   * Indexes root items (normalized to `parentFolderId: null`), a dedicated media stream
   * covering up to 5,000 photos and videos across all nested folders, and recent general items.
   */
  public async listFullAccountDriveIndex(
    account: AccountRef,
    onBatch?: (files: CloudFile[]) => void
  ): Promise<CloudFile[] | null> {
    const mergedById = new Map<string, CloudFile>();
    const rootItemIds = new Set<string>();

    const normalizeAndMerge = (items: CloudFile[], markAsRoot: boolean) => {
      const knownRootId = this.rootFolderIdsByAccount.get(account.localId);
      for (const item of items) {
        if (markAsRoot) {
          rootItemIds.add(item.ref.fileId);
          mergedById.set(item.ref.fileId, { ...item, parentFolderId: null });
        } else if (!mergedById.has(item.ref.fileId)) {
          const normalizedParent =
            knownRootId && item.parentFolderId === knownRootId ? null : item.parentFolderId;
          mergedById.set(item.ref.fileId, {
            ...item,
            parentFolderId: normalizedParent,
          });
        }
      }
      if (markAsRoot && knownRootId) {
        for (const [id, existing] of mergedById.entries()) {
          if (existing.parentFolderId === knownRootId && !rootItemIds.has(id)) {
            mergedById.set(id, { ...existing, parentFolderId: null });
          }
        }
      }
      if (onBatch && mergedById.size > 0) {
        onBatch(Array.from(mergedById.values()));
      }
    };

    const [rootFiles, mediaFiles, allDriveFiles] = await Promise.all([
      this.queryDriveFilesPaginated(
        account,
        `'root' in parents and trashed = false`,
        true,
        4,
        (pageItems) => normalizeAndMerge(pageItems, true)
      ),
      this.queryDriveFilesPaginated(
        account,
        `(mimeType contains 'image/' or mimeType contains 'video/') and trashed = false`,
        false,
        10,
        (pageItems) => normalizeAndMerge(pageItems, false),
        'modifiedTime desc'
      ),
      this.queryDriveFilesPaginated(
        account,
        'trashed = false',
        false,
        4,
        (pageItems) => normalizeAndMerge(pageItems, false),
        'modifiedTime desc'
      ),
    ]);

    if (!rootFiles && !mediaFiles && !allDriveFiles) {
      return null;
    }

    const finalRootId = this.rootFolderIdsByAccount.get(account.localId);
    if (finalRootId) {
      for (const [id, entry] of mergedById.entries()) {
        if (entry.parentFolderId === finalRootId) {
          mergedById.set(id, { ...entry, parentFolderId: null });
        }
      }
    }

    return Array.from(mergedById.values());
  }

  public async fetchRevisions(account: AccountRef, file: CloudFile): Promise<FileRevision[]> {
    const res = await this.fetchWithAuthRetry(account, (token) => ({
      url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.ref.fileId)}/revisions?fields=revisions(id,modifiedTime,size,lastModifyingUser(displayName,emailAddress))`,
      init: { headers: { Authorization: `Bearer ${token}` } },
    }));
    if (!res) {
      return file.revisions || [];
    }
    if (!res.ok) {
      throw new Error(`Failed to fetch Drive revisions (HTTP ${res.status})`);
    }
    const data = await res.json();
    const revisions = Array.isArray(data?.revisions) ? data.revisions : [];
    return revisions.map((rev: Record<string, unknown>, idx: number) => {
      const userObj = (rev.lastModifyingUser as { displayName?: string; emailAddress?: string }) || {};
      return {
        id: String(rev.id),
        modifiedTimeMillis: rev.modifiedTime
          ? new Date(String(rev.modifiedTime)).getTime()
          : Date.now(),
        sizeBytes: Number(rev.size ?? file.sizeBytes ?? 0),
        modifiedBy: userObj.displayName || userObj.emailAddress || account.displayEmail,
        label: idx === revisions.length - 1 ? 'Current Version' : `Revision ${idx + 1}`,
      };
    });
  }

  public async syncAccountDelta(
    account: AccountRef,
    options?: { forceFullSync?: boolean; onBatch?: (files: CloudFile[]) => void }
  ): Promise<{
    latencyMs: number;
    files: CloudFile[] | null;
    changedFiles: CloudFile[];
    removedFileIds: string[];
    isIncrementalDelta: boolean;
    quota: QuotaUsage | null;
  }> {
    const started = performance.now();
    const token = await this.ensureValidToken(account);
    if (!token) {
      throw new OAuthSessionExpiredError(
        `OAuth session for ${account.displayEmail} is missing or expired. Reconnect this Gmail Drive to sync files.`
      );
    }

    const cursorKey = `${DELTA_TOKEN_PREFIX}${account.localId}`;
    const savedCursor =
      !options?.forceFullSync &&
      this.isIndexSchemaCurrent(account.localId) &&
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(cursorKey)
        : null;

    if (!savedCursor) {
      const [startRes, remoteFullFiles, liveQuota] = await Promise.all([
        this.fetchWithAuthRetry(account, (activeToken) => ({
          url: 'https://www.googleapis.com/drive/v3/changes/startPageToken',
          init: { headers: { Authorization: `Bearer ${activeToken}` } },
        })),
        this.listFullAccountDriveIndex(account, options?.onBatch),
        this.fetchLiveQuota(account),
      ]);
      if (startRes?.ok) {
        const startData = await startRes.json();
        if (startData?.startPageToken && typeof localStorage !== 'undefined') {
          localStorage.setItem(cursorKey, String(startData.startPageToken));
        }
      }
      if (remoteFullFiles !== null) {
        this.markIndexSchemaCurrent(account.localId);
      }
      return {
        latencyMs: Math.max(1, Math.round(performance.now() - started)),
        files: remoteFullFiles,
        changedFiles: [],
        removedFileIds: [],
        isIncrementalDelta: false,
        quota: liveQuota,
      };
    }

    const changeFields = encodeURIComponent(
      `nextPageToken,newStartPageToken,changes(fileId,removed,file(${DRIVE_FILE_FIELDS}))`
    );
    const [changesRes, liveQuota] = await Promise.all([
      this.fetchWithAuthRetry(account, (activeToken) => ({
        url: `https://www.googleapis.com/drive/v3/changes?pageToken=${encodeURIComponent(savedCursor)}&spaces=drive&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=${changeFields}`,
        init: { headers: { Authorization: `Bearer ${activeToken}` } },
      })),
      this.fetchLiveQuota(account),
    ]);

    if (changesRes?.status === 401) {
      throw new OAuthSessionExpiredError(
        `Google Drive OAuth session expired for ${account.displayEmail}. Reconnect this Gmail Drive.`
      );
    }

    const changedFiles: CloudFile[] = [];
    const removedFileIds: string[] = [];
    const knownRootId = this.rootFolderIdsByAccount.get(account.localId);

    if (changesRes?.ok) {
      const changesData = await changesRes.json();
      const rawChanges = Array.isArray(changesData?.changes) ? changesData.changes : [];
      for (const ch of rawChanges as Array<{
        fileId?: string;
        removed?: boolean;
        file?: Record<string, unknown>;
      }>) {
        if (ch.removed) {
          if (ch.fileId) removedFileIds.push(String(ch.fileId));
        } else if (ch.file?.id) {
          const mapped = mapDriveFileItem(account.localId, ch.file);
          if (knownRootId && mapped.parentFolderId === knownRootId) {
            mapped.parentFolderId = null;
          }
          changedFiles.push(mapped);
        }
      }
      const nextToken = changesData?.newStartPageToken || changesData?.nextPageToken;
      if (nextToken && typeof localStorage !== 'undefined') {
        localStorage.setItem(cursorKey, String(nextToken));
      }
      return {
        latencyMs: Math.max(1, Math.round(performance.now() - started)),
        files: null,
        changedFiles,
        removedFileIds,
        isIncrementalDelta: true,
        quota: liveQuota,
      };
    }

    // Fallback: cursor expired (e.g. 410 Gone); re-anchor on full Drive index and startPageToken
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(cursorKey);
      }
    } catch {
      // ignore
    }
    const [startRes, remoteFullFiles] = await Promise.all([
      this.fetchWithAuthRetry(account, (activeToken) => ({
        url: 'https://www.googleapis.com/drive/v3/changes/startPageToken',
        init: { headers: { Authorization: `Bearer ${activeToken}` } },
      })),
      this.listFullAccountDriveIndex(account),
    ]);
    if (startRes?.ok) {
      const startData = await startRes.json();
      if (startData?.startPageToken && typeof localStorage !== 'undefined') {
        localStorage.setItem(cursorKey, String(startData.startPageToken));
      }
    }
    if (remoteFullFiles !== null) {
      this.markIndexSchemaCurrent(account.localId);
    }
    return {
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      files: remoteFullFiles,
      changedFiles: [],
      removedFileIds: [],
      isIncrementalDelta: false,
      quota: liveQuota,
    };
  }

  public async executeRemoteMutation(
    account: AccountRef,
    req: RemoteMutationRequest
  ): Promise<{ remoteId?: string }> {
    const token = await this.ensureValidToken(account);
    if (!token) {
      throw new Error(
        `Not available: Active OAuth 2.0 session for Google Drive required to sync "${req.operation}" remotely.`
      );
    }

    try {
      return await this.executeGoogleDriveMutation(token, req);
    } catch (err) {
      if (err instanceof Error && err.message.includes('HTTP 401')) {
        const refreshed = await this.refreshAccountToken(account);
        if (refreshed && refreshed !== token) {
          return this.executeGoogleDriveMutation(refreshed, req);
        }
      }
      throw err;
    }
  }

  private async executeGoogleDriveMutation(
    token: string,
    req: RemoteMutationRequest
  ): Promise<{ remoteId?: string }> {
    if (req.operation === 'CREATE_FOLDER') {
      const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: req.name || 'New Folder',
          mimeType: 'application/vnd.google-apps.folder',
          ...(req.targetFolderId ? { parents: [req.targetFolderId] } : {}),
        }),
      });
      if (!res.ok) throw new Error(`Google Drive create folder failed (HTTP ${res.status})`);
      const data = await res.json();
      return { remoteId: data?.id ? String(data.id) : undefined };
    }
    if (!req.fileId) throw new Error('Target fileId required');
    const encodedId = encodeURIComponent(req.fileId);

    if (req.operation === 'COPY') {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodedId}/copy?fields=id`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...(req.name ? { name: req.name } : {}),
          ...(req.targetFolderId ? { parents: [req.targetFolderId] } : {}),
        }),
      });
      if (!res.ok) throw new Error(`Google Drive copy failed (HTTP ${res.status})`);
      const data = await res.json();
      return { remoteId: data?.id ? String(data.id) : undefined };
    }

    if (req.operation === 'MOVE') {
      let removeParents = req.previousParentId ?? undefined;
      if (!removeParents) {
        const metaRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodedId}?fields=parents`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (metaRes.ok) {
          const metaData = await metaRes.json();
          if (Array.isArray(metaData?.parents) && metaData.parents.length > 0) {
            removeParents = metaData.parents.map(String).join(',');
          }
        }
      }
      const addParents = req.targetFolderId || 'root';
      const params = new URLSearchParams({ addParents });
      if (removeParents && removeParents !== addParents) {
        params.set('removeParents', removeParents);
      }
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodedId}?${params.toString()}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        }
      );
      if (!res.ok) throw new Error(`Google Drive move failed (HTTP ${res.status})`);
      return {};
    }

    const patchBody: Record<string, unknown> = {};
    if (req.operation === 'RENAME') patchBody.name = req.name;
    if (req.operation === 'TRASH') patchBody.trashed = true;
    if (req.operation === 'RESTORE') patchBody.trashed = false;
    if (req.operation === 'STAR') patchBody.starred = Boolean(req.starred);

    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodedId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patchBody),
    });
    if (!res.ok) throw new Error(`Google Drive ${req.operation} failed (HTTP ${res.status})`);
    return {};
  }

  public async deleteRemotePermanently(account: AccountRef, file: CloudFile): Promise<void> {
    const res = await this.fetchWithAuthRetry(account, (token) => ({
      url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.ref.fileId)}`,
      init: {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      },
    }));
    if (!res) {
      throw new Error(
        `Cannot permanently delete "${file.name}" from Google Drive: no active OAuth token.`
      );
    }
    if (!res.ok && res.status !== 404) {
      throw new Error(`Permanent delete failed on Google Drive (HTTP ${res.status})`);
    }
  }

  public async revokeAccountToken(account: AccountRef): Promise<void> {
    const token = this.getTokenForAccount(account.localId);
    this.tokensByAccount.delete(account.localId);
    this.rootFolderIdsByAccount.delete(account.localId);
    this.clearCachedImageUrlsForAccount(account.localId);
    try {
      sessionStorage.removeItem(`${TOKEN_STORAGE_PREFIX}${account.localId}`);
      localStorage.removeItem(`${DELTA_TOKEN_PREFIX}${account.localId}`);
      localStorage.removeItem(`${INDEX_SCHEMA_VERSION_PREFIX}${account.localId}`);
    } catch {
      // ignore
    }

    if (typeof window !== 'undefined' && window.UnifiedCloudBridge?.revokeAndPurgeAccount) {
      try {
        window.UnifiedCloudBridge.revokeAndPurgeAccount(account.localId);
      } catch {
        // ignore
      }
    }

    if (!token) return;
    try {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
    } catch {
      // Best-effort network revocation
    }
  }

  /**
   * Streams a real file upload to Google Drive with byte progress and AbortSignal support.
   */
  public async streamUploadBytes(
    account: AccountRef,
    folderId: string | null,
    file: File,
    signal: AbortSignal,
    onProgress: (bytesTransferred: number, totalBytes: number, speedBytesPerSec: number) => void
  ): Promise<{ remoteId?: string; webViewLink?: string }> {
    if (signal.aborted) {
      throw new DOMException('Transfer cancelled by user', 'AbortError');
    }

    const token = await this.ensureValidToken(account);
    if (!token) {
      throw new Error(
        `Upload requires an active OAuth 2.0 token for ${account.displayEmail}. Reconnect this Gmail account in Accounts Center.`
      );
    }

    const total = file.size;
    if (total === 0) {
      onProgress(0, 0, 0);
    }

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const startedAt = performance.now();

      const onAbort = () => {
        xhr.abort();
        reject(new DOMException('Transfer cancelled by user', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });

      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        const elapsedSec = Math.max(0.05, (performance.now() - startedAt) / 1000);
        const transferred = Math.min(total, event.loaded);
        onProgress(transferred, total, Math.round(transferred / elapsedSec));
      };

      xhr.onload = () => {
        signal.removeEventListener('abort', onAbort);
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(total, total, 0);
          try {
            const parsed = JSON.parse(xhr.responseText);
            resolve({
              remoteId: parsed?.id ? String(parsed.id) : undefined,
              webViewLink: parsed?.webViewLink,
            });
          } catch {
            resolve({});
          }
        } else {
          reject(new Error(`Google Drive upload failed (HTTP ${xhr.status})`));
        }
      };

      xhr.onerror = () => {
        signal.removeEventListener('abort', onAbort);
        reject(new Error('Network error during Google Drive upload'));
      };

      const metadata = {
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        ...(folderId ? { parents: [folderId] } : {}),
      };
      const boundary = `ucfm_multipart_${generateSecureUuid().replace(/-/g, '')}`;
      const metaPart =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${
          file.type || 'application/octet-stream'
        }\r\n\r\n`;
      const bodyBlob = new Blob([metaPart, file, `\r\n--${boundary}--`], {
        type: `multipart/related; boundary=${boundary}`,
      });
      xhr.open(
        'POST',
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink'
      );
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.send(bodyBlob);
    });
  }

  /**
   * Streams download or Google Workspace document export bytes from Google Drive.
   */
  public async streamDownloadBytes(
    account: AccountRef | undefined,
    file: CloudFile,
    signal: AbortSignal,
    onProgress: (bytesTransferred: number, totalBytes: number, speedBytesPerSec: number) => void,
    exportMimeType?: string
  ): Promise<Blob> {
    if (signal.aborted) {
      throw new DOMException('Transfer cancelled by user', 'AbortError');
    }

    if (account) {
      const targetUrl = exportMimeType
        ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.ref.fileId)}/export?mimeType=${encodeURIComponent(exportMimeType)}`
        : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.ref.fileId)}?alt=media`;

      const response = await this.fetchWithAuthRetry(account, (token) => ({
        url: targetUrl,
        init: { headers: { Authorization: `Bearer ${token}` }, signal },
      }));

      if (response) {
        if (!response.ok) {
          throw new Error(`Google Drive download failed (HTTP ${response.status})`);
        }
        const startedAt = performance.now();
        const total = Number(response.headers.get('Content-Length') ?? file.sizeBytes ?? 0);
        if (!response.body) {
          const blob = await response.blob();
          onProgress(blob.size, blob.size, 0);
          return blob;
        }
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const elapsedSec = Math.max(0.01, (performance.now() - startedAt) / 1000);
            onProgress(received, total || received, Math.round(received / elapsedSec));
          }
        }
        return new Blob(chunks as BlobPart[], {
          type: exportMimeType || file.mimeType || 'application/octet-stream',
        });
      }
    }

    if (file.contentDataUrl) {
      const response = await fetch(file.contentDataUrl, { signal });
      const blob = await response.blob();
      onProgress(blob.size, blob.size, blob.size);
      return blob;
    }

    if (file.previewText !== undefined) {
      const encoded = new TextEncoder().encode(file.previewText);
      onProgress(encoded.byteLength, encoded.byteLength, encoded.byteLength);
      return new Blob([encoded], { type: exportMimeType || file.mimeType || 'text/plain' });
    }

    throw new Error(
      'File content is not cached locally and no active Google Drive OAuth token is available to stream bytes.'
    );
  }
}

export const cloudProviderService = new CloudProviderService();
