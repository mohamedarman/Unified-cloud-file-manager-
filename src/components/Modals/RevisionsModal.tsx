import React, { useEffect, useState } from 'react';
import { X, History, User, Clock, RefreshCw } from 'lucide-react';
import { CloudFile, FileRevision } from '../../types';
import { formatDate, humanReadableBytes } from '../../utils/formatters';
import { cloudProviderService } from '../../services/cloudProviderService';
import { useFileManager } from '../../context/FileManagerContext';

interface RevisionsModalProps {
  file: CloudFile;
  onClose: () => void;
}

export const RevisionsModal: React.FC<RevisionsModalProps> = ({ file, onClose }) => {
  const { accounts } = useFileManager();
  const [revisions, setRevisions] = useState<FileRevision[]>(file.revisions || []);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const account = accounts.find((a) => a.localId === file.ref.accountId);

  useEffect(() => {
    let cancelled = false;
    const loadLiveRevisions = async () => {
      if (!account || !cloudProviderService.hasLiveToken(file.ref.accountId)) {
        return;
      }
      setLoading(true);
      setErrorMessage(null);
      try {
        const liveRevs = await cloudProviderService.fetchRevisions(account, file);
        if (!cancelled) {
          setRevisions(liveRevs);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to load revisions from Google Drive'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void loadLiveRevisions();
    return () => {
      cancelled = true;
    };
  }, [account, file]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#ffffff] dark:bg-[#121928] rounded-xl max-w-lg w-full border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_24px_48px_rgba(23,23,23,0.16)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] p-5 space-y-4 text-[#16181D] dark:text-[#EEF0F4]"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div className="flex items-center gap-2.5 min-w-0">
            <History className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">Version history</h3>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] truncate max-w-xs">{file.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close version history"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">
            <RefreshCw className="w-4 h-4 stroke-[1.5] animate-spin text-[#1E4DD8]" />
            <span>Querying Google Drive revisions...</span>
          </div>
        ) : errorMessage ? (
          <div className="p-3 rounded-lg bg-[#fef2f2] dark:bg-[#2a1416] border border-[#fecaca] dark:border-[#5f2226] text-[12px] text-[#dc2626] dark:text-[#fca5a5]">
            {errorMessage}
          </div>
        ) : revisions.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">
            No revision history returned by Google Drive for this file.
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {revisions.map((rev, index) => (
              <div
                key={rev.id}
                className="p-3 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#F5F6FA] dark:bg-[#0B101B] flex items-center justify-between text-[13px]"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#16181D] dark:text-[#EEF0F4]">
                      Revision {revisions.length - index}
                    </span>
                    {(index === 0 || rev.label) && (
                      <span className="text-[12px] font-medium px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#16a34a] dark:bg-[#122619] dark:text-[#4ade80] border border-[#A7F3D0] dark:border-[#1f442c]">
                        {rev.label || 'Latest'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5 stroke-[1.5]" />
                      {rev.modifiedBy || account?.displayEmail || 'Unknown'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5 stroke-[1.5]" />
                      {formatDate(rev.modifiedTimeMillis)}
                    </span>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-[12px] text-[#5A606D] dark:text-[#9DA7BB] shrink-0">
                  {humanReadableBytes(rev.sizeBytes)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
