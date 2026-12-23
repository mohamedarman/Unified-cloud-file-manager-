import { CloudFile, LocalAccountId, cacheKey } from '../types';

const THUMB_DB_NAME = 'ucfm_thumb_cache_v1';
const THUMB_DB_VERSION = 1;
const THUMB_STORE = 'thumbs';
const FILE_INDEX_STORE = 'file_indexes';

export const THUMB_MAX_EDGE = 480;
export const THUMB_JPEG_QUALITY = 0.84;
export const MAX_CONCURRENT_CDN_THUMB_LOADS = 6;
const MAX_PERSISTED_THUMBS = 1500;
const MAX_PERSISTED_BYTES = 80 * 1024 * 1024;
const EVICTION_CHECK_INTERVAL = 25;

interface CachedThumbRecord {
  key: string;
  accountId: LocalAccountId;
  fileId: string;
  mimeType: string;
  bytes: ArrayBuffer;
  byteSize: number;
  updatedAt: number;
  lastAccessedAt: number;
}

interface CachedFileIndexRecord {
  userId: string;
  files: CloudFile[];
  updatedAt: number;
}

interface BridgeCapabilities {
  bridgeActive?: boolean;
  platform?: string;
  nativeThumbnails?: boolean;
}

export function isAndroidNativeRuntime(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const fn = window.UnifiedCloudBridge?.getBridgeCapabilitiesJson;
  if (!fn) {
    return false;
  }
  try {
    const parsed = JSON.parse(fn()) as BridgeCapabilities;
    return (
      parsed.bridgeActive === true &&
      parsed.platform === 'android-native' &&
      parsed.nativeThumbnails === true
    );
  } catch {
    return false;
  }
}

export function buildNativeThumbnailUrl(file: CloudFile, usableThumb?: string): string {
  const base = `https://appassets.androidplatform.net/native-thumbs/${encodeURIComponent(
    String(file.ref.accountId)
  )}/${encodeURIComponent(file.ref.fileId)}`;
  const params = new URLSearchParams();
  params.set('mime', file.mimeType || 'application/octet-stream');
  if (usableThumb) {
    params.set('thumb', usableThumb);
  }
  if (typeof file.modifiedTimeMillis === 'number' && file.modifiedTimeMillis > 0) {
    params.set('v', String(file.modifiedTimeMillis));
  }
  return `${base}?${params.toString()}`;
}

export async function downscaleBlobToThumbnail(
  blob: Blob,
  sourceMimeHint?: string
): Promise<Blob> {
  const mime = (blob.type || sourceMimeHint || '').toLowerCase();
  if (mime === 'image/svg+xml' && blob.size <= 200 * 1024) {
    return blob;
  }
  if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') {
    return blob;
  }

  let bitmap: ImageBitmap | null = null;
  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(blob);
    }
  } catch {
    bitmap = null;
  }

  if (bitmap) {
    try {
      const scaled = await renderBitmapToScaledBlob(bitmap.width, bitmap.height, (ctx, w, h) => {
        ctx.drawImage(bitmap!, 0, 0, w, h);
      }, mime);
      if (scaled) {
        return scaled;
      }
    } finally {
      bitmap.close();
    }
  }

  if (typeof Image !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
    const tempUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement | null>((resolve) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => resolve(null);
        el.src = tempUrl;
      });
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const scaled = await renderBitmapToScaledBlob(
          img.naturalWidth,
          img.naturalHeight,
          (ctx, w, h) => {
            ctx.drawImage(img, 0, 0, w, h);
          },
          mime
        );
        if (scaled) {
          return scaled;
        }
      }
    } finally {
      URL.revokeObjectURL(tempUrl);
    }
  }

  return blob;
}

async function renderBitmapToScaledBlob(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number) => void,
  sourceMime: string
): Promise<Blob | null> {
  if (width <= 0 || height <= 0) {
    return null;
  }
  const scale = Math.min(1, THUMB_MAX_EDGE / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));
  const outputMime =
    sourceMime === 'image/png' || sourceMime === 'image/webp' ? 'image/webp' : 'image/jpeg';

  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const canvas = new OffscreenCanvas(targetWidth, targetHeight);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        draw(ctx, targetWidth, targetHeight);
        return await canvas.convertToBlob({ type: outputMime, quality: THUMB_JPEG_QUALITY });
      }
    } catch {
      // Fall through to HTMLCanvasElement
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        draw(ctx, targetWidth, targetHeight);
        return await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(
            (result) => resolve(result),
            outputMime,
            THUMB_JPEG_QUALITY
          );
        });
      }
    } catch {
      return null;
    }
  }

  return null;
}

interface CdnQueueItem {
  resolve: (release: () => void) => void;
  reject: (reason?: unknown) => void;
  signal?: AbortSignal;
  abortListener?: () => void;
}

class ThumbnailCacheService {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private memoryThumbs = new Map<string, CachedThumbRecord>();
  private memoryIndexes = new Map<string, CloudFile[]>();
  private blobUrlCache = new Map<string, { url: string; accountId: LocalAccountId }>();
  private inflightSaves = new Map<string, Promise<string | null>>();
  private writeCounter = 0;

  private activeCdnLoads = 0;
  private cdnQueue: CdnQueueItem[] = [];

  private openDatabase(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    if (this.dbPromise) {
      return this.dbPromise;
    }
    this.dbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(THUMB_DB_NAME, THUMB_DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(THUMB_STORE)) {
            const store = db.createObjectStore(THUMB_STORE, { keyPath: 'key' });
            store.createIndex('accountId', 'accountId', { unique: false });
            store.createIndex('lastAccessedAt', 'lastAccessedAt', { unique: false });
          }
          if (!db.objectStoreNames.contains(FILE_INDEX_STORE)) {
            db.createObjectStore(FILE_INDEX_STORE, { keyPath: 'userId' });
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onclose = () => {
            this.dbPromise = null;
          };
          db.onversionchange = () => {
            db.close();
            this.dbPromise = null;
          };
          resolve(db);
        };
        request.onerror = () => {
          this.dbPromise = null;
          resolve(null);
        };
      } catch {
        this.dbPromise = null;
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  private getKeyForFile(file: CloudFile): string {
    return `${cacheKey(file.ref)}:${file.modifiedTimeMillis || 0}`;
  }

  public getFastMemoryThumbnailUrl(file: CloudFile): string | null {
    const key = this.getKeyForFile(file);
    return this.blobUrlCache.get(key)?.url ?? null;
  }

  public async getCachedThumbnailUrl(file: CloudFile): Promise<string | null> {
    const key = this.getKeyForFile(file);
    const existing = this.blobUrlCache.get(key);
    if (existing) {
      return existing.url;
    }

    const memory = this.memoryThumbs.get(key);
    if (memory) {
      memory.lastAccessedAt = Date.now();
      return this.ensureBlobUrl(key, memory.accountId, memory.bytes, memory.mimeType);
    }

    const db = await this.openDatabase();
    if (!db) {
      return null;
    }

    const record = await new Promise<CachedThumbRecord | null>((resolve) => {
      try {
        const tx = db.transaction(THUMB_STORE, 'readonly');
        const req = tx.objectStore(THUMB_STORE).get(key);
        req.onsuccess = () => resolve((req.result as CachedThumbRecord) || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    if (!record) {
      return null;
    }

    // Touch lastAccessedAt asynchronously for LRU accuracy
    const touchedAt = Date.now();
    record.lastAccessedAt = touchedAt;
    this.touchLastAccessed(db, record).catch(() => undefined);

    return this.ensureBlobUrl(key, record.accountId, record.bytes, record.mimeType);
  }

  private async touchLastAccessed(db: IDBDatabase, record: CachedThumbRecord): Promise<void> {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(THUMB_STORE, 'readwrite');
        tx.objectStore(THUMB_STORE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private ensureBlobUrl(
    key: string,
    accountId: LocalAccountId,
    bytes: ArrayBuffer,
    mimeType: string
  ): string | null {
    const existing = this.blobUrlCache.get(key);
    if (existing) {
      return existing.url;
    }
    if (typeof URL === 'undefined' || !URL.createObjectURL) {
      return null;
    }
    const blob = new Blob([bytes], { type: mimeType || 'image/jpeg' });
    const url = URL.createObjectURL(blob);
    this.blobUrlCache.set(key, { url, accountId });
    return url;
  }

  public async saveThumbnailBlob(
    file: CloudFile,
    rawBlob: Blob,
    options?: { downscale?: boolean }
  ): Promise<string | null> {
    const key = this.getKeyForFile(file);
    const existing = this.inflightSaves.get(key);
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      try {
        const processed =
          options?.downscale === false
            ? rawBlob
            : await downscaleBlobToThumbnail(rawBlob, file.mimeType);
        const bytes = await processed.arrayBuffer();
        if (bytes.byteLength === 0) {
          return null;
        }
        const now = Date.now();
        const record: CachedThumbRecord = {
          key,
          accountId: file.ref.accountId,
          fileId: file.ref.fileId,
          mimeType: processed.type || 'image/jpeg',
          bytes,
          byteSize: bytes.byteLength,
          updatedAt: now,
          lastAccessedAt: now,
        };

        this.memoryThumbs.set(key, record);
        // Cap in-memory raw byte cache to 150 entries; IDB serves the rest on demand
        if (this.memoryThumbs.size > 150) {
          const oldestKey = this.memoryThumbs.keys().next().value;
          if (oldestKey) {
            this.memoryThumbs.delete(oldestKey);
          }
        }

        const db = await this.openDatabase();
        if (db) {
          await new Promise<void>((resolve) => {
            try {
              const tx = db.transaction(THUMB_STORE, 'readwrite');
              tx.objectStore(THUMB_STORE).put(record);
              tx.oncomplete = () => resolve();
              tx.onerror = () => resolve();
            } catch {
              resolve();
            }
          });
          this.writeCounter += 1;
          if (this.writeCounter % EVICTION_CHECK_INTERVAL === 0) {
            this.evictExcessPersistedThumbs(db).catch(() => undefined);
          }
        }

        return this.ensureBlobUrl(key, record.accountId, record.bytes, record.mimeType);
      } catch {
        return null;
      } finally {
        this.inflightSaves.delete(key);
      }
    })();

    this.inflightSaves.set(key, promise);
    return promise;
  }

  private async evictExcessPersistedThumbs(db: IDBDatabase): Promise<void> {
    const entries = await new Promise<CachedThumbRecord[]>((resolve) => {
      try {
        const tx = db.transaction(THUMB_STORE, 'readonly');
        const req = tx.objectStore(THUMB_STORE).getAll();
        req.onsuccess = () => resolve((req.result as CachedThumbRecord[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

    if (entries.length === 0) {
      return;
    }

    let totalBytes = entries.reduce((sum, item) => sum + (item.byteSize || 0), 0);
    if (entries.length <= MAX_PERSISTED_THUMBS && totalBytes <= MAX_PERSISTED_BYTES) {
      return;
    }

    entries.sort((a, b) => a.lastAccessedAt - b.lastAccessedAt);
    const toDelete: string[] = [];
    let remaining = entries.length;

    for (const entry of entries) {
      if (remaining <= MAX_PERSISTED_THUMBS && totalBytes <= MAX_PERSISTED_BYTES) {
        break;
      }
      toDelete.push(entry.key);
      remaining -= 1;
      totalBytes -= entry.byteSize || 0;
    }

    if (toDelete.length === 0) {
      return;
    }

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(THUMB_STORE, 'readwrite');
        const store = tx.objectStore(THUMB_STORE);
        for (const k of toDelete) {
          store.delete(k);
          this.memoryThumbs.delete(k);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  public acquireCdnSlot(signal?: AbortSignal): Promise<() => void> {
    if (signal?.aborted) {
      return Promise.reject(new DOMException('Thumbnail load aborted', 'AbortError'));
    }

    const createRelease = () => {
      let released = false;
      return () => {
        if (released) {
          return;
        }
        released = true;
        this.activeCdnLoads = Math.max(0, this.activeCdnLoads - 1);
        this.drainCdnQueue();
      };
    };

    if (this.activeCdnLoads < MAX_CONCURRENT_CDN_THUMB_LOADS) {
      this.activeCdnLoads += 1;
      return Promise.resolve(createRelease());
    }

    return new Promise((resolve, reject) => {
      const item: CdnQueueItem = {
        resolve: (release) => {
          if (signal && item.abortListener) {
            signal.removeEventListener('abort', item.abortListener);
          }
          resolve(release);
        },
        reject: (err) => {
          if (signal && item.abortListener) {
            signal.removeEventListener('abort', item.abortListener);
          }
          reject(err);
        },
        signal,
      };

      if (signal) {
        item.abortListener = () => {
          const idx = this.cdnQueue.indexOf(item);
          if (idx >= 0) {
            this.cdnQueue.splice(idx, 1);
          }
          reject(new DOMException('Thumbnail load aborted', 'AbortError'));
        };
        signal.addEventListener('abort', item.abortListener, { once: true });
      }

      this.cdnQueue.push(item);
    });
  }

  private drainCdnQueue(): void {
    while (
      this.activeCdnLoads < MAX_CONCURRENT_CDN_THUMB_LOADS &&
      this.cdnQueue.length > 0
    ) {
      const next = this.cdnQueue.shift()!;
      if (next.signal?.aborted) {
        next.reject(new DOMException('Thumbnail load aborted', 'AbortError'));
        continue;
      }
      this.activeCdnLoads += 1;
      let released = false;
      const release = () => {
        if (released) {
          return;
        }
        released = true;
        this.activeCdnLoads = Math.max(0, this.activeCdnLoads - 1);
        this.drainCdnQueue();
      };
      next.resolve(release);
    }
  }

  public async loadCachedFileIndex(userId: string): Promise<CloudFile[] | null> {
    if (!userId) {
      return null;
    }
    const mem = this.memoryIndexes.get(userId);
    if (mem && mem.length > 0) {
      return mem;
    }
    const db = await this.openDatabase();
    if (!db) {
      return null;
    }
    const record = await new Promise<CachedFileIndexRecord | null>((resolve) => {
      try {
        const tx = db.transaction(FILE_INDEX_STORE, 'readonly');
        const req = tx.objectStore(FILE_INDEX_STORE).get(userId);
        req.onsuccess = () => resolve((req.result as CachedFileIndexRecord) || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (record?.files) {
      this.memoryIndexes.set(userId, record.files);
      return record.files;
    }
    return null;
  }

  public async saveCachedFileIndex(userId: string, files: CloudFile[]): Promise<void> {
    if (!userId) {
      return;
    }
    this.memoryIndexes.set(userId, files);
    const db = await this.openDatabase();
    if (!db) {
      return;
    }
    const record: CachedFileIndexRecord = {
      userId,
      files,
      updatedAt: Date.now(),
    };
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(FILE_INDEX_STORE, 'readwrite');
        tx.objectStore(FILE_INDEX_STORE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  public async purgeAccountThumbnails(accountId: LocalAccountId): Promise<void> {
    for (const [key, entry] of this.blobUrlCache.entries()) {
      if (entry.accountId === accountId) {
        if (typeof URL !== 'undefined' && URL.revokeObjectURL) {
          URL.revokeObjectURL(entry.url);
        }
        this.blobUrlCache.delete(key);
      }
    }
    for (const [key, entry] of this.memoryThumbs.entries()) {
      if (entry.accountId === accountId) {
        this.memoryThumbs.delete(key);
      }
    }

    const db = await this.openDatabase();
    if (!db) {
      return;
    }

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(THUMB_STORE, 'readwrite');
        const store = tx.objectStore(THUMB_STORE);
        const index = store.index('accountId');
        const cursorReq = index.openKeyCursor(IDBKeyRange.only(accountId));
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            store.delete(cursor.primaryKey);
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  public async clearAll(): Promise<void> {
    for (const entry of this.blobUrlCache.values()) {
      if (typeof URL !== 'undefined' && URL.revokeObjectURL) {
        URL.revokeObjectURL(entry.url);
      }
    }
    this.blobUrlCache.clear();
    this.memoryThumbs.clear();
    this.memoryIndexes.clear();

    const db = await this.openDatabase();
    if (!db) {
      return;
    }
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([THUMB_STORE, FILE_INDEX_STORE], 'readwrite');
        tx.objectStore(THUMB_STORE).clear();
        tx.objectStore(FILE_INDEX_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

export const thumbnailCacheService = new ThumbnailCacheService();
