import React, { useState, useMemo } from 'react';
import { Play, Image as ImageIcon, Calendar, Loader2, AlertTriangle, RefreshCw } from 'lucide-react';
import { AccountState, CloudFile, cacheKey } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { AccountBadge } from '../FileBrowser/AccountBadge';
import { getDateGroup, formatDuration } from '../../utils/formatters';
import { MediaLightbox } from './MediaLightbox';
import { DriveImage } from '../common/DriveImage';
import { cloudProviderService } from '../../services/cloudProviderService';
import { toast } from 'sonner';

interface GalleryViewProps {
  onOpenAddAccount?: () => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({ onOpenAddAccount }) => {
  const { accounts, files, activeAccountId, syncAccount, syncAllAccounts } = useFileManager();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isRefreshingGallery, setIsRefreshingGallery] = useState(false);

  const handleGallerySync = async () => {
    setIsRefreshingGallery(true);
    try {
      if (activeAccountId !== 'ALL') {
        await syncAccount(activeAccountId);
      } else {
        await syncAllAccounts();
      }
      toast.success('Google Drive media synchronized');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to synchronize media');
    } finally {
      setIsRefreshingGallery(false);
    }
  };

  const scopedAccounts = useMemo(
    () =>
      activeAccountId === 'ALL'
        ? accounts
        : accounts.filter((a) => a.localId === activeAccountId),
    [accounts, activeAccountId]
  );

  const reauthNeededAccount = scopedAccounts.find(
    (acc) =>
      acc.state !== AccountState.CONNECTED ||
      !cloudProviderService.hasLiveToken(acc.localId)
  );

  // Filter only media files (photos & videos) not in trash
  const mediaFiles = useMemo(() => {
    return files
      .filter((file) => {
        if (file.isTrashed || file.isFolder) return false;
        if (activeAccountId !== 'ALL' && file.ref.accountId !== activeAccountId) {
          return false;
        }
        return (
          file.mimeType.startsWith('image/') ||
          file.mimeType.startsWith('video/')
        );
      })
      .sort((a, b) => b.modifiedTimeMillis - a.modifiedTimeMillis);
  }, [files, activeAccountId]);

  // Group media by date (Today, Yesterday, This Week, This Month, Older)
  const groupedMedia = useMemo(() => {
    const groups: { title: string; items: CloudFile[] }[] = [];
    const map = new Map<string, CloudFile[]>();

    mediaFiles.forEach((file) => {
      const groupKey = getDateGroup(file.modifiedTimeMillis);
      if (!map.has(groupKey)) {
        map.set(groupKey, []);
      }
      map.get(groupKey)!.push(file);
    });

    map.forEach((items, title) => {
      groups.push({ title, items });
    });

    return groups;
  }, [mediaFiles]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F5F6FA] dark:bg-[#0B101B]">
      {/* Header */}
      <div className="bg-[#FFFFFF] dark:bg-[#121928] border-b border-[#DCE0EC] dark:border-[#222C42] px-4 sm:px-6 py-4 flex items-center justify-between">
        <div>
          <h2 className="font-display text-[22px] font-semibold text-[#16181D] dark:text-[#EEF0F4]">
            Media gallery
          </h2>
          <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">
            Photos and videos across connected Gmail Drive accounts
          </p>
        </div>
        <div className="shrink-0 text-[12px] font-mono tabular-nums whitespace-nowrap text-[#5A606D] dark:text-[#9DA7BB] bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] px-2.5 py-1 rounded-lg">
          {mediaFiles.length} items
        </div>
      </div>

      {/* Reconnect Banner if cached files exist after update/reopen without live token */}
      {reauthNeededAccount && (
        <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2.5 rounded-xl bg-[#FEF3C7] dark:bg-[#2A200D] border border-[#FCD34D] dark:border-[#5C4417] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#92400E] dark:text-[#FCD34D]">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Reconnect {reauthNeededAccount.badgeLabel} ({reauthNeededAccount.displayEmail}) to load live photo thumbnails and video streams.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenAddAccount && (
              <button
                type="button"
                onClick={onOpenAddAccount}
                className="px-2.5 py-1 rounded-md bg-[#D97706] hover:bg-[#B45309] text-white font-medium cursor-pointer"
              >
                Reconnect Drive
              </button>
            )}
            <button
              type="button"
              disabled={isRefreshingGallery}
              onClick={() => void handleGallerySync()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/80 dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] border border-[#DCE0EC] dark:border-[#222C42] font-medium cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshingGallery ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </div>
        </div>
      )}

      {/* Media Grid by Date Group */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-28 sm:pb-28 pt-0 space-y-6 bg-[#F5F6FA] dark:bg-[#0B101B] text-[#16181D] dark:text-[#EEF0F4]">
        {mediaFiles.length === 0 ? (
          <div className="pt-4 sm:pt-6 h-64 flex flex-col items-center justify-center text-[#5A606D] dark:text-[#9DA7BB] text-center">
            <ImageIcon className="w-10 h-10 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] mb-2.5" />
            <p className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm">No photos or videos</p>
            <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 max-w-sm">
              Upload photos or videos to your connected Gmail Drive accounts to view them here.
            </p>
          </div>
        ) : (
          groupedMedia.map((group) => (
            <div key={group.title} className="space-y-3">
              <div className="flex items-center gap-2 text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB] sticky top-0 bg-[#F5F6FA] dark:bg-[#0B101B] pt-3 sm:pt-4 pb-2 z-20">
                <Calendar className="w-4 h-4 stroke-[1.5] text-[#1E4DD8] dark:text-[#5B8DEF]" />
                <span>{group.title}</span>
                <span className="text-[12px] font-mono tabular-nums text-[#8E95A2] dark:text-[#7D879C]">
                  ({group.items.length})
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {group.items.map((file) => {
                  const globalIndex = mediaFiles.findIndex(
                    (m) => cacheKey(m.ref) === cacheKey(file.ref)
                  );
                  const isVideo = file.mimeType.startsWith('video/');
                  const isZeroBytes = typeof file.sizeBytes === 'number' && file.sizeBytes <= 0;
                  const formattedDuration = isVideo ? formatDuration(file.durationSeconds) : null;
                  const hasLiveToken = cloudProviderService.hasLiveToken(file.ref.accountId);

                  return (
                    <div
                      key={cacheKey(file.ref)}
                      role="button"
                      tabIndex={0}
                      onClick={() => setLightboxIndex(globalIndex)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setLightboxIndex(globalIndex);
                        }
                      }}
                      aria-label={`Open ${file.name} in lightbox`}
                      className="group relative aspect-square rounded-xl overflow-hidden bg-[#ECEEF4] dark:bg-[#121928] border border-[#DCE0EC] dark:border-[#222C42] cursor-pointer hover:border-[#1E4DD8] dark:hover:border-[#5B8DEF] transition-colors duration-150"
                    >
                      <DriveImage
                        file={file}
                        alt={file.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        fallback={
                          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-[#737373] dark:text-[#85858b] gap-1.5">
                            {isVideo ? (
                              <Play className="w-7 h-7 stroke-[1.5]" />
                            ) : (
                              <ImageIcon className="w-7 h-7 stroke-[1.5]" />
                            )}
                            <span className="text-[11px] font-mono uppercase tracking-wider text-[#8E95A2] dark:text-[#7D879C]">
                              {isVideo ? 'Video' : 'Image'}
                            </span>
                          </div>
                        }
                      />

                      {/* Video indicator badge */}
                      {isVideo && (
                        <div className="pointer-events-none absolute top-2 right-2 bg-black/70 backdrop-blur-xs text-white text-[12px] font-mono tabular-nums font-medium px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Play className="w-3 h-3 fill-white" />
                          {formattedDuration ? (
                            <span>{formattedDuration}</span>
                          ) : hasLiveToken && !isZeroBytes ? (
                            <Loader2 className="w-3 h-3 animate-spin text-[#93C5FD]" />
                          ) : (
                            <span>Video</span>
                          )}
                        </div>
                      )}

                      {/* Account Attribution Badge (bottom left) */}
                      <div className="absolute bottom-2 left-2 z-10 rounded-md bg-[#FFFFFF]/90 dark:bg-[#0B101B]/80 backdrop-blur-xs px-1.5 py-0.5 border border-[#DCE0EC]/80 dark:border-white/15 shadow-xs">
                        <AccountBadge accountId={file.ref.accountId} />
                      </div>

                      {/* Hover Overlay */}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end px-2.5 pt-2.5 pb-9 text-white">
                        <span className="text-[12px] font-medium truncate">
                          {file.name}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && (
        <MediaLightbox
          mediaFiles={mediaFiles}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onSelectIndex={(newIdx) => setLightboxIndex(newIdx)}
        />
      )}
    </div>
  );
};
