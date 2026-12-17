import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { databaseService } from '../databaseService';
import { cloudProviderService } from '../cloudProviderService';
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
        () => {}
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
});
