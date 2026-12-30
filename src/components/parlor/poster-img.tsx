import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";

const RETRY_DELAYS = [600, 1800, 4000];

function withRetry(url: string, attempt: number): string {
  if (attempt <= 0) return url;
  return `${url}${url.includes("?") ? "&" : "?"}r=${attempt}`;
}

/**
 * Poster image with generous viewport preloading (works reliably inside nested
 * horizontal/vertical scrollers on both Electron and Fire TV WebView), automatic
 * retry on transient network hiccups, and a clean fallback underneath while loading.
 */
export function PosterImg({
  src,
  className,
  style,
  posterFor,
  fallback,
}: {
  src: string | null;
  className?: string;
  style?: CSSProperties;
  posterFor?: string;
  fallback: React.ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [active, setActive] = useState(() => typeof IntersectionObserver === "undefined");
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);

  // Reset state if the underlying poster URL changes (e.g. after metadata refresh).
  useEffect(() => {
    setLoaded(false);
    setAttempt(0);
    setGaveUp(false);
  }, [src]);

  useEffect(() => {
    if (!src || active || typeof IntersectionObserver === "undefined") return;
    const node = boxRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setActive(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [src, active]);

  // If the browser already has the image decoded in cache on mount, reveal it immediately.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) setLoaded(true);
  }, [src, active, attempt]);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
  }, []);

  const handleError = () => {
    if (attempt < RETRY_DELAYS.length) {
      const delay = RETRY_DELAYS[attempt]!;
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setAttempt((n) => n + 1);
      }, delay);
    } else {
      setGaveUp(true);
    }
  };

  return (
    <div ref={boxRef} className="relative size-full">
      {!loaded ? fallback : null}
      {src && active && !gaveUp ? (
        <img
          ref={imgRef}
          src={withRetry(src, attempt)}
          alt=""
          decoding="async"
          draggable={false}
          data-poster-for={posterFor}
          onLoad={() => setLoaded(true)}
          onError={handleError}
          className={cn(className, "transition-opacity duration-200", loaded ? "opacity-100" : "absolute inset-0 opacity-0")}
          style={style}
        />
      ) : null}
    </div>
  );
}
