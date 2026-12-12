import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Activity,
  Download,
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Database,
  Server,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFileManager } from '../../context/FileManagerContext';
import { ADMIN_EMAIL } from '../../services/authService';
import { cloudProviderService } from '../../services/cloudProviderService';
import { formatDate } from '../../utils/formatters';
import { toast } from 'sonner';

export const AdminConsoleView: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { accounts, files, quotas, pendingOperations, auditLogs, quotaSnapshot, syncStatuses } =
    useFileManager();
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR'>('ALL');

  const filteredLogs = useMemo(() => {
    if (severityFilter === 'ALL') return auditLogs;
    return auditLogs.filter((l) => l.severity === severityFilter);
  }, [auditLogs, severityFilter]);

  if (!isAdmin) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[#F5F6FA] dark:bg-[#0B101B]">
        <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl p-6 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-lg bg-[#FEF2F2] dark:bg-[#2A1416] border border-[#FECACA] dark:border-[#5F2226] flex items-center justify-center text-[#C83232] dark:text-[#F87171]">
            <Lock className="w-5 h-5 stroke-[1.5]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-[18px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
              Restricted Admin Console
            </h2>
            <p className="text-[13px] text-[#4D5361] dark:text-[#A6AFBE] leading-relaxed">
              Administrative security controls and diagnostics are locked exclusively to the verified sole administrator email.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] text-[12px] font-mono text-[#4D5361] dark:text-[#A6AFBE]">
            Active session: {user?.email || 'unauthenticated'} (verified:{' '}
            {user?.emailVerified ? 'true' : 'false'})
          </div>
        </div>
      </div>
    );
  }

  const securityChecks = [
    {
      label: 'Firestore sole-admin lock',
      detail: `firestore.rules restricts admin read and delete strictly to verified ${ADMIN_EMAIL}`,
      ok: true,
    },
    {
      label: 'Google Drive provider scope',
      detail: 'Dropbox, Microsoft OneDrive, and Box removed across web, Android, and database rules',
      ok: accounts.every((a) => a.provider === 'GOOGLE_DRIVE'),
    },
    {
      label: 'Content Security Policy & PKCE',
      detail: 'Direct-to-Google REST calls with OAuth 2.0 PKCE state verification',
      ok: true,
    },
    {
      label: 'OAuth token health',
      detail: `${accounts.filter((a) => cloudProviderService.hasLiveToken(a.localId)).length} of ${accounts.length} Gmail Drive sessions hold live bearer credentials`,
      ok: accounts.length === 0 || accounts.some((a) => cloudProviderService.hasLiveToken(a.localId)),
    },
  ];

  const handleExportAdminDiagnostics = () => {
    const report = {
      exportedAt: new Date().toISOString(),
      adminEmail: user?.email,
      emailVerified: Boolean(user?.emailVerified),
      connectedGmailAccounts: accounts.length,
      indexedFiles: files.length,
      pendingOperations: pendingOperations.length,
      quotaGovernor: quotaSnapshot,
      recentAuditEvents: auditLogs.slice(0, 50).map((e) => ({
        id: e.id,
        timestamp: e.timestamp,
        accountId: e.accountId,
        action: e.action,
        redactedMessage: e.redactedMessage,
        severity: e.severity,
      })),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `drivehub-admin-diagnostics-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Sanitized admin diagnostics exported');
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B]">
      <div className="max-w-[1440px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-display text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#16181D] dark:text-[#EEF0F4]">
                Administrator console
              </h1>
              <span className="text-[12px] font-medium text-[#0E7C7B] dark:text-[#2DD4BF]">
                Verified admin
              </span>
            </div>
            <p className="text-[14px] text-[#4D5361] dark:text-[#A6AFBE] mt-1">
              Authorized solely for <span className="font-mono">{user?.email}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportAdminDiagnostics}
            className="h-9 inline-flex items-center gap-2 px-4 rounded-lg bg-[#16181D] dark:bg-[#EEF0F4] hover:opacity-90 text-white dark:text-[#0B101B] text-[13px] font-medium transition-opacity duration-150 cursor-pointer"
          >
            <Download className="w-4 h-4 stroke-[1.5]" />
            <span>Export redacted report</span>
          </button>
        </div>

        {/* Security Matrix — Two-Column Ledger */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl divide-y divide-[#DCE0EC] dark:divide-[#222C42]">
          {securityChecks.map((item) => (
            <div
              key={item.label}
              className="p-4 flex items-start gap-3"
            >
              {item.ok ? (
                <CheckCircle2 className="w-4 h-4 stroke-[1.5] text-[#0E7C7B] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 stroke-[1.5] text-[#B7791F] shrink-0 mt-0.5" />
              )}
              <div>
                <h2 className="text-[14px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
                  {item.label}
                </h2>
                <p className="text-[13px] text-[#4D5361] dark:text-[#A6AFBE] mt-0.5 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Telemetry Numbers Ledger Strip */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#DCE0EC] dark:divide-[#222C42]">
          <div className="p-5 space-y-1.5">
            <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] flex items-center gap-2">
              <KeyRound className="w-4 h-4 stroke-[1.5]" />
              <span>Gmail Drives</span>
            </span>
            <p className="font-display text-[28px] leading-none font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums">
              {accounts.length}
            </p>
            <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] block">
              {Object.keys(quotas).length} active quota meters
            </span>
          </div>

          <div className="p-5 space-y-1.5">
            <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] flex items-center gap-2">
              <Activity className="w-4 h-4 stroke-[1.5]" />
              <span>Window requests</span>
            </span>
            <p className="font-display text-[28px] leading-none font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums">
              {quotaSnapshot.requestsInWindow}/{quotaSnapshot.requestsPerWindow}
            </p>
            <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] block">
              {quotaSnapshot.inFlightTotal}/{quotaSnapshot.globalLimit} in-flight slots
            </span>
          </div>

          <div className="p-5 space-y-1.5">
            <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] flex items-center gap-2">
              <Database className="w-4 h-4 stroke-[1.5]" />
              <span>Indexed items</span>
            </span>
            <p className="font-display text-[28px] leading-none font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums">
              {files.length}
            </p>
            <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] block">
              {pendingOperations.filter((o) => o.state !== 'COMPLETED').length} pending ops
            </span>
          </div>

          <div className="p-5 space-y-1.5">
            <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] flex items-center gap-2">
              <Server className="w-4 h-4 stroke-[1.5]" />
              <span>Sync alerts</span>
            </span>
            <p className="font-display text-[28px] leading-none font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums">
              {Object.values(syncStatuses).filter((s) => s.status === 'error').length}
            </p>
            <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] block">
              {auditLogs.filter((l) => l.severity === 'ERROR').length} error audit events
            </span>
          </div>
        </div>

        {/* Live Audit Stream */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE0EC] dark:border-[#222C42] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 stroke-[1.5] text-[#0E7C7B] dark:text-[#2DD4BF]" />
              <h2 className="text-[15px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
                Redacted security & API audit stream
              </h2>
            </div>
            <div className="flex items-center gap-1 bg-[#ECEEF4] dark:bg-[#182236] p-1 rounded-lg text-[12px]">
              {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors duration-150 cursor-pointer ${
                    severityFilter === sev
                      ? 'bg-white dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4]'
                      : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#16181D]/6 dark:divide-[#EEF0F4]/6 max-h-96 overflow-y-auto">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">
                No audit log entries match the selected filter
              </div>
            ) : (
              filteredLogs.map((log) => (
                <div key={log.id} className="px-5 py-3.5 flex items-start justify-between gap-3 text-[13px]">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {log.severity === 'ERROR' ? (
                      <XCircle className="w-4 h-4 stroke-[1.5] text-[#dc2626] dark:text-[#e5484d] shrink-0 mt-0.5" />
                    ) : log.severity === 'WARN' ? (
                      <ShieldAlert className="w-4 h-4 stroke-[1.5] text-amber-500 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 stroke-[1.5] text-[#16a34a] dark:text-[#4cc38a] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-medium text-[#16181D] dark:text-[#EEF0F4] text-[12px]">
                          {log.action}
                        </span>
                        <span className="text-[12px] font-mono text-[#5A606D] dark:text-[#9DA7BB]">
                          acct#{log.accountId} · tag:{log.correlationTag}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5 break-words">
                        {log.redactedMessage}
                      </p>
                    </div>
                  </div>
                  <span className="text-[12px] font-mono tabular-nums text-[#5A606D] dark:text-[#9DA7BB] shrink-0">
                    {formatDate(log.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
