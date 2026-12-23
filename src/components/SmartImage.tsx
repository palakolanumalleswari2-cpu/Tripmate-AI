import React, { useEffect, useMemo, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface SmartImageProps {
  src?: string | null;
  candidates?: string[];
  fallbackSrc?: string;
  fallbackLabel?: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  loading?: 'lazy' | 'eager';
  allowProxyFallback?: boolean;
  onStatusChange?: (status: { usingFallback: boolean; loaded: boolean }) => void;
}

function isExternalHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function buildProxyUrl(url: string): string {
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}

/**
 * Reliable image loader with shimmer placeholder, multi-candidate recovery,
 * optional backend proxy retry for hotlink-blocked remote images, and
 * labeled representative fallback handling.
 */
export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  candidates = [],
  fallbackSrc,
  fallbackLabel,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'w-full h-full relative overflow-hidden bg-slate-200',
  loading = 'lazy',
  allowProxyFallback = true,
  onStatusChange,
}) => {
  const attemptList = useMemo(() => {
    const raw = [src, ...candidates].filter((u): u is string => Boolean(u && u.trim()));
    const deduped = Array.from(new Set(raw));
    const list: { url: string; isFallback: boolean }[] = [];
    for (const u of deduped) {
      list.push({ url: u, isFallback: false });
      if (allowProxyFallback && isExternalHttpUrl(u)) {
        list.push({ url: buildProxyUrl(u), isFallback: false });
      }
    }
    if (fallbackSrc) {
      list.push({ url: fallbackSrc, isFallback: true });
    }
    return list;
  }, [src, candidates, fallbackSrc, allowProxyFallback]);

  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [exhausted, setExhausted] = useState(false);

  const attemptKey = attemptList.map((a) => a.url).join('|');
  useEffect(() => {
    setIndex(0);
    setLoaded(false);
    setExhausted(attemptList.length === 0);
  }, [attemptKey]);

  const current = attemptList[index];

  useEffect(() => {
    if (!onStatusChange) return;
    onStatusChange({
      usingFallback: Boolean(exhausted || current?.isFallback),
      loaded,
    });
  }, [exhausted, current?.isFallback, loaded, onStatusChange]);

  const handleError = () => {
    if (index + 1 < attemptList.length) {
      setLoaded(false);
      setIndex((prev) => prev + 1);
    } else {
      setExhausted(true);
      setLoaded(true);
    }
  };

  if (exhausted || !current) {
    return (
      <div
        className={`${containerClassName} bg-gradient-to-br from-[#0B1F3A] via-[#0E4D7B] to-[#0E9AA7] flex flex-col items-center justify-center text-white/90 p-5 text-center gap-1.5`}
      >
        <ImageOff className="w-7 h-7 opacity-80" />
        <p className="text-xs font-semibold">{fallbackLabel || 'Photograph unavailable'}</p>
      </div>
    );
  }

  return (
    <div className={containerClassName}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 animate-pulse"
        />
      )}
      <img
        key={current.url}
        src={current.url}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={handleError}
        className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
};
