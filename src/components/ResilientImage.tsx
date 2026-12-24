import { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  width?: number;
  height?: number;
  sizes?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  loading = 'eager',
  fetchPriority,
  width,
  height,
  sizes,
}: ResilientImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showFallback = !src || failedSrc === src;

  if (showFallback) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#F6ECEF] text-[#705660] p-6 text-center ${className}`}
      >
        <svg
          width="40"
          height="40"
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className="mb-3 opacity-60"
        >
          <path
            d="M8 22C11 13 18 13 20 22C22 31 29 31 32 22"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M12 16C15 9 25 9 28 16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="20" cy="22" r="2" fill="currentColor" />
        </svg>
        <span className="text-xs font-medium tracking-wide">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      key={src}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      width={width}
      height={height}
      sizes={sizes}
      data-fade=""
      ref={(img) => {
        if (img?.complete && img.naturalWidth > 0) img.setAttribute('data-loaded', '');
      }}
      onLoad={(event) => {
        const img = event.currentTarget;
        if (typeof img.decode === 'function') {
          img.decode().then(
            () => img.setAttribute('data-loaded', ''),
            () => img.setAttribute('data-loaded', '')
          );
        } else {
          img.setAttribute('data-loaded', '');
        }
      }}
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}
