import React, { useState } from 'react';
import { X, UploadCloud, Folder, AlertCircle, Check } from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { LocalAccountId } from '../../types';
import { humanReadableBytes } from '../../utils/formatters';

interface UploadModalProps {
  onClose: () => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({ onClose }) => {
  const { accounts, files, quotas, activeAccountId, uploadFile } = useFileManager();

  const [selectedAccountId, setSelectedAccountId] = useState<LocalAccountId>(
    activeAccountId === 'ALL' ? accounts[0]?.localId || 1 : activeAccountId
  );
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedAccount = accounts.find((a) => a.localId === selectedAccountId);
  const quota = quotas[selectedAccountId];

  // List folders in this account
  const accountFolders = files.filter(
    (f) => f.ref.accountId === selectedAccountId && f.isFolder && !f.isTrashed
  );

  const isUnlimited = quota?.limitBytes === null || quota?.limitBytes === undefined;
  const freeBytes = isUnlimited
    ? Infinity
    : Math.max(0, (quota?.limitBytes || 0) - (quota?.usedBytes || 0));

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500 MB limit
  const DANGEROUS_EXTENSIONS = ['.exe', '.bat', '.cmd', '.sh', '.msi', '.vbs', '.scr', '.com'];

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_SIZE) {
      return `File exceeds the maximum upload size of 500 MB (${humanReadableBytes(file.size)}).`;
    }
    const nameLower = file.name.toLowerCase();
    for (const ext of DANGEROUS_EXTENSIONS) {
      if (nameLower.endsWith(ext)) {
        return `Files with extension "${ext}" are restricted for security precautions.`;
      }
    }
    return null;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const valError = validateFile(file);
      if (valError) {
        setError(valError);
        setSelectedFile(null);
      } else {
        setSelectedFile(file);
        setError(null);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const valError = validateFile(file);
      if (valError) {
        setError(valError);
        setSelectedFile(null);
      } else {
        setSelectedFile(file);
        setError(null);
      }
    }
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile) return;

    const valError = validateFile(selectedFile);
    if (valError) {
      setError(valError);
      return;
    }

    if (!isUnlimited && selectedFile.size > freeBytes) {
      setError(
        `File size (${humanReadableBytes(selectedFile.size)}) exceeds free storage (${humanReadableBytes(freeBytes)}) in ${selectedAccount?.badgeLabel || 'this account'}.`
      );
      return;
    }

    try {
      setIsUploading(true);
      setError(null);
      await uploadFile(selectedAccountId, selectedFolderId, selectedFile);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#ffffff] dark:bg-[#121928] rounded-xl max-w-lg w-full border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_24px_48px_rgba(23,23,23,0.16)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] p-6 space-y-5 text-[#16181D] dark:text-[#EEF0F4]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div>
            <h3 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-base">
              Upload to Google Drive
            </h3>
            <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
              Direct transfer to selected Gmail account
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close upload dialog"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#fef2f2] dark:bg-[#2a1416] border border-[#fecaca] dark:border-[#5f2226] text-[#dc2626] dark:text-[#fca5a5] text-[12px] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 stroke-[1.5] shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Account Target */}
        <div>
          <label className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
            Target Gmail account
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {accounts.map((acc) => {
              const isSelected = acc.localId === selectedAccountId;
              return (
                <div
                  key={acc.localId}
                  onClick={() => {
                    setSelectedAccountId(acc.localId);
                    setSelectedFolderId(null);
                  }}
                  className={`p-2.5 rounded-lg border text-[12px] cursor-pointer transition-colors flex items-center justify-between ${
                    isSelected
                      ? 'border-[#1E4DD8] bg-[#ECEEF4] dark:bg-[#182236]'
                      : 'border-[#DCE0EC] dark:border-[#222C42] hover:border-[#d4d4d4] dark:hover:border-[#34343b] bg-[#F5F6FA] dark:bg-[#0B101B]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: acc.color }}
                    />
                    <div className="truncate">
                      <div className="font-medium text-[#16181D] dark:text-[#EEF0F4] truncate">
                        {acc.badgeLabel}
                      </div>
                      <div className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] truncate">
                        {acc.displayEmail}
                      </div>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF] shrink-0" />}
                </div>
              );
            })}
          </div>

          {/* Account Storage Gauge */}
          {selectedAccount && quota && (
            <div className="mt-2 text-[12px] text-[#5A606D] dark:text-[#9DA7BB] flex items-center justify-between px-1">
              <span>Remaining in {selectedAccount.badgeLabel}</span>
              <span className="font-mono tabular-nums font-medium text-[#16181D] dark:text-[#EEF0F4]">
                {isUnlimited ? 'Unlimited' : `${humanReadableBytes(freeBytes)} free of ${humanReadableBytes(quota.limitBytes)}`}
              </span>
            </div>
          )}
        </div>

        {/* 2. Destination Folder */}
        <div>
          <label className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
            Destination folder
          </label>
          <select
            value={selectedFolderId || ''}
            onChange={(e) => setSelectedFolderId(e.target.value || null)}
            className="w-full bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-3 py-2 text-[13px] text-[#16181D] dark:text-[#EEF0F4] outline-none focus:border-[#1E4DD8]"
          >
            <option value="">My Drive (Root)</option>
            {accountFolders.map((f) => (
              <option key={f.ref.fileId} value={f.ref.fileId}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Drag and Drop Zone */}
        <div>
          <label className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
            File to upload
          </label>
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`border border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center transition-colors cursor-pointer ${
              dragActive
                ? 'border-[#1E4DD8] bg-[#ECEEF4] dark:bg-[#182236]'
                : 'border-[#d4d4d4] dark:border-[#34343b] hover:border-[#a3a3a3] dark:hover:border-[#52525b] bg-[#F5F6FA] dark:bg-[#0B101B]'
            }`}
          >
            <UploadCloud className="w-8 h-8 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] mb-2" />
            {selectedFile ? (
              <div>
                <p className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4]">{selectedFile.name}</p>
                <p className="text-[12px] font-mono tabular-nums text-[#5A606D] dark:text-[#9DA7BB]">
                  {humanReadableBytes(selectedFile.size)} · {selectedFile.type || 'binary'}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
                  Drag and drop a file, or{' '}
                  <label className="text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline cursor-pointer">
                    browse
                    <input
                      type="file"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </p>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1">
                  Transfers directly to Google Drive
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DCE0EC] dark:border-[#222C42]">
          <button
            onClick={onClose}
            disabled={isUploading}
            className="px-4 py-2 text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleUploadSubmit}
            disabled={!selectedFile || isUploading}
            className="px-4 py-2 text-[13px] font-medium bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] text-[#ffffff] dark:text-[#16181D] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
          >
            {isUploading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <span>Upload file</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
