import React, { useState, useMemo } from 'react';
import {
  Search,
  X,
  Layers,
  FileQuestion,
  Filter,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { CloudFile, ProviderId, PROVIDERS, cacheKey } from '../../types';
import { FileItemCard } from '../FileBrowser/FileItemCard';
import { FileItemRow } from '../FileBrowser/FileItemRow';

interface CrossAccountSearchViewProps {
  onOpenDetails: (file: CloudFile) => void;
}

export const CrossAccountSearchView: React.FC<CrossAccountSearchViewProps> = ({
  onOpenDetails,
}) => {
  const { files, accounts, searchQuery, setSearchQuery, viewMode } = useFileManager();

  const [selectedProvider, setSelectedProvider] = useState<ProviderId | 'ALL'>('ALL');
  const [selectedMimeType, setSelectedMimeType] = useState<string>('ALL');

  const suggestedQueries = [
    'Roadmap',
    'Budget',
    'Strategy',
    'Autumn',
    'Tax',
    'Research',
    'Dataset',
    'Presentation',
  ];

  // Perform search across all accounts
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];

    const q = searchQuery.toLowerCase().trim();

    return files.filter((file) => {
      if (file.isTrashed) return false;

      // Provider filter
      if (selectedProvider !== 'ALL' && file.ref.provider !== selectedProvider) {
        return false;
      }

      // MIME type filter
      if (selectedMimeType === 'DOCS') {
        if (
          file.isFolder ||
          (!file.mimeType.includes('document') &&
            !file.mimeType.includes('sheet') &&
            !file.mimeType.includes('presentation') &&
            !file.mimeType.includes('pdf'))
        ) {
          return false;
        }
      } else if (selectedMimeType === 'MEDIA') {
        if (
          file.isFolder ||
          (!file.mimeType.startsWith('image/') && !file.mimeType.startsWith('video/'))
        ) {
          return false;
        }
      }

      return (
        file.name.toLowerCase().includes(q) ||
        file.mimeType.toLowerCase().includes(q) ||
        (file.previewText && file.previewText.toLowerCase().includes(q))
      );
    });
  }, [files, searchQuery, selectedProvider, selectedMimeType]);

  return (
    <div className="flex-1 overflow-y-auto p-6 pb-28 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150">
      {/* Search Header */}
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="text-center space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-[#16181D] dark:text-[#EEF0F4]">
            Cross-Gmail Drive search
          </h1>
          <p className="text-[14px] text-[#5A606D] dark:text-[#9DA7BB]">
            Instant search across all linked Gmail Google Drive accounts
          </p>
        </div>

        {/* Search Input */}
        <div className="relative flex items-center">
          <Search className="w-4 h-4 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files across Gmail Drives"
            autoFocus
            className="w-full h-11 pl-10 pr-10 text-[14px] bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] focus:border-[#1E4DD8] dark:focus:border-[#5B8DEF] rounded-xl outline-none transition-colors duration-150 placeholder:text-[#8E95A2] dark:placeholder:text-[#7D879C] text-[#16181D] dark:text-[#EEF0F4]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 p-1 text-[#5A606D] hover:text-[#16181D] dark:hover:text-[#EEF0F4] rounded-md cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[1.5]" />
            </button>
          )}
        </div>

        {/* Suggested Queries */}
        {!searchQuery && (
          <div className="pt-2 text-center">
            <span className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] font-medium mr-2">Suggestions:</span>
            <div className="inline-flex flex-wrap gap-1.5 justify-center mt-1">
              {suggestedQueries.map((q) => (
                <button
                  key={q}
                  onClick={() => setSearchQuery(q)}
                  className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] hover:border-[#1E4DD8] dark:hover:border-[#5B8DEF] text-[12px] text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Filters */}
        {searchQuery && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px]">
            {/* Provider Filter */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              <button
                onClick={() => setSelectedProvider('ALL')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  selectedProvider === 'ALL'
                    ? 'bg-[#1E4DD8] dark:bg-[#5B8DEF] text-[#FFFFFF] dark:text-[#0B101B]'
                    : 'bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] text-[#5A606D] dark:text-[#9DA7BB] hover:bg-[#ECEEF4] dark:hover:bg-[#182236]'
                }`}
              >
                All accounts ({accounts.length})
              </button>

              {(Object.keys(PROVIDERS) as ProviderId[]).map((pId) => {
                const prov = PROVIDERS[pId];
                const count = files.filter((f) => f.ref.provider === pId && !f.isTrashed).length;
                if (count === 0) return null;

                return (
                  <button
                    key={pId}
                    onClick={() => setSelectedProvider(pId)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                      selectedProvider === pId
                        ? 'bg-[#1E4DD8] dark:bg-[#5B8DEF] text-[#FFFFFF] dark:text-[#0B101B]'
                        : 'bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] text-[#5A606D] dark:text-[#9DA7BB] hover:bg-[#ECEEF4] dark:hover:bg-[#182236]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: prov.brandColor }}
                    />
                    <span>{prov.shortName}</span>
                  </button>
                );
              })}
            </div>

            {/* Type Filter */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => setSelectedMimeType('ALL')}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                  selectedMimeType === 'ALL'
                    ? 'bg-[#ECEEF4] dark:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4]'
                    : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
                }`}
              >
                All formats
              </button>
              <button
                onClick={() => setSelectedMimeType('DOCS')}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                  selectedMimeType === 'DOCS'
                    ? 'bg-[#ECEEF4] dark:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4]'
                    : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
                }`}
              >
                Docs
              </button>
              <button
                onClick={() => setSelectedMimeType('MEDIA')}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                  selectedMimeType === 'MEDIA'
                    ? 'bg-[#ECEEF4] dark:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4]'
                    : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
                }`}
              >
                Media
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Results View */}
      {searchQuery && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[12px] text-[#5A606D] dark:text-[#9DA7BB] px-1">
            <span>
              Found <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">{searchResults.length}</strong> matching files across Gmail Drives
            </span>
            <span className="text-[12px] text-[#8E95A2] dark:text-[#7D879C]">
              Per-account query fan-out
            </span>
          </div>

          {searchResults.length === 0 ? (
            <div className="p-12 text-center text-[#5A606D] dark:text-[#9DA7BB] bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42]">
              <FileQuestion className="w-10 h-10 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] mx-auto mb-2.5" />
              <p className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm">No matching files found</p>
              <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-0.5">
                Try refining your search query or adjusting the format filter.
              </p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {searchResults.map((file) => (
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
                <tbody>
                  {searchResults.map((file) => (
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
      )}
    </div>
  );
};
