import React, { useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  Star,
  Info,
  Trash2,
  ExternalLink,
  Play,
} from 'lucide-react';
import { CloudFile, cacheKey } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { AccountBadge } from '../FileBrowser/AccountBadge';
import { DriveImage } from '../common/DriveImage';
import {
  humanReadableBytes,
  formatDate,
  formatDuration,
} from '../../utils/formatters';

interface MediaLightboxProps {
  mediaFiles: CloudFile[];
  currentIndex: number;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({
  mediaFiles,
  currentIndex,
  onClose,
  onSelectIndex,
}) => {
  const { downloadFile, toggleStar, trashFile, accounts } = useFileManager();
  const [showInfo, setShowInfo] = useState(false);

  const currentMedia = mediaFiles[currentIndex];
  if (!currentMedia) return null;

  const isVideo = currentMedia.mimeType.startsWith('video/');
  const account = accounts.find((a) => a.localId === currentMedia.ref.accountId);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentIndex > 0) onSelectIndex(currentIndex - 1);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentIndex < mediaFiles.length - 1) onSelectIndex(currentIndex + 1);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col justify-between text-white animate-in fade-in duration-200"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-4 py-3 bg-gradient-to-b from-black/80 to-transparent flex items-center justify-between z-10"
      >
        <div className="flex items-center gap-3 min-w-0">
          <AccountBadge accountId={currentMedia.ref.accountId} showEmail size="md" />
          <span className="font-medium text-sm truncate max-w-md" title={currentMedia.name}>
            {currentMedia.name}
          </span>
          <span className="text-xs text-white/50 hidden sm:inline">
            ({currentIndex + 1} of {mediaFiles.length})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleStar(currentMedia)}
            className={`p-2 rounded-full hover:bg-white/10 transition ${
              currentMedia.isStarred ? 'text-amber-400 fill-amber-400' : 'text-white/70'
            }`}
            title="Star"
          >
            <Star className={`w-4 h-4 ${currentMedia.isStarred ? 'fill-amber-400' : ''}`} />
          </button>

          <button
            onClick={() => downloadFile(currentMedia)}
            className="p-2 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowInfo(!showInfo)}
            className={`p-2 rounded-full hover:bg-white/10 transition ${
              showInfo ? 'bg-white/20 text-white' : 'text-white/70'
            }`}
            title="Toggle Details"
          >
            <Info className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              trashFile(currentMedia);
              onClose();
            }}
            className="p-2 rounded-full hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition"
            title="Move to Trash"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition ml-2"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Preview Area */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex-1 flex items-center justify-center relative p-4 overflow-hidden"
      >
        {/* Previous Button */}
        {currentIndex > 0 && (
          <button
            onClick={handlePrev}
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/40 hover:bg-black/70 text-white/80 hover:text-white transition z-20"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        {/* Media Content */}
        <div className="max-h-full max-w-full flex items-center justify-center">
          {isVideo ? (
            <div className="relative flex flex-col items-center">
              <DriveImage
                file={currentMedia}
                alt={currentMedia.name}
                className="max-h-[75vh] max-w-[85vw] object-contain rounded-lg shadow-2xl"
                loading="eager"
                fallback={
                  <div className="w-[70vw] max-w-md h-64 rounded-lg bg-slate-900 border border-white/10 flex flex-col items-center justify-center text-white/60 gap-2">
                    <Play className="w-10 h-10" />
                    <span className="text-xs px-4 truncate max-w-full">{currentMedia.name}</span>
                  </div>
                }
              />
              <button
                type="button"
                onClick={() => {
                  if (currentMedia.webViewLink) {
                    window.open(currentMedia.webViewLink, '_blank', 'noopener,noreferrer');
                  } else {
                    void downloadFile(currentMedia);
                  }
                }}
                aria-label="Open or download video"
                className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-lg cursor-pointer"
              >
                <span className="w-16 h-16 rounded-full bg-[#1E4DD8] hover:bg-[#155db8] text-white flex items-center justify-center shadow-lg transition-colors duration-150">
                  <Play className="w-8 h-8 fill-white ml-1" />
                </span>
              </button>
              <div className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-xs px-3 py-1 rounded text-xs pointer-events-none">
                Duration: {formatDuration(currentMedia.durationSeconds)}
              </div>
            </div>
          ) : (
            <DriveImage
              file={currentMedia}
              alt={currentMedia.name}
              preferFullRes
              loading="eager"
              className="max-h-[80vh] max-w-[90vw] object-contain rounded-lg shadow-2xl select-none"
              fallback={
                <div className="p-8 rounded-xl bg-slate-900 border border-white/10 text-center space-y-2 text-white/70">
                  <p className="text-sm font-medium text-white">{currentMedia.name}</p>
                  <p className="text-xs text-white/50">
                    Preview unavailable. Reconnect Gmail Drive or download the original file.
                  </p>
                  <button
                    type="button"
                    onClick={() => void downloadFile(currentMedia)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium cursor-pointer"
                  >
                    Download Original
                  </button>
                </div>
              }
            />
          )}
        </div>

        {/* Next Button */}
        {currentIndex < mediaFiles.length - 1 && (
          <button
            onClick={handleNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/45 hover:bg-black/75 text-white/80 hover:text-white transition-colors z-20 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5 stroke-[1.5]" />
          </button>
        )}

        {/* Side Info Drawer */}
        {showInfo && (
          <div className="absolute right-4 top-4 bottom-4 w-80 bg-[#0B101B]/95 backdrop-blur-md rounded-xl border border-[#222C42] p-4 text-[12px] space-y-4 overflow-y-auto z-30 shadow-2xl text-[#EEF0F4]">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#222C42] font-medium text-[#EEF0F4]">
              <span>Media details</span>
              <button onClick={() => setShowInfo(false)} className="text-[#9DA7BB] hover:text-[#EEF0F4] cursor-pointer">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[#9DA7BB] block mb-0.5">Google Drive account</span>
                <div className="font-medium text-[#EEF0F4]">{account?.displayName}</div>
                <div className="text-[12px] text-[#9DA7BB]">{account?.displayEmail}</div>
              </div>

              <div>
                <span className="text-[#9DA7BB] block mb-0.5">File name</span>
                <span className="text-[#EEF0F4] font-medium break-all">{currentMedia.name}</span>
              </div>

              <div>
                <span className="text-[#9DA7BB] block mb-0.5">MIME type</span>
                <span className="font-mono text-[12px] text-[#9DA7BB]">{currentMedia.mimeType}</span>
              </div>

              <div>
                <span className="text-[#9DA7BB] block mb-0.5">Size</span>
                <span className="font-mono tabular-nums">{humanReadableBytes(currentMedia.sizeBytes)}</span>
              </div>

              {currentMedia.dimensions && (
                <div>
                  <span className="text-[#9DA7BB] block mb-0.5">Resolution</span>
                  <span className="font-mono tabular-nums">
                    {currentMedia.dimensions.width} × {currentMedia.dimensions.height} px
                  </span>
                </div>
              )}

              <div>
                <span className="text-[#9DA7BB] block mb-0.5">Modified</span>
                <span className="font-mono tabular-nums">{formatDate(currentMedia.modifiedTimeMillis)}</span>
              </div>

              <div>
                <span className="text-[#9DA7BB] block mb-0.5">Drive ID</span>
                <span className="font-mono text-[12px] text-[#9DA7BB] break-all">
                  {currentMedia.ref.fileId}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Thumbnails Strip */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-4 py-2.5 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-center gap-2 overflow-x-auto z-10"
      >
        {mediaFiles.map((m, idx) => (
          <button
            type="button"
            key={cacheKey(m.ref)}
            onClick={() => onSelectIndex(idx)}
            className={`w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-colors cursor-pointer bg-[#121928] ${
              idx === currentIndex
                ? 'border-[#1E4DD8]'
                : 'border-transparent opacity-55 hover:opacity-100'
            }`}
          >
            <DriveImage
              file={m}
              alt={m.name}
              className="w-full h-full object-cover"
              fallback={
                <span className="w-full h-full flex items-center justify-center text-[12px] font-mono text-[#9DA7BB]">
                  {m.mimeType.startsWith('video/') ? 'VID' : 'IMG'}
                </span>
              }
            />
          </button>
        ))}
      </div>
    </div>
  );
};
