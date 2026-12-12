import React from 'react';
import { X, Keyboard, Command } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutGroup {
  category: string;
  items: { key: string; description: string }[];
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const shortcutGroups: ShortcutGroup[] = [
    {
      category: 'General & Navigation',
      items: [
        { key: '⌘ K / Ctrl K', description: 'Open Universal Command Palette & Search' },
        { key: '?', description: 'Show this keyboard shortcuts cheatsheet' },
        { key: 'Esc', description: 'Close active modal, drawer, or deselect files' },
        { key: 'T', description: 'Cycle color theme: Sun (Light) → Dark → System' },
        { key: 'M', description: 'Toggle mobile preview device frame' },
      ],
    },
    {
      category: 'File & Folder Actions',
      items: [
        { key: 'Space', description: 'Quick Look / Preview selected file' },
        { key: '⌘ U', description: 'Open upload dialog for current cloud drive' },
        { key: '⌘ ⇧ N', description: 'Create a new folder in active directory' },
        { key: '⌘ A', description: 'Select all visible files in current view' },
        { key: 'Delete / ⌫', description: 'Move selected file(s) to trash' },
      ],
    },
    {
      category: 'View & Switchers',
      items: [
        { key: '1', description: 'Switch to Grid View layout' },
        { key: '2', description: 'Switch to Dense List View layout' },
        { key: 'G then F', description: 'Jump to Cloud Files Browser' },
        { key: 'G then G', description: 'Jump to Media Gallery' },
        { key: 'G then Q', description: 'Jump to Quota Governor' },
        { key: 'G then A', description: 'Jump to Cloud Accounts Center' },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#ffffff] dark:bg-[#121928] rounded-xl shadow-[0_24px_48px_rgba(23,23,23,0.16)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden flex flex-col text-[#16181D] dark:text-[#EEF0F4]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center text-[#5A606D] dark:text-[#9DA7BB]">
              <Keyboard className="w-4 h-4 stroke-[1.5]" />
            </div>
            <div>
              <h3 className="text-sm font-medium">Keyboard shortcuts</h3>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                Navigate files and Drive views quickly
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close shortcuts"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 overflow-y-auto max-h-[70vh]">
          {shortcutGroups.map((group) => (
            <div key={group.category} className="space-y-2">
              <h4 className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
                {group.category}
              </h4>
              <div className="rounded-lg border border-[#DCE0EC] dark:border-[#222C42] divide-y divide-[#DCE0EC] dark:divide-[#222C42] overflow-hidden bg-[#F5F6FA] dark:bg-[#0B101B]">
                {group.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3.5 py-2.5 text-[13px]"
                  >
                    <span className="text-[#16181D] dark:text-[#EEF0F4]">
                      {item.description}
                    </span>
                    <div className="flex items-center gap-1 shrink-0 ml-4">
                      {item.key.split(' ').map((k, kidx) =>
                        k === '/' || k === 'then' ? (
                          <span
                            key={kidx}
                            className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] px-0.5"
                          >
                            {k}
                          </span>
                        ) : (
                          <kbd
                            key={kidx}
                            className="px-2 py-0.5 rounded border border-[#DCE0EC] dark:border-[#222C42] bg-[#ffffff] dark:bg-[#121928] text-[12px] font-mono text-[#16181D] dark:text-[#EEF0F4]"
                          >
                            {k}
                          </kbd>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#F5F6FA] dark:bg-[#0B101B] border-t border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
          <span>Press <kbd className="px-1.5 py-0.5 rounded bg-[#ffffff] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] font-mono text-[12px]">?</kbd> anytime to open</span>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-[#16181D] dark:bg-[#EEF0F4] text-[#ffffff] dark:text-[#16181D] font-medium hover:bg-[#2a2a2a] dark:hover:bg-[#d4d4d4] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
