import React, { useState, useEffect, useRef } from 'react';
import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Cloud,
  ChevronDown,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { PROVIDERS } from '../../types';
import { toast } from 'sonner';

export const SyncStatusIndicator: React.FC = () => {
  const {
    accounts,
    syncStatuses,
    syncAccount,
    reconnectAccount,
    syncAllAccounts,
  } = useFileManager();

  const [isOpen, setIsOpen] = useState(false);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Format relative time helper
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

  // Summarize overall health
  const statusesList = accounts.map((acc) => syncStatuses[acc.localId]).filter(Boolean);
  const hasError = statusesList.some((s) => s.status === 'error');
  const hasWarning = statusesList.some((s) => s.status === 'warning');
  const isSyncing = statusesList.some((s) => s.status === 'syncing') || isSyncingAll;

  // Most recent sync timestamp
  const latestSyncTime = Math.max(...statusesList.map((s) => s.lastSyncedAt || 0), 0);

  const handleSyncAll = async () => {
    setIsSyncingAll(true);
    try {
      await syncAllAccounts();
      toast.success('All connected Gmail Drives synchronized');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Sync failed for one or more Drive accounts');
    } finally {
      setIsSyncingAll(false);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Navbar Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
          hasError
            ? 'bg-[#FEF2F2] dark:bg-[#2A1416] text-[#B91C1C] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#5F2226]'
            : hasWarning
            ? 'bg-[#FFFBEB] dark:bg-[#261D12] text-[#B7791F] dark:text-[#FBBF24] border-[#FDE68A] dark:border-[#4D3816]'
            : isSyncing
            ? 'bg-[#EFF4FF] dark:bg-[#182236] text-[#1E4DD8] dark:text-[#5B8DEF] border-[#BFDBFE] dark:border-[#2D3B56]'
            : 'bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] border-[#DCE0EC] dark:border-[#222C42]'
        }`}
        title="Drive background sync status"
      >
        {/* Status dot */}
        <span className="relative flex h-2 w-2">
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              hasError
                ? 'bg-[#B91C1C]'
                : hasWarning
                ? 'bg-[#B7791F]'
                : isSyncing
                ? 'bg-[#1E4DD8]'
                : 'bg-[#0E7C7B]'
            }`}
          />
        </span>

        {/* Status text */}
        <span className="hidden sm:inline font-medium text-[12px]">
          {hasError
            ? 'Sync issue'
            : hasWarning
            ? 'Degraded'
            : isSyncing
            ? 'Syncing'
            : 'Synced'}
        </span>

        {/* Clean unboxed relative time */}
        <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] hidden md:inline font-mono tabular-nums">
          {latestSyncTime ? getRelativeTime(latestSyncTime) : 'Ready'}
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Expanded Sync Details Popover Drawer */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_18px_40px_rgba(11,16,27,0.18)] dark:shadow-[0_18px_40px_rgba(6,10,20,0.55)] z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Popover Header */}
          <div className="p-3.5 bg-[#F5F6FA] dark:bg-[#0B101B] border-b border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between">
            <div>
              <h4 className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-[13px] flex items-center gap-2">
                <Cloud className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />
                <span>Drive sync status</span>
              </h4>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5">
                Delta change-tokens verified in background
              </p>
            </div>

            <button
              onClick={handleSyncAll}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] disabled:opacity-50 text-[#FFFFFF] dark:text-[#0B101B] text-[12px] font-medium transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 stroke-[1.5] ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>Sync all</span>
            </button>
          </div>

          {/* Sync Providers List */}
          <div className="max-h-80 overflow-y-auto p-2 space-y-1.5">
            {accounts.map((acc) => {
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

              const isItemSyncing = sync.status === 'syncing';
              const isItemError = sync.status === 'error';
              const isItemWarning = sync.status === 'warning';

              return (
                <div
                  key={acc.localId}
                  className={`p-3 rounded-lg border transition-colors duration-150 ${
                    isItemError
                      ? 'bg-[#FEF2F2] dark:bg-[#2A1416] border-[#FECACA] dark:border-[#5F2226]'
                      : isItemWarning
                      ? 'bg-[#FFFBEB] dark:bg-[#261D12] border-[#FDE68A] dark:border-[#4D3816]'
                      : 'bg-[#F5F6FA] dark:bg-[#0B101B] border-[#DCE0EC] dark:border-[#222C42]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    {/* Provider Brand & Account */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-7 h-7 rounded-md flex items-center justify-center text-white text-[12px] font-medium shrink-0"
                        style={{ backgroundColor: acc.color }}
                      >
                        {provider.shortName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-[13px] truncate">
                            {acc.displayName}
                          </p>
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: provider.brandColor }}
                            title={provider.name}
                          />
                        </div>
                        <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] truncate">
                          {acc.displayEmail}
                        </p>
                      </div>
                    </div>

                    {/* Single Sync Button */}
                    <button
                      onClick={() => {
                        void syncAccount(acc.localId).catch((err: unknown) => {
                          toast.error(
                            err instanceof Error ? err.message : `Sync failed for ${acc.displayEmail}`
                          );
                        });
                      }}
                      disabled={isItemSyncing}
                      className="p-1.5 text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] rounded-md transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
                      title="Sync account now"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 stroke-[1.5] ${
                          isItemSyncing ? 'animate-spin text-[#1E4DD8] dark:text-[#5B8DEF]' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Clean metadata */}
                  <div className="mt-2.5 pt-2 border-t border-[#ECEEF4] dark:border-[#222C42] flex items-center justify-between text-[12px]">
                    <div className="flex items-center gap-1.5 font-medium">
                      {isItemError ? (
                        <span className="text-[#B91C1C] dark:text-[#F87171] flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5 stroke-[1.5]" />
                          <span>Connection error</span>
                        </span>
                      ) : isItemWarning ? (
                        <span className="text-[#B7791F] dark:text-[#FBBF24] flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 stroke-[1.5]" />
                          <span>Degraded</span>
                        </span>
                      ) : isItemSyncing ? (
                        <span className="text-[#1E4DD8] dark:text-[#5B8DEF] flex items-center gap-1">
                          <RefreshCw className="w-3.5 h-3.5 stroke-[1.5] animate-spin" />
                          <span>Checking changes...</span>
                        </span>
                      ) : (
                        <span className="text-[#0E7C7B] dark:text-[#2DD4BF] flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.5]" />
                          <span>Healthy</span>
                        </span>
                      )}
                    </div>

                    {/* Latency & relative sync */}
                    <div className="flex items-center gap-2 text-[#5A606D] dark:text-[#9DA7BB] font-mono text-[12px] tabular-nums">
                      <span>{sync.latencyMs > 0 ? `${sync.latencyMs}ms` : '—'}</span>
                      <span className="text-[#16181D] dark:text-[#EEF0F4]">
                        {getRelativeTime(sync.lastSyncedAt)}
                      </span>
                    </div>
                  </div>

                  {/* Error Diagnostic Message */}
                  {isItemError && (
                    <div className="mt-2 p-2.5 bg-[#FEF2F2] dark:bg-[#2A1416] rounded-lg border border-[#FECACA] dark:border-[#5F2226] text-[12px] text-[#B91C1C] dark:text-[#FCA5A5] space-y-1.5">
                      <p className="font-medium flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 stroke-[1.5]" />
                        <span>Connection issue</span>
                      </p>
                      <p>
                        {sync.errorMessage ||
                          'OAuth token expired or endpoint unreachable.'}
                      </p>
                      <button
                        onClick={async () => {
                          try {
                            await reconnectAccount(acc.localId);
                            toast.success(`Reconnected ${acc.displayEmail}`);
                          } catch (err: unknown) {
                            toast.error(err instanceof Error ? err.message : 'Reconnect failed.');
                          }
                        }}
                        className="px-2.5 py-1 bg-[#B91C1C] hover:bg-[#991B1B] text-white rounded-md text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        Reconnect token
                      </button>
                    </div>
                  )}

                  {/* Warning Message */}
                  {isItemWarning && (
                    <div className="mt-2 p-2 bg-[#FFFBEB] dark:bg-[#261D12] rounded-lg border border-[#FDE68A] dark:border-[#4D3816] text-[12px] text-[#B7791F] dark:text-[#FBBF24] space-y-1">
                      <p>
                        {sync.errorMessage ||
                          'Rate limit ceiling approached. Backing off automatically.'}
                      </p>
                      <button
                        onClick={() => {
                          void syncAccount(acc.localId).catch((err: unknown) => {
                            toast.error(err instanceof Error ? err.message : 'Retry sync failed');
                          });
                        }}
                        className="text-[12px] font-medium underline cursor-pointer"
                      >
                        Retry sync
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer Cadence Note */}
          <div className="p-3 bg-[#F5F6FA] dark:bg-[#0B101B] border-t border-[#DCE0EC] dark:border-[#222C42] text-[#5A606D] dark:text-[#9DA7BB] text-[12px] flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Cadence: every 5 min</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
