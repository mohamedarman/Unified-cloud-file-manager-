import React from 'react';
import { Command, HelpCircle } from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';

interface OperationalFooterProps {
  onOpenCommandPalette?: () => void;
  onOpenShortcuts?: () => void;
}

export const OperationalFooter: React.FC<OperationalFooterProps> = ({
  onOpenCommandPalette,
  onOpenShortcuts,
}) => {
  const { accounts, setCurrentTab } = useFileManager();

  return (
    <footer className="hidden md:flex h-9 items-center justify-between px-4 bg-[#F5F6FA] dark:bg-[#0B101B] text-[#5A606D] dark:text-[#9DA7BB] border-t border-[#16181D]/8 dark:border-[#EEF0F4]/8 text-[12px] font-mono select-none z-20 shrink-0 transition-colors duration-150">
      {/* Status */}
      <div className="flex items-center gap-2">
        <span className="inline-block w-2 h-2 rounded-full bg-[#16a34a] dark:bg-[#4cc38a]" />
        <span className="font-sans font-medium text-[#16181D] dark:text-[#EEF0F4]">
          DriveHub
        </span>
        <span className="text-[#9DA7BB]">·</span>
        <span className="tabular-nums">
          {accounts.length} Gmail {accounts.length === 1 ? 'Drive' : 'Drives'} connected
        </span>
      </div>

      {/* Legal & Keyboard Shortcuts */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 font-sans">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') window.location.hash = '#/privacy';
              setCurrentTab('legal');
            }}
            className="hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors duration-150 cursor-pointer"
          >
            Privacy
          </button>
          <span className="text-[#16181D]/20 dark:text-[#EEF0F4]/20">·</span>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') window.location.hash = '#/terms';
              setCurrentTab('legal');
            }}
            className="hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors duration-150 cursor-pointer"
          >
            Terms
          </button>
        </div>

        <span className="text-[#16181D]/15 dark:text-[#EEF0F4]/15">|</span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-[#121928] border border-[#16181D]/10 dark:border-[#EEF0F4]/10 text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors duration-150 cursor-pointer"
            title="Open command palette (⌘K)"
          >
            <Command className="w-3 h-3 stroke-[1.5]" />
            <span>K</span>
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-[#121928] border border-[#16181D]/10 dark:border-[#EEF0F4]/10 text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors duration-150 cursor-pointer"
            title="Keyboard shortcuts (?)"
          >
            <HelpCircle className="w-3 h-3 stroke-[1.5]" />
            <span>?</span>
          </button>
        </div>
      </div>
    </footer>
  );
};
