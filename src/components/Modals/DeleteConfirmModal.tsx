import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { CloudFile } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';

interface DeleteConfirmModalProps {
  file: CloudFile;
  onClose: () => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({ file, onClose }) => {
  const { deletePermanently } = useFileManager();

  const handleConfirm = () => {
    deletePermanently(file);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#16181D]/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#ffffff] dark:bg-[#121928] rounded-xl max-w-md w-full border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_24px_48px_rgba(23,23,23,0.16)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] p-6 space-y-4 text-[#16181D] dark:text-[#EEF0F4]"
      >
        <div className="w-10 h-10 rounded-lg bg-[#fef2f2] dark:bg-[#2a1416] border border-[#fecaca] dark:border-[#5f2226] flex items-center justify-center text-[#dc2626] dark:text-[#fca5a5]">
          <AlertTriangle className="w-5 h-5 stroke-[1.5]" />
        </div>

        <div>
          <h3 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-base">
            Permanently delete this file?
          </h3>
          <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 leading-relaxed">
            "{file.name}" will be deleted permanently from Google Drive. This cannot be undone.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DCE0EC] dark:border-[#222C42]">
          <button
            onClick={onClose}
            className="px-4 py-2 text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="px-4 py-2 text-[13px] font-medium bg-[#dc2626] hover:bg-[#b91c1c] text-white rounded-lg transition-colors cursor-pointer"
          >
            Delete permanently
          </button>
        </div>
      </div>
    </div>
  );
};
