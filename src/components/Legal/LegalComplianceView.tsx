import React, { useState } from 'react';
import {
  ShieldCheck,
  FileText,
  Lock,
  Scale,
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Printer,
  ChevronRight,
  RefreshCw,
  Globe,
  Database,
} from 'lucide-react';
import { toast } from 'sonner';

type LegalTab = 'privacy' | 'terms' | 'providers';

export const LegalComplianceView: React.FC = () => {
  const getTabFromHash = (): LegalTab => {
    if (typeof window !== 'undefined') {
      const h = window.location.hash.toLowerCase();
      if (h.includes('terms')) return 'terms';
      if (h.includes('provider')) return 'providers';
      if (h.includes('privacy')) return 'privacy';
    }
    return 'privacy';
  };

  const [activeTab, setActiveTab] = useState<LegalTab>(getTabFromHash);

  React.useEffect(() => {
    const handleHash = () => {
      setActiveTab(getTabFromHash());
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const switchTab = (tab: LegalTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.location.hash = `#/${tab}`;
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportPolicy = () => {
    const text = `DRIVEHUB (UNIFIED GOOGLE DRIVE MANAGER) - PRIVACY POLICY & TERMS OF SERVICE\nArchitecture: Client-side direct-to-Google Drive OAuth 2.0 PKCE with Firebase Auth, per-user Firestore metadata sync, and sole administrator security governance (mohamedarman536@gmail.com).\nProject Repository: https://github.com/mohamedarman/Unified-cloud-file-manager`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'drivehub-privacy-and-terms.txt';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Legal document exported successfully.');
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="pb-6 border-b border-[#DCE0EC] dark:border-[#222C42] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-[#16181D] dark:text-[#EEF0F4]">
              Legal, privacy & compliance
            </h1>
            <p className="text-[14px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
              Privacy policy, terms of service, and Google API user data disclosures
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              aria-label="Print legal documentation"
              className="h-9 flex items-center gap-2 px-3.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors duration-150 cursor-pointer"
            >
              <Printer className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleExportPolicy}
              aria-label="Export legal disclosures text"
              className="h-9 flex items-center gap-2 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-white dark:text-[#0B101B] text-[13px] font-medium transition-colors duration-150 cursor-pointer"
            >
              <Download className="w-4 h-4 stroke-[1.75]" />
              <span>Export text</span>
            </button>
          </div>
        </div>

      {/* Tabs */}
      <div className="flex border-b border-[#DCE0EC] dark:border-[#222C42] gap-3">
        <button
          onClick={() => switchTab('privacy')}
          className={`pb-2.5 px-3 text-[13px] font-medium flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'privacy'
              ? 'border-[#1E4DD8] text-[#16181D] dark:text-[#EEF0F4] dark:border-[#5B8DEF]'
              : 'border-transparent text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
          }`}
        >
          <ShieldCheck className="w-4 h-4 stroke-[1.5]" />
          <span>Privacy policy</span>
        </button>

        <button
          onClick={() => switchTab('terms')}
          className={`pb-2.5 px-3 text-[13px] font-medium flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'terms'
              ? 'border-[#1E4DD8] text-[#16181D] dark:text-[#EEF0F4] dark:border-[#5B8DEF]'
              : 'border-transparent text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
          }`}
        >
          <FileText className="w-4 h-4 stroke-[1.5]" />
          <span>Terms of service</span>
        </button>

        <button
          onClick={() => switchTab('providers')}
          className={`pb-2.5 px-3 text-[13px] font-medium flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'providers'
              ? 'border-[#1E4DD8] text-[#16181D] dark:text-[#EEF0F4] dark:border-[#5B8DEF]'
              : 'border-transparent text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
          }`}
        >
          <Globe className="w-4 h-4 stroke-[1.5]" />
          <span>Google Drive & security</span>
        </button>
      </div>

      {/* Content Container */}
      <div className="max-w-4xl space-y-6">
        {/* Core Storage Invariant Banner */}
        <div className="p-4 rounded-xl bg-[#EFF4FF] dark:bg-[#121928] border border-[#BFDBFE] dark:border-[#222C42] space-y-1.5">
          <div className="flex items-center gap-2 font-medium text-sm text-[#16181D] dark:text-[#EEF0F4]">
            <AlertCircle className="w-4 h-4 stroke-[1.75] text-[#1E4DD8] dark:text-[#5B8DEF] shrink-0" />
            <span>Multi-Gmail architecture & per-account quotas</span>
          </div>
          <p className="text-[13px] leading-relaxed text-[#5A606D] dark:text-[#9DA7BB]">
            <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">DriveHub</strong> operates strictly as a client-side workspace for managing files across multiple connected <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">Google Drive</strong> accounts. It does not pool, resell, or expand storage capacity—each Gmail Drive quota remains metered independently by Google.
          </p>
        </div>

        {/* TAB 1: PRIVACY POLICY */}
        {activeTab === 'privacy' && (
          <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-6 space-y-6 text-[#5A606D] dark:text-[#9DA7BB] text-[13px] leading-relaxed">
            <div>
              <span className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] block mb-1">
                Data minimization & transparency
              </span>
              <h3 className="font-display text-lg font-semibold text-[#16181D] dark:text-[#EEF0F4]">
                Privacy Policy
              </h3>
              <p className="text-[#8E95A2] dark:text-[#7D879C] text-[12px] mt-0.5 font-mono tabular-nums">
                Effective October 8, 2026 (v1.2)
              </p>
            </div>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                1. Overview & data minimization
              </h4>
              <p>
                DriveHub is designed with strict client-side data minimization. Workspace sign-in uses Firebase Authentication and optional per-user Firestore account metadata sync, while Google Drive file contents and OAuth access tokens communicate directly between your device and Google APIs.
              </p>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                2. Data we process & store
              </h4>
              <p>
                When you use DriveHub, the following data is processed and stored strictly within your local browser session:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[#5A606D] dark:text-[#9DA7BB]">
                <li>
                  <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">OAuth credentials:</strong> Scoped OAuth access tokens acquired when linking each Gmail Drive account, used solely for direct Google Drive API requests.
                </li>
                <li>
                  <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">Directory metadata cache:</strong> File names, IDs, sizes, MIME types, and timestamps temporarily cached for fast cross-account search.
                </li>
                <li>
                  <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">User preferences:</strong> Theme appearance (light, dark, system), layout mode, and sort selection.
                </li>
              </ul>
              <p>
                We do not collect advertising identifiers, tracking pixels, or keystroke analytics.
              </p>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                3. Multi-account isolation
              </h4>
              <p>
                Strict boundaries keep linked Gmail accounts cleanly separated:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[#5A606D] dark:text-[#9DA7BB]">
                <li>
                  <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">Account-scoped partitioning:</strong> Every file identifier is bound to its originating local Gmail account ID so tokens are never mixed across accounts.
                </li>
                <li>
                  <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">Immediate removal on disconnect:</strong> Disconnecting a Gmail account purges its cached metadata, tokens, and session state from local storage.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                4. Google API Services User Data Policy compliance
              </h4>
              <p>
                DriveHub’s use and transfer of information received from Google APIs adheres to the{' '}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#1E4DD8] dark:text-[#5B8DEF] underline font-medium inline-flex items-center gap-1"
                >
                  <span>Google API Services User Data Policy</span>
                  <ExternalLink className="w-3 h-3 stroke-[1.5]" />
                </a>
                , including the Limited Use requirements.
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[#5A606D] dark:text-[#9DA7BB]">
                <li>We do not transfer your Google Drive data to third parties.</li>
                <li>We do not use your Google Drive data for advertising or marketing.</li>
                <li>We do not use your Google Drive data to train machine learning models.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                5. Your privacy rights (GDPR, CCPA)
              </h4>
              <ul className="list-disc pl-5 space-y-1 text-[#5A606D] dark:text-[#9DA7BB]">
                <li>
                  <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">Access:</strong> Inspect all cached account metadata in Connected Gmail Drives and Files.
                </li>
                <li>
                  <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">Erasure:</strong> Purge all local data anytime via Settings &rarr; Reset all local data.
                </li>
                <li>
                  <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">Revocation:</strong> Revoke app access anytime from your Google Account Security permissions page.
                </li>
              </ul>
            </section>

            <section className="space-y-2 border-t border-[#ECEEF4] dark:border-[#222C42] pt-4">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                6. Maintainer & security contact
              </h4>
              <p>
                For privacy inquiries or responsible disclosure reports, open an issue in the repository:
              </p>
              <div className="p-3 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] font-mono text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                Repository:{' '}
                <a
                  href="https://github.com/mohamedarman/Unified-cloud-file-manager"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#1E4DD8] dark:text-[#5B8DEF] underline"
                >
                  https://github.com/mohamedarman/Unified-cloud-file-manager
                </a>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: TERMS OF SERVICE */}
        {activeTab === 'terms' && (
          <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-6 space-y-6 text-[#5A606D] dark:text-[#9DA7BB] text-[13px] leading-relaxed">
            <div>
              <span className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] block mb-1">
                Software terms
              </span>
              <h3 className="font-display text-lg font-semibold text-[#16181D] dark:text-[#EEF0F4]">
                Terms of Service
              </h3>
              <p className="text-[#8E95A2] dark:text-[#7D879C] text-[12px] mt-0.5 font-mono tabular-nums">
                Effective October 8, 2026 (v1.2)
              </p>
            </div>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                1. Acceptance of terms
              </h4>
              <p>
                By accessing or using DriveHub, you agree to these Terms of Service and applicable Google Drive terms for each account you authorize.
              </p>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                2. Account ownership & authorized access
              </h4>
              <p>
                You warrant that you own or hold lawful authorization for every Google account linked to DriveHub, and remain subject to Google’s Acceptable Use policies.
              </p>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                3. Client interface & storage boundaries
              </h4>
              <p>
                DriveHub is a client-side orchestrator and does not provide, resell, lease, or expand storage space. Quotas, bandwidth limits, and retention remain governed by Google.
              </p>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                4. Prohibited uses
              </h4>
              <ul className="list-disc pl-5 space-y-1 text-[#5A606D] dark:text-[#9DA7BB]">
                <li>Transmitting or storing malicious code or unlawful material.</li>
                <li>Bypassing Google Drive rate limits, quotas, or OAuth controls.</li>
                <li>Accessing accounts or metadata without authorization.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                5. Disclaimer & limitation of liability
              </h4>
              <p className="text-[12px]">
                The application is provided on an "as is" and "as available" basis without warranties of any kind. Developers are not liable for indirect or incidental damages, loss of data, or third-party provider outages.
              </p>
            </section>

            <section className="space-y-2">
              <h4 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                6. Termination
              </h4>
              <p>
                You may discontinue use at any time by disconnecting linked Gmail accounts and resetting local data under Settings.
              </p>
            </section>
          </div>
        )}

        {/* TAB 3: GOOGLE DRIVE & SECURITY POLICY */}
        {activeTab === 'providers' && (
          <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-6 space-y-6 text-[#5A606D] dark:text-[#9DA7BB] text-[13px] leading-relaxed">
            <div>
              <span className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] block mb-1">
                Google APIs & governance
              </span>
              <h3 className="font-display text-lg font-semibold text-[#16181D] dark:text-[#EEF0F4]">
                Google Drive integration & access control
              </h3>
              <p className="text-[#8E95A2] dark:text-[#7D879C] text-[12px] mt-0.5">
                Integration boundaries, Firestore rules, and administrator governance
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] space-y-2">
                <div className="flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4]">
                  <span className="w-2 h-2 rounded-full bg-[#1E4DD8]" />
                  <span>Google Drive API v3 (OAuth 2.0)</span>
                </div>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                  Uses scoped per-Gmail OAuth tokens strictly adhering to the Google API Services User Data Policy & Limited Use terms.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] space-y-2">
                <div className="flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4]">
                  <span className="w-2 h-2 rounded-full bg-[#0E7C7B]" />
                  <span>Firebase Auth & Firestore rules</span>
                </div>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                  Workspace records live under <code>users/&#123;uid&#125;</code> and are enforced by Firestore rules so users read and write only their own accounts.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] space-y-2">
                <div className="flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4]">
                  <span className="w-2 h-2 rounded-full bg-[#B7791F]" />
                  <span>Credential isolation</span>
                </div>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                  Android builds secure OAuth tokens in Android Keystore (AES-256-GCM) with account-scoped file keys and PII-redacted diagnostics.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] space-y-2">
                <div className="flex items-center gap-2 font-medium text-[#16181D] dark:text-[#EEF0F4]">
                  <span className="w-2 h-2 rounded-full bg-[#5B8DEF]" />
                  <span>Verified sole administrator</span>
                </div>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                  Admin console visibility and security logs are enforced via both UI checks and Firestore rules for verified email <code>mohamedarman536@gmail.com</code>.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};
