import React, { useState } from 'react';
import {
  X,
  ExternalLink,
  Download,
  FileSpreadsheet,
  Edit2,
  FolderInput,
  Copy,
  Trash2,
  RotateCcw,
  AlertTriangle,
  Share2,
  History,
  Star,
  ShieldAlert,
  Info,
  CheckCircle2,
  Eye,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { CloudFile, FileAction, ActionAvailability, ProviderCapabilities } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { AccountBadge } from '../FileBrowser/AccountBadge';
import { FileIcon } from '../FileBrowser/FileIcon';
import { FilePreviewPane } from '../FileBrowser/FilePreviewPane';
import { ResolveFileActions } from '../../utils/resolveFileActions';
import { Redactor } from '../../utils/redactor';
import { humanReadableBytes, formatDate } from '../../utils/formatters';

interface FileDetailsModalProps {
  file: CloudFile;
  onClose: () => void;
  onOpenRename: (file: CloudFile) => void;
  onOpenRevisions: (file: CloudFile) => void;
  onOpenDeleteConfirm: (file: CloudFile) => void;
  onOpenMove?: (file: CloudFile) => void;
  onOpenQuickLook?: (file: CloudFile) => void;
}

export const FileDetailsModal: React.FC<FileDetailsModalProps> = ({
  file,
  onClose,
  onOpenRename,
  onOpenRevisions,
  onOpenDeleteConfirm,
  onOpenMove,
  onOpenQuickLook,
}) => {
  const {
    accounts,
    capabilities,
    downloadFile,
    exportFile,
    copyFile,
    trashFile,
    restoreFile,
    toggleStar,
    toggleOffline,
    navigateToFolder,
    addAuditLog,
  } = useFileManager();

  const [copiedLink, setCopiedLink] = useState(false);
  const [showTextPreview, setShowTextPreview] = useState(false);

  const account = accounts.find((a) => a.localId === file.ref.accountId);
  const accountCapabilities: ProviderCapabilities =
    capabilities[file.ref.accountId] || {
      canReadFiles: false,
      canWriteFiles: false,
      canCreateFolders: false,
      canRename: false,
      canTrash: false,
      canSearch: false,
      canReadRevisions: false,
      canStar: false,
      canDownloadBytes: false,
      grantsOfflineAccess: false,
      canExport: false,
    };

  const resolvedActions = ResolveFileActions.resolve(file, accountCapabilities);
  const correlationTag = Redactor.fileRefTag(file.ref.accountId, file.ref.fileId);

  const handleCopyLink = () => {
    if (!file.webViewLink) {
      return;
    }
    navigator.clipboard.writeText(file.webViewLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    addAuditLog(file.ref.accountId, 'SHARE_LINK_COPIED', `Copied Google Drive link for ${file.name}`, file.ref.fileId);
  };

  const EXPORT_MIME_MAP: Record<string, { mime: string; ext: string }> = {
    PDF: { mime: 'application/pdf', ext: 'pdf' },
    DOCX: {
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ext: 'docx',
    },
    XLSX: {
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ext: 'xlsx',
    },
    PPTX: {
      mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ext: 'pptx',
    },
    TXT: { mime: 'text/plain', ext: 'txt' },
    CSV: { mime: 'text/csv', ext: 'csv' },
    PNG: { mime: 'image/png', ext: 'png' },
  };

  const handleExport = async (format: string) => {
    if (!accountCapabilities.canExport) {
      return;
    }
    const mapping = EXPORT_MIME_MAP[format.toUpperCase()] || {
      mime: 'application/pdf',
      ext: format.toLowerCase(),
    };
    try {
      await exportFile(file, mapping.mime, mapping.ext);
      toast.success(`Exported "${file.name}" as ${mapping.ext.toUpperCase()}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : `Failed to export as ${format}`);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#ffffff] dark:bg-[#121928] rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_24px_48px_rgba(23,23,23,0.16)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] flex flex-col text-[#16181D] dark:text-[#EEF0F4]"
      >
        {/* Header */}
        <div className="p-4 border-b border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <FileIcon mimeType={file.mimeType} fileName={file.name} isFolder={file.isFolder} className="w-6 h-6 shrink-0" />
            <div className="truncate">
              <h3 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm truncate" title={file.name}>
                {file.name}
              </h3>
              <div className="flex items-center gap-2 mt-0.5">
                <AccountBadge accountId={file.ref.accountId} showEmail />
                {file.isStarred && (
                  <span className="text-[12px] text-[#b45309] dark:text-[#fbbf24] font-medium">
                    · Starred
                  </span>
                )}
                {file.isTrashed && (
                  <span className="text-[12px] text-[#dc2626] dark:text-[#f87171] font-medium">
                    · In trash
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close file details"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {/* Interactive In-Modal File Preview */}
        {!file.isFolder && (
          <div className="p-4 sm:p-5 pb-0">
            <FilePreviewPane file={file} />
          </div>
        )}

        <div className="p-4 sm:p-5 space-y-5">
          {/* Metadata Grid */}
          <div>
            <h4 className="text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB] mb-2">
              File details
            </h4>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px] bg-[#F5F6FA] dark:bg-[#0B101B] p-3.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42]">
              <div>
                <span className="text-[#5A606D] dark:text-[#9DA7BB] block text-[12px]">Account</span>
                <span className="font-medium text-[#16181D] dark:text-[#EEF0F4]">{account?.displayName}</span>
              </div>

              <div>
                <span className="text-[#5A606D] dark:text-[#9DA7BB] block text-[12px]">Email</span>
                <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] truncate block">
                  {account?.displayEmail}
                </span>
              </div>

              <div>
                <span className="text-[#5A606D] dark:text-[#9DA7BB] block text-[12px]">Size</span>
                <span className="font-medium font-mono tabular-nums text-[#16181D] dark:text-[#EEF0F4]">
                  {file.isFolder ? 'Folder' : humanReadableBytes(file.sizeBytes)}
                </span>
              </div>

              <div>
                <span className="text-[#5A606D] dark:text-[#9DA7BB] block text-[12px]">Type</span>
                <span className="font-mono text-[12px] text-[#5A606D] dark:text-[#9DA7BB] truncate block" title={file.mimeType}>
                  {file.mimeType}
                </span>
              </div>

              <div>
                <span className="text-[#5A606D] dark:text-[#9DA7BB] block text-[12px]">Modified</span>
                <span className="font-medium font-mono tabular-nums text-[#16181D] dark:text-[#EEF0F4]">{formatDate(file.modifiedTimeMillis)}</span>
              </div>

              <div>
                <span className="text-[#5A606D] dark:text-[#9DA7BB] block text-[12px]">Ownership</span>
                <span className="font-medium text-[#16181D] dark:text-[#EEF0F4]">
                  {file.isOwnedByUser ? 'Owned by you' : 'Shared with account'}
                </span>
              </div>

              <div className="col-span-2 pt-2 border-t border-[#16181D]/8 dark:border-[#EEF0F4]/8 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[#5A606D] dark:text-[#9DA7BB] text-[12px] block">Correlation tag</span>
                  <span className="font-mono text-[12px] text-[#16181D] dark:text-[#EEF0F4]">
                    refTag#{correlationTag}
                  </span>
                </div>
                <div className="text-right min-w-0">
                  <span className="text-[#5A606D] dark:text-[#9DA7BB] text-[12px] block">Google Drive ID</span>
                  <span className="font-mono text-[12px] text-[#5A606D] dark:text-[#9DA7BB] truncate block max-w-[200px]">
                    {file.ref.fileId}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Text/Content Preview Snippet */}
          {file.previewText && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4] flex items-center gap-1.5">
                  <FileText className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
                  <span>Content preview</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowTextPreview(!showTextPreview)}
                  className="text-[12px] text-[#1E4DD8] dark:text-[#60a5fa] hover:underline font-medium cursor-pointer"
                >
                  {showTextPreview ? 'Collapse' : 'Expand preview'}
                </button>
              </div>
              <div
                className={`bg-[#0B101B] text-[#EEF0F4] p-3 rounded-lg text-[12px] font-mono border border-[#EEF0F4]/10 whitespace-pre-wrap overflow-hidden ${
                  showTextPreview ? 'max-h-60 overflow-y-auto' : 'max-h-24'
                }`}
              >
                {file.previewText}
              </div>
            </div>
          )}

          {/* Actions */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
                Available actions
              </h4>
              <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                Scoped to granted OAuth permissions
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {/* OPEN */}
              <ActionButton
                action={resolvedActions.get(FileAction.OPEN)!}
                label={file.isFolder ? 'Open folder' : 'Open preview'}
                icon={<ExternalLink className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />}
                onClick={() => {
                  if (file.isFolder) {
                    navigateToFolder(file.ref.fileId);
                    onClose();
                  } else if (onOpenQuickLook) {
                    onOpenQuickLook(file);
                  } else {
                    setShowTextPreview(true);
                  }
                }}
              />

              {/* DOWNLOAD */}
              <ActionButton
                action={resolvedActions.get(FileAction.DOWNLOAD)!}
                label="Download"
                icon={<Download className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />}
                onClick={() => {
                  downloadFile(file);
                  onClose();
                }}
              />

              {/* EXPORT */}
              <ActionButton
                action={resolvedActions.get(FileAction.EXPORT)!}
                label="Export as PDF"
                icon={<FileSpreadsheet className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />}
                onClick={() => handleExport('PDF')}
              />

              {/* RENAME */}
              <ActionButton
                action={resolvedActions.get(FileAction.RENAME)!}
                label="Rename"
                icon={<Edit2 className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />}
                onClick={() => {
                  onClose();
                  onOpenRename(file);
                }}
              />

              {/* MOVE */}
              <ActionButton
                action={resolvedActions.get(FileAction.MOVE)!}
                label="Move to folder"
                icon={<FolderInput className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />}
                onClick={() => {
                  onClose();
                  if (onOpenMove) onOpenMove(file);
                }}
              />

              {/* COPY */}
              <ActionButton
                action={resolvedActions.get(FileAction.COPY)!}
                label="Duplicate"
                icon={<Copy className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />}
                onClick={() => {
                  copyFile(file, file.parentFolderId);
                  onClose();
                }}
              />

              {/* STAR / UNSTAR */}
              <ActionButton
                action={resolvedActions.get(FileAction.STAR)!}
                label={file.isStarred ? 'Remove star' : 'Add star'}
                icon={<Star className={`w-4 h-4 stroke-[1.5] ${file.isStarred ? 'text-[#f59e0b] fill-[#f59e0b]' : 'text-[#5A606D] dark:text-[#9DA7BB]'}`} />}
                onClick={() => toggleStar(file)}
              />

              {/* OFFLINE PINNING */}
              {!file.isFolder && (
                <ActionButton
                  action={{ action: FileAction.DOWNLOAD, available: accountCapabilities.grantsOfflineAccess === true }}
                  label={file.isOfflineAvailable ? 'Unpin offline copy' : 'Pin for offline'}
                  icon={<CheckCircle2 className={`w-4 h-4 stroke-[1.5] ${file.isOfflineAvailable ? 'text-[#16a34a]' : 'text-[#5A606D] dark:text-[#9DA7BB]'}`} />}
                  onClick={() => toggleOffline(file)}
                />
              )}

              {/* SHARE */}
              <ActionButton
                action={
                  file.webViewLink
                    ? resolvedActions.get(FileAction.SHARE)!
                    : {
                        action: FileAction.SHARE,
                        available: false,
                        reason: {
                          type: 'FileCannot',
                          explanation: 'No share link available for this file',
                        },
                      }
                }
                label={copiedLink ? 'Link copied' : 'Copy Drive link'}
                icon={copiedLink ? <CheckCircle2 className="w-4 h-4 stroke-[1.5] text-[#16a34a]" /> : <Share2 className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />}
                onClick={handleCopyLink}
              />

              {/* REVISIONS */}
              <ActionButton
                action={resolvedActions.get(FileAction.VIEW_REVISIONS)!}
                label="Version history"
                icon={<History className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />}
                onClick={() => {
                  onClose();
                  onOpenRevisions(file);
                }}
              />

              {/* TRASH / RESTORE */}
              {file.isTrashed ? (
                <ActionButton
                  action={resolvedActions.get(FileAction.RESTORE)!}
                  label="Restore from trash"
                  icon={<RotateCcw className="w-4 h-4 stroke-[1.5] text-[#16a34a]" />}
                  onClick={() => {
                    restoreFile(file);
                    onClose();
                  }}
                />
              ) : (
                <ActionButton
                  action={resolvedActions.get(FileAction.TRASH)!}
                  label="Move to trash"
                  icon={<Trash2 className="w-4 h-4 stroke-[1.5] text-[#dc2626]" />}
                  onClick={() => {
                    trashFile(file);
                    onClose();
                  }}
                />
              )}

              {/* DELETE PERMANENTLY */}
              {file.isTrashed && (
                <ActionButton
                  action={resolvedActions.get(FileAction.DELETE_PERMANENTLY)!}
                  label="Delete permanently"
                  icon={<AlertTriangle className="w-4 h-4 stroke-[1.5] text-[#dc2626]" />}
                  onClick={() => {
                    onClose();
                    onOpenDeleteConfirm(file);
                  }}
                  destructive
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ActionButtonProps {
  action?: ActionAvailability;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  destructive?: boolean;
}

const ActionButton: React.FC<ActionButtonProps> = ({
  action,
  label,
  icon,
  onClick,
  destructive = false,
}) => {
  if (!action || !action.available) {
    const reasonText =
      !action
        ? 'Unavailable for this file type'
        : action.reason?.type === 'ScopeInsufficient'
        ? `Requires scope (${action.reason.feature})`
        : action.reason?.type === 'FileCannot'
        ? action.reason.explanation
        : 'File is in trash';

    return (
      <div className="p-2.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] opacity-60 flex flex-col justify-between cursor-not-allowed">
        <div className="flex items-center gap-2 text-[#5A606D] dark:text-[#9DA7BB] font-medium">
          <div className="opacity-60">{icon}</div>
          <span className="line-through">{label}</span>
        </div>
        <div className="mt-1 flex items-start gap-1 text-[12px] text-[#5A606D] dark:text-[#9DA7BB] font-normal">
          <Info className="w-3.5 h-3.5 stroke-[1.5] shrink-0 mt-0.5" />
          <span>{reasonText}</span>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={onClick}
      className={`p-2.5 rounded-lg border text-left flex items-center justify-between font-medium transition-colors cursor-pointer ${
        destructive
          ? 'border-[#fecaca] dark:border-[#5f2226] bg-[#fef2f2] dark:bg-[#2a1416] hover:bg-[#fee2e2] dark:hover:bg-[#3a1a1d] text-[#dc2626] dark:text-[#fca5a5]'
          : 'border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] text-[#16181D] dark:text-[#EEF0F4]'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {icon}
        <span className="text-[13px]">{label}</span>
      </div>
    </button>
  );
};
