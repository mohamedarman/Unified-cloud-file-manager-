import React, { useState } from 'react';
import {
  Lock,
  Trash2,
  Terminal,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { Redactor } from '../../utils/redactor';
import { formatDate } from '../../utils/formatters';

export const SecurityAuditView: React.FC = () => {
  const { auditLogs, clearAuditLogs, accounts } = useFileManager();

  const [testInput, setTestInput] = useState(
    'Account sample.user@gmail.com initialized session with token ya29.a0AfH6SM92xKLa827419827361 and secret GOCSPX-sampleSecret99 at content://com.unifiedcloud.filemanager.documents/root/1/file_doc_01'
  );

  const [testAccountId, setTestAccountId] = useState(1);
  const [testFileId, setTestFileId] = useState('doc_spec_01');

  const scrubbedOutput = Redactor.scrub(testInput);
  const correlationTag = Redactor.fileRefTag(testAccountId, testFileId);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] text-[#16181D] dark:text-[#EEF0F4] transition-colors duration-150">
      <div className="max-w-[1440px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div>
            <h1 className="font-display text-[30px] leading-[1.12] font-semibold tracking-[-0.025em]">
              Security & redacted audit log
            </h1>
            <p className="text-[14px] text-[#4D5361] dark:text-[#A6AFBE] mt-1">
              Automatic scrubbing of OAuth tokens, emails, and URIs with FNV-1a correlation tags
            </p>
          </div>

          <button
            type="button"
            onClick={clearAuditLogs}
            className="h-9 flex items-center gap-2 px-4 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors duration-150 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />
            <span>Clear logs</span>
          </button>
        </div>

        {/* Redactor Verification Panel */}
        <div className="p-5 bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />
              <h2 className="font-display font-medium text-[15px]">
                PII & token redactor sandbox
              </h2>
            </div>
            <span className="text-[12px] text-[#0E7C7B] dark:text-[#2DD4BF] font-medium">
              Zero secret leakage active
            </span>
          </div>

          <p className="text-[13px] text-[#4D5361] dark:text-[#A6AFBE] leading-relaxed">
            Edit the trace below containing sample OAuth access tokens (<code>ya29...</code>), secrets (<code>GOCSPX-...</code>), or emails to inspect the redacted log output.
          </p>

          <div className="space-y-3">
            <div>
              <label className="text-[12px] font-medium text-[#4D5361] dark:text-[#A6AFBE] block mb-1">
                Raw trace input
              </label>
              <textarea
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                rows={2}
                className="w-full bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg p-3 text-[12px] font-mono text-[#16181D] dark:text-[#EEF0F4] outline-none focus:border-[#1E4DD8]"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-[#4D5361] dark:text-[#A6AFBE] block mb-1">
                Redacted log output
              </label>
              <div className="bg-[#0B101B] text-[#2DD4BF] p-3 rounded-lg text-[12px] font-mono break-all border border-[#222C42]">
                {scrubbedOutput}
              </div>
            </div>

            <div className="pt-3 border-t border-[#DCE0EC] dark:border-[#222C42] grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
              <div>
                <span className="text-[#767D8C] dark:text-[#737D91] block mb-1">Account ID</span>
                <input
                  type="number"
                  value={testAccountId}
                  onChange={(e) => setTestAccountId(Number(e.target.value))}
                  className="w-full h-9 bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-3 text-[13px] font-mono tabular-nums"
                />
              </div>
              <div>
                <span className="text-[#767D8C] dark:text-[#737D91] block mb-1">Drive file ID</span>
                <input
                  type="text"
                  value={testFileId}
                  onChange={(e) => setTestFileId(e.target.value)}
                  className="w-full h-9 bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-3 text-[13px] font-mono"
                />
              </div>
              <div>
                <span className="text-[#767D8C] dark:text-[#737D91] block mb-1">12-char FNV-1a tag</span>
                <div className="h-9 flex items-center bg-[#F5F6FA] dark:bg-[#0B101B] text-[#16181D] dark:text-[#EEF0F4] px-3 rounded-lg font-mono font-medium border border-[#DCE0EC] dark:border-[#222C42]">
                  refTag#{correlationTag}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Audit Log Stream */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />
              <h2 className="font-display font-medium text-[15px]">
                Runtime audit events ({auditLogs.length})
              </h2>
            </div>
            <span className="text-[12px] text-[#767D8C] dark:text-[#737D91]">
              Keystore and token lifecycle trail
            </span>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-[#767D8C] dark:text-[#737D91] text-[13px]">
                No audit log entries recorded yet
              </div>
            ) : (
              <div className="divide-y divide-[#DCE0EC] dark:divide-[#222C42] max-h-96 overflow-y-auto">
                {auditLogs.map((log) => {
                  const account = accounts.find((a) => a.localId === log.accountId);
                  return (
                    <div
                      key={log.id}
                      className="p-4 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] transition-colors duration-150 flex items-start justify-between gap-4 text-[13px]"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[12px] font-medium font-mono ${
                              log.severity === 'ERROR'
                                ? 'text-[#C83232] dark:text-[#F87171]'
                                : log.severity === 'WARN'
                                ? 'text-[#B7791F] dark:text-[#E2A83B]'
                                : 'text-[#1E4DD8] dark:text-[#5B8DEF]'
                            }`}
                          >
                            {log.severity}
                          </span>

                          <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] font-mono text-[12px]">
                            {log.action}
                          </span>

                          {account && (
                            <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE]">
                              {account.badgeLabel}
                            </span>
                          )}

                          <span className="font-mono text-[12px] text-[#767D8C] dark:text-[#737D91]">
                            #{log.correlationTag}
                          </span>
                        </div>

                        <p className="text-[#4D5361] dark:text-[#A6AFBE] font-mono text-[12px] break-all">
                          {log.redactedMessage}
                        </p>
                      </div>

                      <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] font-mono tabular-nums whitespace-nowrap shrink-0">
                        {formatDate(log.timestamp)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
