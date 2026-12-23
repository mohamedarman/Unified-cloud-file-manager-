import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { CloudFile, cacheKey } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { cloudProviderService } from '../../services/cloudProviderService';
import { offlineCacheService } from '../../services/offlineCacheService';
import {
  buildNativeThumbnailUrl,
  isAndroidNativeRuntime,
  thumbnailCacheService,
} from '../../services/thumbnailCacheService';

interface DriveImageProps {
  file: CloudFile;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
  preferFullRes?: boolean;
  maxAuthBytes?: number;
  fallback: React.ReactNode;
}

const DEFAULT_THUMB_MAX_BYTES = 35 * 1024 * 1024;
const DEFAULT_FULL_MAX_BYTES = 80 * 1024 * 1024;

export const DriveImage: React.FC<DriveImageProps> = ({
  file,
  alt,
  className,
  style,
  loading = 'lazy',
  preferFullRes = false,
  maxAuthBytes,
  fallback,
}) => {
  const { accounts, updateFileMediaMetadata } = useFileManager();
  const account = accounts.find((a) => a.localId === file.ref.accountId);
  const fileKey = cacheKey(file.ref);
  const isImageMime = file.mimeType.startsWith('image/');
  const isVideoMime = file.mimeType.startsWith('video/');
  const isZeroBytes = typeof file.sizeBytes === 'number' && file.sizeBytes <= 0;
  const hasToken = account ? cloudProviderService.hasLiveToken(account.localId) : false;
  const nativeRuntime = isAndroidNativeRuntime();
  const resolvedMaxBytes =
    maxAuthBytes ?? (preferFullRes ? DEFAULT_FULL_MAX_BYTES : DEFAULT_THUMB_MAX_BYTES);

  const cachedUrl = file.contentDataUrl || cloudProviderService.getCachedImageUrl(file);
  const alwaysActive =
    preferFullRes ||
    loading === 'eager' ||
    Boolean(cachedUrl) ||
    typeof IntersectionObserver === 'undefined';

  const [isNearViewport, setIsNearViewport] = useState<boolean>(alwaysActive);
  const [src, setSrc] = useState<string | null>(cachedUrl || null);
  const [imgLoaded, setImgLoaded] = useState<boolean>(false);
  const [isLoadingMedia, setIsLoadingMedia] = useState<boolean>(Boolean(cachedUrl));
  const [failed, setFailed] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const triedMetaRefreshRef = useRef<boolean>(false);
  const triedAuthFallbackRef = useRef<boolean>(false);
  const triedNativeThumbRef = useRef<boolean>(false);
  const fullResUpgradeInFlightRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const attemptIdRef = useRef<number>(0);
  const activeSrcRef = useRef<string | null>(cachedUrl || null);
  const lastPatchedThumbRef = useRef<string | null>(null);
  const localBlobUrlRef = useRef<string | null>(null);
  const cdnReleaseRef = useRef<(() => void) | null>(null);
  const cdnAbortRef = useRef<AbortController | null>(null);

  const latestFileRef = useRef<CloudFile>(file);
  latestFileRef.current = file;
  const latestAccountRef = useRef(account);
  latestAccountRef.current = account;

  activeSrcRef.current = src;

  const releaseCdnSlot = () => {
    if (cdnAbortRef.current) {
      cdnAbortRef.current.abort();
      cdnAbortRef.current = null;
    }
    if (cdnReleaseRef.current) {
      cdnReleaseRef.current();
      cdnReleaseRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      releaseCdnSlot();
      if (localBlobUrlRef.current) {
        URL.revokeObjectURL(localBlobUrlRef.current);
        localBlobUrlRef.current = null;
      }
    };
  }, []);

  // Viewport priority observation for non-eager thumbnail tiles so large galleries never saturate connections
  useEffect(() => {
    if (alwaysActive) {
      setIsNearViewport(true);
      return;
    }
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsNearViewport(true);
          } else if (!imgRef.current?.complete || (imgRef.current?.naturalWidth ?? 0) === 0) {
            setIsNearViewport(false);
          }
        }
      },
      { rootMargin: '280px 0px', threshold: 0 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [alwaysActive, fileKey]);

  const loadPacedExternalThumbnail = async (
    candidateUrl: string,
    attemptId: number
  ): Promise<void> => {
    releaseCdnSlot();
    const controller = new AbortController();
    cdnAbortRef.current = controller;
    if (mountedRef.current && attemptId === attemptIdRef.current) {
      setIsLoadingMedia(true);
      setFailed(false);
    }

    try {
      const release = await thumbnailCacheService.acquireCdnSlot(controller.signal);
      if (!mountedRef.current || attemptId !== attemptIdRef.current || controller.signal.aborted) {
        release();
        return;
      }
      cdnReleaseRef.current = release;
      setImgLoaded(false);
      setIsLoadingMedia(true);
      setFailed(false);
      setSrc(candidateUrl);
    } catch {
      // Aborted because tile scrolled off screen or superseded
    }
  };

  const attemptAuthenticatedMediaFallback = async (attemptId: number) => {
    releaseCdnSlot();
    if (triedAuthFallbackRef.current) {
      if (mountedRef.current && attemptId === attemptIdRef.current) {
        setIsLoadingMedia(false);
        setFailed(true);
      }
      return;
    }
    triedAuthFallbackRef.current = true;

    const currentFile = latestFileRef.current;
    const currentAccount = latestAccountRef.current;
    const liveToken = currentAccount
      ? cloudProviderService.hasLiveToken(currentAccount.localId)
      : false;

    if (!preferFullRes && (isImageMime || isVideoMime) && !isZeroBytes) {
      const idbThumb = await thumbnailCacheService.getCachedThumbnailUrl(currentFile);
      if (!mountedRef.current || attemptId !== attemptIdRef.current) return;
      if (idbThumb) {
        setImgLoaded(false);
        setIsLoadingMedia(true);
        setFailed(false);
        setSrc(idbThumb);
        return;
      }
    }

    if (currentFile.isOfflineAvailable && isImageMime) {
      const pinnedBytes = await offlineCacheService.getPinnedBytes(currentFile.ref);
      if (!mountedRef.current || attemptId !== attemptIdRef.current) return;
      if (pinnedBytes && pinnedBytes.byteLength > 0 && typeof URL !== 'undefined') {
        if (localBlobUrlRef.current) {
          URL.revokeObjectURL(localBlobUrlRef.current);
        }
        const pinnedUrl = URL.createObjectURL(
          new Blob([pinnedBytes], { type: currentFile.mimeType || 'image/jpeg' })
        );
        localBlobUrlRef.current = pinnedUrl;
        setImgLoaded(false);
        setIsLoadingMedia(true);
        setFailed(false);
        setSrc(pinnedUrl);
        return;
      }
    }

    if (!currentAccount || !liveToken || isZeroBytes) {
      if (mountedRef.current && attemptId === attemptIdRef.current) {
        setIsLoadingMedia(false);
        setFailed(true);
      }
      return;
    }

    if (mountedRef.current && attemptId === attemptIdRef.current) {
      setIsLoadingMedia(true);
    }

    if (isImageMime) {
      const blobUrl = await cloudProviderService.fetchAuthenticatedImageUrl(
        currentAccount,
        currentFile,
        { maxBytes: resolvedMaxBytes, forThumbnail: !preferFullRes }
      );
      if (!mountedRef.current || attemptId !== attemptIdRef.current) return;
      if (blobUrl) {
        setImgLoaded(false);
        setIsLoadingMedia(true);
        setFailed(false);
        setSrc(blobUrl);
      } else {
        setIsLoadingMedia(false);
        setFailed(true);
      }
      return;
    }

    if (isVideoMime) {
      const poster = await cloudProviderService.fetchAuthenticatedVideoPosterUrl(
        currentAccount,
        currentFile
      );
      if (!mountedRef.current || attemptId !== attemptIdRef.current) return;
      if (poster.durationSeconds || poster.dimensions) {
        updateFileMediaMetadata(currentFile.ref, {
          durationSeconds: poster.durationSeconds,
          dimensions: poster.dimensions,
        });
      }
      if (poster.thumbnailUrl) {
        setImgLoaded(false);
        setIsLoadingMedia(true);
        setFailed(false);
        setSrc(poster.thumbnailUrl);
      } else {
        setIsLoadingMedia(false);
        setFailed(true);
      }
      return;
    }

    if (mountedRef.current && attemptId === attemptIdRef.current) {
      setIsLoadingMedia(false);
      setFailed(true);
    }
  };

  useEffect(() => {
    const unsubscribe = cloudProviderService.subscribeImageCache(file, (newCachedUrl) => {
      if (!mountedRef.current) return;
      if (activeSrcRef.current === newCachedUrl) return;
      setImgLoaded(false);
      setIsLoadingMedia(true);
      setFailed(false);
      setSrc(newCachedUrl);
    });
    return unsubscribe;
  }, [fileKey]);

  const attemptKey = `${fileKey}:${account?.localId ?? 'none'}:${account?.lastVerifiedAt ?? 0}:${hasToken}:${preferFullRes}:${resolvedMaxBytes}:${file.contentDataUrl || ''}:${isZeroBytes}:${isNearViewport}:${nativeRuntime}`;

  useEffect(() => {
    const currentAttemptId = ++attemptIdRef.current;
    triedMetaRefreshRef.current = false;
    triedAuthFallbackRef.current = false;
    triedNativeThumbRef.current = false;
    fullResUpgradeInFlightRef.current = false;
    releaseCdnSlot();

    const currentFile = latestFileRef.current;
    const currentAccount = latestAccountRef.current;

    const cached =
      currentFile.contentDataUrl || cloudProviderService.getCachedImageUrl(currentFile);
    if (cached) {
      const domLoaded = Boolean(
        activeSrcRef.current === cached &&
          imgRef.current?.complete &&
          imgRef.current.naturalWidth > 0
      );
      if (domLoaded || activeSrcRef.current === cached) {
        if (domLoaded) {
          setImgLoaded(true);
          setIsLoadingMedia(false);
        }
        setFailed(false);
        return;
      }
      setSrc(cached);
      setImgLoaded(false);
      setIsLoadingMedia(true);
      setFailed(false);
      return;
    }

    if (isZeroBytes) {
      setSrc(null);
      setImgLoaded(false);
      setIsLoadingMedia(false);
      setFailed(true);
      return;
    }

    const usableThumb =
      !currentFile.thumbnailLink ||
      (currentFile.thumbnailLink.includes('googleusercontent.com/drive-storage') &&
        (!currentAccount || !hasToken))
        ? null
        : currentFile.thumbnailLink;

    // Preserve already decoded image if scrolling out/in without forcing re-fetch
    if (
      activeSrcRef.current &&
      imgRef.current?.complete &&
      imgRef.current.naturalWidth > 0
    ) {
      setImgLoaded(true);
      setIsLoadingMedia(false);
      setFailed(false);
      return;
    }

    if (!isNearViewport && !preferFullRes) {
      setIsLoadingMedia(false);
      setFailed(false);
      return;
    }

    let cancelled = false;

    void (async () => {
      // 1. Check persistent 480px IndexedDB thumbnail cache first (< 3ms, zero network)
      if (!preferFullRes && (isImageMime || isVideoMime)) {
        const persistedThumb = await thumbnailCacheService.getCachedThumbnailUrl(currentFile);
        if (cancelled || !mountedRef.current || currentAttemptId !== attemptIdRef.current) return;
        if (persistedThumb) {
          setImgLoaded(false);
          setIsLoadingMedia(true);
          setFailed(false);
          setSrc(persistedThumb);
          return;
        }
      }

      // 2. Android WebView native disk/video-frame endpoint (off JS thread, supports huge videos)
      if (
        !preferFullRes &&
        nativeRuntime &&
        !triedNativeThumbRef.current &&
        currentAccount &&
        hasToken &&
        (isImageMime || isVideoMime)
      ) {
        triedNativeThumbRef.current = true;
        const nativeUrl = buildNativeThumbnailUrl(currentFile, usableThumb ?? undefined);
        setImgLoaded(false);
        setIsLoadingMedia(true);
        setFailed(false);
        setSrc(nativeUrl);
        return;
      }

      // 3. Full-res or direct image download when external thumbnail is absent
      if (isImageMime && currentAccount && hasToken && (preferFullRes || !usableThumb)) {
        if (preferFullRes && !activeSrcRef.current) {
          const instantPreview =
            (await thumbnailCacheService.getCachedThumbnailUrl(currentFile)) || usableThumb;
          if (cancelled || !mountedRef.current || currentAttemptId !== attemptIdRef.current) {
            return;
          }
          if (instantPreview) {
            setImgLoaded(false);
            setIsLoadingMedia(true);
            setFailed(false);
            setSrc(instantPreview);
          } else {
            setIsLoadingMedia(true);
          }
        } else {
          setIsLoadingMedia(true);
        }
        if (
          !usableThumb &&
          !preferFullRes &&
          typeof currentFile.sizeBytes === 'number' &&
          currentFile.sizeBytes > resolvedMaxBytes
        ) {
          triedMetaRefreshRef.current = true;
          const meta = await cloudProviderService.refreshFileMediaMetadata(
            currentAccount,
            currentFile
          );
          if (cancelled || !mountedRef.current || currentAttemptId !== attemptIdRef.current) {
            return;
          }
          if (meta?.thumbnailLink) {
            lastPatchedThumbRef.current = meta.thumbnailLink;
            updateFileMediaMetadata(currentFile.ref, {
              thumbnailLink: meta.thumbnailLink,
              durationSeconds: meta.durationSeconds,
              dimensions: meta.dimensions,
            });
            await loadPacedExternalThumbnail(meta.thumbnailLink, currentAttemptId);
            return;
          }
        }
        triedAuthFallbackRef.current = true;
        fullResUpgradeInFlightRef.current = preferFullRes;
        const blobUrl = await cloudProviderService
          .fetchAuthenticatedImageUrl(currentAccount, currentFile, {
            maxBytes: resolvedMaxBytes,
            forThumbnail: !preferFullRes,
          })
          .finally(() => {
            if (currentAttemptId === attemptIdRef.current) {
              fullResUpgradeInFlightRef.current = false;
            }
          });
        if (cancelled || !mountedRef.current || currentAttemptId !== attemptIdRef.current) {
          return;
        }
        if (blobUrl) {
          const alreadyVisible = Boolean(
            activeSrcRef.current &&
              imgRef.current?.complete &&
              imgRef.current.naturalWidth > 0
          );
          if (!alreadyVisible) {
            setImgLoaded(false);
            setIsLoadingMedia(true);
          }
          setFailed(false);
          setSrc(blobUrl);
        } else if (usableThumb) {
          await loadPacedExternalThumbnail(usableThumb, currentAttemptId);
        } else if (!activeSrcRef.current) {
          setIsLoadingMedia(false);
          setFailed(true);
        }
        return;
      }

      // 4. Missing thumbnailLink -> refresh Drive metadata first, then authenticated fallback / Range video frame
      if (!usableThumb && (isImageMime || isVideoMime) && currentAccount && hasToken) {
        setIsLoadingMedia(true);
        triedMetaRefreshRef.current = true;
        const meta = await cloudProviderService.refreshFileMediaMetadata(
          currentAccount,
          currentFile
        );
        if (cancelled || !mountedRef.current || currentAttemptId !== attemptIdRef.current) {
          return;
        }
        if (meta && (meta.thumbnailLink || meta.durationSeconds || meta.dimensions)) {
          lastPatchedThumbRef.current = meta.thumbnailLink ?? null;
          updateFileMediaMetadata(currentFile.ref, {
            thumbnailLink: meta.thumbnailLink,
            durationSeconds: meta.durationSeconds,
            dimensions: meta.dimensions,
          });
        }
        if (meta?.thumbnailLink) {
          await loadPacedExternalThumbnail(meta.thumbnailLink, currentAttemptId);
        } else {
          await attemptAuthenticatedMediaFallback(currentAttemptId);
        }
        return;
      }

      // 5. Paced CDN thumbnail load (max 6 concurrent across the grid to prevent Google 429 burst drops)
      if (usableThumb) {
        if (isVideoMime && currentFile.durationSeconds === undefined && currentAccount && hasToken) {
          void cloudProviderService
            .refreshFileMediaMetadata(currentAccount, currentFile)
            .then((meta) => {
              if (!mountedRef.current || currentAttemptId !== attemptIdRef.current || !meta) return;
              if (meta.durationSeconds !== undefined || meta.dimensions) {
                updateFileMediaMetadata(currentFile.ref, {
                  durationSeconds: meta.durationSeconds,
                  dimensions: meta.dimensions,
                });
              }
            });
        }
        await loadPacedExternalThumbnail(usableThumb, currentAttemptId);
        return;
      }

      if (currentFile.isOfflineAvailable && isImageMime) {
        setIsLoadingMedia(true);
        await attemptAuthenticatedMediaFallback(currentAttemptId);
        return;
      }

      setIsLoadingMedia(false);
      setFailed(true);
    })();

    return () => {
      cancelled = true;
      releaseCdnSlot();
    };
  }, [attemptKey]);

  // Recover immediately if Chromium finishes loading a memory-cached <img> before or without firing onLoad
  useEffect(() => {
    const el = imgRef.current;
    if (src && el && el.complete && el.naturalWidth > 0) {
      releaseCdnSlot();
      setImgLoaded(true);
      setIsLoadingMedia(false);
      setFailed(false);
    }
  }, [src, attemptKey]);

  // Apply externally synced thumbnailLink updates (e.g., from full Drive sync)
  // without resetting local fallback guards for thumbnails patched by DriveImage itself.
  useEffect(() => {
    const incomingThumb = file.thumbnailLink;
    if (!incomingThumb) return;
    if (incomingThumb === lastPatchedThumbRef.current) return;
    if (incomingThumb.includes('googleusercontent.com/drive-storage') && (!account || !hasToken)) {
      return;
    }
    if (incomingThumb === activeSrcRef.current) return;
    const currentCached = file.contentDataUrl || cloudProviderService.getCachedImageUrl(file);
    if (currentCached || preferFullRes || isZeroBytes || nativeRuntime || !isNearViewport) return;

    const currentAttemptId = ++attemptIdRef.current;
    triedMetaRefreshRef.current = false;
    triedAuthFallbackRef.current = false;
    void loadPacedExternalThumbnail(incomingThumb, currentAttemptId);
  }, [file.thumbnailLink]);

  const handleImgError = async (failedElementSrc: string) => {
    releaseCdnSlot();
    const currentAttemptId = attemptIdRef.current;
    if (activeSrcRef.current && failedElementSrc && activeSrcRef.current !== failedElementSrc) {
      return;
    }
    if (fullResUpgradeInFlightRef.current) {
      if (mountedRef.current) {
        setSrc(null);
        setImgLoaded(false);
        setIsLoadingMedia(true);
      }
      return;
    }

    const currentFile = latestFileRef.current;
    const currentAccount = latestAccountRef.current;
    const liveToken = currentAccount
      ? cloudProviderService.hasLiveToken(currentAccount.localId)
      : false;

    if (!triedMetaRefreshRef.current && currentAccount && liveToken && !isZeroBytes) {
      triedMetaRefreshRef.current = true;
      if (mountedRef.current) setIsLoadingMedia(true);
      // Jittered backoff before metadata refresh avoids cascading CDN 429 bursts
      await new Promise((r) => setTimeout(r, 450 + Math.floor(Math.random() * 450)));
      if (!mountedRef.current || currentAttemptId !== attemptIdRef.current) return;
      const freshMeta = await cloudProviderService.refreshFileMediaMetadata(
        currentAccount,
        currentFile,
        true
      );
      if (!mountedRef.current || currentAttemptId !== attemptIdRef.current) return;
      if (freshMeta && (freshMeta.thumbnailLink || freshMeta.durationSeconds || freshMeta.dimensions)) {
        lastPatchedThumbRef.current = freshMeta.thumbnailLink ?? null;
        updateFileMediaMetadata(currentFile.ref, {
          thumbnailLink: freshMeta.thumbnailLink,
          durationSeconds: freshMeta.durationSeconds,
          dimensions: freshMeta.dimensions,
        });
      }
      if (freshMeta?.thumbnailLink && freshMeta.thumbnailLink !== activeSrcRef.current) {
        await loadPacedExternalThumbnail(freshMeta.thumbnailLink, currentAttemptId);
        return;
      }
    }

    await attemptAuthenticatedMediaFallback(currentAttemptId);
  };

  const wrapperClass = preferFullRes
    ? `relative w-full h-full max-w-full max-h-full flex items-center justify-center ${
        !imgLoaded && isLoadingMedia ? 'min-w-[96px] min-h-[96px]' : ''
      }`
    : 'relative w-full h-full flex items-center justify-center overflow-hidden';

  const showFallback = failed || (!src && !isLoadingMedia);

  return (
    <div ref={containerRef} className={wrapperClass}>
      {showFallback ? (
        <>{fallback}</>
      ) : (
        <>
          {!imgLoaded && isLoadingMedia && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#ECEEF4]/60 dark:bg-[#121928]">
              <Loader2 className="w-5 h-5 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] animate-spin" />
            </div>
          )}
          {src && (
            <img
              ref={imgRef}
              src={src}
              alt={alt ?? file.name}
              className={`${className || ''} transition-opacity duration-150 ${
                imgLoaded ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`.trim()}
              style={style}
              loading={loading}
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => {
                releaseCdnSlot();
                setImgLoaded(true);
                setIsLoadingMedia(false);
                setFailed(false);
              }}
              onError={(e) => {
                void handleImgError(e.currentTarget.getAttribute('src') || '');
              }}
            />
          )}
        </>
      )}
    </div>
  );
};
