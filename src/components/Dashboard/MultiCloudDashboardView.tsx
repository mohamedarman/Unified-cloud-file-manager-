import React, { useState } from 'react';
import {
  Folder,
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  Upload,
  FolderPlus,
  Search,
  RefreshCw,
  Plus,
  ArrowRight,
  Star,
  Download,
  Trash2,
  Eye,
  Link2,
  Unlink,
} from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import {
  AccountState,
  CloudFile,
  PROVIDERS,
  cacheKey,
} from '../../types';
import { EmptyDriveIllustration, GoogleDriveGlyph } from '../common/BrandGraphics';
import { humanReadableBytes } from '../../utils/formatters';
import { toast } from 'sonner';

interface MultiCloudDashboardViewProps {
  onOpenAddAccount?: () => void;
  onOpenUpload?: () => void;
  onOpenNewFolder?: () => void;
  onOpenDetails?: (file: CloudFile) => void;
}

export const MultiCloudDashboardView: React.FC<MultiCloudDashboardViewProps> = ({
  onOpenAddAccount,
  onOpenUpload,
  onOpenNewFolder,
  onOpenDetails,
}) => {
  const {
    accounts,
    files,
    quotas,
    syncStatuses,
    setCurrentTab,
    setActiveAccountId,
    setActiveProvider,
    setSearchQuery,
    syncAllAccounts,
    reconnectAccount,
    disconnectAccount,
    downloadFile,
    toggleStar,
    trashFile,
  } = useFileManager();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const activeFiles = files.filter((f) => !f.isTrashed);
  const totalFolders = activeFiles.filter((f) => f.isFolder).length;
  const totalDocuments = activeFiles.filter((f) => !f.isFolder).length;
  const starredCount = activeFiles.filter((f) => f.isStarred).length;
  const connectedAccountsCount = accounts.filter(
    (a) => a.state === AccountState.CONNECTED
  ).length;
  const degradedAccountsCount = accounts.filter(
    (a) => a.state !== AccountState.CONNECTED
  ).length;

  const recentFiles = [...activeFiles]
    .sort((a, b) => b.modifiedTimeMillis - a.modifiedTimeMillis)
    .slice(0, 8);

  const handleRefreshAll = async () => {
    setIsRefreshing(true);
    try {
      await syncAllAccounts();
      toast.success('All connected Gmail Drives synchronized');
    } catch {
      toast.error('Failed to refresh one or more Drive accounts');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(quickSearch.trim());
    setCurrentTab('search');
  };

  const renderFileIcon = (file: CloudFile) => {
    if (file.isFolder) return <Folder className="w-4 h-4 stroke-[1.5] text-[#B7791F] dark:text-[#E2A83B]" />;
    if (file.mimeType.startsWith('image/')) return <ImageIcon className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />;
    if (file.mimeType.startsWith('video/')) return <Film className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />;
    if (file.mimeType.startsWith('audio/')) return <Music className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />;
    return <FileText className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />;
  };

  const totalUsedAcrossDrives = accounts.reduce(
    (sum, acc) => sum + (quotas[acc.localId]?.usedBytes ?? 0),
    0
  );
  const totalLimitAcrossDrives = accounts.reduce(
    (sum, acc) => sum + (quotas[acc.localId]?.limitBytes ?? PROVIDERS.GOOGLE_DRIVE.defaultQuotaBytes),
    0
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] transition-colors duration-150">
      <div className="max-w-[1440px] mx-auto space-y-7">
        {/* Page Header & Primary Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#DCE0EC] dark:border-[#222C42]">
          <div className="space-y-1">
            <h1 className="font-display text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#16181D] dark:text-[#EEF0F4]">
              Drive archive desk
            </h1>
            <p className="text-[14px] text-[#4D5361] dark:text-[#A6AFBE] max-w-2xl">
              Manage files across linked Gmail Google Drive accounts with isolated OAuth credentials and independent Google storage meters.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAddAccount?.()}
              className="h-9 flex items-center gap-2 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#173EB3] text-white text-[13px] font-medium transition-colors duration-150 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[1.5]" />
              <span>Connect Gmail</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (accounts.length === 0) {
                  toast.info('Connect a Gmail Google Drive account first to upload files');
                  onOpenAddAccount?.();
                  return;
                }
                onOpenUpload?.();
              }}
              className="h-9 flex items-center gap-2 px-4 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors duration-150 cursor-pointer"
            >
              <Upload className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />
              <span>Upload file</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (accounts.length === 0) {
                  toast.info('Connect a Gmail Google Drive account first to create folders');
                  onOpenAddAccount?.();
                  return;
                }
                onOpenNewFolder?.();
              }}
              className="h-9 flex items-center gap-2 px-4 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors duration-150 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91]" />
              <span>New folder</span>
            </button>

            <button
              type="button"
              disabled={isRefreshing}
              onClick={handleRefreshAll}
              className="h-9 flex items-center gap-2 px-3.5 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#121928] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50"
              title="Sync all connected Gmail Drives"
            >
              <RefreshCw
                className={`w-4 h-4 stroke-[1.5] ${
                  isRefreshing ? 'animate-spin text-[#1E4DD8] dark:text-[#5B8DEF]' : 'text-[#767D8C] dark:text-[#737D91]'
                }`}
              />
              <span className="hidden sm:inline">Sync</span>
            </button>
          </div>
        </div>

        {/* Unboxed Editorial Baseline Ledger Strip (Replaces Generic 4-Card SaaS Row) */}
        <div className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#DCE0EC] dark:divide-[#222C42]">
            <button
              type="button"
              onClick={() => setCurrentTab('accounts')}
              className="text-left p-5 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] transition-colors duration-150 cursor-pointer"
            >
              <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] block mb-1.5">
                Linked Gmail Drives
              </span>
              <div className="font-display text-[32px] leading-none font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums mb-1.5">
                {connectedAccountsCount}
              </div>
              <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] block">
                {degradedAccountsCount > 0
                  ? `${degradedAccountsCount} needing re-authorization`
                  : `${accounts.length} active profiles`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('files')}
              className="text-left p-5 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] transition-colors duration-150 cursor-pointer"
            >
              <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] block mb-1.5">
                Indexed items
              </span>
              <div className="font-display text-[32px] leading-none font-semibold text-[#16181D] dark:text-[#EEF0F4] tabular-nums mb-1.5">
                {totalDocuments}
              </div>
              <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] block">
                Organized in {totalFolders} folders
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('starred')}
              className="text-left p-5 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] transition-colors duration-150 cursor-pointer"
            >
              <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] block mb-1.5">
                Starred files
              </span>
              <div className="font-display text-[32px] leading-none font-semibold text-[#B7791F] dark:text-[#E2A83B] tabular-nums mb-1.5">
                {starredCount}
              </div>
              <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] block">
                Bookmarked across Drives
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('quotas')}
              className="text-left p-5 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] transition-colors duration-150 cursor-pointer"
            >
              <span className="text-[12px] text-[#767D8C] dark:text-[#737D91] block mb-1.5">
                Used across Drives
              </span>
              <div className="font-display text-[32px] leading-none font-semibold text-[#1E4DD8] dark:text-[#5B8DEF] tabular-nums mb-1.5">
                {humanReadableBytes(totalUsedAcrossDrives)}
              </div>
              <span className="text-[12px] text-[#4D5361] dark:text-[#A6AFBE] block">
                Out of {humanReadableBytes(totalLimitAcrossDrives)} reported
              </span>
            </button>
          </div>

          {accounts.length > 0 && (
            <div className="px-5 py-3 bg-[#ECEFF6]/65 dark:bg-[#0B101B]/60 border-t border-[#DCE0EC] dark:border-[#222C42] flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="text-[12px] font-medium text-[#4D5361] dark:text-[#A6AFBE] shrink-0">
                Per-account quota distribution
              </span>
              <div className="flex-1 h-2 rounded-full bg-[#DCE0EC] dark:bg-[#222C42] overflow-hidden flex">
                {accounts.map((acc) => {
                  const used = quotas[acc.localId]?.usedBytes ?? 0;
                  const sharePct =
                    totalLimitAcrossDrives > 0
                      ? Math.max(1, Math.round((used / totalLimitAcrossDrives) * 100))
                      : 0;
                  if (used <= 0) return null;
                  return (
                    <div
                      key={acc.localId}
                      title={`${acc.badgeLabel}: ${humanReadableBytes(used)}`}
                      style={{ width: `${sharePct}%`, backgroundColor: acc.color }}
                      className="h-full border-r border-white/40 dark:border-[#121928]/60 last:border-r-0"
                    />
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setCurrentTab('quotas')}
                className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline shrink-0 cursor-pointer"
              >
                Inspect quotas
              </button>
            </div>
          )}
        </div>

        {/* Cross-Gmail Search Strip */}
        <form
          onSubmit={handleQuickSearchSubmit}
          className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 stroke-[1.5] text-[#767D8C] dark:text-[#737D91] absolute left-3 pointer-events-none" />
            <input
              id="overview-quick-search"
              name="quickSearch"
              type="text"
              aria-label="Search filenames across connected Gmail Drives"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder="Search filenames across connected Gmail Drives..."
              className="w-full h-9 pl-9 pr-3 text-[13px] bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg outline-none focus:border-[#1E4DD8] text-[#16181D] dark:text-[#EEF0F4] placeholder:text-[#767D8C] dark:placeholder:text-[#737D91]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#16181D] dark:bg-[#EEF0F4] hover:opacity-90 text-white dark:text-[#0B101B] text-[13px] font-medium transition-opacity duration-150 cursor-pointer shrink-0"
            >
              Search Drives
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveProvider('GOOGLE_DRIVE');
                setActiveAccountId('ALL');
                setCurrentTab('files');
              }}
              className="h-9 px-4 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] hover:bg-[#ECEFF6] dark:hover:bg-[#192236] text-[#16181D] dark:text-[#EEF0F4] text-[13px] font-medium transition-colors duration-150 cursor-pointer shrink-0"
            >
              Open browser
            </button>
          </div>
        </form>

        {/* Empty State OR Asymmetric 7/5 Workspace */}
        {accounts.length === 0 ? (
          <div className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl p-10 text-center space-y-4">
            <EmptyDriveIllustration className="w-52 h-36 mx-auto text-[#767D8C] dark:text-[#737D91]" />
            <div className="max-w-md mx-auto space-y-2">
              <h2 className="font-display text-[20px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
                Link your first Gmail Google Drive
              </h2>
              <p className="text-[13px] text-[#4D5361] dark:text-[#A6AFBE] leading-relaxed">
                Authorize personal, work, or archival Gmail accounts with OAuth 2.0 so each Drive stays cleanly indexed without switching browser sessions.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onOpenAddAccount?.()}
                className="h-10 px-5 rounded-lg bg-[#1E4DD8] hover:bg-[#173EB3] text-white text-[13px] font-medium transition-colors duration-150 inline-flex items-center gap-2 cursor-pointer"
              >
                <GoogleDriveGlyph className="w-4 h-4 bg-white rounded-sm p-0.5" />
                <span>Connect Gmail account</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left / Main: Recent Drive Files Ledger Table (7 cols) */}
            <div className="xl:col-span-7 bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[16px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
                    Recent Drive items
                  </h2>
                  <p className="text-[12px] text-[#767D8C] dark:text-[#737D91] mt-0.5">
                    Latest updates across connected Gmail Drives
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentTab('files')}
                  className="text-[13px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <span>Browse all ({activeFiles.length})</span>
                  <ArrowRight className="w-3.5 h-3.5 stroke-[1.5]" />
                </button>
              </div>

              {recentFiles.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <Folder className="w-8 h-8 stroke-[1.5] mx-auto text-[#767D8C] dark:text-[#737D91]" />
                  <p className="text-[13px] font-medium text-[#4D5361] dark:text-[#A6AFBE]">
                    No files indexed in linked Drives yet
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenUpload?.()}
                      className="h-9 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#173EB3] text-white text-[13px] font-medium cursor-pointer"
                    >
                      Upload file
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenNewFolder?.()}
                      className="h-9 px-4 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4] cursor-pointer"
                    >
                      New folder
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#DCE0EC] dark:divide-[#222C42]">
                  {recentFiles.map((file) => {
                    const key = cacheKey(file.ref);
                    const account = accounts.find((a) => a.localId === file.ref.accountId);

                    return (
                      <div
                        key={key}
                        onClick={() => {
                          if (file.isFolder) {
                            setActiveAccountId(file.ref.accountId);
                            setCurrentTab('files');
                          } else {
                            onOpenDetails?.(file);
                          }
                        }}
                        className="group px-5 py-3 hover:bg-[#F5F6FA] dark:hover:bg-[#192236] transition-colors duration-150 flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] flex items-center justify-center shrink-0">
                            {renderFileIcon(file)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-[13px] font-medium text-[#16181D] dark:text-[#EEF0F4] truncate">
                                {file.name}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 text-[12px] text-[#767D8C] dark:text-[#737D91] mt-0.5 truncate">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: account?.color || PROVIDERS.GOOGLE_DRIVE.brandColor }}
                              />
                              <span className="truncate">{account?.badgeLabel || 'Drive'}</span>
                              <span className="font-mono tabular-nums shrink-0">
                                {file.isFolder ? 'Folder' : humanReadableBytes(file.sizeBytes ?? 0)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1 shrink-0"
                        >
                          <button
                            type="button"
                            onClick={() => toggleStar(file)}
                            className={`w-8 h-8 flex items-center justify-center rounded-md hover:bg-[#FFFFFF] dark:hover:bg-[#121928] transition-colors duration-150 cursor-pointer ${
                              file.isStarred ? 'text-[#B7791F] dark:text-[#E2A83B]' : 'text-[#767D8C] dark:text-[#737D91]'
                            }`}
                            title={file.isStarred ? 'Unstar' : 'Star'}
                          >
                            <Star className="w-4 h-4 stroke-[1.5]" />
                          </button>
                          {!file.isFolder && (
                            <button
                              type="button"
                              onClick={() =>
                                void downloadFile(file).catch((err: unknown) =>
                                  toast.error(err instanceof Error ? err.message : 'Download failed')
                                )
                              }
                              className="w-8 h-8 flex items-center justify-center rounded-md text-[#767D8C] dark:text-[#737D91] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#FFFFFF] dark:hover:bg-[#121928] transition-colors duration-150 cursor-pointer"
                              title="Download file"
                            >
                              <Download className="w-4 h-4 stroke-[1.5]" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenDetails?.(file)}
                            className="w-8 h-8 flex items-center justify-center rounded-md text-[#767D8C] dark:text-[#737D91] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#FFFFFF] dark:hover:bg-[#121928] transition-colors duration-150 cursor-pointer"
                            title="Inspect file"
                          >
                            <Eye className="w-4 h-4 stroke-[1.5]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              trashFile(file);
                              toast.info(`Moved "${file.name}" to Trash`);
                            }}
                            className="w-8 h-8 flex items-center justify-center rounded-md text-[#767D8C] dark:text-[#737D91] hover:text-[#C83232] dark:hover:text-[#F87171] hover:bg-[#FFFFFF] dark:hover:bg-[#121928] transition-colors duration-150 cursor-pointer"
                            title="Move to Trash"
                          >
                            <Trash2 className="w-4 h-4 stroke-[1.5]" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column: Left-Spine Connected Gmail Index (5 cols) */}
            <div className="xl:col-span-5 space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-[15px] font-medium text-[#16181D] dark:text-[#EEF0F4]">
                  Connected Gmail accounts
                </h2>
                <button
                  type="button"
                  onClick={() => setCurrentTab('accounts')}
                  className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline cursor-pointer"
                >
                  Manage accounts
                </button>
              </div>

              <div className="space-y-3">
                {accounts.map((acc) => {
                  const q = quotas[acc.localId];
                  const used = q?.usedBytes ?? 0;
                  const limit = q?.limitBytes ?? PROVIDERS.GOOGLE_DRIVE.defaultQuotaBytes;
                  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
                  const syncState = syncStatuses[acc.localId];
                  const isHealthy = acc.state === AccountState.CONNECTED && syncState?.status !== 'error';
                  const accountFilesCount = activeFiles.filter((f) => f.ref.accountId === acc.localId).length;

                  return (
                    <div
                      key={acc.localId}
                      style={{ borderLeftColor: acc.color }}
                      className="bg-[#FFFFFF] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] border-l-4 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-[14px] font-medium text-[#16181D] dark:text-[#EEF0F4] truncate">
                            {acc.displayName}
                          </h3>
                          <p className="text-[12px] text-[#767D8C] dark:text-[#737D91] truncate">
                            {acc.displayEmail}
                          </p>
                        </div>

                        <span
                          className={`text-[12px] font-medium shrink-0 ${
                            isHealthy
                              ? 'text-[#0E7C7B] dark:text-[#2DD4BF]'
                              : 'text-[#C83232] dark:text-[#F87171]'
                          }`}
                        >
                          {isHealthy ? syncState?.status || 'Healthy' : acc.state}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="w-full h-1.5 rounded-full bg-[#ECEFF6] dark:bg-[#222C42] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: pct > 85 ? '#C83232' : acc.color,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[12px] text-[#767D8C] dark:text-[#737D91] font-mono tabular-nums">
                          <span>{humanReadableBytes(used)} of {humanReadableBytes(limit)}</span>
                          <span>{accountFilesCount} items</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#DCE0EC] dark:border-[#222C42] text-[12px]">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProvider('GOOGLE_DRIVE');
                            setActiveAccountId(acc.localId);
                            setCurrentTab('files');
                          }}
                          className="font-medium text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline cursor-pointer"
                        >
                          Open files
                        </button>

                        <div className="flex items-center gap-3">
                          {!isHealthy && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await reconnectAccount(acc.localId);
                                  toast.success(`Verified ${acc.displayEmail}`);
                                } catch (err: unknown) {
                                  toast.info(
                                    err instanceof Error
                                      ? err.message
                                      : `Sign in with ${acc.displayEmail} to reconnect.`
                                  );
                                  onOpenAddAccount?.();
                                }
                              }}
                              className="font-medium text-[#B7791F] dark:text-[#E2A83B] hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Link2 className="w-3.5 h-3.5 stroke-[1.5]" />
                              <span>Reconnect</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              disconnectAccount(acc.localId);
                              toast.info(`Disconnected ${acc.displayEmail}`);
                            }}
                            className="text-[#C83232] dark:text-[#F87171] hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Unlink className="w-3.5 h-3.5 stroke-[1.5]" />
                            <span>Disconnect</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
