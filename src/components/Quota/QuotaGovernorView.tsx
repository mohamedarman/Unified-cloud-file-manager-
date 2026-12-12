import React from 'react';
import {
  HardDrive,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { humanReadableBytes } from '../../utils/formatters';

export const QuotaGovernorView: React.FC = () => {
  const { accounts, quotas } = useFileManager();

  const totalLimitBytes = accounts.reduce(
    (accSum, account) => accSum + (quotas[account.localId]?.limitBytes || 0),
    0
  );
  const totalUsedBytes = accounts.reduce(
    (accSum, account) => accSum + (quotas[account.localId]?.usedBytes || 0),
    0
  );
  const totalFreeBytes = Math.max(0, totalLimitBytes - totalUsedBytes);
  const aggregateUsedPercent =
    totalLimitBytes > 0 ? Math.round((totalUsedBytes / totalLimitBytes) * 100) : 0;

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] pb-28 text-[#16181D] dark:text-[#EEF0F4] transition-colors duration-150">
      <div className="max-w-[1440px] mx-auto space-y-6">
        {/* Header */}
        <div className="pb-5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <h1 className="font-display text-[30px] leading-[1.12] font-semibold tracking-[-0.025em]">
            Google Drive storage
          </h1>
          <p className="text-[14px] text-[#4D5361] dark:text-[#A6AFBE] mt-1">
            Independent storage meters across each linked Gmail Drive account
          </p>
        </div>

        {/* Summary Ledger */}
        <div className="p-5 bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] text-[#1E4DD8] dark:text-[#5B8DEF] flex items-center justify-center">
                <HardDrive className="w-4 h-4 stroke-[1.5]" />
              </div>
              <div>
                <h2 className="font-display font-medium text-[15px]">Reported capacity across linked Drives</h2>
                <p className="text-[13px] text-[#4D5361] dark:text-[#A6AFBE]">
                  {accounts.length} Gmail {accounts.length === 1 ? 'account' : 'accounts'} connected
                </p>
              </div>
            </div>
            <span className="text-[14px] font-mono font-semibold tabular-nums text-[#1E4DD8] dark:text-[#5B8DEF]">
              {aggregateUsedPercent}% used
            </span>
          </div>

          <div className="space-y-2">
            <div className="w-full bg-[#ECEFF6] dark:bg-[#222C42] rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full bg-[#1E4DD8] dark:bg-[#5B8DEF] rounded-full transition-[width] duration-300"
                style={{ width: `${Math.min(100, aggregateUsedPercent)}%` }}
              />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-[12px] text-[#4D5361] dark:text-[#A6AFBE] font-mono tabular-nums pt-1">
              <span>
                Used: <strong className="font-semibold text-[#16181D] dark:text-[#EEF0F4]">{humanReadableBytes(totalUsedBytes)}</strong>
              </span>
              <span>
                Free: <strong className="font-semibold text-[#16181D] dark:text-[#EEF0F4]">{humanReadableBytes(totalFreeBytes)}</strong>
              </span>
              <span>
                Reported total: <strong className="font-semibold text-[#16181D] dark:text-[#EEF0F4]">{humanReadableBytes(totalLimitBytes)}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Per-Account Breakdown */}
        <div className="space-y-3">
          <h2 className="font-display text-[15px] font-medium text-[#4D5361] dark:text-[#A6AFBE]">
            Storage by Gmail account
          </h2>

          <div className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl divide-y divide-[#DCE0EC] dark:divide-[#222C42] overflow-hidden">
            {accounts.map((acc) => {
              const quota = quotas[acc.localId];
              if (!quota) return null;

              const usedBytes = quota.usedBytes || 0;
              const limitBytes = quota.limitBytes || 0;
              const freeBytes = Math.max(0, limitBytes - usedBytes);
              const usedPercent = limitBytes > 0 ? Math.round((usedBytes / limitBytes) * 100) : 0;

              const isWarning = usedPercent >= 80;
              const isDanger = usedPercent >= 95;

              return (
                <div
                  key={acc.localId}
                  style={{ borderLeftColor: acc.color }}
                  className="p-5 border-l-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 lg:w-1/3">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-medium text-[#16181D] dark:text-[#EEF0F4] text-[15px] truncate">
                        {acc.displayName}
                      </span>
                      <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] shrink-0">
                        {acc.badgeLabel}
                      </span>
                    </div>
                    <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] truncate block mt-0.5">
                      {acc.displayEmail}
                    </span>
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <div className="flex justify-between text-[13px] font-mono tabular-nums">
                      <span className="font-medium text-[#16181D] dark:text-[#EEF0F4]">
                        {humanReadableBytes(usedBytes)} used ({usedPercent}%)
                      </span>
                      <span className="text-[#767D8C] dark:text-[#737D91]">
                        {humanReadableBytes(freeBytes)} free of {humanReadableBytes(limitBytes)}
                      </span>
                    </div>

                    <div className="w-full bg-[#ECEFF6] dark:bg-[#222C42] rounded-full h-2 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${Math.min(100, usedPercent)}%`,
                          backgroundColor: isDanger
                            ? '#C83232'
                            : isWarning
                            ? '#B7791F'
                            : acc.color,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between lg:justify-end gap-4 text-[12px] shrink-0">
                    {isDanger && (
                      <span className="text-[#C83232] dark:text-[#F87171] font-medium flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 stroke-[1.5]" />
                        Near limit
                      </span>
                    )}
                    {quota.manageUrl && (
                      <a
                        href={quota.manageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#1E4DD8] dark:text-[#5B8DEF] font-medium flex items-center gap-1 hover:underline"
                      >
                        <span>Manage quota</span>
                        <ExternalLink className="w-3.5 h-3.5 stroke-[1.5]" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
