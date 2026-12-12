import React, { useState, useEffect } from 'react';
import { ShieldCheck, Cookie, X, Lock, ExternalLink } from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { useAuth } from '../../context/AuthContext';

export interface CookiePreferences {
  essential: boolean;
  performanceCache: boolean;
  timestamp: string;
}

export const CookieConsentBanner: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const { setCurrentTab } = useFileManager();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    try {
      const consent = localStorage.getItem('ucfm_cookie_consent');
      if (!consent) {
        const timer = setTimeout(() => setIsOpen(true), 400);
        return () => clearTimeout(timer);
      }
    } catch (e) {
      console.warn('Unable to read cookie consent state:', e);
    }
  }, []);

  const persistPreferences = (performanceCache: boolean) => {
    const prefs: CookiePreferences = {
      essential: true,
      performanceCache,
      timestamp: new Date().toISOString(),
    };
    try {
      localStorage.setItem('ucfm_cookie_consent', JSON.stringify(prefs));
    } catch (e) {
      console.warn('Unable to save cookie consent state:', e);
    }
    setIsOpen(false);
  };

  const handleAcceptAll = () => {
    persistPreferences(true);
  };

  const handleEssentialOnly = () => {
    persistPreferences(false);
  };

  const handleOpenPrivacyPolicy = () => {
    if (isAuthenticated) {
      setIsOpen(false);
      setCurrentTab('legal');
    } else {
      setShowPrivacyModal(true);
    }
  };

  if (!isOpen && !showPrivacyModal) return null;

  return (
    <>
      {isOpen && (
        <aside
          aria-label="Storage and Privacy Consent"
          className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-40 animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          <div className="bg-[#ffffff] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_18px_40px_rgba(23,23,23,0.14)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.5)] p-4 sm:p-5 text-[#16181D] dark:text-[#EEF0F4] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center text-[#5A606D] dark:text-[#9DA7BB] shrink-0">
                  <ShieldCheck className="w-4 h-4 stroke-[1.5]" />
                </div>
                <div>
                  <h4 className="font-medium text-[13px] text-[#16181D] dark:text-[#EEF0F4]">
                    Client-side storage & privacy
                  </h4>
                  <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                    Zero tracking · local isolation
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleEssentialOnly}
                aria-label="Dismiss cookie notice with essential only"
                className="p-1 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] leading-relaxed">
              DriveHub uses browser storage solely for local session credentials, directory caching, and UI preferences. No ad trackers or telemetry pixels.
            </p>

            {showDetails && (
              <div className="p-3 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] text-[12px] space-y-2 text-[#5A606D] dark:text-[#9DA7BB]">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 stroke-[1.5] text-[#16a34a]" />
                    <span>Essential session storage</span>
                  </span>
                  <span className="text-[#16a34a] font-mono text-[12px]">Required</span>
                </div>
                <p>Stores OAuth session keys and Gmail account boundaries.</p>

                <div className="flex items-center justify-between pt-2 border-t border-[#DCE0EC] dark:border-[#222C42]">
                  <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] flex items-center gap-1.5">
                    <Cookie className="w-3.5 h-3.5 stroke-[1.5] text-[#1E4DD8]" />
                    <span>Preview & thumbnail cache</span>
                  </span>
                  <span className="text-[#1E4DD8] font-mono text-[12px]">Optional</span>
                </div>
                <p>Speeds up folder navigation and cross-account search.</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDetails(!showDetails)}
                  className="text-[12px] font-medium text-[#5A606D] hover:text-[#16181D] dark:text-[#9DA7BB] dark:hover:text-[#EEF0F4] underline cursor-pointer"
                >
                  {showDetails ? 'Hide details' : 'Learn more'}
                </button>
                <span className="text-[#d4d4d4] dark:text-[#3f3f46]">·</span>
                <button
                  type="button"
                  onClick={handleOpenPrivacyPolicy}
                  className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Privacy policy</span>
                  <ExternalLink className="w-3 h-3 stroke-[1.5]" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={handleEssentialOnly}
                  className="px-3 py-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] transition-colors cursor-pointer"
                >
                  Essential only
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="px-3 py-1.5 rounded-lg bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] text-[12px] font-medium text-[#ffffff] dark:text-[#16181D] transition-colors cursor-pointer"
                >
                  Accept all
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {showPrivacyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Privacy Policy"
          onClick={() => setShowPrivacyModal(false)}
          className="fixed inset-0 z-50 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#ffffff] dark:bg-[#121928] rounded-xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-[0_24px_48px_rgba(23,23,23,0.16)] border border-[#DCE0EC] dark:border-[#222C42] space-y-4 text-[#16181D] dark:text-[#EEF0F4]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE0EC] dark:border-[#222C42]">
              <h3 className="font-medium text-base">Privacy policy & storage disclosures</h3>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                aria-label="Close privacy policy modal"
                className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] space-y-3 leading-relaxed">
              <p>
                <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">1. Local storage & session isolation:</strong> Essential storage persists your encrypted session credentials and user preferences locally.
              </p>
              <p>
                <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">2. Independent Google quotas:</strong> DriveHub is a client-side multi-Gmail Google Drive browser. It does not sell storage capacity or pool quota limits.
              </p>
              <p>
                <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">3. PII redaction:</strong> Client diagnostics scrub OAuth tokens, email addresses, and file paths prior to display.
              </p>
            </div>

            <div className="pt-3 border-t border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPrivacyModal(false);
                  handleEssentialOnly();
                }}
                className="px-3.5 py-2 border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] rounded-lg text-[13px] font-medium cursor-pointer"
              >
                Essential only
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPrivacyModal(false);
                  handleAcceptAll();
                }}
                className="px-4 py-2 bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] text-[#ffffff] dark:text-[#16181D] rounded-lg text-[13px] font-medium cursor-pointer"
              >
                Accept & close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
