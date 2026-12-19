import React, { useEffect, useRef, useState } from 'react';
import { CloudFile, cacheKey } from '../../types';
import { useFileManager } from '../../context/FileManagerContext';
import { cloudProviderService } from '../../services/cloudProviderService';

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

const DEFAULT_THUMB_MAX_BYTES = 18 * 1024 * 1024;
const DEFAULT_FULL_MAX_BYTES = 40 * 1024 * 1024;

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
  const { accounts } = useFileManager();
  const account = accounts.find((a) => a.localId === file.ref.accountId);
  const fileKey = cacheKey(file.ref);
  const isImageMime = file.mimeType.startsWith('image/');
  const resolvedMaxBytes =
    maxAuthBytes ?? (preferFullRes ? DEFAULT_FULL_MAX_BYTES : DEFAULT_THUMB_MAX_BYTES);

  const isExpiredDriveSignedThumb = Boolean(
    file.thumbnailLink &&
      file.thumbnailLink.includes('googleusercontent.com/drive-storage') &&
      (!account || !cloudProviderService.hasLiveToken(account.localId))
  );
  const safeInitialThumb = isExpiredDriveSignedThumb ? null : file.thumbnailLink || null;

  const initialSrc =
    file.contentDataUrl ||
    cloudProviderService.getCachedImageUrl(file) ||
    safeInitialThumb;

  const [src, setSrc] = useState<string | null>(initialSrc);
  const [failed, setFailed] = useState<boolean>(false);
  const triedAuthRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;
    triedAuthRef.current = false;
    setFailed(false);

    const cached = file.contentDataUrl || cloudProviderService.getCachedImageUrl(file);
    if (cached) {
      setSrc(cached);
      return () => {
        active = false;
      };
    }

    const usableThumb = isExpiredDriveSignedThumb ? null : file.thumbnailLink || null;
    setSrc(usableThumb);

    if (isImageMime && account && (preferFullRes || !usableThumb)) {
      triedAuthRef.current = true;
      void cloudProviderService
        .fetchAuthenticatedImageUrl(account, file, { maxBytes: resolvedMaxBytes })
        .then((blobUrl) => {
          if (!active) return;
          if (blobUrl) {
            setSrc(blobUrl);
            setFailed(false);
          } else if (!usableThumb) {
            setFailed(true);
          }
        });
    } else if (!usableThumb) {
      setFailed(true);
    }

    return () => {
      active = false;
    };
  }, [
    fileKey,
    file.contentDataUrl,
    file.thumbnailLink,
    isExpiredDriveSignedThumb,
    isImageMime,
    preferFullRes,
    resolvedMaxBytes,
    account?.localId,
    account?.lastVerifiedAt,
  ]);

  const handleImgError = () => {
    if (!triedAuthRef.current && isImageMime && account) {
      triedAuthRef.current = true;
      void cloudProviderService
        .fetchAuthenticatedImageUrl(account, file, { maxBytes: resolvedMaxBytes })
        .then((blobUrl) => {
          if (blobUrl) {
            setSrc(blobUrl);
            setFailed(false);
          } else {
            setFailed(true);
          }
        });
      return;
    }
    setFailed(true);
  };

  if (failed || !src) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt={alt ?? file.name}
      className={className}
      style={style}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={handleImgError}
    />
  );
};
