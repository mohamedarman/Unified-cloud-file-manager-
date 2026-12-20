import React, { useEffect, useRef, useState } from 'react';
import { Play, Loader2, ExternalLink, Download, Film, AlertCircle } from 'lucide-react';
import { CloudFile, cacheKey } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { cloudProviderService } from '../../services/cloudProviderService';
import { DriveImage } from './DriveImage';
import { formatDuration, humanReadableBytes } from '../../utils/formatters';

interface DriveVideoPlayerProps {
  file: CloudFile;
  className?: string;
  compact?: boolean;
  autoStreamMaxBytes?: number;
  onDownload?: (file: CloudFile) => void;
}

const DEFAULT_AUTO_STREAM_MAX_BYTES = 40 * 1024 * 1024; // 40 MB auto-stream; >40 MB loads on explicit click

export const DriveVideoPlayer: React.FC<DriveVideoPlayerProps> = ({
  file,
  className = 'max-h-[75vh] w-full max-w-3xl rounded-lg',
  compact = false,
  autoStreamMaxBytes = DEFAULT_AUTO_STREAM_MAX_BYTES,
  onDownload,
}) => {
  const { accounts, updateFileMediaMetadata, downloadFile } = useFileManager();
  const account = accounts.find((a) => a.localId === file.ref.accountId);
  const fileKey = cacheKey(file.ref);
  const hasToken = account ? cloudProviderService.hasLiveToken(account.localId) : false;

  const cachedVideo = cloudProviderService.getCachedVideoUrl(file);
  const [videoUrl, setVideoUrl] = useState<string | null>(cachedVideo?.url ?? null);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState<boolean>(
    file.durationSeconds === undefined && hasToken
  );
  const [isBufferingStream, setIsBufferingStream] = useState<boolean>(false);
  const [streamProgress, setStreamProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState<number | undefined>(file.durationSeconds);
  const [isVideoReady, setIsVideoReady] = useState<boolean>(Boolean(cachedVideo?.url));
  const [streamError, setStreamError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const isLargeVideo =
    typeof file.sizeBytes === 'number' && file.sizeBytes > autoStreamMaxBytes;

  const formattedDuration = formatDuration(videoDurationSec);

  const triggerDownload = () => {
    if (onDownload) {
      onDownload(file);
    } else {
      void downloadFile(file);
    }
  };

  const loadAuthenticatedVideoStream = async () => {
    if (!account || !hasToken) {
      setStreamError('Connect or refresh this Gmail Drive session to stream video playback.');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStreamError(null);
    setIsBufferingStream(true);
    setIsVideoReady(false);
    setStreamProgress(
      typeof file.sizeBytes === 'number' && file.sizeBytes > 0
        ? { loaded: 0, total: file.sizeBytes }
        : null
    );

    try {
      const result = await cloudProviderService.fetchAuthenticatedVideoUrl(account, file, {
        signal: controller.signal,
        onProgress: (loaded, total) => {
          if (!controller.signal.aborted) {
            setStreamProgress({ loaded, total });
          }
        },
      });
      if (controller.signal.aborted) return;
      if (!result?.url) {
        setStreamError('Unable to load authenticated video stream from Google Drive.');
      } else {
        setVideoUrl(result.url);
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setStreamError(
        err instanceof Error ? err.message : 'Unable to stream video from Google Drive.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsBufferingStream(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    abortControllerRef.current?.abort();
    setStreamError(null);
    setStreamProgress(null);
    setVideoDurationSec(file.durationSeconds);

    const existing = cloudProviderService.getCachedVideoUrl(file);
    setVideoUrl(existing?.url ?? null);
    setIsVideoReady(Boolean(existing?.url));
    setIsBufferingStream(false);

    if (account && hasToken) {
      if (file.durationSeconds === undefined || !file.thumbnailLink) {
        setIsLoadingMetadata(true);
        void cloudProviderService
          .refreshFileMediaMetadata(account, file)
          .then((meta) => {
            if (!active) return;
            if (meta) {
              if (meta.durationSeconds !== undefined) {
                setVideoDurationSec(meta.durationSeconds);
              }
              updateFileMediaMetadata(file.ref, {
                thumbnailLink: meta.thumbnailLink,
                durationSeconds: meta.durationSeconds,
                dimensions: meta.dimensions,
              });
            }
          })
          .finally(() => {
            if (active) setIsLoadingMetadata(false);
          });
      } else {
        setIsLoadingMetadata(false);
      }

      if (!existing?.url && !isLargeVideo) {
        void loadAuthenticatedVideoStream();
      }
    } else {
      setIsLoadingMetadata(false);
    }

    return () => {
      active = false;
      abortControllerRef.current?.abort();
    };
  }, [fileKey, account?.localId, hasToken]);

  const handleVideoLoadedMetadata = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const el = e.currentTarget;
    setIsVideoReady(true);
    setIsLoadingMetadata(false);
    const detectedDuration =
      Number.isFinite(el.duration) && el.duration > 0 ? el.duration : undefined;
    const detectedDimensions =
      el.videoWidth > 0 && el.videoHeight > 0
        ? { width: el.videoWidth, height: el.videoHeight }
        : undefined;

    if (detectedDuration !== undefined) {
      setVideoDurationSec(detectedDuration);
    }
    if (detectedDuration !== undefined || detectedDimensions !== undefined) {
      updateFileMediaMetadata(file.ref, {
        durationSeconds: detectedDuration,
        dimensions: detectedDimensions,
      });
    }
  };

  if (videoUrl && !streamError) {
    return (
      <div className={`relative bg-[#060913] rounded-lg overflow-hidden flex flex-col items-center justify-center ${className}`}>
        {!isVideoReady && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#060913]/85 text-[#EEF0F4] gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#5B8DEF]" />
            <span className="text-[12px] text-[#9DA7BB]">Loading video metadata...</span>
          </div>
        )}
        <video
          controls
          playsInline
          preload="metadata"
          src={videoUrl}
          onLoadedMetadata={handleVideoLoadedMetadata}
          onError={() => {
            setIsVideoReady(false);
            setStreamError(
              'This video format cannot be decoded inline in your browser. Open in Google Drive or download.'
            );
          }}
          className={`w-full ${compact ? 'max-h-72' : 'max-h-[74vh]'} rounded-lg bg-black`}
        />
        <div className="w-full px-3 py-1.5 bg-[#0B101B] border-t border-[#222C42] flex items-center justify-between text-[12px] text-[#9DA7BB]">
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            {formattedDuration ? (
              <span>Duration: {formattedDuration}</span>
            ) : (
              <>
                <Loader2 className="w-3 h-3 animate-spin text-[#5B8DEF]" />
                <span>Detecting duration...</span>
              </>
            )}
          </span>
          {file.sizeBytes !== null && (
            <span className="font-mono tabular-nums">{humanReadableBytes(file.sizeBytes)}</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-lg overflow-hidden bg-[#0B101B] border border-[#222C42] flex flex-col items-center justify-center ${
        compact ? 'h-72 sm:h-80 w-full' : 'w-[82vw] max-w-2xl h-[56vh] min-h-[260px]'
      }`}
    >
      <div className="absolute inset-0">
        <DriveImage
          file={file}
          alt={file.name}
          loading="eager"
          className="w-full h-full object-contain bg-black"
          fallback={
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#9DA7BB] bg-[#0B101B]">
              <Film className="w-9 h-9 stroke-[1.5] text-[#5B8DEF]" />
              <span className="text-[12px] font-mono uppercase tracking-wider text-[#737D91]">
                Video preview
              </span>
            </div>
          }
        />
      </div>

      {/* Overlay Controls & Metadata Status */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-3 p-4 bg-black/50 backdrop-blur-[2px] rounded-xl text-center max-w-sm mx-4">
        {isBufferingStream ? (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-[#5B8DEF]" />
            <div className="space-y-1">
              <p className="text-[13px] font-medium text-white">Loading video stream...</p>
              {streamProgress && (
                <p className="text-[12px] font-mono tabular-nums text-[#CBD5E1]">
                  {humanReadableBytes(streamProgress.loaded)}
                  {streamProgress.total > 0
                    ? ` / ${humanReadableBytes(streamProgress.total)}`
                    : ''}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => abortControllerRef.current?.abort()}
              className="px-3 py-1 rounded-md border border-white/25 text-white/85 hover:bg-white/10 text-[12px] cursor-pointer"
            >
              Cancel
            </button>
          </>
        ) : streamError ? (
          <>
            <AlertCircle className="w-6 h-6 text-[#FFB454]" />
            <p className="text-[12px] text-[#E2E8F0]">{streamError}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasToken && (
                <button
                  type="button"
                  onClick={() => void loadAuthenticatedVideoStream()}
                  className="px-3 py-1.5 rounded-lg bg-[#1E4DD8] hover:bg-[#1940B5] text-white text-[12px] font-medium cursor-pointer"
                >
                  Retry Stream
                </button>
              )}
              {file.webViewLink && (
                <a
                  href={file.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Drive</span>
                </a>
              )}
              <button
                type="button"
                onClick={triggerDownload}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void loadAuthenticatedVideoStream()}
              aria-label="Play video"
              className="w-14 h-14 rounded-full bg-[#1E4DD8] hover:bg-[#173EB3] text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer"
            >
              <Play className="w-7 h-7 fill-white ml-0.5" />
            </button>
            <div className="flex flex-wrap items-center justify-center gap-2 text-[12px] text-white/90 font-mono tabular-nums">
              {isLoadingMetadata ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5B8DEF]" />
                  <span>Loading video metadata...</span>
                </span>
              ) : formattedDuration ? (
                <span>Duration: {formattedDuration}</span>
              ) : (
                <span>Ready to stream</span>
              )}
              {file.sizeBytes !== null && (
                <span>· {humanReadableBytes(file.sizeBytes)}</span>
              )}
            </div>
            {file.webViewLink && isLargeVideo && (
              <a
                href={file.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] text-[#93C5FD] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open directly in Google Drive</span>
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
};
