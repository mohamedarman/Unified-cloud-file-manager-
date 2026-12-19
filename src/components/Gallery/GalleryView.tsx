import React, { useState, useMemo } from 'react';
import { Play, Image as ImageIcon, Calendar } from 'lucide-react';
import { useFileManager } from '../../context/FileManagerContext';
import { CloudFile, cacheKey } from '../../types';
import { AccountBadge } from '../FileBrowser/AccountBadge';
import { getDateGroup, formatDuration } from '../../utils/formatters';
import { MediaLightbox } from './MediaLightbox';
import { DriveImage } from '../common/DriveImage';

export const GalleryView: React.FC = () => {
  const { files, activeAccountId } = useFileManager();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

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
        <div className="text-[12px] font-mono tabular-nums text-[#5A606D] dark:text-[#9DA7BB] bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] px-2.5 py-1 rounded-lg">
          {mediaFiles.length} items
        </div>
      </div>

      {/* Media Grid by Date Group */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-28 sm:pb-28 space-y-8 bg-[#F5F6FA] dark:bg-[#0B101B] text-[#16181D] dark:text-[#EEF0F4]">
        {mediaFiles.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-[#5A606D] dark:text-[#9DA7BB] text-center">
            <ImageIcon className="w-10 h-10 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] mb-2.5" />
            <p className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-sm">No photos or videos</p>
            <p className="text-[12px] text-[#5A606D] dark:text-[#9DA7BB] mt-1 max-w-sm">
              Upload photos or videos to your connected Gmail Drive accounts to view them here.
            </p>
          </div>
        ) : (
          groupedMedia.map((group) => (
            <div key={group.title} className="space-y-3">
              <div className="flex items-center gap-2 text-[13px] font-medium text-[#5A606D] dark:text-[#9DA7BB] sticky top-0 bg-[#F5F6FA]/95 dark:bg-[#0B101B]/95 backdrop-blur-xs py-1.5 z-10">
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
                          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-[#737373] dark:text-[#85858b]">
                            {isVideo ? (
                              <Play className="w-7 h-7 stroke-[1.5] mb-1.5" />
                            ) : (
                              <ImageIcon className="w-7 h-7 stroke-[1.5] mb-1.5" />
                            )}
                            <span className="text-[12px] text-center truncate w-full px-2">
                              {file.name}
                            </span>
                          </div>
                        }
                      />

                      {/* Video indicator badge */}
                      {isVideo && (
                        <div className="absolute top-2 right-2 bg-black/65 backdrop-blur-xs text-white text-[12px] font-mono tabular-nums font-medium px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Play className="w-3 h-3 fill-white" />
                          <span>{formatDuration(file.durationSeconds)}</span>
                        </div>
                      )}

                      {/* Account Attribution Badge (bottom left) */}
                      <div className="absolute bottom-2 left-2 z-10">
                        <AccountBadge accountId={file.ref.accountId} />
                      </div>

                      {/* Hover Overlay */}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2.5 text-white">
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
