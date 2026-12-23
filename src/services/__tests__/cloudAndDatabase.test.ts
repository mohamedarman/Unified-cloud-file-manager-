
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { databaseService } from '../databaseService';
import { cloudProviderService, OAuthSessionExpiredError } from '../cloudProviderService';
import {
  MAX_CONCURRENT_CDN_THUMB_LOADS,
  buildNativeThumbnailUrl,
  isAndroidNativeRuntime,
  thumbnailCacheService,
} from '../thumbnailCacheService';
import { formatDuration } from '../../utils/formatters';
import { AccountRef, AccountState, CloudFile, PendingOperation } from '../../types';

const memoryStore: Record<string, string> = {};
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => memoryStore[k] ?? null,
    setItem: (k: string, v: string) => {
      memoryStore[k] = String(v);
    },
    removeItem: (k: string) => {
      delete memoryStore[k];
    },
    clear: () => {
      Object.keys(memoryStore).forEach((k) => delete memoryStore[k]);
    },
  },
  writable: true,
});

Object.defineProperty(globalThis, 'sessionStorage', {
  value: {
    getItem: (k: string) => memoryStore[`ss:${k}`] ?? null,
    setItem: (k: string, v: string) => {
      memoryStore[`ss:${k}`] = String(v);
    },
    removeItem: (k: string) => {
      delete memoryStore[`ss:${k}`];
    },
    clear: () => {
      Object.keys(memoryStore)
        .filter((k) => k.startsWith('ss:'))
        .forEach((k) => delete memoryStore[k]);
    },
  },
  writable: true,
});

function makeAccount(provider: AccountRef['provider'], localId = 1): AccountRef {
  return {
    localId,
    provider,
    providerAccountId: `${provider}_sub_1`,
    displayEmail: 'tester@example.com',
    displayName: `${provider} Tester`,
    badgeLabel: provider,
    color: '#2563EB',
    state: AccountState.CONNECTED,
    grantedScopes: ['write', 'files.content.write', 'root_readwrite'],
    lastVerifiedAt: Date.now(),
  };
}

function makeFile(provider: AccountRef['provider'], localId = 1, fileId = 'file_123'): CloudFile {
  return {
    ref: { provider, accountId: localId, fileId },
    name: 'quarterly-report.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 2048,
    modifiedTimeMillis: Date.now(),
    parentFolderId: null,
    isFolder: false,
    isStarred: false,
    isTrashed: false,
    isShared: false,
    isOwnedByUser: true,
  };
}

describe('CloudProviderService & DatabaseService Truthfulness', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('rejects unauthenticated Firestore writes instead of silently failing', async () => {
    const account = makeAccount('GOOGLE_DRIVE');
    const pendingOp: PendingOperation = {
      id: 1,
      accountId: 1,
      operation: 'CREATE_FOLDER',
      fileId: null,
      fileName: 'New Folder',
      payload: JSON.stringify({ name: 'New Folder' }),
      state: 'QUEUED',
      createdAt: Date.now(),
      lastAttemptAt: null,
      attemptCount: 0,
      outcomeUncertain: false,
    };

    await expect(databaseService.saveAccount(account)).rejects.toThrow(/not authenticated/i);
    await expect(databaseService.saveOperation(pendingOp)).rejects.toThrow(/not authenticated/i);
  });

  it('never simulates uploads or remote mutations when an OAuth token is absent', async () => {
    const acc = makeAccount('GOOGLE_DRIVE', 77);
    const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });

    await expect(
      cloudProviderService.streamUploadBytes(
        acc,
        null,
        file,
        new AbortController().signal,
        () => { }
      )
    ).rejects.toThrow(/OAuth 2\.0 token/i);

    await expect(
      cloudProviderService.executeRemoteMutation(acc, {
        operation: 'CREATE_FOLDER',
        fileId: null,
        name: 'Audit',
      })
    ).rejects.toThrow(/Active OAuth 2\.0 session/i);
  });

  it('issues real Google Drive REST calls for mutations, moves with removeParents, and deletes', async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('?fields=parents')) {
        return new Response(JSON.stringify({ parents: ['old_parent_folder'] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ id: 'remote_99', name: 'Renamed.pdf' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const gdrive = makeAccount('GOOGLE_DRIVE', 101);
    cloudProviderService.storeTokenForAccount(101, {
      accessToken: 'tok_gd',
      grantedScopes: gdrive.grantedScopes,
    });
    await cloudProviderService.executeRemoteMutation(gdrive, {
      operation: 'RENAME',
      fileId: 'gd_1',
      name: 'Renamed.pdf',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://www.googleapis.com/drive/v3/files/gd_1',
      expect.objectContaining({ method: 'PATCH' })
    );

    await cloudProviderService.executeRemoteMutation(gdrive, {
      operation: 'MOVE',
      fileId: 'gd_1',
      targetFolderId: null,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('addParents=root&removeParents=old_parent_folder'),
      expect.objectContaining({ method: 'PATCH' })
    );

    await cloudProviderService.deleteRemotePermanently(gdrive, makeFile('GOOGLE_DRIVE', 101, 'gd_1'));
    expect(fetchMock).toHaveBeenCalledWith(
      'https://www.googleapis.com/drive/v3/files/gd_1',
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('normalizes opaque Google Drive root parent IDs to null for root listings while preserving subfolder parentFolderId', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          files: [
            {
              id: 'file_root_1',
              name: 'Quarterly.pdf',
              mimeType: 'application/pdf',
              size: '2048',
              parents: ['0AK_OPAQUE_MY_DRIVE_ROOT_ID'],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const gdrive = makeAccount('GOOGLE_DRIVE', 202);
    cloudProviderService.storeTokenForAccount(202, {
      accessToken: 'tok_gd_root',
      grantedScopes: gdrive.grantedScopes,
    });

    const rootItems = await cloudProviderService.listRemoteFiles(gdrive, null);
    expect(rootItems).toHaveLength(1);
    expect(rootItems?.[0].parentFolderId).toBeNull();

    const subItems = await cloudProviderService.listRemoteFiles(gdrive, 'folder_123');
    expect(subItems).toHaveLength(1);
    expect(subItems?.[0].parentFolderId).toBe('0AK_OPAQUE_MY_DRIVE_ROOT_ID');
  });

  it('uses minimal openid/email/profile scopes for native Android PKCE Firebase login and completes callback safely', async () => {
    const win = globalThis.window as unknown as { UnifiedCloudBridge?: Record<string, unknown> };
    const prevBridge = win.UnifiedCloudBridge;
    const launchedUrls: string[] = [];

    try {
      let pendingCallbackUrl = '';
      win.UnifiedCloudBridge = {
        getBridgeCapabilitiesJson: () =>
          JSON.stringify({
            googleClientIdConfigured: true,
            googleClientId: '6429930544-androidtest.apps.googleusercontent.com',
            oauthRedirectUri: 'com.unifiedcloud.filemanager:/oauth2redirect',
          }),
        startExternalOAuthFlow: (url: string) => {
          launchedUrls.push(url);
          return true;
        },
        consumePendingOAuthCallbackJson: () =>
          JSON.stringify(
            pendingCallbackUrl
              ? { hasCallback: true, callbackUrl: pendingCallbackUrl }
              : { hasCallback: false }
          ),
        exchangeOAuthCodeJson: () =>
          JSON.stringify({
            ok: true,
            accessToken: 'ya29_login_access',
            idToken: 'eyJhbGciOiJSUzI1NiJ9.mock_id_token.sig',
            expiresInSeconds: 3600,
          }),
      };

      expect(cloudProviderService.canUseNativeGoogleLoginPkce()).toBe(true);

      await expect(cloudProviderService.startNativeFirebaseGoogleLoginPkce()).rejects.toThrow(
        /Chrome Custom Tabs opened/i
      );

      expect(launchedUrls).toHaveLength(1);
      const authUrl = new URL(launchedUrls[0]);
      expect(authUrl.searchParams.get('client_id')).toBe(
        '6429930544-androidtest.apps.googleusercontent.com'
      );
      expect(authUrl.searchParams.get('redirect_uri')).toBe(
        'com.unifiedcloud.filemanager:/oauth2redirect'
      );
      const scopeParam = authUrl.searchParams.get('scope') || '';
      expect(scopeParam).toContain('openid');
      expect(scopeParam).toContain('email');
      expect(scopeParam).toContain('profile');
      expect(scopeParam).not.toContain('drive');

      const state = authUrl.searchParams.get('state') || '';
      expect(state.length).toBeGreaterThan(8);

      // Drive callback handler must not consume a Firebase login callback
      pendingCallbackUrl = `com.unifiedcloud.filemanager:/oauth2redirect?code=auth_code_1&state=${encodeURIComponent(
        state
      )}`;
      await expect(cloudProviderService.completePendingOAuthCallback()).resolves.toBeNull();

      // Valid Firebase PKCE completion extracts idToken and clears state
      const completed = await cloudProviderService.completePendingFirebaseGoogleLogin();
      expect(completed).toEqual({ idToken: 'eyJhbGciOiJSUzI1NiJ9.mock_id_token.sig' });
      expect(sessionStorage.getItem('ucfm_firebase_login_pkce_v1')).toBeNull();
    } finally {
      win.UnifiedCloudBridge = prevBridge;
    }
  });

  it('rejects syncAccountDelta when OAuth token is missing instead of reporting empty success', async () => {
    const acc = makeAccount('GOOGLE_DRIVE', 303);
    await expect(cloudProviderService.syncAccountDelta(acc)).rejects.toThrow(
      OAuthSessionExpiredError
    );
  });

  it('forces full root and subfolder indexing during syncAccountDelta when forceFullSync is true', async () => {
    localStorage.setItem('ucfm_delta_cursor_v2_404', 'stale_cursor_1');
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/changes/startPageToken')) {
        return new Response(JSON.stringify({ startPageToken: 'fresh_cursor_2' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/about?fields=storageQuota')) {
        return new Response(JSON.stringify({ storageQuota: { usage: '1024', limit: '16106127360' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes(encodeURIComponent("'root' in parents"))) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'folder_photos',
                name: 'Photos',
                mimeType: 'application/vnd.google-apps.folder',
                parents: ['0AK_ROOT_ID'],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          files: [
            {
              id: 'folder_photos',
              name: 'Photos',
              mimeType: 'application/vnd.google-apps.folder',
              parents: ['0AK_ROOT_ID'],
            },
            {
              id: 'img_in_folder',
              name: 'vacation.jpg',
              mimeType: 'image/jpeg',
              size: '5120',
              parents: ['folder_photos'],
              thumbnailLink: 'https://lh3.googleusercontent.com/mock-thumb',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const acc = makeAccount('GOOGLE_DRIVE', 404);
    cloudProviderService.storeTokenForAccount(404, {
      accessToken: 'tok_full_sync',
      grantedScopes: acc.grantedScopes,
    });

    const synced = await cloudProviderService.syncAccountDelta(acc, { forceFullSync: true });
    expect(synced.isIncrementalDelta).toBe(false);
    expect(synced.files).toHaveLength(2);
    expect(synced.files?.find((f) => f.ref.fileId === 'folder_photos')?.parentFolderId).toBeNull();
    expect(synced.files?.find((f) => f.ref.fileId === 'img_in_folder')?.parentFolderId).toBe(
      'folder_photos'
    );
    expect(localStorage.getItem('ucfm_delta_cursor_v2_404')).toBe('fresh_cursor_2');
  });

  it('fetches authenticated image preview bytes using Drive Bearer token and caches the object URL', async () => {
    const prevCreate = URL.createObjectURL;
    const prevRevoke = URL.revokeObjectURL;
    let createCalls = 0;
    URL.createObjectURL = vi.fn(() => {
      createCalls += 1;
      return `blob:mock-drive-img-${createCalls}`;
    });
    URL.revokeObjectURL = vi.fn();

    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(new Blob(['img-bytes'], { type: 'image/jpeg' }), {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg' },
      })
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const acc = makeAccount('GOOGLE_DRIVE', 505);
      cloudProviderService.storeTokenForAccount(505, {
        accessToken: 'tok_img_505',
        grantedScopes: acc.grantedScopes,
      });
      const imageFile: CloudFile = {
        ...makeFile('GOOGLE_DRIVE', 505, 'img_505'),
        name: 'portrait.jpg',
        mimeType: 'image/jpeg',
      };

      const url1 = await cloudProviderService.fetchAuthenticatedImageUrl(acc, imageFile);
      const url2 = await cloudProviderService.fetchAuthenticatedImageUrl(acc, imageFile);
      expect(url1).toBe('blob:mock-drive-img-1');
      expect(url2).toBe('blob:mock-drive-img-1');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(
        'https://www.googleapis.com/drive/v3/files/img_505?alt=media',
        expect.objectContaining({
          headers: { Authorization: 'Bearer tok_img_505' },
        })
      );
    } finally {
      URL.createObjectURL = prevCreate;
      URL.revokeObjectURL = prevRevoke;
    }
  });

  it('never displays 0:00 when video duration has not loaded and formats real durations properly', () => {
    expect(formatDuration(undefined)).toBeNull();
    expect(formatDuration(null)).toBeNull();
    expect(formatDuration(0)).toBeNull();
    expect(formatDuration(-5)).toBeNull();
    expect(formatDuration(Number.NaN)).toBeNull();
    expect(formatDuration(0.4)).toBe('0:01');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3661)).toBe('1:01:01');
  });

  it('maps imageMediaMetadata and videoMediaMetadata durationMillis in listRemoteFiles and refreshes metadata on 401 retry', async () => {
    const win = globalThis.window as unknown as { UnifiedCloudBridge?: Record<string, unknown> };
    const prevBridge = win.UnifiedCloudBridge;
    win.UnifiedCloudBridge = {
      getBridgeCapabilitiesJson: () =>
        JSON.stringify({
          googleClientIdConfigured: true,
          googleClientId: 'test-ci-oauth-client.apps.googleusercontent.com',
        }),
    };

    try {
      const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === 'https://oauth2.googleapis.com/token') {
          return new Response(JSON.stringify({ access_token: 'refreshed_tok_606', expires_in: 3600 }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/files?q=')) {
          return new Response(
            JSON.stringify({
              files: [
                {
                  id: 'vid_606',
                  name: 'demo.mp4',
                  mimeType: 'video/mp4',
                  size: '2048000',
                  thumbnailLink: 'https://lh3.googleusercontent.com/stale-vid',
                  videoMediaMetadata: { width: 1920, height: 1080, durationMillis: '95400' },
                },
                {
                  id: 'img_606',
                  name: 'photo.jpeg',
                  mimeType: 'image/jpeg',
                  size: '512000',
                  imageMediaMetadata: { width: 4000, height: 3000 },
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        // Simulate 401 on expired token during metadata refresh, then 200 on refreshed token
        const authHeader = (init?.headers as Record<string, string> | undefined)?.Authorization;
        if (authHeader === 'Bearer expired_tok_606') {
          return new Response('Unauthorized', { status: 401 });
        }
        return new Response(
          JSON.stringify({
            id: 'vid_606',
            thumbnailLink: 'https://lh3.googleusercontent.com/fresh-vid-thumb',
            hasThumbnail: true,
            videoMediaMetadata: { width: 1920, height: 1080, durationMillis: '95400' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      });
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const acc = makeAccount('GOOGLE_DRIVE', 606);
      cloudProviderService.storeTokenForAccount(606, {
        accessToken: 'expired_tok_606',
        refreshToken: 'refresh_tok_606',
        grantedScopes: acc.grantedScopes,
      });

      const files = await cloudProviderService.listRemoteFiles(acc, null);
      expect(files).toHaveLength(2);
      expect(files?.[0].durationSeconds).toBeCloseTo(95.4, 2);
      expect(files?.[0].dimensions).toEqual({ width: 1920, height: 1080 });
      expect(files?.[1].dimensions).toEqual({ width: 4000, height: 3000 });

      // Force metadata refresh using expired access token -> expect auto-refresh + fresh thumbnailLink
      cloudProviderService.storeTokenForAccount(606, {
        accessToken: 'expired_tok_606',
        refreshToken: 'refresh_tok_606',
        grantedScopes: acc.grantedScopes,
      });
      const refreshedMeta = await cloudProviderService.refreshFileMediaMetadata(acc, files![0], true);
      expect(refreshedMeta?.thumbnailLink).toBe('https://lh3.googleusercontent.com/fresh-vid-thumb');
      expect(refreshedMeta?.durationSeconds).toBeCloseTo(95.4, 2);
    } finally {
      win.UnifiedCloudBridge = prevBridge;
    }
  });

  it('streams authenticated Drive video using HTTP Range chunks with 206 reassembly and size limit protection', async () => {
    const prevCreate = URL.createObjectURL;
    const prevRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-drive-video-1');
    URL.revokeObjectURL = vi.fn();

    const chunk1 = new Uint8Array([1, 2, 3, 4]);
    const chunk2 = new Uint8Array([5, 6, 7]);
    const fetchMock = vi.fn().mockImplementation(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const rangeHeader = (init?.headers as Record<string, string> | undefined)?.Range;
      if (rangeHeader === 'bytes=0-3') {
        return new Response(chunk1, {
          status: 206,
          headers: { 'Content-Range': 'bytes 0-3/7', 'Content-Type': 'video/mp4' },
        });
      }
      return new Response(chunk2, {
        status: 206,
        headers: { 'Content-Range': 'bytes 4-6/7', 'Content-Type': 'video/mp4' },
      });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const acc = makeAccount('GOOGLE_DRIVE', 707);
      cloudProviderService.storeTokenForAccount(707, {
        accessToken: 'tok_vid_707',
        grantedScopes: acc.grantedScopes,
      });

      const videoFile: CloudFile = {
        ...makeFile('GOOGLE_DRIVE', 707, 'vid_707'),
        name: 'clip.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 7,
      };
      const progressEvents: Array<[number, number]> = [];
      const streamRes = await cloudProviderService.fetchAuthenticatedVideoUrl(acc, videoFile, {
        chunkSizeBytes: 4,
        onProgress: (loaded, total) => progressEvents.push([loaded, total]),
      });

      expect(streamRes).toEqual({ url: 'blob:mock-drive-video-1', totalBytes: 7 });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(progressEvents).toEqual([
        [4, 7],
        [7, 7],
      ]);

      // Oversized video exceeding buffer cap must reject cleanly instead of exhausting RAM
      const hugeVideo: CloudFile = {
        ...makeFile('GOOGLE_DRIVE', 707, 'vid_huge_707'),
        name: 'movie.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 500 * 1024 * 1024,
      };
      await expect(
        cloudProviderService.fetchAuthenticatedVideoUrl(acc, hugeVideo, { maxBytes: 10 * 1024 * 1024 })
      ).rejects.toThrow(/exceeds in-browser stream limit/i);
    } finally {
      URL.createObjectURL = prevCreate;
      URL.revokeObjectURL = prevRevoke;
    }
  });

  it('forces schema-upgraded full Drive resync after app update even when legacy delta cursor exists, and guards 0-byte media against 416 loops', async () => {
    localStorage.setItem('ucfm_delta_cursor_v2_808', 'legacy_cursor_v1');
    localStorage.removeItem('ucfm_drive_index_schema_v_808');

    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/changes/startPageToken')) {
        return new Response(JSON.stringify({ startPageToken: 'upgraded_cursor_2' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/about?fields=storageQuota')) {
        return new Response(JSON.stringify({ storageQuota: { usage: '500', limit: '50000' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          files: [
            {
              id: 'empty_vid_808',
              name: 'incomplete.mp4',
              mimeType: 'video/mp4',
              size: '0',
              hasThumbnail: false,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const acc = makeAccount('GOOGLE_DRIVE', 808);
    cloudProviderService.storeTokenForAccount(808, {
      accessToken: 'tok_schema_808',
      grantedScopes: acc.grantedScopes,
    });

    const synced = await cloudProviderService.syncAccountDelta(acc);
    expect(synced.isIncrementalDelta).toBe(false);
    expect(localStorage.getItem('ucfm_drive_index_schema_v_808')).toBe('4');
    expect(localStorage.getItem('ucfm_delta_cursor_v2_808')).toBe('upgraded_cursor_2');

    const zeroByteVideo = synced.files![0];
    fetchMock.mockClear();
    await expect(
      cloudProviderService.fetchAuthenticatedVideoUrl(acc, zeroByteVideo)
    ).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    // Expired token without refreshToken must report hasLiveToken === false cleanly
    cloudProviderService.storeTokenForAccount(808, {
      accessToken: 'expired_no_refresh_808',
      expiresAtMillis: Date.now() - 60_000,
      grantedScopes: acc.grantedScopes,
    });
    expect(cloudProviderService.hasLiveToken(808)).toBe(false);
  });

  it('deduplicates concurrent OAuth refresh calls for the same Drive account', async () => {
    const win = globalThis.window as unknown as { UnifiedCloudBridge?: Record<string, unknown> };
    const prevBridge = win.UnifiedCloudBridge;
    win.UnifiedCloudBridge = {
      getBridgeCapabilitiesJson: () =>
        JSON.stringify({
          googleClientIdConfigured: true,
          googleClientId: 'test-ci-oauth-client.apps.googleusercontent.com',
        }),
    };

    try {
      let tokenRefreshPosts = 0;
      const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === 'https://oauth2.googleapis.com/token') {
          tokenRefreshPosts += 1;
          await new Promise((r) => setTimeout(r, 20));
          return new Response(JSON.stringify({ access_token: 'dedup_fresh_tok', expires_in: 3600 }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response('{}', { status: 200 });
      });
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const acc = makeAccount('GOOGLE_DRIVE', 909);
      cloudProviderService.storeTokenForAccount(909, {
        accessToken: 'stale_tok_909',
        refreshToken: 'refresh_tok_909',
        grantedScopes: acc.grantedScopes,
      });

      const [t1, t2, t3] = await Promise.all([
        cloudProviderService.refreshAccountToken(acc),
        cloudProviderService.refreshAccountToken(acc),
        cloudProviderService.refreshAccountToken(acc),
      ]);
      expect(t1).toBe('dedup_fresh_tok');
      expect(t2).toBe('dedup_fresh_tok');
      expect(t3).toBe('dedup_fresh_tok');
      expect(tokenRefreshPosts).toBe(1);
    } finally {
      win.UnifiedCloudBridge = prevBridge;
    }
  });

  it('streams progressive batches from root + dedicated media query across nested Drive folders', async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = decodeURIComponent(String(input));
      if (url.includes("'root' in parents")) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'folder_root_sub',
                name: 'Trips',
                mimeType: 'application/vnd.google-apps.folder',
                parents: ['0AK_ROOT_ID_1010'],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes("mimeType contains 'image/'")) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'nested_photo_1',
                name: 'alps.jpg',
                mimeType: 'image/jpeg',
                size: '42000',
                parents: ['folder_root_sub'],
                thumbnailLink: 'https://lh3.googleusercontent.com/alps-thumb',
              },
              {
                id: 'nested_vid_2',
                name: 'ski.mp4',
                mimeType: 'video/mp4',
                size: '52428800',
                parents: ['folder_root_sub'],
                videoMediaMetadata: { durationMillis: '18500', width: 1920, height: 1080 },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          files: [
            {
              id: 'nested_photo_1',
              name: 'alps.jpg',
              mimeType: 'image/jpeg',
              size: '42000',
              parents: ['folder_root_sub'],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const acc = makeAccount('GOOGLE_DRIVE', 1010);
    cloudProviderService.storeTokenForAccount(1010, {
      accessToken: 'tok_media_stream_1010',
      grantedScopes: acc.grantedScopes,
    });

    const batchSizes: number[] = [];
    const index = await cloudProviderService.listFullAccountDriveIndex(acc, (batch) => {
      batchSizes.push(batch.length);
    });

    expect(batchSizes.length).toBeGreaterThanOrEqual(2);
    expect(index?.map((f) => f.ref.fileId)).toEqual(
      expect.arrayContaining(['folder_root_sub', 'nested_photo_1', 'nested_vid_2'])
    );
    expect(index?.find((f) => f.ref.fileId === 'folder_root_sub')?.parentFolderId).toBeNull();
    expect(index?.find((f) => f.ref.fileId === 'nested_vid_2')?.durationSeconds).toBeCloseTo(18.5, 1);
  });

  it('paces CDN thumbnail concurrency, cancels off-screen aborted waiters, and isolates native thumb URLs', async () => {
    const prevCreate = URL.createObjectURL;
    const prevRevoke = URL.revokeObjectURL;
    const revoked: string[] = [];
    let counter = 0;
    URL.createObjectURL = vi.fn(() => {
      counter += 1;
      return `blob:thumb-${counter}`;
    });
    URL.revokeObjectURL = vi.fn((u: string) => {
      revoked.push(u);
    });

    const win = globalThis.window as unknown as { UnifiedCloudBridge?: Record<string, unknown> };
    const prevBridge = win.UnifiedCloudBridge;

    try {
      await thumbnailCacheService.clearAll();

      // Verify semaphore enforces MAX_CONCURRENT_CDN_THUMB_LOADS and cleans up aborted waiters
      const releases: Array<() => void> = [];
      for (let i = 0; i < MAX_CONCURRENT_CDN_THUMB_LOADS; i += 1) {
        releases.push(await thumbnailCacheService.acquireCdnSlot());
      }

      const abortCtrl = new AbortController();
      const abortedPromise = thumbnailCacheService.acquireCdnSlot(abortCtrl.signal);
      const validWaitPromise = thumbnailCacheService.acquireCdnSlot();
      abortCtrl.abort();
      await expect(abortedPromise).rejects.toThrow(/aborted/i);

      releases.shift()?.();
      const acquiredAfterRelease = await validWaitPromise;
      releases.push(acquiredAfterRelease);
      releases.forEach((rel) => rel());

      // Verify persistent thumbnail cache and per-account purge isolation
      const f1 = { ...makeFile('GOOGLE_DRIVE', 11, 'pic_1'), mimeType: 'image/jpeg', modifiedTimeMillis: 5000 };
      const f2 = { ...makeFile('GOOGLE_DRIVE', 22, 'pic_2'), mimeType: 'image/jpeg', modifiedTimeMillis: 5000 };
      const u1 = await thumbnailCacheService.saveThumbnailBlob(
        f1,
        new Blob(['a'], { type: 'image/jpeg' }),
        { downscale: false }
      );
      const u2 = await thumbnailCacheService.saveThumbnailBlob(
        f2,
        new Blob(['b'], { type: 'image/jpeg' }),
        { downscale: false }
      );
      expect(u1).toBeTruthy();
      expect(u2).toBeTruthy();

      await thumbnailCacheService.purgeAccountThumbnails(11);
      expect(revoked).toContain(u1);
      expect(revoked).not.toContain(u2);
      expect(await thumbnailCacheService.getCachedThumbnailUrl(f1)).toBeNull();
      expect(await thumbnailCacheService.getCachedThumbnailUrl(f2)).toBe(u2);

      // Verify native bridge capability gate and native thumbnail URL formatting
      win.UnifiedCloudBridge = {
        getBridgeCapabilitiesJson: () =>
          JSON.stringify({ bridgeActive: true, platform: 'android-native', nativeThumbnails: true }),
      };
      expect(isAndroidNativeRuntime()).toBe(true);
      const nativeUrl = buildNativeThumbnailUrl(f2, 'https://lh3.googleusercontent.com/test');
      expect(nativeUrl).toContain('https://appassets.androidplatform.net/native-thumbs/22/pic_2?');
      expect(nativeUrl).toContain('mime=image%2Fjpeg');
    } finally {
      URL.createObjectURL = prevCreate;
      URL.revokeObjectURL = prevRevoke;
      win.UnifiedCloudBridge = prevBridge;
    }
  });
});
