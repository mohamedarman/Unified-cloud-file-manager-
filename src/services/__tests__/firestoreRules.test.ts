import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { isProviderOAuthConfigured } from '../cloudProviderService';

describe('Firestore Security Rules & Native OAuth Configuration Verification', () => {
  const rulesText = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');

  afterEach(() => {
    delete window.UnifiedCloudBridge;
  });

  it('enforces authenticated user ownership, sole-admin lock, and Google Drive schema validation in firestore.rules', () => {
    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toContain('match /{document=**}');
    expect(rulesText).toContain('allow read, write: if false;');
    expect(rulesText).toContain('return request.auth != null;');
    expect(rulesText).toContain('return isAuthenticated() && request.auth.uid == userId;');
    expect(rulesText).toContain('mohamedarman536@gmail.com');
    expect(rulesText).toContain('request.auth.token.email_verified == true');
    expect(rulesText).toContain("data.provider == 'GOOGLE_DRIVE'");
    expect(rulesText).toContain("data.ref.provider == 'GOOGLE_DRIVE'");
    expect(rulesText).not.toContain('ONE_DRIVE');
    expect(rulesText).not.toContain('DROPBOX');
    expect(rulesText).not.toMatch(/allow\s+read,\s*write:\s*if\s+true\b/);
    expect(rulesText).toContain('match /users/{userId}');
  });

  it('reports Not configured when native Android bridge reports empty Google OAuth client ID', () => {
    window.UnifiedCloudBridge = {
      getBridgeCapabilitiesJson: () =>
        JSON.stringify({
          bridgeActive: true,
          googleClientIdConfigured: false,
          googleClientId: '',
        }),
    };

    expect(isProviderOAuthConfigured('GOOGLE_DRIVE')).toBe(false);
  });

  it('reports configured when native Android bridge supplies Google OAuth client ID', () => {
    window.UnifiedCloudBridge = {
      getBridgeCapabilitiesJson: () =>
        JSON.stringify({
          bridgeActive: true,
          googleClientIdConfigured: true,
          googleClientId: '12345.apps.googleusercontent.com',
        }),
    };

    expect(isProviderOAuthConfigured('GOOGLE_DRIVE')).toBe(true);
  });
});
