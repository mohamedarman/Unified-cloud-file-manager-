import React, { useState } from 'react';
import { X, Check, Key, ArrowRight, ShieldAlert, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { useFileManager } from '../../context/FileManagerContext';
import { PROVIDERS } from '../../types';
import {
  cloudProviderService,
  OAuthPendingExternalFlowError,
} from '../../services/cloudProviderService';
import { GoogleDriveGlyph } from '../common/BrandGraphics';

interface AddAccountModalProps {
  onClose: () => void;
}

export const AddAccountModal: React.FC<AddAccountModalProps> = ({ onClose }) => {
  const { connectAccountWithOAuth } = useFileManager();

  const selectedProvider = 'GOOGLE_DRIVE' as const;
  const providerMeta = PROVIDERS[selectedProvider];

  const [badgeLabel, setBadgeLabel] = useState('Work Gmail');
  const [scopeMode, setScopeMode] = useState<'readwrite' | 'readonly'>('readwrite');
  const [bearerToken, setBearerToken] = useState('');
  const [step, setStep] = useState<'FORM' | 'AUTHORIZING' | 'DONE'>('FORM');
  const [error, setError] = useState<string | null>(null);

  const hasOAuthClientConfigured = cloudProviderService.isOAuthConfigured(selectedProvider);

  const handleStartOAuth = async () => {
    setError(null);
    const trimmedToken = bearerToken.trim();

    if (!hasOAuthClientConfigured && !trimmedToken) {
      setError(
        `Not configured: Google Drive OAuth 2.0 Client ID is not set (VITE_GOOGLE_OAUTH_CLIENT_ID / BuildConfig). Paste a live OAuth 2.0 Bearer access token below or configure the client ID.`
      );
      return;
    }

    const grantedScopes =
      scopeMode === 'readwrite' ? ['read', 'write', 'profile'] : ['read', 'profile'];

    setStep('AUTHORIZING');
    try {
      await connectAccountWithOAuth(
        selectedProvider,
        badgeLabel.trim() || providerMeta.shortName,
        grantedScopes,
        trimmedToken || undefined
      );
      setStep('DONE');
      onClose();
    } catch (err: unknown) {
      if (err instanceof OAuthPendingExternalFlowError) {
        toast.info(err.message);
        onClose();
        return;
      }
      setStep('FORM');
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to authorize Google Drive. Verify your OAuth configuration or Bearer token.'
      );
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#ffffff] dark:bg-[#121928] rounded-xl max-w-lg w-full border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_24px_48px_rgba(23,23,23,0.16)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] p-6 space-y-5 text-[#16181D] dark:text-[#EEF0F4]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center">
              <GoogleDriveGlyph className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-base">
                Connect Gmail Drive account
              </h3>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                Google OAuth 2.0 & live per-account quota sync
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#fef2f2] dark:bg-[#2a1416] border border-[#fecaca] dark:border-[#5f2226] text-[#dc2626] dark:text-[#fca5a5] text-[12px] flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 stroke-[1.5] shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'FORM' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleStartOAuth();
            }}
            className="space-y-4"
          >
            {/* Google Drive Provider Banner */}
            <div className="p-3.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <GoogleDriveGlyph className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
                    Google Drive (Multi-Gmail)
                  </p>
                  <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] truncate">
                    Link another Gmail address alongside connected accounts
                  </p>
                </div>
              </div>
              <span
                className={`text-[12px] font-mono px-2.5 py-0.5 rounded-full shrink-0 border ${
                  hasOAuthClientConfigured
                    ? 'bg-[#ECFDF5] dark:bg-[#122619] text-[#16a34a] dark:text-[#4ade80] border-[#A7F3D0] dark:border-[#1f442c]'
                    : 'bg-[#F5F6FA] dark:bg-[#121928] text-[#5A606D] dark:text-[#9DA7BB] border-[#DCE0EC] dark:border-[#222C42]'
                }`}
              >
                {hasOAuthClientConfigured ? 'OAuth ready' : 'Token mode'}
              </span>
            </div>

            {/* Display Label & Scope Permission Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="add-account-label"
                  className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5"
                >
                  Account label
                </label>
                <input
                  id="add-account-label"
                  name="badgeLabel"
                  type="text"
                  placeholder="e.g. Personal, Studio, Backup"
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  className="w-full bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-3 py-2 text-[13px] text-[#16181D] dark:text-[#EEF0F4] outline-none focus:border-[#1E4DD8]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-account-scope"
                  className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5"
                >
                  Requested scope
                </label>
                <select
                  id="add-account-scope"
                  name="scopeMode"
                  value={scopeMode}
                  onChange={(e) => setScopeMode(e.target.value as 'readwrite' | 'readonly')}
                  className="w-full bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-3 py-2 text-[13px] text-[#16181D] dark:text-[#EEF0F4] outline-none focus:border-[#1E4DD8]"
                >
                  <option value="readwrite">Full Drive access (read & write)</option>
                  <option value="readonly">Read-only (no writes)</option>
                </select>
              </div>
            </div>

            {/* Optional Direct OAuth 2.0 Bearer Access Token */}
            <div>
              <label
                htmlFor="add-account-bearer-token"
                className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] flex items-center justify-between mb-1.5"
              >
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
                  <span>OAuth 2.0 bearer token (optional)</span>
                </span>
                <span className="text-[12px] font-normal text-[#5A606D] dark:text-[#9DA7BB]">
                  {hasOAuthClientConfigured ? 'Leave blank for Google popup' : 'Required without Client ID'}
                </span>
              </label>
              <input
                id="add-account-bearer-token"
                name="bearerToken"
                type="password"
                autoComplete="off"
                placeholder="Paste Drive OAuth bearer token or leave blank for Google sign-in"
                value={bearerToken}
                onChange={(e) => setBearerToken(e.target.value)}
                className="w-full bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-3 py-2 text-[13px] font-mono text-[#16181D] dark:text-[#EEF0F4] outline-none focus:border-[#1E4DD8]"
              />
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1.5">
                Verified directly against Google Drive API v3 identity and storage endpoints.
              </p>
            </div>

            {/* Security Notice */}
            <div className="p-3 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] text-[12px] text-[#5A606D] dark:text-[#9DA7BB] space-y-1">
              <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] block">
                Isolated Gmail session & per-account quota
              </span>
              <p>
                Authorization runs via Google OAuth 2.0 without replacing your active sign-in session. Each Gmail account keeps its own Google One / Workspace storage limit.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DCE0EC] dark:border-[#222C42]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] rounded-lg cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-[13px] font-medium bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] text-[#ffffff] dark:text-[#16181D] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span>Connect Google Drive</span>
                <ArrowRight className="w-3.5 h-3.5 stroke-[1.5]" />
              </button>
            </div>
          </form>
        )}

        {step !== 'FORM' && (
          <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
            <div className="relative">
              <div className="w-14 h-14 rounded-xl bg-[#0B101B] border border-[#222C42] flex items-center justify-center text-[#EEF0F4]">
                {step === 'DONE' ? (
                  <Check className="w-6 h-6 stroke-[1.5] text-[#22c55e]" />
                ) : (
                  <Key className="w-6 h-6 stroke-[1.5] text-[#5B8DEF]" />
                )}
              </div>
              {step !== 'DONE' && (
                <div className="absolute -bottom-1 -right-1 w-5 h-5 border-2 border-[#1E4DD8] border-t-transparent rounded-full animate-spin bg-[#ffffff] dark:bg-[#121928]" />
              )}
            </div>

            <div>
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                {step === 'AUTHORIZING'
                  ? 'Verifying Google Drive credentials & quota...'
                  : 'Gmail Drive account connected'}
              </h4>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 max-w-xs">
                {step === 'AUTHORIZING'
                  ? 'Completing Google OAuth 2.0 handshake and querying storage quota.'
                  : 'Drive account verified and added to your workspace.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
