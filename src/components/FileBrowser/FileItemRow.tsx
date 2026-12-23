import React from 'react';
import { Star, Download, Trash2, RotateCcw } from 'lucide-react';
import { CloudFile, cacheKey } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { FileIcon, getFileTypeDetails } from './FileIcon';
import { AccountBadge } from './AccountBadge';
import { humanReadableBytes, formatDate } from '../../utils/formatters';

interface FileItemRowProps {
  file: CloudFile;
  onOpenDetails: (file: CloudFile) => void;
  onDoubleClick: (file: CloudFile) => void;
}

export const FileItemRow: React.FC<FileItemRowProps> = ({
  file,
  onOpenDetails,
  onDoubleClick,
}) => {
  const {
    selectedFileKeys,
    toggleSelectFile,
    toggleStar,
    downloadFile,
    trashFile,
    restoreFile,
  } = useFileManager();

  const key = cacheKey(file.ref);
  const isSelected = selectedFileKeys.has(key);
  const fileMeta = getFileTypeDetails(file.mimeType, file.name, file.isFolder);

  return (
    <tr
      onClick={() => {
        if (file.isFolder) {
          onDoubleClick(file);
        } else {
          onOpenDetails(file);
        }
      }}
      onDoubleClick={() => {
        if (!file.isFolder) onDoubleClick(file);
      }}
      className={`group border-b border-[#ECEEF4] dark:border-[#222C42] cursor-pointer text-[13px] select-none transition-colors duration-150 ${
        isSelected
          ? 'bg-[#EFF4FF] dark:bg-[#182236]'
          : 'hover:bg-[#F5F6FA] dark:hover:bg-[#182236]/60'
      }`}
    >
      {/* Checkbox */}
      <td className="w-9 sm:w-10 px-2 sm:px-3 py-2.5 text-center">
        <input
          id={`select-row-${key}`}
          name={`select-row-${key}`}
          type="checkbox"
          checked={isSelected}
          onChange={() => toggleSelectFile(key)}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Select ${file.name}`}
          className="w-4 h-4 rounded accent-[#1E4DD8] cursor-pointer"
        />
      </td>

      {/* Name & File Meta */}
      <td className="px-2 sm:px-3 py-2.5 max-w-[180px] sm:max-w-xs md:max-w-md">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42]">
            <FileIcon
              mimeType={file.mimeType}
              fileName={file.name}
              isFolder={file.isFolder}
              className="w-4 h-4"
            />
          </div>

          <div className="min-w-0">
            <span
              className="font-medium text-[#16181D] dark:text-[#EEF0F4] truncate block"
              title={file.name}
            >
              {file.name}
            </span>
            <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] block truncate">
              {file.isFolder
                ? 'Folder'
                : `${fileMeta.label} · ${humanReadableBytes(file.sizeBytes)}`}
            </span>
            <div className="mt-0.5 sm:hidden">
              <AccountBadge accountId={file.ref.accountId} />
            </div>
          </div>
        </div>
      </td>

      {/* Account Attribution */}
      <td className="px-3 py-2.5 whitespace-nowrap hidden sm:table-cell">
        <AccountBadge accountId={file.ref.accountId} showEmail />
      </td>

      {/* Modified Date */}
      <td className="px-3 py-2.5 text-[#5A606D] dark:text-[#9DA7BB] whitespace-nowrap hidden sm:table-cell font-mono text-[12px] tabular-nums">
        {formatDate(file.modifiedTimeMillis)}
      </td>

      {/* Size */}
      <td className="px-3 py-2.5 text-[#5A606D] dark:text-[#9DA7BB] whitespace-nowrap hidden md:table-cell font-mono text-[12px] tabular-nums">
        {file.isFolder ? '—' : humanReadableBytes(file.sizeBytes)}
      </td>

      {/* Row Actions */}
      <td className="px-2 sm:px-3 py-2.5 text-right whitespace-nowrap">
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleStar(file);
            }}
            className={`w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#ECEEF4] dark:hover:bg-[#182236] transition-colors duration-150 cursor-pointer ${
              file.isStarred ? 'text-[#B7791F]' : 'text-[#5A606D] dark:text-[#9DA7BB] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
            }`}
            title={file.isStarred ? 'Unstar' : 'Star'}
          >
            <Star className={`w-4 h-4 stroke-[1.5] ${file.isStarred ? 'fill-[#D97706]' : ''}`} />
          </button>

          {!file.isFolder && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void downloadFile(file);
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors duration-150 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 cursor-pointer"
              title="Download"
            >
              <Download className="w-4 h-4 stroke-[1.5]" />
            </button>
          )}

          {file.isTrashed ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                restoreFile(file);
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#0E7C7B] dark:hover:text-[#2DD4BF] transition-colors duration-150 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 cursor-pointer"
              title="Restore from Trash"
            >
              <RotateCcw className="w-4 h-4 stroke-[1.5]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                trashFile(file);
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors duration-150 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 cursor-pointer"
              title="Move to Trash"
            >
              <Trash2 className="w-4 h-4 stroke-[1.5]" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
};
