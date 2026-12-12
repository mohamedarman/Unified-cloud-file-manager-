import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  RotateCw,
  Trash2,
  HelpCircle,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { AccountBadge } from '../FileBrowser/AccountBadge';
import { formatDate } from '../../utils/formatters';

export const PendingOperationsView: React.FC = () => {
  const {
    pendingOperations,
    reconcileOperation,
    retryOperation,
    clearCompletedOperations,
  } = useFileManager();

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] text-[#16181D] dark:text-[#EEF0F4] transition-colors duration-150">
      <div className="max-w-[1440px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div>
            <h1 className="font-display text-[30px] leading-[1.12] font-semibold tracking-[-0.025em]">
              Sync operation queue
            </h1>
            <p className="text-[14px] text-[#4D5361] dark:text-[#A6AFBE] mt-1">
              Durable offline write queue with automatic reconciliation against Google Drive
            </p>
          </div>

          <button
            type="button"
            onClick={clearCompletedOperations}
            className="h-9 flex items-center gap-2 px-4 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors duration-150 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />
            <span>Clear completed</span>
          </button>
        </div>

        {/* Reconciliation Safeguard Notice */}
        <div className="p-4 rounded-xl bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] text-[13px] space-y-1.5">
          <div className="flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4]">
            <HelpCircle className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />
            <span>Safe mid-flight recovery</span>
          </div>
          <p className="text-[#4D5361] dark:text-[#A6AFBE] leading-relaxed">
            If a write loses connectivity before acknowledgement, it is marked for reconciliation and verified against Google Drive before retrying so duplicate folders or files are never created.
          </p>
        </div>

        {/* Operations Table */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden">
          {pendingOperations.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 stroke-[1.5] text-[#0E7C7B] dark:text-[#2DD4BF] mx-auto" />
              <p className="font-display font-medium text-[#16181D] dark:text-[#EEF0F4] text-[15px]">
                All operations settled
              </p>
              <p className="text-[13px] text-[#767D8C] dark:text-[#737D91]">
                No write operations are waiting in the offline queue
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#ECEFF6]/65 dark:bg-[#0B101B]/60 border-b border-[#DCE0EC] dark:border-[#222C42] text-[12px] font-medium text-[#4D5361] dark:text-[#A6AFBE]">
                    <th className="px-4 py-3 font-medium">Op ID</th>
                    <th className="px-4 py-3 font-medium">Account</th>
                    <th className="px-4 py-3 font-medium">Operation</th>
                    <th className="px-4 py-3 font-medium">Target</th>
                    <th className="px-4 py-3 font-medium">State</th>
                    <th className="px-4 py-3 font-medium">Verification</th>
                    <th className="px-4 py-3 font-medium">Attempts</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE0EC] dark:divide-[#222C42]">
                  {pendingOperations.map((op) => (
                    <tr
                      key={op.id}
                      className="hover:bg-[#F5F6FA] dark:hover:bg-[#192236] transition-colors duration-150"
                    >
                      <td className="px-4 py-3 font-mono tabular-nums text-[12px] text-[#767D8C] dark:text-[#737D91]">
                        #{op.id}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <AccountBadge accountId={op.accountId} />
                      </td>

                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] text-[#16181D] dark:text-[#EEF0F4] text-[12px] font-mono">
                          {op.operation}
                        </span>
                      </td>

                      <td className="px-4 py-3 max-w-xs truncate" title={op.fileName || op.fileId || ''}>
                        <span className="font-medium text-[#16181D] dark:text-[#EEF0F4]">
                          {op.fileName || op.fileId || '—'}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap text-[12px] font-medium">
                        <span
                          className={
                            op.state === 'COMPLETED'
                              ? 'text-[#0E7C7B] dark:text-[#2DD4BF]'
                              : op.state === 'RUNNING'
                              ? 'text-[#1E4DD8] dark:text-[#5B8DEF]'
                              : op.state === 'FAILED'
                              ? 'text-[#C83232] dark:text-[#F87171]'
                              : 'text-[#B7791F] dark:text-[#E2A83B]'
                          }
                        >
                          {op.state}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap text-[12px]">
                        {op.outcomeUncertain ? (
                          <span className="text-[#B7791F] dark:text-[#E2A83B] font-medium inline-flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 stroke-[1.5]" />
                            Reconcile needed
                          </span>
                        ) : (
                          <span className="text-[#767D8C] dark:text-[#737D91]">Settled</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-[#4D5361] dark:text-[#A6AFBE] font-mono tabular-nums">
                        {op.attemptCount}
                      </td>

                      <td className="px-4 py-3 text-[#767D8C] dark:text-[#737D91] whitespace-nowrap text-[12px] font-mono tabular-nums">
                        {formatDate(op.createdAt)}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {op.outcomeUncertain && (
                            <button
                              type="button"
                              onClick={() => reconcileOperation(op.id)}
                              className="h-7 px-2.5 bg-[#B7791F] hover:bg-[#9C6518] text-white rounded-md text-[12px] font-medium transition-colors duration-150 cursor-pointer"
                            >
                              Reconcile
                            </button>
                          )}

                          {op.state === 'FAILED' && (
                            <button
                              type="button"
                              onClick={() => retryOperation(op.id)}
                              className="w-7 h-7 flex items-center justify-center text-[#767D8C] dark:text-[#737D91] hover:text-[#1E4DD8] dark:hover:text-[#5B8DEF] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] rounded-md transition-colors duration-150 cursor-pointer"
                              title="Retry operation"
                            >
                              <RotateCw className="w-3.5 h-3.5 stroke-[1.5]" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
