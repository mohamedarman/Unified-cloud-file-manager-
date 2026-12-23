import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Upload,
  FolderPlus,
  LayoutGrid,
  List,
  ArrowUpDown,
  ChevronRight,
  Home,
  ArrowLeft,
  Trash2,
  Download,
  CheckSquare,
  FileQuestion,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  Folder,
  Layers,
  X,
  Filter,
  Eye,
  SlidersHorizontal,
  CloudUpload,
  Plus,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { useFileManager, SortOption } from '../../context/FileManagerContext';
import { AccountState, CloudFile, cacheKey } from '../../types';
import { cloudProviderService } from '../../services/cloudProviderService';
import { FileItemCard } from './FileItemCard';
import { FileItemRow } from './FileItemRow';
import { EmptyDriveIllustration } from '../common/BrandGraphics';
import { toast } from 'sonner';

interface FileBrowserProps {
  onOpenUpload: () => void;
  onOpenNewFolder: () => void;
  onOpenDetails: (file: CloudFile) => void;
  onOpenQuickLook?: (file: CloudFile) => void;
  onOpenMove?: (file: CloudFile) => void;
  onOpenAddAccount?: () => void;
}

function isDocumentFile(file: CloudFile): boolean {
  if (file.isFolder) return false;
  const mime = file.mimeType.toLowerCase();
  const name = file.name.toLowerCase();
  return (
    mime.includes('document') ||
    mime.includes('sheet') ||
    mime.includes('pdf') ||
    mime.includes('presentation') ||
    mime.includes('text/') ||
    mime.includes('csv') ||
    mime.includes('json') ||
    mime.includes('officedocument') ||
    mime.includes('msword') ||
    mime.includes('ms-excel') ||
    mime.includes('ms-powerpoint') ||
    mime.includes('opendocument') ||
    mime.includes('rtf') ||
    /\.(pdf|docx?|xlsx?|pptx?|txt|md|csv|rtf|odt|ods|odp)$/i.test(name)
  );
}

export const FileBrowser: React.FC<FileBrowserProps> = ({
  onOpenUpload,
  onOpenNewFolder,
  onOpenDetails,
  onOpenQuickLook,
  onOpenAddAccount,
}) => {
  const {
    files,
    accounts,
    activeAccountId,
    setActiveAccountId,
    activeProvider,
    currentTab,
    currentFolderId,
    navigateToFolder,
    navigateBack,
    folderHistory,
    searchQuery,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    filterOption,
    setFilterOption,
    selectedFileKeys,
    selectAllFiles,
    clearSelection,
    downloadFile,
    trashFile,
    uploadFile,
    syncAccount,
    syncAllAccounts,
    syncStatuses,
    setSearchQuery,
  } = useFileManager();

  const [isSyncingBrowser, setIsSyncingBrowser] = useState(false);

  const handleBrowserSync = async () => {
    if (accounts.length === 0) return;
    setIsSyncingBrowser(true);
    try {
      if (activeAccountId !== 'ALL') {
        await syncAccount(activeAccountId);
      } else {
        await syncAllAccounts();
      }
      toast.success('Google Drive files synchronized');
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to synchronize Google Drive files'
      );
    } finally {
      setIsSyncingBrowser(false);
    }
  };

  // Density control (comfortable vs compact)
  const [density, setDensity] = useState<'comfortable' | 'compact'>(() => {
    return (localStorage.getItem('ucfm_view_density') as 'comfortable' | 'compact') || 'comfortable';
  });

  const toggleDensity = () => {
    const next = density === 'comfortable' ? 'compact' : 'comfortable';
    setDensity(next);
    localStorage.setItem('ucfm_view_density', next);
    toast.success(`View density set to ${next}`);
  };

  // Drag and drop overlay state
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const dragCounter = useRef(0);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      setIsDraggingOver(false);
      dragCounter.current = 0;
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    dragCounter.current = 0;

    const droppedFiles = Array.from(e.dataTransfer.files);
    if (droppedFiles.length === 0) return;

    // Pick target account: active account or first available
    const targetAccountId =
      activeAccountId !== 'ALL'
        ? activeAccountId
        : accounts[0]?.localId;

    if (!targetAccountId) {
      toast.error('Please connect or select a cloud account before uploading');
      return;
    }

    const acc = accounts.find((a) => a.localId === targetAccountId);

    toast.info(`Uploading ${droppedFiles.length} file(s) to ${acc?.badgeLabel || 'Drive'}...`);

    for (const f of droppedFiles) {
      try {
        await uploadFile(targetAccountId, currentFolderId, f);
        toast.success(`Uploaded "${f.name}" successfully`);
      } catch (err: any) {
        toast.error(`Failed to upload "${f.name}": ${err.message}`);
      }
    }
  };

  const currentFolder = useMemo(() => {
    if (!currentFolderId) return null;
    return files.find((f) => f.ref.fileId === currentFolderId) || null;
  }, [files, currentFolderId]);

  const activeAccount =
    activeAccountId === 'ALL'
      ? null
      : accounts.find((a) => a.localId === activeAccountId);

  // Base list of files in current scope
  const scopedBaseFiles = useMemo(() => {
    const knownFolderIds = new Set(files.filter((f) => f.isFolder).map((f) => f.ref.fileId));
    return files.filter((file) => {
      // Account filter
      if (activeAccountId !== 'ALL' && file.ref.accountId !== activeAccountId) {
        return false;
      }

      // Provider filter
      if (activeProvider !== 'ALL' && file.ref.provider !== activeProvider) {
        return false;
      }

      // Tab context
      if (currentTab === 'trash') {
        return file.isTrashed;
      }
      if (file.isTrashed) {
        return false;
      }

      if (currentTab === 'starred') {
        return file.isStarred;
      }

      // Search mode
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          file.name.toLowerCase().includes(q) ||
          file.mimeType.toLowerCase().includes(q) ||
          (file.previewText && file.previewText.toLowerCase().includes(q))
        );
      }

      // Normal folder navigation
      if (currentTab === 'files') {
        if (currentFolderId === null) {
          return file.parentFolderId === null || !knownFolderIds.has(file.parentFolderId);
        }
        return file.parentFolderId === currentFolderId;
      }

      return true;
    });
  }, [files, activeAccountId, activeProvider, currentTab, currentFolderId, searchQuery]);

  // Dynamic counts for each filter category
  const categoryCounts = useMemo(() => {
    return {
      all: scopedBaseFiles.length,
      documents: scopedBaseFiles.filter(isDocumentFile).length,
      images: scopedBaseFiles.filter(
        (f) => !f.isFolder && f.mimeType.startsWith('image/')
      ).length,
      videos: scopedBaseFiles.filter(
        (f) => !f.isFolder && f.mimeType.startsWith('video/')
      ).length,
      audio: scopedBaseFiles.filter(
        (f) =>
          !f.isFolder &&
          (f.mimeType.startsWith('audio/') ||
            f.mimeType.includes('audio') ||
            f.mimeType.includes('mpeg') ||
            f.mimeType.includes('wav'))
      ).length,
      folders: scopedBaseFiles.filter((f) => f.isFolder).length,
    };
  }, [scopedBaseFiles]);

  // Filter and Sort Pipeline
  const displayedFiles = useMemo(() => {
    return scopedBaseFiles
      .filter((file) => {
        if (filterOption === 'folders') return file.isFolder;
        if (filterOption === 'documents') {
          return isDocumentFile(file);
        }
        if (filterOption === 'images') {
          return !file.isFolder && file.mimeType.startsWith('image/');
        }
        if (filterOption === 'videos') {
          return !file.isFolder && file.mimeType.startsWith('video/');
        }
        if (filterOption === 'audio') {
          return (
            !file.isFolder &&
            (file.mimeType.startsWith('audio/') ||
              file.mimeType.includes('audio') ||
              file.mimeType.includes('mpeg') ||
              file.mimeType.includes('wav'))
          );
        }
        if (filterOption === 'media') {
          return (
            !file.isFolder &&
            (file.mimeType.startsWith('image/') ||
              file.mimeType.startsWith('video/') ||
              file.mimeType.startsWith('audio/'))
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy !== 'size_desc' && sortBy !== 'size_asc') {
          if (a.isFolder && !b.isFolder) return -1;
          if (!a.isFolder && b.isFolder) return 1;
        }

        switch (sortBy) {
          case 'name_asc':
            return a.name.localeCompare(b.name);
          case 'name_desc':
            return b.name.localeCompare(a.name);
          case 'date_desc':
            return b.modifiedTimeMillis - a.modifiedTimeMillis;
          case 'date_asc':
            return a.modifiedTimeMillis - b.modifiedTimeMillis;
          case 'size_desc':
            return (b.sizeBytes || 0) - (a.sizeBytes || 0);
          case 'size_asc':
            return (a.sizeBytes || 0) - (b.sizeBytes || 0);
          default:
            return 0;
        }
      });
  }, [scopedBaseFiles, filterOption, sortBy]);

  const handleDoubleClick = (file: CloudFile) => {
    if (file.isFolder) {
      navigateToFolder(file.ref.fileId);
    } else {
      onOpenDetails(file);
    }
  };

  // Keyboard shortcut listener for spacebar Quick Look
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If user presses Spacebar and isn't typing in an input
      if (
        e.code === 'Space' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        if (selectedFileKeys.size === 1 && onOpenQuickLook) {
          const selectedKey = Array.from(selectedFileKeys)[0];
          const found = displayedFiles.find((f) => cacheKey(f.ref) === selectedKey);
          if (found) {
            e.preventDefault();
            onOpenQuickLook(found);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFileKeys, displayedFiles, onOpenQuickLook]);

  const allVisibleKeys = useMemo(
    () => displayedFiles.map((f) => cacheKey(f.ref)),
    [displayedFiles]
  );
  const isAllSelected =
    allVisibleKeys.length > 0 &&
    allVisibleKeys.every((k) => selectedFileKeys.has(k));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      clearSelection();
    } else {
      selectAllFiles(allVisibleKeys);
    }
  };

  const scopedAccounts = useMemo(
    () =>
      activeAccountId === 'ALL'
        ? accounts
        : accounts.filter((a) => a.localId === activeAccountId),
    [accounts, activeAccountId]
  );

  const isAnySyncing =
    isSyncingBrowser ||
    scopedAccounts.some((acc) => syncStatuses[acc.localId]?.status === 'syncing');

  const failingSyncAccount = scopedAccounts.find(
    (acc) =>
      acc.state !== AccountState.CONNECTED ||
      syncStatuses[acc.localId]?.status === 'error' ||
      !cloudProviderService.hasLiveToken(acc.localId)
  );
  const failingSyncError = failingSyncAccount
    ? syncStatuses[failingSyncAccount.localId]?.errorMessage
    : undefined;

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="flex-1 flex flex-col min-h-0 h-full overflow-hidden bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150 relative"
    >
      {/* Drag & Drop Visual Overlay */}
      {isDraggingOver && (
        <div className="absolute inset-0 z-40 bg-[#0B101B]/90 backdrop-blur-xs flex flex-col items-center justify-center text-[#EEF0F4] border-2 border-dashed border-[#5B8DEF] m-4 rounded-xl">
          <div className="w-16 h-16 rounded-xl bg-[#121928] border border-[#222C42] flex items-center justify-center mb-4">
            <CloudUpload className="w-8 h-8 stroke-[1.5] text-[#5B8DEF]" />
          </div>
          <h3 className="font-display text-[18px] font-semibold">Drop files to upload</h3>
          <p className="text-[13px] text-[#9DA7BB] mt-1 max-w-sm text-center">
            Files upload to{' '}
            <strong className="font-medium text-[#EEF0F4]">
              {activeAccountId === 'ALL'
                ? accounts[0]?.badgeLabel || 'Active Drive'
                : activeAccount?.badgeLabel}
            </strong>{' '}
            {currentFolder ? `in "${currentFolder.name}"` : 'in Drive root'}
          </p>
        </div>
      )}

      {/* Top Toolbar */}
      <div className="shrink-0 bg-[#FFFFFF] dark:bg-[#121928] border-b border-[#DCE0EC] dark:border-[#222C42] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 transition-colors duration-150">
        {/* Left: Breadcrumbs / Back navigation */}
        <div className="flex items-center gap-1 text-[13px] text-[#5A606D] dark:text-[#9DA7BB] font-medium">
          {folderHistory.length > 0 && (
            <button
              onClick={navigateBack}
              className="p-1.5 hover:bg-[#ECEEF4] dark:hover:bg-[#182236] rounded-lg text-[#5A606D] dark:text-[#9DA7BB] mr-0.5 cursor-pointer transition-colors"
              title="Go back"
            >
              <ArrowLeft className="w-4 h-4 stroke-[1.5]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigateToFolder(null)}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[#ECEEF4] dark:hover:bg-[#182236] transition-colors duration-150 cursor-pointer ${
              !currentFolderId ? 'text-[#16181D] dark:text-[#EEF0F4] font-semibold' : 'text-[#5A606D] dark:text-[#9DA7BB]'
            }`}
          >
            <Home className="w-4 h-4 stroke-[1.5]" />
            <span>
              {activeAccountId === 'ALL'
                ? 'All Drives'
                : activeAccount?.badgeLabel || 'Drive'}
            </span>
          </button>

          {currentFolder && (
            <>
              <ChevronRight className="w-3.5 h-3.5 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C]" />
              <span className="font-medium text-[#16181D] dark:text-[#EEF0F4] truncate max-w-[140px] sm:max-w-xs">
                {currentFolder.name}
              </span>
            </>
          )}

          {searchQuery && (
            <>
              <ChevronRight className="w-3.5 h-3.5 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C]" />
              <span className="font-medium text-[#1E4DD8] dark:text-[#5B8DEF] bg-[#EFF4FF] dark:bg-[#182236] px-2 py-0.5 rounded-md border border-[#DCE0EC] dark:border-[#222C42]">
                "{searchQuery}"
              </span>
            </>
          )}
        </div>

        {/* Right: Actions & View Modes */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Compact Account Selector for Mobile / Tablet */}
          {accounts.length > 0 && (
            <select
              id="file-browser-account-filter"
              name="browserAccountFilter"
              aria-label="Filter files by Gmail Drive account"
              value={activeAccountId}
              onChange={(e) => {
                const val = e.target.value;
                setActiveAccountId(val === 'ALL' ? 'ALL' : Number(val));
              }}
              className="xl:hidden bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-2 py-1.5 text-[12px] text-[#16181D] dark:text-[#EEF0F4] outline-none max-w-[130px] cursor-pointer"
            >
              <option value="ALL">All Drives ({accounts.length})</option>
              {accounts.map((acc) => (
                <option key={acc.localId} value={acc.localId}>
                  {acc.badgeLabel}
                </option>
              ))}
            </select>
          )}

          {/* Live Sync Trigger */}
          {accounts.length > 0 && (
            <button
              type="button"
              onClick={() => void handleBrowserSync()}
              disabled={isAnySyncing}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] text-[12px] font-medium transition-colors disabled:opacity-50 cursor-pointer"
              title="Sync Google Drive files now"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 stroke-[1.5] ${
                  isAnySyncing ? 'animate-spin text-[#1E4DD8] dark:text-[#5B8DEF]' : 'text-[#5A606D] dark:text-[#9DA7BB]'
                }`}
              />
              <span className="hidden sm:inline">{isAnySyncing ? 'Syncing' : 'Sync'}</span>
            </button>
          )}

          {/* Quick Gmail Account Switcher when multiple Drives are linked */}
          {accounts.length > 1 && (
            <div className="hidden xl:flex items-center gap-0.5 bg-[#F5F6FA] dark:bg-[#0B101B] p-1 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] text-[12px]">
              <button
                type="button"
                onClick={() => setActiveAccountId('ALL')}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                  activeAccountId === 'ALL'
                    ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                    : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
                }`}
              >
                All ({accounts.length})
              </button>
              {accounts.slice(0, 3).map((acc) => (
                <button
                  type="button"
                  key={acc.localId}
                  onClick={() => setActiveAccountId(acc.localId)}
                  className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                    activeAccountId === acc.localId
                      ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                      : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: acc.color }} />
                  <span className="truncate max-w-[84px]">{acc.badgeLabel}</span>
                </button>
              ))}
            </div>
          )}

          {/* Sort Selector */}
          <div className="flex items-center gap-1.5 text-[12px]">
            <ArrowUpDown className="w-3.5 h-3.5 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
            <select
              id="file-browser-sort"
              name="fileSortBy"
              aria-label="Sort files"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg px-2.5 py-1.5 text-[12px] text-[#16181D] dark:text-[#EEF0F4] outline-none hover:bg-[#F5F6FA] dark:hover:bg-[#182236] cursor-pointer transition-colors"
            >
              <option value="date_desc">Newest first</option>
              <option value="date_asc">Oldest first</option>
              <option value="name_asc">Name (A-Z)</option>
              <option value="name_desc">Name (Z-A)</option>
              <option value="size_desc">Largest first</option>
              <option value="size_asc">Smallest first</option>
            </select>
          </div>

          {/* Density Toggle Button */}
          <button
            onClick={toggleDensity}
            className={`p-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] transition-colors cursor-pointer ${
              density === 'compact' ? 'text-[#1E4DD8] dark:text-[#5B8DEF]' : 'text-[#5A606D] dark:text-[#9DA7BB]'
            }`}
            title={`Density: ${density}`}
          >
            <SlidersHorizontal className="w-4 h-4 stroke-[1.5]" />
          </button>

          {/* Grid / List Switch */}
          <div className="flex items-center bg-[#F5F6FA] dark:bg-[#0B101B] p-1 rounded-lg border border-[#DCE0EC] dark:border-[#222C42]">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                  : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="w-3.5 h-3.5 stroke-[1.5]" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42]'
                  : 'text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4]'
              }`}
              title="List view"
            >
              <List className="w-3.5 h-3.5 stroke-[1.5]" />
            </button>
          </div>

          {/* New Folder & Upload */}
          <button
            onClick={onOpenNewFolder}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] text-[12px] font-medium transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB]" />
            <span className="hidden md:inline">Folder</span>
          </button>

          <button
            onClick={onOpenUpload}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-[#FFFFFF] dark:text-[#0B101B] text-[12px] font-medium transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>Upload</span>
          </button>
        </div>
      </div>

      {/* Quick Filter Bar */}
      <div className="shrink-0 bg-[#FFFFFF] dark:bg-[#121928] border-b border-[#DCE0EC] dark:border-[#222C42] px-4 sm:px-6 py-2 flex items-center justify-between gap-2 overflow-x-auto transition-colors duration-150">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] hidden sm:flex items-center gap-1.5 mr-2">
            <Filter className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Type</span>
          </span>

          {[
            { id: 'all', label: 'All', count: categoryCounts.all, icon: Layers },
            { id: 'documents', label: 'Documents', count: categoryCounts.documents, icon: FileText },
            { id: 'images', label: 'Images', count: categoryCounts.images, icon: ImageIcon },
            { id: 'videos', label: 'Videos', count: categoryCounts.videos, icon: Video },
            { id: 'audio', label: 'Audio', count: categoryCounts.audio, icon: Music },
            { id: 'folders', label: 'Folders', count: categoryCounts.folders, icon: Folder },
          ].map((item) => {
            const Icon = item.icon;
            const active = filterOption === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setFilterOption(
                    item.id === 'all' ? 'all' : active ? 'all' : (item.id as typeof filterOption)
                  )
                }
                className={`h-8 flex items-center gap-1.5 px-3 rounded-lg text-[13px] transition-colors duration-150 cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#1E4DD8] dark:bg-[#5B8DEF] text-white dark:text-[#0B101B] font-medium'
                    : 'bg-[#F5F6FA] dark:bg-[#182236] hover:bg-[#ECEEF4] dark:hover:bg-[#1F2C45] text-[#5A606D] dark:text-[#9DA7BB]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>{item.label}</span>
                <span
                  className={`text-[12px] font-mono tabular-nums ${
                    active ? 'opacity-85' : 'text-[#8E95A2] dark:text-[#7D879C]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Clear Filter button if active */}
        {filterOption !== 'all' && (
          <button
            type="button"
            onClick={() => setFilterOption('all')}
            className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-[#F5F6FA] dark:hover:bg-[#182236] transition-colors duration-150 shrink-0 font-medium cursor-pointer"
          >
            <X className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Floating Batch Selection Dock */}
      {selectedFileKeys.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#0B101B] text-[#EEF0F4] px-4 py-2.5 rounded-xl shadow-[0_18px_40px_rgba(6,10,20,0.45)] border border-[#222C42] flex items-center gap-3.5 animate-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-2 text-[12px]">
            <span className="w-2 h-2 rounded-full bg-[#5B8DEF]" />
            <span className="font-medium font-mono tabular-nums">{selectedFileKeys.size} selected</span>
          </div>

          <div className="h-4 w-px bg-[#222C42]" />

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleToggleSelectAll}
              className="px-2.5 py-1 text-[12px] text-[#9DA7BB] hover:text-[#EEF0F4] hover:bg-[#182236] rounded-md transition-colors font-medium cursor-pointer"
            >
              {isAllSelected ? 'Deselect all' : 'Select all'}
            </button>

            {selectedFileKeys.size === 1 && onOpenQuickLook && (
              <button
                onClick={() => {
                  const selectedKey = Array.from(selectedFileKeys)[0];
                  const found = displayedFiles.find((f) => cacheKey(f.ref) === selectedKey);
                  if (found) onOpenQuickLook(found);
                }}
                className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#121928] hover:bg-[#182236] text-[#EEF0F4] text-[12px] font-medium border border-[#222C42] transition-colors cursor-pointer"
                title="Preview file (Space)"
              >
                <Eye className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>Quick Look</span>
              </button>
            )}

            <button
              onClick={() => {
                const selected = files.filter((f) => selectedFileKeys.has(cacheKey(f.ref)));
                selected.forEach((f) => {
                  if (!f.isFolder) downloadFile(f);
                });
                clearSelection();
                toast.success(`Downloading ${selected.length} file(s)`);
              }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#1E4DD8] hover:bg-[#1940B5] text-white text-[12px] font-medium transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Download</span>
            </button>

            <button
              onClick={() => {
                const selected = files.filter((f) => selectedFileKeys.has(cacheKey(f.ref)));
                selected.forEach((f) => trashFile(f));
                clearSelection();
                toast.success(`Moved ${selected.length} file(s) to trash`);
              }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12px] font-medium transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Trash</span>
            </button>

            <button
              onClick={clearSelection}
              className="p-1 text-[#9DA7BB] hover:text-[#EEF0F4] rounded-md transition-colors cursor-pointer ml-1"
              title="Clear selection"
            >
              <X className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>
      )}

      {/* Reconnect Banner when cached files exist without a live OAuth token */}
      {displayedFiles.length > 0 && failingSyncAccount && (
        <div className="shrink-0 mx-3 sm:mx-4 mt-2.5 px-3.5 py-2 rounded-xl bg-[#FEF3C7] dark:bg-[#2A200D] border border-[#FCD34D] dark:border-[#5C4417] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#92400E] dark:text-[#FCD34D]">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {failingSyncAccount.badgeLabel} ({failingSyncAccount.displayEmail}) OAuth session expired or missing. Reconnect to sync and preview thumbnails.
            </span>
          </div>
          {onOpenAddAccount && (
            <button
              type="button"
              onClick={onOpenAddAccount}
              className="px-2.5 py-1 rounded-md bg-[#D97706] hover:bg-[#B45309] text-white font-medium cursor-pointer shrink-0"
            >
              Reconnect Gmail Drive
            </button>
          )}
        </div>
      )}

      {/* Main Files View */}
      <div className={`flex-1 overflow-y-auto pb-28 sm:pb-28 ${density === 'compact' ? 'p-2 sm:p-3' : 'p-3 sm:p-4'}`}>
        {accounts.length === 0 ? (
          <div className="h-80 flex flex-col items-center justify-center text-[#5A606D] dark:text-[#9DA7BB] text-center px-4">
            <EmptyDriveIllustration className="w-48 h-36 mb-2 text-[#5A606D] dark:text-[#9DA7BB]" />
            <p className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-base">
              No Gmail Drive accounts connected
            </p>
            <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 max-w-sm leading-relaxed">
              Connect one or more Gmail Google Drive accounts to browse folders, preview media, and manage files together.
            </p>
            <div className="flex flex-wrap gap-2.5 mt-4 justify-center">
              {onOpenAddAccount && (
                <button
                  type="button"
                  onClick={onOpenAddAccount}
                  className="flex items-center gap-1.5 px-4 py-2 text-[13px] bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-[#FFFFFF] dark:text-[#0B101B] rounded-lg transition-colors font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span>Connect Gmail Drive</span>
                </button>
              )}
            </div>
          </div>
        ) : displayedFiles.length === 0 ? (
          <div className="h-72 flex flex-col items-center justify-center text-[#5A606D] dark:text-[#9DA7BB] text-center px-4">
            {isAnySyncing ? (
              <>
                <RefreshCw className="w-8 h-8 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF] animate-spin mb-2.5" />
                <p className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm">
                  Syncing files from Google Drive...
                </p>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 max-w-sm">
                  Fetching your Drive folders, documents, and images.
                </p>
              </>
            ) : failingSyncAccount && currentTab === 'files' && !searchQuery && filterOption === 'all' && currentFolderId === null ? (
              <>
                <AlertTriangle className="w-9 h-9 stroke-[1.5] text-[#D97706] dark:text-[#FBBF24] mb-2.5" />
                <p className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm">
                  Google Drive authorization needed for {failingSyncAccount.badgeLabel}
                </p>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 max-w-sm">
                  {failingSyncError ||
                    `Your OAuth token for ${failingSyncAccount.displayEmail} is missing or expired. Reconnect this Gmail Drive to list and preview files.`}
                </p>
                <div className="flex flex-wrap gap-2 mt-4 justify-center">
                  {onOpenAddAccount && (
                    <button
                      type="button"
                      onClick={onOpenAddAccount}
                      className="flex items-center gap-1.5 px-4 py-2 text-[12px] bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-[#FFFFFF] dark:text-[#0B101B] rounded-lg transition-colors font-medium cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>Reconnect Gmail Drive</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleBrowserSync()}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-[12px] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg transition-colors font-medium cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Retry Sync</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <FileQuestion className="w-10 h-10 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] mb-2.5" />
                <p className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm">
                  {filterOption !== 'all' ? `No ${filterOption} found` : 'No files in view'}
                </p>
                <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 max-w-sm">
                  {searchQuery
                    ? 'No matching files found across connected accounts.'
                    : filterOption !== 'all'
                    ? `There are no ${filterOption} in this view. Try selecting All or uploading a file.`
                    : currentTab === 'trash'
                    ? 'Trash is empty.'
                    : currentTab === 'starred'
                    ? 'No starred files yet.'
                    : 'This folder is empty. Try syncing Google Drive, dragging files here, or using Upload.'}
                </p>
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="mt-3 px-3.5 py-1.5 text-[12px] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg transition-colors font-medium cursor-pointer"
                  >
                    Clear search filter
                  </button>
                ) : filterOption !== 'all' ? (
                  <button
                    onClick={() => setFilterOption('all')}
                    className="mt-3 px-3.5 py-1.5 text-[12px] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg transition-colors font-medium cursor-pointer"
                  >
                    Show all files
                  </button>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2 justify-center">
                    <button
                      type="button"
                      onClick={() => void handleBrowserSync()}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEEF4] dark:hover:bg-[#182236] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg transition-colors font-medium cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 stroke-[1.5]" />
                      <span>Sync Drive now</span>
                    </button>
                    <button
                      onClick={onOpenUpload}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-[#FFFFFF] dark:text-[#0B101B] rounded-lg transition-colors font-medium cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>Upload first file</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div
            className={`grid ${
              density === 'compact'
                ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-2'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3'
            }`}
          >
            {displayedFiles.map((file) => (
              <FileItemCard
                key={cacheKey(file.ref)}
                file={file}
                onOpenDetails={onOpenDetails}
                onDoubleClick={handleDoubleClick}
              />
            ))}
          </div>
        ) : (
          <div className="bg-[#FFFFFF] dark:bg-[#121928] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] overflow-hidden transition-colors duration-150">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F6FA] dark:bg-[#0B101B] border-b border-[#DCE0EC] dark:border-[#222C42] text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
                  <th className="w-9 sm:w-10 px-2 sm:px-3 py-2.5 text-center">
                    <input
                      id="file-browser-select-all"
                      name="selectAllFiles"
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      aria-label="Select all files"
                      className="w-4 h-4 rounded accent-[#1E4DD8] cursor-pointer"
                    />
                  </th>
                  <th className="px-2 sm:px-3 py-2.5 font-medium">Name</th>
                  <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Gmail Drive</th>
                  <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Last modified</th>
                  <th className="px-3 py-2.5 font-medium hidden md:table-cell">Size</th>
                  <th className="px-2 sm:px-3 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedFiles.map((file) => (
                  <FileItemRow
                    key={cacheKey(file.ref)}
                    file={file}
                    onOpenDetails={onOpenDetails}
                    onDoubleClick={handleDoubleClick}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
