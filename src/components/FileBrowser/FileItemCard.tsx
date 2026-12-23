import React from 'react';
import { Star, Play, Loader2 } from 'lucide-react';
import { CloudFile, cacheKey } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { FileIcon, getFileTypeDetails } from './FileIcon';
import { AccountBadge } from './AccountBadge';
import { DriveImage } from '../common/DriveImage';
import { humanReadableBytes, formatShortDate, formatDuration } from '../../utils/formatters';
import { cloudProviderService } from '../../services/cloudProviderService';

interface FileItemCardProps {
  file: CloudFile;
  onOpenDetails: (file: CloudFile) => void;
  onDoubleClick: (file: CloudFile) => void;
}

export const FileItemCard: React.FC<FileItemCardProps> = ({
  file,
  onOpenDetails,
  onDoubleClick,
}) => {
  const {
    selectedFileKeys,
    toggleSelectFile,
    toggleStar,
  } = useFileManager();

  const key = cacheKey(file.ref);
  const isSelected = selectedFileKeys.has(key);
  const fileMeta = getFileTypeDetails(file.mimeType, file.name, file.isFolder);
  const isVideo = !file.isFolder && file.mimeType.startsWith('video/');
  const isVisualMedia =
    !file.isFolder &&
    (Boolean(file.thumbnailLink) ||
      Boolean(file.contentDataUrl) ||
      file.mimeType.startsWith('image/') ||
      isVideo);
  const formattedDuration = isVideo ? formatDuration(file.durationSeconds) : null;
  const isZeroBytes = typeof file.sizeBytes === 'number' && file.sizeBytes <= 0;
  const hasLiveToken = cloudProviderService.hasLiveToken(file.ref.accountId);

  return (
    <div
      onClick={(e) => {
        if (e.shiftKey || e.metaKey || e.ctrlKey) {
          toggleSelectFile(key);
        } else if (file.isFolder) {
          onDoubleClick(file);
        } else {
          onOpenDetails(file);
        }
      }}
      onDoubleClick={() => {
        if (!file.isFolder) onDoubleClick(file);
      }}
      className={`group relative bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border transition-colors duration-150 p-3 flex flex-col justify-between cursor-pointer select-none ${
        isSelected
          ? 'border-[#1E4DD8] dark:border-[#5B8DEF] bg-[#EFF4FF] dark:bg-[#182236]'
          : 'border-[#DCE0EC] dark:border-[#222C42] hover:border-[#B5C0D6] dark:hover:border-[#344363]'
      }`}
    >
      {/* Top Row: Account Attribution & Selection */}
      <div className="flex items-center justify-between mb-2">
        <AccountBadge accountId={file.ref.accountId} />

        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity duration-150">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleStar(file);
            }}
            className={`p-1 rounded-md hover:bg-[#ECEEF4] dark:hover:bg-[#182236] transition-colors duration-150 ${
              file.isStarred ? 'text-[#B7791F] opacity-100' : 'text-[#5A606D] dark:text-[#9DA7BB]'
            }`}
            title={file.isStarred ? 'Unstar' : 'Star'}
          >
            <Star className={`w-4 h-4 stroke-[1.5] ${file.isStarred ? 'fill-[#D97706]' : ''}`} />
          </button>

          <input
            id={`select-card-${key}`}
            name={`select-card-${key}`}
            type="checkbox"
            checked={isSelected}
            onChange={(e) => {
              e.stopPropagation();
              toggleSelectFile(key);
            }}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Select ${file.name}`}
            className="w-4 h-4 rounded accent-[#1E4DD8] cursor-pointer"
          />
        </div>
      </div>

      {/* Preview Box — nested radius = outer(12) - pad(4) => 8px (rounded-lg) */}
      <div className="relative h-28 flex items-center justify-center my-1 rounded-lg overflow-hidden border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B]">
        {isVisualMedia ? (
          <DriveImage
            file={file}
            alt={file.name}
            className="w-full h-full object-cover"
            loading="lazy"
            fallback={
              <div className="flex flex-col items-center justify-center gap-1.5">
                <FileIcon
                  mimeType={file.mimeType}
                  fileName={file.name}
                  isFolder={file.isFolder}
                  className="w-9 h-9"
                />
                <span className="text-[11px] font-mono text-[#5A606D] dark:text-[#9DA7BB]">
                  {fileMeta.badgeText}
                </span>
              </div>
            }
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5">
            <FileIcon
              mimeType={file.mimeType}
              fileName={file.name}
              isFolder={file.isFolder}
              className="w-9 h-9"
            />
            <span className="text-[12px] font-mono text-[#5A606D] dark:text-[#9DA7BB]">
              {fileMeta.badgeText}
            </span>
          </div>
        )}

        {isVideo && (formattedDuration || (hasLiveToken && !isZeroBytes)) && (
          <div className="pointer-events-none absolute top-1.5 right-1.5 bg-black/70 backdrop-blur-xs text-white text-[11px] font-mono tabular-nums font-medium px-1.5 py-0.5 rounded-full flex items-center gap-1">
            <Play className="w-2.5 h-2.5 fill-white" />
            {formattedDuration ? (
              <span>{formattedDuration}</span>
            ) : (
              <Loader2 className="w-2.5 h-2.5 animate-spin text-[#93C5FD]" />
            )}
          </div>
        )}
      </div>

      {/* Bottom File Meta */}
      <div className="mt-2 space-y-1">
        <p
          className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4] truncate"
          title={file.name}
        >
          {file.name}
        </p>

        <div className="flex items-center justify-between text-[12px] text-[#5A606D] dark:text-[#9DA7BB] font-mono tabular-nums">
          <span className="truncate max-w-[100px]">{formatShortDate(file.modifiedTimeMillis)}</span>
          <span>
            {file.isFolder ? 'Folder' : humanReadableBytes(file.sizeBytes)}
          </span>
        </div>
      </div>
    </div>
  );
};
