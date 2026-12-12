import React, { useState } from 'react';
import { X, FolderInput, Folder } from 'lucide-react';
import { toast } from 'sonner';
import { CloudFile } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { wouldMoveCreateFolderCycle } from '../../utils/fileManagerLogic';

interface MoveModalProps {
  file: CloudFile;
  onClose: () => void;
}

export const MoveModal: React.FC<MoveModalProps> = ({ file, onClose }) => {
  const { files, moveFile } = useFileManager();

  const candidateFolders = files.filter(
    (f) =>
      f.ref.accountId === file.ref.accountId &&
      f.isFolder &&
      !f.isTrashed &&
      f.ref.fileId !== file.ref.fileId &&
      (!file.isFolder ||
        !wouldMoveCreateFolderCycle(
          file.ref.fileId,
          f.ref.fileId,
          file.ref.accountId,
          files
        ))
  );

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(
    file.parentFolderId
  );
  const [isMoving, setIsMoving] = useState(false);

  const handleMove = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsMoving(true);
    try {
      await moveFile(file, selectedFolderId);
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to move item.');
    } finally {
      setIsMoving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#ffffff] dark:bg-[#121928] rounded-xl max-w-md w-full border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_24px_48px_rgba(23,23,23,0.16)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] p-5 space-y-4 text-[#16181D] dark:text-[#EEF0F4]"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderInput className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">Move item</h3>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] truncate max-w-xs">
                {file.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close move modal"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <form onSubmit={handleMove} className="space-y-4">
          <div>
            <label className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
              Destination folder in account
            </label>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              <div
                onClick={() => setSelectedFolderId(null)}
                className={`p-2.5 rounded-lg border text-[13px] cursor-pointer flex items-center gap-2 transition-colors ${
                  selectedFolderId === null
                    ? 'border-[#1E4DD8] bg-[#ECEEF4] dark:bg-[#182236] font-medium text-[#16181D] dark:text-[#EEF0F4]'
                    : 'border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#0B101B] text-[#5A606D] dark:text-[#9DA7BB]'
                }`}
              >
                <Folder className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
                <span>My Drive (Root)</span>
              </div>

              {candidateFolders.map((f) => (
                <div
                  key={f.ref.fileId}
                  onClick={() => setSelectedFolderId(f.ref.fileId)}
                  className={`p-2.5 rounded-lg border text-[13px] cursor-pointer flex items-center gap-2 transition-colors ${
                    selectedFolderId === f.ref.fileId
                      ? 'border-[#1E4DD8] bg-[#ECEEF4] dark:bg-[#182236] font-medium text-[#16181D] dark:text-[#EEF0F4]'
                      : 'border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#F5F6FA] dark:hover:bg-[#0B101B] text-[#5A606D] dark:text-[#9DA7BB]'
                  }`}
                >
                  <Folder className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
                  <span className="truncate">{f.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DCE0EC] dark:border-[#222C42]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] rounded-lg cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isMoving}
              className="px-4 py-2 text-[13px] font-medium bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] disabled:opacity-60 text-[#ffffff] dark:text-[#16181D] rounded-lg transition-colors cursor-pointer"
            >
              {isMoving ? 'Moving...' : 'Move here'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
