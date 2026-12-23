import React, { useState } from 'react';
import {
  UserPlus,
  RefreshCw,
  Unlink,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Activity,
  ShieldAlert,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { AccountState, PROVIDERS } from '../../types';
import { humanReadableBytes, formatDate } from '../../utils/formatters';
import { EmptyDriveIllustration, GoogleDriveGlyph } from '../common/BrandGraphics';
import { toast } from 'sonner';

interface AccountsCenterViewProps {
  onOpenAddAccount: () => void;
}

export const AccountsCenterView: React.FC<AccountsCenterViewProps> = ({
  onOpenAddAccount,
}) => {
  const {
    accounts,
    quotas,
    disconnectAccount,
    reconnectAccount,
    addAuditLog,
    syncStatuses,
    syncAccount,
    syncAllAccounts,
  } = useFileManager();

  const [isSyncingAll, setIsSyncingAll] = useState(false);

  const validLatencies = accounts
    .map((acc) => syncStatuses[acc.localId]?.latencyMs ?? 0)
    .filter((ms) => ms > 0);
  const avgLatencyMs =
    validLatencies.length > 0
      ? Math.round(validLatencies.reduce((sum, ms) => sum + ms, 0) / validLatencies.length)
      : 0;

  const handleTestConnection = async (accId: number, name: string) => {
    try {
      await reconnectAccount(accId);
      addAuditLog(accId, 'ACCOUNT_PING', `Exercised live health check for ${name}`);
      toast.success(`Live Google Drive session verified for ${name}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : `Health check failed for ${name}`);
    }
  };

  const handleSyncAll = async () => {
    setIsSyncingAll(true);
    try {
      await syncAllAccounts();
      toast.success('All connected Gmail Drives synchronized');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'One or more Drive accounts failed to sync');
    } finally {
      setIsSyncingAll(false);
    }
  };

  const getRelativeTime = (timestamp: number) => {
    if (!timestamp) return 'Never';
    const diffSec = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSec < 10) return 'Just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    return `${diffHours}h ago`;
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150">
      <div className="max-w-[1440px] mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div>
            <h1 className="font-display text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#16181D] dark:text-[#EEF0F4] flex items-center gap-3">
              <GoogleDriveGlyph className="w-6 h-6 shrink-0" />
              <span>Gmail Drive accounts</span>
            </h1>
            <p className="text-[14px] text-[#4D5361] dark:text-[#A6AFBE] mt-1">
              Sync status, API latency, and isolated OAuth credentials per linked Gmail Drive
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSyncAll}
              disabled={isSyncingAll}
              className="h-9 inline-flex items-center gap-2 px-4 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors duration-150 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 stroke-[1.5] ${
                  isSyncingAll ? 'animate-spin text-[#1E4DD8] dark:text-[#5B8DEF]' : 'text-[#767D8C] dark:text-[#737D91]'
                }`}
              />
              <span>Sync all</span>
            </button>

            <button
              type="button"
              onClick={onOpenAddAccount}
              className="h-9 inline-flex items-center gap-2 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#173EB3] text-white text-[13px] font-medium transition-colors duration-150 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 stroke-[1.5]" />
              <span>Connect Gmail</span>
            </button>
          </div>
        </div>

        {/* Sync Health Summary Strip */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center text-[#1E4DD8] dark:text-[#5B8DEF] shrink-0">
              <Activity className="w-4 h-4 stroke-[1.5]" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="font-display font-medium text-[#16181D] dark:text-[#EEF0F4] text-[15px]">
                  Google Drive delta sync
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0E7C7B] dark:text-[#2DD4BF]">
                  <span className="w-2 h-2 rounded-full bg-[#0E7C7B] dark:bg-[#2DD4BF]" />
                  <span>Active</span>
                </span>
              </div>
              <p className="text-[13px] text-[#4D5361] dark:text-[#A6AFBE] mt-0.5">
                Polls Google Drive changes every 5 minutes with rate-limit protection
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6 text-[13px] shrink-0 font-mono tabular-nums border-t md:border-t-0 md:border-l border-[#DCE0EC] dark:border-[#222C42] pt-3 md:pt-0 md:pl-6">
            <div>
              <span className="text-[12px] font-sans text-[#767D8C] dark:text-[#737D91] block">
                Connected Drives
              </span>
              <span className="font-semibold text-[#16181D] dark:text-[#EEF0F4]">
                {accounts.length} accounts
              </span>
            </div>
            <div>
              <span className="text-[12px] font-sans text-[#767D8C] dark:text-[#737D91] block">
                Average latency
              </span>
              <span className="font-semibold text-[#0E7C7B] dark:text-[#2DD4BF]">
                {avgLatencyMs > 0 ? `${avgLatencyMs}ms` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Account Folio List or Empty State */}
        {accounts.length === 0 ? (
          <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-10 text-center space-y-4">
            <EmptyDriveIllustration className="w-48 h-32 mx-auto text-[#767D8C] dark:text-[#737D91]" />
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="font-display text-[18px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
                No Gmail Drive accounts connected
              </h3>
              <p className="text-[13px] text-[#4D5361] dark:text-[#A6AFBE]">
                Link one or more Gmail accounts to browse and manage each Google Drive with isolated OAuth credentials and quotas.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAddAccount}
              className="h-9 inline-flex items-center gap-2 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#173EB3] text-white text-[13px] font-medium cursor-pointer"
            >
              <UserPlus className="w-4 h-4 stroke-[1.5]" />
              <span>Connect Gmail</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {accounts.map((acc) => {
              const quota = quotas[acc.localId];
              const provider = PROVIDERS[acc.provider];
              const sync = syncStatuses[acc.localId] || {
                provider: acc.provider,
                accountId: acc.localId,
                status: 'synced',
                lastSyncedAt: 0,
                latencyMs: 0,
                itemsSynced: 0,
                autoSyncIntervalMinutes: 5,
              };

              const isSyncing = sync.status === 'syncing';
              const isError = sync.status === 'error';
              const isWarning = sync.status === 'warning';

              const usedPercent =
                quota?.limitBytes && quota.limitBytes > 0
                  ? Math.round((quota.usedBytes / quota.limitBytes) * 100)
                  : 0;

              return (
                <div
                  key={acc.localId}
                  style={{ borderLeftColor: acc.color }}
                  className={`bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-l-4 p-5 space-y-4 transition-colors duration-150 ${
                    isError
                      ? 'border-[#C83232]/40 dark:border-[#F87171]/40'
                      : isWarning
                      ? 'border-[#B7791F]/40'
                      : 'border-[#DCE0EC] dark:border-[#222C42]'
                  }`}
                >
                  {/* Account Header Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0 font-display font-semibold text-[15px]"
                        style={{ backgroundColor: acc.color }}
                      >
                        {(acc.displayName || acc.displayEmail).charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display font-medium text-[#16181D] dark:text-[#EEF0F4] text-[16px] truncate">
                            {acc.displayName}
                          </h3>
                          <span className="text-[12px] text-[#767D8C] dark:text-[#737D91]">
                            ({acc.badgeLabel})
                          </span>
                        </div>
                        <p className="text-[13px] text-[#4D5361] dark:text-[#A6AFBE] truncate">
                          {acc.displayEmail}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1.5 text-[12px] font-medium px-2.5 py-1 rounded-md bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42]">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            acc.state === AccountState.CONNECTED && !isError
                              ? 'bg-[#0E7C7B] dark:bg-[#2DD4BF]'
                              : 'bg-[#C83232] dark:bg-[#F87171]'
                          }`}
                        />
                        <span className="text-[#16181D] dark:text-[#EEF0F4]">
                          {isError ? 'Connection alert' : acc.state}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          void syncAccount(acc.localId).catch((err: unknown) => {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : `Sync failed for ${acc.displayEmail}`
                            );
                          });
                        }}
                        disabled={isSyncing}
                        className="h-8 flex items-center gap-1.5 px-3 rounded-md bg-[#FFFFFF] dark:bg-[#192236] border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEFF6] dark:hover:bg-[#222C42] text-[#16181D] dark:text-[#EEF0F4] text-[12px] font-medium transition-colors duration-150 disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 stroke-[1.5] ${
                            isSyncing ? 'animate-spin text-[#1E4DD8] dark:text-[#5B8DEF]' : 'text-[#767D8C] dark:text-[#737D91]'
                          }`}
                        />
                        <span>{isSyncing ? 'Syncing' : 'Sync now'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Two-Column Detail Split: Quota Meter + Telemetry Ledger */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-[#DCE0EC] dark:border-[#222C42]">
                    {quota && (
                      <div className="lg:col-span-6 space-y-2">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-[#16181D] dark:text-[#EEF0F4]">
                            {provider.name} storage
                          </span>
                          <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] font-mono tabular-nums">
                            {humanReadableBytes(quota.usedBytes)} / {humanReadableBytes(quota.limitBytes)} ({usedPercent}%)
                          </span>
                        </div>

                        <div className="w-full bg-[#ECEFF6] dark:bg-[#222C42] rounded-full h-2 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{
                              width: `${Math.min(100, usedPercent)}%`,
                              backgroundColor:
                                usedPercent > 90
                                  ? '#C83232'
                                  : usedPercent > 75
                                  ? '#B7791F'
                                  : acc.color,
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[12px] text-[#767D8C] dark:text-[#737D91]">
                          <span className="font-mono tabular-nums">
                            {humanReadableBytes(Math.max(0, (quota.limitBytes || 0) - quota.usedBytes))} available
                          </span>
                          <a
                            href={quota.manageUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline flex items-center gap-1 font-medium"
                          >
                            <span>Manage quota</span>
                            <ExternalLink className="w-3.5 h-3.5 stroke-[1.5]" />
                          </a>
                        </div>
                      </div>
                    )}

                    <div className="lg:col-span-6 grid grid-cols-3 gap-3 text-[12px] lg:border-l border-[#DCE0EC] dark:border-[#222C42] lg:pl-4">
                      <div>
                        <span className="text-[#767D8C] dark:text-[#737D91] block">Health</span>
                        <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] inline-flex items-center gap-1 mt-0.5">
                          {isError ? (
                            <>
                              <XCircle className="w-3.5 h-3.5 stroke-[1.5] text-[#C83232] dark:text-[#F87171]" />
                              <span>Error</span>
                            </>
                          ) : isWarning ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 stroke-[1.5] text-[#B7791F]" />
                              <span>Throttled</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.5] text-[#0E7C7B] dark:text-[#2DD4BF]" />
                              <span>Healthy</span>
                            </>
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#767D8C] dark:text-[#737D91] block">Last synced</span>
                        <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] font-mono tabular-nums block mt-0.5">
                          {getRelativeTime(sync.lastSyncedAt)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#767D8C] dark:text-[#737D91] block">Latency</span>
                        <span className="font-medium text-[#0E7C7B] dark:text-[#2DD4BF] font-mono tabular-nums block mt-0.5">
                          {sync.latencyMs > 0 ? `${sync.latencyMs}ms` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isError && (
                    <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#2A1416] border border-[#FECACA] dark:border-[#5F2226] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <p className="text-[12px] text-[#C83232] dark:text-[#FCA5A5] flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 stroke-[1.5] shrink-0" />
                        <span>{sync.errorMessage || 'OAuth token expired or Google Drive unreachable'}</span>
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await reconnectAccount(acc.localId);
                            toast.success(`Reconnected ${acc.displayEmail}`);
                          } catch (err: unknown) {
                            toast.info(
                              err instanceof Error
                                ? err.message
                                : `Sign in with ${acc.displayEmail} to reconnect.`
                            );
                            onOpenAddAccount();
                          }
                        }}
                        className="h-8 px-3 bg-[#C83232] hover:bg-[#A62626] text-white rounded-md text-[12px] font-medium transition-colors cursor-pointer shrink-0"
                      >
                        Reconnect
                      </button>
                    </div>
                  )}

                  {isWarning && (
                    <div className="p-3 rounded-lg bg-[#FFFBEB] dark:bg-[#261D12] border border-[#FDE68A] dark:border-[#4D3816] flex items-center justify-between gap-2">
                      <p className="text-[12px] text-[#B7791F] dark:text-[#FBBF24]">
                        {sync.errorMessage || 'Rate limit threshold exceeded; requests temporarily throttled'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          void syncAccount(acc.localId).catch((err: unknown) => {
                            toast.error(err instanceof Error ? err.message : 'Retry sync failed');
                          });
                        }}
                        className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline cursor-pointer shrink-0"
                      >
                        Retry sync
                      </button>
                    </div>
                  )}

                  {/* Footer: Scopes & Removal */}
                  <div className="pt-3 border-t border-[#DCE0EC] dark:border-[#222C42] flex flex-wrap items-center justify-between gap-3 text-[12px]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#767D8C] dark:text-[#737D91]">
                      <span className="font-mono tabular-nums">Verified {formatDate(acc.lastVerifiedAt)}</span>
                      {acc.grantedScopes.length > 0 && (
                        <span className="font-mono text-[#4D5361] dark:text-[#A6AFBE]">
                          Scopes: {acc.grantedScopes.map((s) => s.split('/').pop()).join(', ')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTestConnection(acc.localId, acc.displayName)}
                        className="h-8 px-3 rounded-md border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] font-medium transition-colors cursor-pointer"
                      >
                        Verify session
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          disconnectAccount(acc.localId);
                          toast.success(`Disconnected ${acc.displayName}. Tokens and cache cleared.`);
                        }}
                        className="h-8 px-3 text-[12px] text-[#C83232] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1416] rounded-md font-medium transition-colors flex items-center gap-1.5 border border-[#DCE0EC] dark:border-[#222C42] cursor-pointer"
                      >
                        <Unlink className="w-3.5 h-3.5 stroke-[1.5]" />
                        <span>Disconnect</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
