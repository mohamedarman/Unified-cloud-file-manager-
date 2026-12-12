import React, { useState } from 'react';
import {
  Cloud,
  Layers,
  ShieldCheck,
  FolderSearch,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
} from 'lucide-react';

interface OnboardingModalProps {
  onClose: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onClose }) => {
  const [step, setStep] = useState(0);

  const slides = [
    {
      icon: <Cloud className="w-12 h-12 text-blue-600 dark:text-blue-400" />,
      badge: 'Stage 1 of 4',
      title: 'Welcome to DriveHub',
      subtitle: 'One calm workspace for every Gmail Google Drive you own.',
      description:
        'Connect personal, work, studio, and backup Gmail Google Drive accounts side-by-side without logging in and out of browser tabs.',
      highlights: [
        'Responsive interface across Web, PWA & Android',
        'Strict per-Gmail isolation with composite file keys',
        'Instant account switching and unified navigation',
      ],
    },
    {
      icon: <Layers className="w-12 h-12 text-indigo-600 dark:text-indigo-400" />,
      badge: 'Stage 2 of 4',
      title: 'Connect multiple Gmail Drive accounts',
      subtitle: 'Direct Google OAuth 2.0 + PKCE per Gmail account.',
      description:
        'Authorize each Gmail Drive account independently via Google OAuth 2.0 PKCE and monitor live per-account connection health and Google One quota.',
      highlights: [
        'Multiple Gmail & Google Workspace Drive accounts',
        'Independent per-account quota meters and color badges',
        'One-click token verification and revocation',
      ],
    },
    {
      icon: <FolderSearch className="w-12 h-12 text-sky-600 dark:text-sky-400" />,
      badge: 'Stage 3 of 4',
      title: 'Unified file management & organization',
      subtitle: 'Browse, search, export, upload, and organize effortlessly.',
      description:
        'Search across every linked Gmail Drive at once, preview media in the chronological gallery, export Google Docs/Sheets/Slides, and manage folders seamlessly.',
      highlights: [
        'Cross-Gmail search with clear account attribution badges',
        'Upload files, export Workspace docs, move, rename, and trash',
        'Offline pinning and queued operation reconciliation',
      ],
    },
    {
      icon: <ShieldCheck className="w-12 h-12 text-emerald-600 dark:text-emerald-400" />,
      badge: 'Stage 4 of 4',
      title: 'Privacy, security & quota transparency',
      subtitle: 'Zero-proxy architecture adhering to Google Limited Use.',
      description:
        'Your files and storage quotas remain owned, metered, and enforced directly by Google for each account. Diagnostic logs automatically scrub tokens and emails.',
      highlights: [
        'Firebase Auth + per-user Firestore isolation',
        'Automatic PII and bearer token redaction in audit logs',
        'Hardware-backed Android Keystore token storage',
      ],
    },
  ];

  const currentSlide = slides[step];
  const isLastStep = step === slides.length - 1;

  const completeOnboarding = () => {
    try {
      localStorage.setItem('ucfm_onboarding_completed', 'true');
    } catch (e) {
      console.warn('Unable to persist onboarding state:', e);
    }
    onClose();
  };

  const handleNext = () => {
    if (!isLastStep) {
      setStep((prev) => prev + 1);
    } else {
      completeOnboarding();
    }
  };

  const handleBack = () => {
    if (step > 0) {
      setStep((prev) => prev - 1);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
      onClick={completeOnboarding}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#121928] rounded-2xl max-w-md w-full border border-[#16181D]/10 dark:border-[#EEF0F4]/10 shadow-2xl p-6 sm:p-8 space-y-6 text-[#16181D] dark:text-[#EEF0F4] transition-colors duration-150 relative"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#60a5fa] font-mono">
            {currentSlide.badge}
          </span>

          <div className="flex items-center justify-center gap-1.5" aria-label="Onboarding progress">
            {slides.map((s, i) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(i)}
                aria-label={`Go to stage ${i + 1}: ${s.title}`}
                className={`h-2 rounded-full transition-colors duration-150 cursor-pointer ${
                  i === step
                    ? 'w-6 bg-[#1E4DD8]'
                    : i < step
                    ? 'w-2 bg-[#1E4DD8]/50'
                    : 'w-2 bg-[#16181D]/15 dark:bg-[#EEF0F4]/15'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={completeOnboarding}
            aria-label="Close onboarding tour"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {/* Slide Graphic */}
        <div className="w-16 h-16 rounded-xl bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center mx-auto">
          {currentSlide.icon}
        </div>

        {/* Text */}
        <div className="space-y-2 text-center">
          <h3
            id="onboarding-modal-title"
            className="text-lg sm:text-xl font-medium text-[#16181D] dark:text-[#EEF0F4]"
          >
            {currentSlide.title}
          </h3>
          <p className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF]">
            {currentSlide.subtitle}
          </p>
          <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] leading-relaxed max-w-sm mx-auto">
            {currentSlide.description}
          </p>
        </div>

        {/* Key Highlights */}
        <div className="bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl p-4 space-y-2 text-left">
          {currentSlide.highlights.map((item) => (
            <div key={item} className="flex items-start gap-2.5 text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">
              <Check className="w-4 h-4 stroke-[1.5] text-[#16a34a] shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>

        {/* Action Buttons: Skip Tour, Back, Next / Finish */}
        <div className="flex items-center justify-between pt-3 border-t border-[#DCE0EC] dark:border-[#222C42]">
          <button
            type="button"
            onClick={completeOnboarding}
            className="text-[12px] text-[#5A606D] hover:text-[#16181D] dark:text-[#9DA7BB] dark:hover:text-[#EEF0F4] font-medium px-2 py-1.5 rounded-lg hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] transition-colors cursor-pointer"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={handleBack}
                className="px-3.5 py-2 border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] text-[#16181D] dark:text-[#EEF0F4] font-medium text-[13px] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="px-4 py-2 bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] text-[#ffffff] dark:text-[#16181D] font-medium text-[13px] rounded-lg transition-colors flex items-center gap-2 cursor-pointer"
            >
              <span>{isLastStep ? 'Finish' : 'Next'}</span>
              {isLastStep ? <Check className="w-4 h-4 stroke-[1.5]" /> : <ArrowRight className="w-4 h-4 stroke-[1.5]" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
