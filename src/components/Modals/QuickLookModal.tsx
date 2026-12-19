import React from 'react';
import {
  X,
  Download,
  Share2,
  Star,
  ExternalLink,
  Edit2,
  FolderInput,
  Trash2,
  Maximize2,
  FileText,
  Clock,
  HardDrive,
} from 'lucide-react';
import { CloudFile, PROVIDERS } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { FileIcon, getFileTypeDetails } from '../FileBrowser/FileIcon';
import { AccountBadge } from '../FileBrowser/AccountBadge';
import { DriveImage } from '../common/DriveImage';
import { humanReadableBytes, formatDate } from '../../utils/formatters';
import { toast } from 'sonner';

interface QuickLookModalProps {
  file: CloudFile | null;
  onClose: () => void;
  onOpenDetails: (file: CloudFile) => void;
}

export const QuickLookModal: React.FC<QuickLookModalProps> = ({
  file,
  onClose,
  onOpenDetails,
}) => {
  const { downloadFile, toggleStar, trashFile, accounts } = useFileManager();

  if (!file) return null;

  const meta = getFileTypeDetails(file.mimeType, file.name, file.isFolder);
  const account = accounts.find((a) => a.localId === file.ref.accountId);
  const provider = PROVIDERS[file.ref.provider];

  const handleCopyLink = () => {
    if (!file.webViewLink) {
      toast.error('Share link not available from provider for this file');
      return;
    }
    navigator.clipboard.writeText(file.webViewLink);
    toast.success('Provider web link copied to clipboard');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#ffffff] dark:bg-[#121928] rounded-xl shadow-[0_24px_48px_rgba(23,23,23,0.16)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden flex flex-col max-h-[88vh] text-[#16181D] dark:text-[#EEF0F4]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 sm:px-5 py-3.5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B]">
              <FileIcon
                mimeType={file.mimeType}
                fileName={file.name}
                isFolder={file.isFolder}
                className="w-4 h-4"
              />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <h3 className="text-sm font-medium truncate" title={file.name}>
                {file.name}
              </h3>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                <AccountBadge accountId={file.ref.accountId} />
                <span aria-hidden="true">·</span>
                <span className="truncate">{meta.label}</span>
                {!file.isFolder && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {humanReadableBytes(file.sizeBytes)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 shrink-0 sm:ml-4">
            <button
              onClick={() => {
                toggleStar(file);
                toast.success(file.isStarred ? 'Removed from starred' : 'Added to starred');
              }}
              className={`p-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] transition-colors cursor-pointer ${
                file.isStarred ? 'text-[#f59e0b]' : 'text-[#5A606D] dark:text-[#9DA7BB]'
              }`}
              title={file.isStarred ? 'Starred' : 'Star file'}
            >
              <Star className={`w-4 h-4 stroke-[1.5] ${file.isStarred ? 'fill-[#f59e0b]' : ''}`} />
            </button>

            <button
              onClick={handleCopyLink}
              className="p-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] text-[#5A606D] dark:text-[#9DA7BB] transition-colors cursor-pointer"
              title="Copy link"
            >
              <Share2 className="w-4 h-4 stroke-[1.5]" />
            </button>

            {!file.isFolder && (
              <button
                onClick={() => {
                  downloadFile(file);
                  toast.success(`Downloading ${file.name}`);
                }}
                className="p-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] text-[#5A606D] dark:text-[#9DA7BB] transition-colors cursor-pointer"
                title="Download"
              >
                <Download className="w-4 h-4 stroke-[1.5]" />
              </button>
            )}

            <button
              onClick={() => {
                onClose();
                onOpenDetails(file);
              }}
              className="p-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] text-[#1E4DD8] dark:text-[#5B8DEF] transition-colors cursor-pointer"
              title="Open details"
            >
              <Maximize2 className="w-4 h-4 stroke-[1.5]" />
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* Preview Area */}
        <div className="flex-1 min-h-[300px] max-h-[500px] overflow-y-auto bg-[#F5F6FA] dark:bg-[#0B101B] flex items-center justify-center p-6 relative">
          {file.mimeType.startsWith('image/') || file.thumbnailLink || file.contentDataUrl ? (
            <DriveImage
              file={file}
              alt={file.name}
              preferFullRes
              loading="eager"
              className="max-h-[460px] max-w-full rounded-lg object-contain border border-[#DCE0EC] dark:border-[#222C42]"
              fallback={
                file.previewText ? (
                  <div className="w-full max-w-xl bg-[#ffffff] dark:bg-[#121928] p-5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] font-mono text-[12px] text-[#16181D] dark:text-[#EEF0F4] whitespace-pre-wrap leading-relaxed max-h-[440px] overflow-y-auto">
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#DCE0EC] dark:border-[#222C42] text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                      <span>Text preview</span>
                      <span>UTF-8</span>
                    </div>
                    {file.previewText}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-8 space-y-3">
                    <div className="w-14 h-14 rounded-xl flex items-center justify-center border border-[#DCE0EC] dark:border-[#222C42] bg-[#ffffff] dark:bg-[#121928]">
                      <FileIcon
                        mimeType={file.mimeType}
                        fileName={file.name}
                        isFolder={file.isFolder}
                        className="w-7 h-7"
                      />
                    </div>
                    <div>
                      <p className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                        {file.name}
                      </p>
                      <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
                        {meta.label} · {file.mimeType}
                      </p>
                    </div>
                  </div>
                )
              }
            />
          ) : file.previewText ? (
            <div className="w-full max-w-xl bg-[#ffffff] dark:bg-[#121928] p-5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] font-mono text-[12px] text-[#16181D] dark:text-[#EEF0F4] whitespace-pre-wrap leading-relaxed max-h-[440px] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#DCE0EC] dark:border-[#222C42] text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                <span>Text preview</span>
                <span>UTF-8</span>
              </div>
              {file.previewText}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div className="w-14 h-14 rounded-xl flex items-center justify-center border border-[#DCE0EC] dark:border-[#222C42] bg-[#ffffff] dark:bg-[#121928]">
                <FileIcon
                  mimeType={file.mimeType}
                  fileName={file.name}
                  isFolder={file.isFolder}
                  className="w-7 h-7"
                />
              </div>
              <div>
                <p className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">
                  {file.name}
                </p>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
                  {meta.label} · {file.mimeType}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer info bar */}
        <div className="px-5 py-3 bg-[#ffffff] dark:bg-[#121928] border-t border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Modified <span className="text-[#16181D] dark:text-[#EEF0F4] font-mono tabular-nums">{formatDate(file.modifiedTimeMillis)}</span></span>
            </span>
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Size <span className="text-[#16181D] dark:text-[#EEF0F4] font-mono tabular-nums">{file.isFolder ? 'Folder' : humanReadableBytes(file.sizeBytes)}</span></span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onOpenDetails(file);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] text-[#ffffff] dark:text-[#16181D] font-medium transition-colors cursor-pointer text-[12px]"
            >
              Open details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
