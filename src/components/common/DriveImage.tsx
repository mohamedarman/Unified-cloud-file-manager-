import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { CloudFile, cacheKey } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { cloudProviderService } from '../../services/cloudProviderService';
import { offlineCacheService } from '../../services/offlineCacheService';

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
  const resolvedMaxBytes =
    maxAuthBytes ?? (preferFullRes ? DEFAULT_FULL_MAX_BYTES : DEFAULT_THUMB_MAX_BYTES);

  const usableInitialThumb =
    !file.thumbnailLink ||
    (file.thumbnailLink.includes('googleusercontent.com/drive-storage') &&
      (!account || !hasToken))
      ? null
      : file.thumbnailLink;

  const cachedUrl = file.contentDataUrl || cloudProviderService.getCachedImageUrl(file);
  const initialSrc = cachedUrl || usableInitialThumb;

  const [src, setSrc] = useState<string | null>(initialSrc);
  const [imgLoaded, setImgLoaded] = useState<boolean>(false);
  const [isLoadingMedia, setIsLoadingMedia] = useState<boolean>(Boolean(initialSrc));
  const [failed, setFailed] = useState<boolean>(false);

  const triedMetaRefreshRef = useRef<boolean>(false);
  const triedAuthFallbackRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const attemptIdRef = useRef<number>(0);
  const activeSrcRef = useRef<string | null>(initialSrc);
  const lastPatchedThumbRef = useRef<string | null>(null);
  const localBlobUrlRef = useRef<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const latestFileRef = useRef<CloudFile>(file);
  latestFileRef.current = file;
  const latestAccountRef = useRef(account);
  latestAccountRef.current = account;

  activeSrcRef.current = src;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (localBlobUrlRef.current) {
        URL.revokeObjectURL(localBlobUrlRef.current);
        localBlobUrlRef.current = null;
      }
    };
  }, []);

  const attemptAuthenticatedMediaFallback = async (attemptId: number) => {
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
        { maxBytes: resolvedMaxBytes }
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

  const attemptKey = `${fileKey}:${account?.localId ?? 'none'}:${account?.lastVerifiedAt ?? 0}:${hasToken}:${preferFullRes}:${resolvedMaxBytes}:${file.contentDataUrl || ''}:${isZeroBytes}`;

  useEffect(() => {
    const currentAttemptId = ++attemptIdRef.current;
    triedMetaRefreshRef.current = false;
    triedAuthFallbackRef.current = false;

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

    const thumbAlreadyLoaded = Boolean(
      usableThumb &&
        activeSrcRef.current === usableThumb &&
        imgRef.current?.complete &&
        imgRef.current.naturalWidth > 0
    );

    setSrc(usableThumb);
    setImgLoaded(thumbAlreadyLoaded);
    setFailed(false);

    if (isImageMime && currentAccount && hasToken && (preferFullRes || !usableThumb)) {
      setIsLoadingMedia(true);
      void (async () => {
        if (!usableThumb && typeof currentFile.sizeBytes === 'number' && currentFile.sizeBytes > resolvedMaxBytes) {
          triedMetaRefreshRef.current = true;
          const meta = await cloudProviderService.refreshFileMediaMetadata(currentAccount, currentFile);
          if (!mountedRef.current || currentAttemptId !== attemptIdRef.current) return;
          if (meta?.thumbnailLink) {
            lastPatchedThumbRef.current = meta.thumbnailLink;
            updateFileMediaMetadata(currentFile.ref, {
              thumbnailLink: meta.thumbnailLink,
              durationSeconds: meta.durationSeconds,
              dimensions: meta.dimensions,
            });
            setSrc(meta.thumbnailLink);
            setFailed(false);
            return;
          }
        }
        triedAuthFallbackRef.current = true;
        const blobUrl = await cloudProviderService.fetchAuthenticatedImageUrl(
          currentAccount,
          currentFile,
          { maxBytes: resolvedMaxBytes }
        );
        if (!mountedRef.current || currentAttemptId !== attemptIdRef.current) return;
        if (blobUrl) {
          setSrc(blobUrl);
          setFailed(false);
        } else if (!usableThumb) {
          setIsLoadingMedia(false);
          setFailed(true);
        }
      })();
      return;
    }

    if (!usableThumb && (isImageMime || isVideoMime) && currentAccount && hasToken) {
      setIsLoadingMedia(true);
      triedMetaRefreshRef.current = true;
      void cloudProviderService
        .refreshFileMediaMetadata(currentAccount, currentFile)
        .then((meta) => {
          if (!mountedRef.current || currentAttemptId !== attemptIdRef.current) return;
          if (meta && (meta.thumbnailLink || meta.durationSeconds || meta.dimensions)) {
            lastPatchedThumbRef.current = meta.thumbnailLink ?? null;
            updateFileMediaMetadata(currentFile.ref, {
              thumbnailLink: meta.thumbnailLink,
              durationSeconds: meta.durationSeconds,
              dimensions: meta.dimensions,
            });
          }
          if (meta?.thumbnailLink) {
            setSrc(meta.thumbnailLink);
            setFailed(false);
          } else {
            void attemptAuthenticatedMediaFallback(currentAttemptId);
          }
        });
      return;
    }

    if (usableThumb) {
      setIsLoadingMedia(!thumbAlreadyLoaded);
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
      return;
    }

    if (currentFile.isOfflineAvailable && isImageMime) {
      setIsLoadingMedia(true);
      void attemptAuthenticatedMediaFallback(currentAttemptId);
      return;
    }

    setIsLoadingMedia(false);
    setFailed(true);
  }, [attemptKey]);

  // Recover immediately if Chromium finishes loading a memory-cached <img> before or without firing onLoad
  useEffect(() => {
    const el = imgRef.current;
    if (src && el && el.complete && el.naturalWidth > 0) {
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
    if (currentCached || preferFullRes || isZeroBytes) return;

    attemptIdRef.current += 1;
    triedMetaRefreshRef.current = false;
    triedAuthFallbackRef.current = false;
    setImgLoaded(false);
    setIsLoadingMedia(true);
    setFailed(false);
    setSrc(incomingThumb);
  }, [file.thumbnailLink]);

  const handleImgError = async (failedElementSrc: string) => {
    const currentAttemptId = attemptIdRef.current;
    if (activeSrcRef.current && failedElementSrc && activeSrcRef.current !== failedElementSrc) {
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
        setImgLoaded(false);
        setIsLoadingMedia(true);
        setSrc(freshMeta.thumbnailLink);
        return;
      }
    }

    await attemptAuthenticatedMediaFallback(currentAttemptId);
  };

  if (failed || !src) {
    if (isLoadingMedia) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#ECEEF4]/60 dark:bg-[#121928]">
          <Loader2 className="w-5 h-5 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] animate-spin" />
        </div>
      );
    }
    return <>{fallback}</>;
  }

  // Never toggle display:none (`hidden`) while loading: Blink defers loading="lazy"
  // images inside display:none containers indefinitely until they become visible.
  const wrapperClass = preferFullRes
    ? `relative w-full h-full max-w-full max-h-full flex items-center justify-center ${
        !imgLoaded && isLoadingMedia ? 'min-w-[96px] min-h-[96px]' : ''
      }`
    : 'relative w-full h-full flex items-center justify-center overflow-hidden';

  return (
    <div className={wrapperClass}>
      {!imgLoaded && isLoadingMedia && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#ECEEF4]/60 dark:bg-[#121928]">
          <Loader2 className="w-5 h-5 stroke-[1.5] text-[#5A606D] dark:text-[#9DA7BB] animate-spin" />
        </div>
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt ?? file.name}
        className={`${className || ''} transition-opacity duration-150 ${
          imgLoaded ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`.trim()}
        style={style}
        loading={loading}
        referrerPolicy="no-referrer"
        onLoad={() => {
          setImgLoaded(true);
          setIsLoadingMedia(false);
          setFailed(false);
        }}
        onError={(e) => {
          void handleImgError(e.currentTarget.getAttribute('src') || '');
        }}
      />
    </div>
  );
};
