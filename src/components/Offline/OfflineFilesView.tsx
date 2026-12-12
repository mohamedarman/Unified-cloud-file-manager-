import React from 'react';
import {
  WifiOff,
  HardDrive,
  Trash2,
  FileQuestion,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { CloudFile, cacheKey } from '../../types';
import { FileItemCard } from '../FileBrowser/FileItemCard';
import { FileItemRow } from '../FileBrowser/FileItemRow';
import { humanReadableBytes } from '../../utils/formatters';

interface OfflineFilesViewProps {
  onOpenDetails: (file: CloudFile) => void;
}

export const OfflineFilesView: React.FC<OfflineFilesViewProps> = ({ onOpenDetails }) => {
  const { files, viewMode, offlineCacheStats, evictOfflineCache } = useFileManager();

  // Only show files whose bytes are genuinely pinned in the local offline cache
  const offlineFiles = files.filter((f) => !f.isTrashed && f.isOfflineAvailable);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150">
      <div className="max-w-[1440px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div>
            <h1 className="font-display text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-[#16181D] dark:text-[#EEF0F4]">
              Offline pinned files
            </h1>
            <p className="text-[14px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
              File bytes stored in local IndexedDB or Android cache for offline reading
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-9 flex items-center gap-2 text-[13px] bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42] px-3 rounded-lg font-mono tabular-nums">
              <HardDrive className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />
              <span>
                {humanReadableBytes(offlineCacheStats.totalBytes)} ({offlineCacheStats.pinnedCount} pinned)
              </span>
            </div>

            {offlineCacheStats.pinnedCount > 0 && (
              <button
                type="button"
                onClick={() => void evictOfflineCache()}
                className="h-9 flex items-center gap-1.5 text-[13px] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#B91C1C] dark:text-[#F87171] border border-[#DCE0EC] dark:border-[#222C42] px-3 rounded-lg font-medium transition-colors duration-150 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 stroke-[1.5]" />
                <span>Evict cache</span>
              </button>
            )}
          </div>
        </div>

      {offlineFiles.length === 0 ? (
        <div className="h-64 flex flex-col items-center justify-center text-[#5A606D] dark:text-[#9DA7BB] text-center bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] px-4">
          <FileQuestion className="w-10 h-10 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] mb-2.5" />
          <p className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm">No files pinned for offline access</p>
          <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 max-w-sm">
            Open any file&apos;s Details menu and select Pin for offline access to store a local copy.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
          {offlineFiles.map((file) => (
            <FileItemCard
              key={cacheKey(file.ref)}
              file={file}
              onOpenDetails={onOpenDetails}
              onDoubleClick={onOpenDetails}
            />
          ))}
        </div>
      ) : (
        <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F6FA] dark:bg-[#0B101B] border-b border-[#DCE0EC] dark:border-[#222C42] text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
                <th className="py-2.5 pl-4 pr-2 w-8 text-center">★</th>
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Account</th>
                <th className="py-2.5 px-3 hidden md:table-cell">Size</th>
                <th className="py-2.5 px-3 hidden lg:table-cell">Modified</th>
                <th className="py-2.5 pr-4 pl-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {offlineFiles.map((file) => (
                <FileItemRow
                  key={cacheKey(file.ref)}
                  file={file}
                  onOpenDetails={onOpenDetails}
                  onDoubleClick={onOpenDetails}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
};
