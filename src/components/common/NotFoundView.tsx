import React from 'react';
import { FileQuestion, Home, HardDrive, Search } from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';

interface NotFoundViewProps {
  missingPath?: string;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ missingPath }) => {
  const { setCurrentTab } = useFileManager();

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150 select-none">
      <div className="max-w-md w-full space-y-6">
        <div className="relative mx-auto w-16 h-16 rounded-2xl bg-white dark:bg-[#121928] border border-[#16181D]/10 dark:border-[#EEF0F4]/10 flex items-center justify-center">
          <FileQuestion className="w-7 h-7 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
          <span className="absolute -top-2 -right-2 px-1.5 py-0.5 text-[11px] font-mono font-medium bg-[#16181D] dark:bg-[#EEF0F4] text-white dark:text-[#0B101B] rounded">
            404
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="text-[24px] font-medium text-[#16181D] dark:text-[#EEF0F4] tracking-[-0.015em]">
            View not found
          </h1>
          <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] leading-relaxed">
            The requested view {missingPath ? `"${missingPath}"` : ''} does not exist or has been moved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            className="h-9 flex items-center justify-center gap-2 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#155db8] text-white font-medium text-[13px] transition-colors duration-150 cursor-pointer"
          >
            <Home className="w-4 h-4 stroke-[1.5]" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('files')}
            className="h-9 flex items-center justify-center gap-2 px-4 rounded-lg border border-[#16181D]/10 dark:border-[#EEF0F4]/10 bg-white dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] font-medium text-[13px] transition-colors duration-150 cursor-pointer"
          >
            <HardDrive className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
            <span>All files</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('search')}
            className="h-9 flex items-center justify-center gap-2 px-4 rounded-lg border border-[#16181D]/10 dark:border-[#EEF0F4]/10 bg-white dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] font-medium text-[13px] transition-colors duration-150 cursor-pointer"
          >
            <Search className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
            <span>Search</span>
          </button>
        </div>

        <div className="pt-4 border-t border-[#16181D]/8 dark:border-[#EEF0F4]/8 text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
          Press <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#182236] border border-[#16181D]/10 dark:border-[#EEF0F4]/10 font-mono text-[#16181D] dark:text-[#EEF0F4]">⌘K</kbd> to open the command palette
        </div>
      </div>
    </div>
  );
};
