import { useEffect, useRef, useState } from "react";
import { AUDIO_MODES, audioModeLabel, useAudioMode } from "@/lib/audio-mode";
import { cn } from "@/lib/cn";
import { audioLabel, subLabel, type Tracks } from "./tracks";

type Props = {
  title: string;
  subtitle?: string;
  pos: number;
  duration: number;
  paused: boolean;
  tracks: Tracks;
  hasNext: boolean;
  onNext: () => void;
  onTogglePause: () => void;
  onSeek: (ms: number) => void;
  onClose: () => void;
};

const pill =
  "shrink-0 rounded-full bg-cream/15 px-4 py-2 text-sm font-medium text-cream outline-none transition-transform focus:scale-105 focus:bg-cream focus:text-room disabled:opacity-40";
const round =
  "flex size-11 shrink-0 items-center justify-center rounded-full bg-cream/15 text-sm font-semibold text-cream outline-none transition-transform focus:scale-110 focus:bg-cream focus:text-room";

const formatClock = (ms: number) => {
  const all = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(all / 3600);
  const m = Math.floor((all % 3600) / 60);
  const s = String(all % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

/**
 * Fire TV / remote control bar for Streaming mode playback.
 * Handles OK/Select, Menu, Up/Down (for remotes without channel buttons), Left/Right,
 * Play/Pause, and Back reliably even if focus was previously on a button behind the player.
 */
export function TvVodControls({ title, subtitle, pos, duration, paused, tracks, hasNext, onNext, onTogglePause, onSeek, onClose }: Props) {
  const [open, setOpen] = useState(false);
  const [peek, setPeek] = useState(true);
  const [drawer, setDrawer] = useState<"subs" | "audio" | null>(null);
  const [audioMode, setAudioMode] = useAudioMode();
  const playBtnRef = useRef<HTMLButtonElement>(null);
  const subsBtnRef = useRef<HTMLButtonElement>(null);
  const audioBtnRef = useRef<HTMLButtonElement>(null);
  const drawerFirstRef = useRef<HTMLButtonElement>(null);
  const hideTimer = useRef<number | null>(null);
  const peekTimer = useRef<number | null>(null);

  // Immediately drop focus from whatever button launched the movie underneath the player.
  useEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && !active.closest("[data-tv-overlay]")) active.blur();
    peekTimer.current = window.setTimeout(() => setPeek(false), 4500);
    return () => {
      if (peekTimer.current != null) window.clearTimeout(peekTimer.current);
    };
  }, []);

  const resetAutoHide = () => {
    if (hideTimer.current != null) window.clearTimeout(hideTimer.current);
    if (!open || paused || drawer != null) return;
    hideTimer.current = window.setTimeout(() => setOpen(false), 12_000);
  };

  useEffect(() => {
    resetAutoHide();
    return () => {
      if (hideTimer.current != null) window.clearTimeout(hideTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, paused, drawer]);

  // Move live subtitles up above the bar while it is open (same rule as Live TV).
  useEffect(() => {
    document.documentElement.classList.toggle("tv-osd-open", open || peek);
    return () => document.documentElement.classList.remove("tv-osd-open");
  }, [open, peek]);

  // Focus Play/Pause when opening the bar, or first item when opening a track drawer.
  useEffect(() => {
    if (!open) return;
    if (drawer) {
      window.setTimeout(() => drawerFirstRef.current?.focus(), 0);
    } else {
      window.setTimeout(() => playBtnRef.current?.focus(), 0);
    }
  }, [open, drawer]);

  useEffect(() => {
    const openBar = () => {
      setPeek(false);
      if (peekTimer.current != null) window.clearTimeout(peekTimer.current);
      if (!open) {
        setDrawer(null);
        setOpen(true);
      } else if (drawer) {
        drawerFirstRef.current?.focus();
      } else {
        playBtnRef.current?.focus();
      }
    };
    const wake = (event: Event) => {
      event.preventDefault();
      openBar();
    };
    const back = (event: Event) => {
      event.preventDefault();
      if (drawer) {
        const returnTo = drawer === "subs" ? subsBtnRef.current : audioBtnRef.current;
        setDrawer(null);
        window.setTimeout(() => returnTo?.focus(), 0);
      } else if (open) {
        setOpen(false);
      } else {
        onClose();
      }
    };
    // Capture phase so D-pad Up/Down/OK/Menu always open the controls on Fire Sticks
    // (including remotes with no channel buttons).
    const onKey = (event: KeyboardEvent) => {
      if (open) {
        resetAutoHide();
        return;
      }
      const key = event.key;
      if (key === "ArrowUp" || key === "ArrowDown" || key === "ContextMenu" || (key === "Enter" && !event.repeat)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openBar();
        return;
      }
      if (key === "ArrowLeft" || key === "ArrowRight" || key === "MediaRewind" || key === "MediaFastForward" || key === "MediaPlayPause" || key === " ") {
        setPeek(true);
        if (peekTimer.current != null) window.clearTimeout(peekTimer.current);
        peekTimer.current = window.setTimeout(() => setPeek(false), 4000);
      }
    };
    window.addEventListener("tv-wake", wake);
    window.addEventListener("tv-back", back);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("tv-wake", wake);
      window.removeEventListener("tv-back", back);
      window.removeEventListener("keydown", onKey, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, drawer, onClose]);

  const pct = duration > 0 ? Math.max(0, Math.min(100, (pos / duration) * 100)) : 0;
  const currentSubIndex = tracks.sub ? tracks.subTracks.findIndex((t) => t.key === tracks.sub?.key) : -1;
  const subButtonLabel =
    tracks.subTracks.length === 0
      ? "Subtitles: None"
      : tracks.sub
        ? `Subtitles: ${subLabel(tracks.sub, currentSubIndex)}`
        : "Subtitles: Off";

  const showBar = open || peek;
  if (!showBar) return null;

  return (
    <div
      data-tv-osd={open ? "" : undefined}
      data-tv-overlay={open ? "" : undefined}
      className={cn(
        "fixed inset-x-0 bottom-0 z-[60] flex flex-col gap-3 bg-gradient-to-t from-black/95 via-black/85 to-transparent px-8 pt-12 pb-7 text-cream",
        !open && "pointer-events-none",
      )}
    >
      {/* Inline Subtitles / Audio track picker drawer */}
      {open && drawer === "subs" ? (
        <div className="mb-1 rounded-2xl bg-black/90 p-3 ring-1 ring-cream/15 backdrop-blur-md">
          <p className="mb-2 px-1 text-xs font-semibold tracking-wider text-cream/60 uppercase">Subtitles</p>
          <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto p-1" data-tv-row>
            <button
              ref={drawerFirstRef}
              type="button"
              className={cn(pill, tracks.sub == null && "bg-accent text-room")}
              onClick={() => {
                tracks.setSub(null);
                setDrawer(null);
                window.setTimeout(() => subsBtnRef.current?.focus(), 0);
              }}
            >
              {tracks.sub == null ? "● Off" : "Off"}
            </button>
            {tracks.subTracks.map((track, i) => {
              const active = tracks.sub?.key === track.key;
              return (
                <button
                  key={track.key}
                  type="button"
                  className={cn(pill, active && "bg-accent text-room")}
                  onClick={() => {
                    tracks.setSub(track.key);
                    setDrawer(null);
                    window.setTimeout(() => subsBtnRef.current?.focus(), 0);
                  }}
                >
                  {active ? "● " : ""}
                  {subLabel(track, i)}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {open && drawer === "audio" ? (
        <div className="mb-1 space-y-3 rounded-2xl bg-black/90 p-3 ring-1 ring-cream/15 backdrop-blur-md">
          <div>
            <p className="mb-2 px-1 text-xs font-semibold tracking-wider text-cream/60 uppercase">Sound Output (this TV)</p>
            <div className="flex flex-wrap gap-2 p-1" data-tv-row>
              {AUDIO_MODES.map((item, i) => {
                const active = audioMode === item.id;
                return (
                  <button
                    key={item.id}
                    ref={i === 0 ? drawerFirstRef : undefined}
                    type="button"
                    className={cn(pill, active && "bg-accent text-room")}
                    onClick={() => {
                      setAudioMode(item.id);
                      setDrawer(null);
                      window.setTimeout(() => audioBtnRef.current?.focus(), 0);
                    }}
                  >
                    {active ? "● " : ""}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
          {tracks.audioTracks.length > 1 ? (
            <div>
              <p className="mb-2 px-1 text-xs font-semibold tracking-wider text-cream/60 uppercase">Audio Track</p>
              <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto p-1" data-tv-row>
                {tracks.audioTracks.map((track, i) => {
                  const active = tracks.audio === i;
                  return (
                    <button
                      key={`${i}-${track.lang}-${track.codec}`}
                      type="button"
                      className={cn(pill, active && "bg-accent text-room")}
                      onClick={() => {
                        tracks.setAudio(i);
                        setDrawer(null);
                        window.setTimeout(() => audioBtnRef.current?.focus(), 0);
                      }}
                    >
                      {active ? "● " : ""}
                      {audioLabel(track, i)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Title + time + progress bar */}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          {subtitle ? <p className="text-xs tracking-[0.18em] text-cream/60 uppercase">{subtitle}</p> : null}
          <p className="truncate text-2xl font-semibold tracking-tight">{title}</p>
        </div>
        <p className="shrink-0 text-sm text-cream/80 tabular-nums">
          {formatClock(pos)} / {formatClock(duration)}
        </p>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-cream/20">
        <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>

      {/* Main remote-navigable controls */}
      {open ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5" data-tv-row>
            <button type="button" className={round} onClick={() => onSeek(pos - 30_000)} aria-label="Back 30 seconds">
              -30
            </button>
            <button type="button" className={round} onClick={() => onSeek(pos - 10_000)} aria-label="Back 10 seconds">
              -10
            </button>
            <button
              ref={playBtnRef}
              type="button"
              className="flex h-12 min-w-28 items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-room outline-none transition-transform focus:scale-105 focus:bg-cream focus:text-room"
              onClick={onTogglePause}
            >
              {paused ? "▶ Play" : "❚❚ Pause"}
            </button>
            <button type="button" className={round} onClick={() => onSeek(pos + 10_000)} aria-label="Forward 10 seconds">
              +10
            </button>
            <button type="button" className={round} onClick={() => onSeek(pos + 30_000)} aria-label="Forward 30 seconds">
              +30
            </button>
            {hasNext ? (
              <button type="button" className={pill} onClick={onNext}>
                Next episode ⏭
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2" data-tv-row>
            <button
              ref={subsBtnRef}
              type="button"
              disabled={tracks.subTracks.length === 0}
              className={cn(pill, tracks.sub != null && "bg-accent/90 text-room")}
              onClick={() => {
                if (tracks.subTracks.length === 1) {
                  tracks.setSub(tracks.sub ? null : tracks.subTracks[0]!.key);
                } else {
                  setDrawer((current) => (current === "subs" ? null : "subs"));
                }
              }}
            >
              {subButtonLabel}
            </button>
            <button
              ref={audioBtnRef}
              type="button"
              className={cn(pill, audioMode !== "stereo" && "bg-accent/90 text-room")}
              onClick={() => setDrawer((current) => (current === "audio" ? null : "audio"))}
            >
              Audio: {audioModeLabel(audioMode)}
              {tracks.audioTracks.length > 1 && tracks.audioTracks[tracks.audio] ? ` · ${audioLabel(tracks.audioTracks[tracks.audio]!, tracks.audio)}` : ""}
            </button>
            <button type="button" className={pill} onClick={onClose}>
              ✕ Back
            </button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-cream/65">Press OK / ↑ / ↓ for controls, subtitles &amp; audio</p>
      )}
    </div>
  );
}
