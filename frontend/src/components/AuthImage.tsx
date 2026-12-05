import React, { forwardRef, useEffect, useState } from 'react';
import { fetchUploadImageBlob } from '../lib/api';

interface AuthImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  uploadId: number;
  overrideSrc?: string | null;
}

const AuthImage = forwardRef<HTMLImageElement, AuthImageProps>(function AuthImage(
  { uploadId, overrideSrc, alt = '', className = '', onLoad, ...rest },
  ref
) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (overrideSrc) {
      return;
    }

    let cancelled = false;
    let activeUrl: string | null = null;

    setObjectUrl(null);
    setFailed(false);

    fetchUploadImageBlob(uploadId)
      .then((blob) => {
        if (cancelled) return;
        activeUrl = URL.createObjectURL(blob);
        setObjectUrl(activeUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [uploadId, overrideSrc]);

  const activeSrc = overrideSrc || objectUrl;

  if (!overrideSrc && failed) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-slate-200 text-slate-500 text-xs`}
        role="img"
        aria-label={alt}
      >
        Gambar tidak tersedia
      </div>
    );
  }

  if (!activeSrc) {
    return (
      <div
        className={`${className} animate-pulse bg-slate-200`}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      ref={ref}
      src={activeSrc}
      alt={alt}
      className={className}
      onLoad={onLoad}
      {...rest}
    />
  );
});

export default AuthImage;
