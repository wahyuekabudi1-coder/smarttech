import React, { useEffect, useState } from 'react';

interface ElaneImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackCode?: string;
  compactFallback?: boolean;
}

export const ElaneImage: React.FC<ElaneImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  fallbackCode,
  compactFallback = false,
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`w-full h-full flex flex-col items-center justify-center text-center bg-[#E8DFD2]/70 text-[#382B29] select-none ${
          compactFallback ? 'p-1.5' : 'p-5'
        }`}
      >
        <svg
          className={`${compactFallback ? 'w-4 h-4 mb-1' : 'w-8 h-8 mb-2'} text-[#6D263D]/60 shrink-0`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
        {!compactFallback && (
          <>
            <span className="font-heading text-sm sm:text-base leading-snug line-clamp-2 max-w-[90%]">
              {fallbackLabel || alt}
            </span>
            {fallbackCode && (
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#6D263D] mt-1">
                {fallbackCode}
              </span>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        console.warn(`[ÉLANE BOUTIQUE] Gagal memuat gambar: ${src}`);
        setHasError(true);
      }}
      className={className}
    />
  );
};
