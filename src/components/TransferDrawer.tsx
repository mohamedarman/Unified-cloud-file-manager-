import React, { useState, useMemo } from 'react';
import {
  Upload,
  Download,
  X,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Activity,
  Layers,
  FileCheck,
} from 'lucide-react';
import { useFileManager } from '../context/FileManagerContext';
import { humanReadableBytes } from '../utils/formatters';
import { TransferItem, TransferStatus } from '../types';

export const TransferDrawer: React.FC = () => {
  const {
    transfers,
    cancelTransfer,
    clearCompletedTransfers,
    retryTransfer,
    pauseResumeTransfer,
    accounts,
  } = useFileManager();

  const [isMinimized, setIsMinimized] = useState(false);
  const [filterTab, setFilterTab] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');

  if (transfers.length === 0) return null;

  // Compute aggregate statistics
  const activeTransfers = transfers.filter(
    (t) => t.status.status === 'Running' || t.status.status === 'Queued' || t.status.status === 'Paused'
  );
  const completedTransfers = transfers.filter((t) => t.status.status === 'Completed');
  const failedOrCancelledTransfers = transfers.filter(
    (t) => t.status.status === 'Failed' || t.status.status === 'Cancelled'
  );

  const totalBytesAll = transfers.reduce((sum, t) => sum + (t.totalBytes || 0), 0);
  const transferredBytesAll = transfers.reduce((sum, t) => sum + t.bytesTransferred, 0);
  const overallProgress = totalBytesAll > 0 ? Math.round((transferredBytesAll / totalBytesAll) * 100) : 0;

  const aggregateSpeed = activeTransfers.reduce((sum, t) => {
    if (t.status.status === 'Running') {
      return sum + (t.status.speedBytesPerSec || 0);
    }
    return sum;
  }, 0);

  // Filter transfers for display
  const displayedTransfers = transfers.filter((t) => {
    if (filterTab === 'ACTIVE') {
      return t.status.status === 'Running' || t.status.status === 'Queued' || t.status.status === 'Paused';
    }
    if (filterTab === 'COMPLETED') {
      return t.status.status === 'Completed' || t.status.status === 'Failed' || t.status.status === 'Cancelled';
    }
    return true;
  });

  const getAccountLabel = (accountId: number) => {
    const acc = accounts.find((a) => a.localId === accountId);
    return acc ? acc.badgeLabel : 'Cloud Drive';
  };

  const calculateEta = (transfer: TransferItem): string | null => {
    if (transfer.status.status !== 'Running' || !transfer.totalBytes) return null;
    const remainingBytes = Math.max(0, transfer.totalBytes - transfer.bytesTransferred);
    const speed = transfer.status.speedBytesPerSec;
    if (!speed || speed <= 0) return null;
    const seconds = Math.ceil(remainingBytes / speed);
    if (seconds < 60) return `${seconds}s left`;
    const minutes = Math.ceil(seconds / 60);
    return `${minutes}m left`;
  };

  // Minimized Compact Pill Mode
  if (isMinimized) {
    return (
      <div
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-4 right-4 z-40 bg-[#0B101B] text-[#EEF0F4] border border-[#222C42] rounded-xl p-2.5 px-3.5 shadow-[0_8px_24px_rgba(6,10,20,0.35)] flex items-center gap-3 cursor-pointer hover:border-[#344363] transition-colors duration-150 group select-none"
      >
        <div className="relative flex items-center justify-center">
          {activeTransfers.length > 0 ? (
            <Activity className="w-4 h-4 stroke-[1.5] text-[#5B8DEF]" />
          ) : (
            <CheckCircle2 className="w-4 h-4 stroke-[1.5] text-[#2DD4BF]" />
          )}
        </div>

        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 text-[12px] font-medium">
            <span>
              {activeTransfers.length > 0
                ? `${activeTransfers.length} active transfer${activeTransfers.length > 1 ? 's' : ''}`
                : 'Transfers complete'}
            </span>
            {activeTransfers.length > 0 && (
              <span className="text-[12px] font-mono tabular-nums text-[#5B8DEF] font-medium">
                {overallProgress}%
              </span>
            )}
          </div>
          {activeTransfers.length > 0 && (
            <span className="text-[12px] text-[#9DA7BB] font-mono tabular-nums">
              {humanReadableBytes(aggregateSpeed)}/s
            </span>
          )}
        </div>

        <button
          className="text-[#9DA7BB] group-hover:text-[#EEF0F4] p-1 rounded-md hover:bg-[#182236] transition-colors cursor-pointer"
          title="Expand transfers"
        >
          <ChevronUp className="w-4 h-4 stroke-[1.5]" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 w-96 max-w-[calc(100vw-2rem)] bg-[#FFFFFF] dark:bg-[#121928] rounded-xl shadow-[0_18px_40px_rgba(11,16,27,0.22)] dark:shadow-[0_18px_40px_rgba(6,10,20,0.55)] border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden text-[12px] flex flex-col">
      {/* Header */}
      <div className="bg-[#0B101B] text-[#EEF0F4] p-3.5 flex flex-col gap-2.5 select-none">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#121928] border border-[#222C42] flex items-center justify-center">
              {activeTransfers.length > 0 ? (
                <Activity className="w-4 h-4 stroke-[1.5] text-[#5B8DEF]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 stroke-[1.5] text-[#2DD4BF]" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display font-semibold text-[13px]">Transfers</span>
                <span className="text-[12px] font-mono tabular-nums px-1.5 py-0.2 rounded-full bg-[#182236] text-[#CBD3E2] border border-[#222C42]">
                  {transfers.length}
                </span>
              </div>
              <p className="text-[12px] text-[#9DA7BB] font-mono tabular-nums">
                {activeTransfers.length > 0
                  ? `${activeTransfers.length} active at ${humanReadableBytes(aggregateSpeed)}/s`
                  : 'Idle'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {completedTransfers.length > 0 && (
              <button
                onClick={clearCompletedTransfers}
                className="text-[#9DA7BB] hover:text-[#EEF0F4] p-1.5 rounded-md hover:bg-[#182236] transition-colors text-[12px] flex items-center gap-1 cursor-pointer"
                title="Clear finished tasks"
              >
                <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}

            <button
              onClick={() => setIsMinimized(true)}
              className="text-[#9DA7BB] hover:text-[#EEF0F4] p-1.5 rounded-md hover:bg-[#182236] transition-colors cursor-pointer"
              title="Minimize drawer"
            >
              <ChevronDown className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* Global Aggregate Progress Bar */}
        {activeTransfers.length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="flex justify-between items-center text-[12px] text-[#CBD3E2] font-mono tabular-nums">
              <span>Overall progress</span>
              <span>{overallProgress}%</span>
            </div>
            <div className="w-full bg-[#182236] rounded-full h-1.5 overflow-hidden">
              <div
                className="h-full bg-[#5B8DEF] transition-[width] duration-300 rounded-full"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Sub-Header Tabs */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#F5F6FA] dark:bg-[#0B101B] border-b border-[#DCE0EC] dark:border-[#222C42] text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] select-none">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setFilterTab('ALL')}
            className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
              filterTab === 'ALL'
                ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                : 'hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
            }`}
          >
            All ({transfers.length})
          </button>
          <button
            onClick={() => setFilterTab('ACTIVE')}
            className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
              filterTab === 'ACTIVE'
                ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                : 'hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
            }`}
          >
            Active ({activeTransfers.length})
          </button>
          <button
            onClick={() => setFilterTab('COMPLETED')}
            className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
              filterTab === 'COMPLETED'
                ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                : 'hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
            }`}
          >
            Done ({completedTransfers.length + failedOrCancelledTransfers.length})
          </button>
        </div>

        <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] font-mono tabular-nums">
          {humanReadableBytes(transferredBytesAll)} / {humanReadableBytes(totalBytesAll)}
        </span>
      </div>

      {/* 3. Granular File Transfers List */}
      <div className="max-h-80 overflow-y-auto p-2.5 space-y-2">
        {displayedTransfers.length === 0 ? (
          <div className="py-8 text-center text-[#5A606D] dark:text-[#9DA7BB] space-y-1.5">
            <FileCheck className="w-6 h-6 stroke-[1.5] mx-auto text-[#8E95A2] dark:text-[#7D879C]" />
            <p className="text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
              No transfers in view
            </p>
          </div>
        ) : (
          displayedTransfers.map((transfer) => {
            const isUpload = transfer.direction === 'UPLOAD';
            const status = transfer.status;
            const progress =
              status.status === 'Running'
                ? status.progress
                : status.status === 'Completed'
                ? 100
                : status.status === 'Paused'
                ? transfer.totalBytes
                  ? Math.round((transfer.bytesTransferred / transfer.totalBytes) * 100)
                  : 50
                : 0;

            const eta = calculateEta(transfer);
            const accountLabel = getAccountLabel(transfer.ref.accountId);

            return (
              <div
                key={transfer.id}
                className="p-3 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] space-y-2"
              >
                {/* File Title & Direction Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 mt-0.5 bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] text-[#5A606D] dark:text-[#9DA7BB]"
                      title={isUpload ? 'Upload' : 'Download'}
                    >
                      {isUpload ? <Upload className="w-3.5 h-3.5 stroke-[1.5]" /> : <Download className="w-3.5 h-3.5 stroke-[1.5]" />}
                    </div>

                    <div className="min-w-0">
                      <p
                        className="font-medium text-[#16181D] dark:text-[#EEF0F4] truncate leading-tight text-[13px]"
                        title={transfer.fileName}
                      >
                        {transfer.fileName}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                        <span className="font-mono">{accountLabel}</span>
                        <span>{isUpload ? 'Upload' : 'Download'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Per-Item Action Controls */}
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Pause / Resume button */}
                    {(status.status === 'Running' || status.status === 'Paused') && (
                      <button
                        onClick={() => pauseResumeTransfer(transfer.id)}
                        className="p-1 rounded-md text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] transition-colors cursor-pointer"
                        title={status.status === 'Running' ? 'Pause transfer' : 'Resume transfer'}
                      >
                        {status.status === 'Running' ? (
                          <Pause className="w-3.5 h-3.5 stroke-[1.5]" />
                        ) : (
                          <Play className="w-3.5 h-3.5 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />
                        )}
                      </button>
                    )}

                    {/* Retry button for Failed / Cancelled */}
                    {(status.status === 'Failed' || status.status === 'Cancelled') && (
                      <button
                        onClick={() => retryTransfer(transfer.id)}
                        className="p-1 rounded-md text-[#1E4DD8] dark:text-[#5B8DEF] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] transition-colors cursor-pointer"
                        title="Retry transfer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 stroke-[1.5]" />
                      </button>
                    )}

                    {/* Cancel button */}
                    {(status.status === 'Running' || status.status === 'Queued' || status.status === 'Paused') && (
                      <button
                        onClick={() => cancelTransfer(transfer.id)}
                        className="p-1 rounded-md text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1416] transition-colors cursor-pointer"
                        title="Cancel transfer"
                      >
                        <X className="w-3.5 h-3.5 stroke-[1.5]" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Granular Visual Progress Bar */}
                <div className="space-y-1.5">
                  <div className="w-full bg-[#ECEEF4] dark:bg-[#182236] rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        status.status === 'Completed'
                          ? 'bg-[#0E7C7B] dark:bg-[#2DD4BF]'
                          : status.status === 'Cancelled'
                          ? 'bg-[#8E95A2]'
                          : status.status === 'Failed'
                          ? 'bg-[#B91C1C]'
                          : status.status === 'Paused'
                          ? 'bg-[#B7791F]'
                          : 'bg-[#1E4DD8] dark:bg-[#5B8DEF]'
                      }`}
                      style={{ width: `${Math.max(4, progress)}%` }}
                    />
                  </div>

                  {/* Granular Progress Metrics & Speed Telemetry */}
                  <div className="flex items-center justify-between text-[12px] text-[#5A606D] dark:text-[#9DA7BB] font-mono tabular-nums">
                    <div className="flex items-center gap-2">
                      <span>
                        {humanReadableBytes(transfer.bytesTransferred)} /{' '}
                        {transfer.totalBytes ? humanReadableBytes(transfer.totalBytes) : 'Unknown'}
                      </span>
                      {status.status === 'Running' && status.speedBytesPerSec > 0 && (
                        <span className="text-[#1E4DD8] dark:text-[#5B8DEF] font-medium">
                          {humanReadableBytes(status.speedBytesPerSec)}/s
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {eta && <span>{eta}</span>}
                      <span
                        className={`font-medium ${
                          status.status === 'Completed'
                            ? 'text-[#0E7C7B] dark:text-[#2DD4BF]'
                            : status.status === 'Running'
                            ? 'text-[#1E4DD8] dark:text-[#5B8DEF]'
                            : status.status === 'Paused'
                            ? 'text-[#B7791F] dark:text-[#FBBF24]'
                            : status.status === 'Failed'
                            ? 'text-[#B91C1C] dark:text-[#F87171]'
                            : 'text-[#5A606D] dark:text-[#9DA7BB]'
                        }`}
                      >
                        {status.status === 'Running' ? `${progress}%` : status.status}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Error message detail if failed */}
                {status.status === 'Failed' && status.error && (
                  <p className="text-[12px] text-[#dc2626] dark:text-[#fca5a5] bg-[#fef2f2] dark:bg-[#2a1416] p-2 rounded-md border border-[#fecaca] dark:border-[#5f2226]">
                    {status.error}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
