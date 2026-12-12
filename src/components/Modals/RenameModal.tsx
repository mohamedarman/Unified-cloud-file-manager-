import React, { useState } from 'react';
import { X, Edit2, AlertCircle } from 'lucide-react';
import { CloudFile } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';

interface RenameModalProps {
  file: CloudFile;
  onClose: () => void;
}

const INVALID_CHARS_REGEX = /[\\/:*?"<>|]/;

export const RenameModal: React.FC<RenameModalProps> = ({ file, onClose }) => {
  const { renameFile } = useFileManager();
  const [name, setName] = useState(file.name);
  const [error, setError] = useState<string | null>(null);

  const validateName = (val: string): string | null => {
    const trimmed = val.trim();
    if (!trimmed) return 'Name cannot be empty.';
    if (trimmed.length > 255) return 'Name exceeds maximum length (255 characters).';
    if (INVALID_CHARS_REGEX.test(trimmed)) {
      return 'Name cannot contain special characters (\\ / : * ? " < > |).';
    }
    if (trimmed === '.' || trimmed === '..' || trimmed.includes('../') || trimmed.includes('..\\')) {
      return 'Path traversal sequences are not allowed.';
    }
    return null;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    if (error) {
      setError(validateName(val));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateName(name);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (name.trim() !== file.name) {
      renameFile(file, name.trim());
    }
    onClose();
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
          <div className="flex items-center gap-2.5">
            <Edit2 className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
            <h3 className="font-medium text-[#16181D] dark:text-[#EEF0F4] text-sm">Rename item</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close rename modal"
            className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#ECEEF4] dark:hover:bg-[#1f1f24] cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
              File or folder name
            </label>
            <input
              type="text"
              value={name}
              onChange={handleChange}
              autoFocus
              maxLength={255}
              aria-invalid={!!error}
              className={`w-full bg-[#F5F6FA] dark:bg-[#0B101B] border rounded-lg px-3 py-2 text-[13px] text-[#16181D] dark:text-[#EEF0F4] outline-none transition-colors ${
                error
                  ? 'border-[#dc2626] focus:border-[#dc2626]'
                  : 'border-[#DCE0EC] dark:border-[#222C42] focus:border-[#1E4DD8]'
              }`}
            />
            {error && (
              <p role="alert" className="text-[12px] text-[#dc2626] dark:text-[#f87171] mt-1.5 flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-3.5 h-3.5 stroke-[1.5] shrink-0" />
                <span>{error}</span>
              </p>
            )}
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
              disabled={!name.trim() || !!error}
              className="px-4 py-2 text-[13px] font-medium bg-[#16181D] hover:bg-[#2a2a2a] dark:bg-[#EEF0F4] dark:hover:bg-[#d4d4d4] text-[#ffffff] dark:text-[#16181D] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              Save name
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
