import { useEffect, useState } from "react";

/**
 * How surround sound (5.1 / 7.1) is delivered to this device:
 * - "stereo": balanced Chromium-matched stereo downmix (256k AAC, safe on every TV/phone/headphone).
 * - "5.1":    discrete 5.1 AAC (bit-exact copy for AAC 5.1 files; 384k 5.1 AAC otherwise).
 * - "ddp":    discrete Dolby Digital Plus 5.1 (bit-exact copy for E-AC-3/AC-3; 448k E-AC-3 otherwise),
 *             for Fire TV / smart TVs connected to a 5.1 AVR or soundbar.
 *
 * Stored per device in localStorage so a living-room TV with a 5.1 receiver can keep Dolby 5.1 / 5.1 AAC
 * while a bedroom stick or phone stays on Stereo.
 */
export type AudioMode = "stereo" | "5.1" | "ddp";

export const AUDIO_MODES: { id: AudioMode; label: string; hint: string }[] = [
  { id: "stereo", label: "Stereo", hint: "Clean 2.0 downmix (works everywhere)" },
  { id: "5.1", label: "5.1 AAC", hint: "Discrete 5.1 AAC (copies 5.1 AAC untouched)" },
  { id: "ddp", label: "Dolby 5.1", hint: "Dolby Digital Plus 5.1 (for 5.1 AVRs & soundbars)" },
];

const KEY = "vv.audioMode";
const EVENT = "vv-audio-mode";

export function loadAudioMode(): AudioMode {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === "stereo" || raw === "5.1" || raw === "ddp") return raw;
  } catch {
    // no storage
  }
  return "stereo";
}

export function saveAudioMode(mode: AudioMode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // no storage
  }
  window.dispatchEvent(new CustomEvent<AudioMode>(EVENT, { detail: mode }));
}

export function audioModeLabel(mode: AudioMode): string {
  return AUDIO_MODES.find((item) => item.id === mode)?.label ?? "Stereo";
}

export function nextAudioMode(mode: AudioMode): AudioMode {
  const index = AUDIO_MODES.findIndex((item) => item.id === mode);
  return AUDIO_MODES[(index + 1) % AUDIO_MODES.length]!.id;
}

/** Automatic step-down if a device's browser/WebView refuses a surround codec. */
export function fallbackAudioMode(mode: AudioMode): AudioMode | null {
  if (mode === "ddp") return "5.1";
  if (mode === "5.1") return "stereo";
  return null;
}

export function useAudioMode(): [AudioMode, (mode: AudioMode) => void] {
  const [mode, setMode] = useState<AudioMode>(loadAudioMode);
  useEffect(() => {
    const onEvent = () => setMode(loadAudioMode());
    window.addEventListener(EVENT, onEvent);
    window.addEventListener("storage", onEvent);
    return () => {
      window.removeEventListener(EVENT, onEvent);
      window.removeEventListener("storage", onEvent);
    };
  }, []);
  return [mode, saveAudioMode];
}
