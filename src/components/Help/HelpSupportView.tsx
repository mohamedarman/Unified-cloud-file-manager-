import React, { useState } from 'react';
import {
  HelpCircle,
  ChevronDown,
  ChevronUp,
  BookOpen,
  ExternalLink,
  Copy,
  Check,
  Terminal,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { toast } from 'sonner';

export const HelpSupportView: React.FC = () => {
  const { accounts } = useFileManager();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedDiagnostics, setCopiedDiagnostics] = useState(false);

  const faqs = [
    {
      q: 'How does DriveHub Multi-Gmail management work?',
      a: 'DriveHub acts as a client-side controller across your connected Gmail Google Drive accounts. Authorize multiple Gmail addresses via Google OAuth 2.0 + PKCE and browse, upload, export, move, and search files across all of them in one workspace without mixing credentials.',
    },
    {
      q: 'Does DriveHub pool or bypass Google Drive storage limits?',
      a: 'No. Storage remains strictly owned, metered, and enforced per Gmail account by Google Drive / Google One. DriveHub surfaces each account’s live storage quota clearly without ever combining or altering quotas.',
    },
    {
      q: 'How do I install DriveHub on Android or the web?',
      a: 'You can install the PWA directly from modern browsers via "Add to Home screen", or download the Android APK from GitHub Releases. The Android app runs this workspace with hardware-backed Android Keystore token storage, Room offline persistence, WorkManager sync, and Chrome Custom Tabs OAuth.',
    },
    {
      q: 'What happens when I disconnect a Gmail Drive account?',
      a: 'Disconnecting an account revokes its OAuth token with Google and purges its cached credentials, synced metadata, and offline pinned data from local storage and your Firebase workspace.',
    },
    {
      q: 'Are my Google Drive OAuth tokens sent to third-party servers?',
      a: 'No. All OAuth exchanges and Drive API v3 calls happen directly between your device and Google API endpoints (oauth2.googleapis.com and www.googleapis.com).',
    },
  ];

  const handleCopyDiagnostics = async () => {
    const hasNativeBridge =
      typeof window !== 'undefined' &&
      Boolean((window as { UnifiedCloudBridge?: unknown }).UnifiedCloudBridge);

    const report = {
      app: 'Unified Cloud File Manager',
      online: typeof navigator !== 'undefined' ? navigator.onLine : true,
      nativeAndroidBridge: hasNativeBridge,
      connectedAccountsCount: accounts.length,
      providers: accounts.map((a) => ({ provider: a.provider, state: a.state })),
      platform: typeof navigator !== 'undefined' ? navigator.platform : 'unknown',
      timestampIso: new Date().toISOString(),
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      setCopiedDiagnostics(true);
      toast.success('Non-sensitive client diagnostics copied to clipboard.');
      setTimeout(() => setCopiedDiagnostics(false), 2500);
    } catch {
      toast.error('Clipboard access unavailable in this browser context.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="pb-6 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <h1 className="font-display text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-[#16181D] dark:text-[#EEF0F4]">
            Help & documentation
          </h1>
          <p className="text-[14px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
            Frequently asked questions, Android packaging notes, and diagnostic tools
          </p>
        </div>

        <div className="space-y-6">
        {/* FAQs */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 space-y-3">
          <h3 className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm flex items-center gap-2">
            <BookOpen className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />
            <span>Frequently asked questions</span>
          </h3>

          <div className="space-y-2">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="border border-[#DCE0EC] dark:border-[#222C42] rounded-lg overflow-hidden text-[13px]"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full text-left p-3.5 bg-[#F5F6FA] dark:bg-[#0B101B] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] flex items-center justify-between font-medium text-[#16181D] dark:text-[#EEF0F4] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  {openFaq === idx ? (
                    <ChevronUp className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
                  )}
                </button>
                {openFaq === idx && (
                  <div className="p-3.5 bg-[#FFFFFF] dark:bg-[#121928] text-[#5A606D] dark:text-[#9DA7BB] text-[13px] leading-relaxed border-t border-[#ECEEF4] dark:border-[#222C42]">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Real Issue Reporting & Diagnostics */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] p-5 space-y-3">
          <h3 className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm flex items-center gap-2">
            <Terminal className="w-4 h-4 stroke-[1.5] text-[#0E7C7B] dark:text-[#2DD4BF]" />
            <span>Issue reporting & client diagnostics</span>
          </h3>
          <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] leading-relaxed">
            This client runs directly on your device with no external support backend. Copy sanitized client diagnostics (without emails, tokens, or file names) or open an issue on GitHub.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleCopyDiagnostics()}
              className="px-4 py-2 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors flex items-center gap-2 cursor-pointer"
            >
              {copiedDiagnostics ? (
                <>
                  <Check className="w-4 h-4 stroke-[1.5] text-[#0E7C7B] dark:text-[#2DD4BF]" />
                  <span>Diagnostics copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
                  <span>Copy diagnostics</span>
                </>
              )}
            </button>

            <a
              href="https://github.com/mohamedarman/Unified-cloud-file-manager/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-[#FFFFFF] dark:text-[#0B101B] font-medium text-[13px] rounded-lg transition-colors inline-flex items-center gap-2"
            >
              <span>Open GitHub Issues</span>
              <ExternalLink className="w-3.5 h-3.5 stroke-[1.5]" />
            </a>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
