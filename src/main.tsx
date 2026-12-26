import "./styles.css";
import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { isRemote, isTv } from "@/lib/remote";
import { installTvNav } from "@/lib/tv-nav";
import { loadDiskLibrary } from "@/lib/library/disk";
import { loadDurable } from "@/lib/durable";
import { applyFonts, loadFonts } from "@/lib/fonts";
import { applyTheme, applyUiStyle, loadTheme, loadUiStyle } from "@/lib/theme";

type ScanStatus = { phase: "idle" | "walking" | "checking" | "probing"; done: number; total: number };

function Boot({ status, finishing = false }: { status: ScanStatus | null; finishing?: boolean }) {
  const measuring = status?.phase === "probing" && status.total > 0;
  const checking = status?.phase === "checking" && status.total > 0;
  const walking = status?.phase === "walking";
  const determinate = finishing || measuring || checking;
  const rawPct = finishing ? 100 : determinate ? (status!.done / status!.total) * 100 : 0;
  const pct = Math.max(0, Math.min(100, rawPct));
  const label = finishing
    ? "Opening VayaView…"
    : measuring
      ? `Measuring new files, ${status.done.toLocaleString()} of ${status.total.toLocaleString()}. This happens once per file.`
      : checking
        ? `Checking your library, ${status.done.toLocaleString()} of ${status.total.toLocaleString()} files…`
        : walking && status.done > 0
          ? `Finding your files… ${status.done.toLocaleString()} found`
          : "Reading your library…";

  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 px-6 text-center text-cream">
      <p className="text-4xl font-semibold tracking-tight">VayaView</p>
      <div
        role="progressbar"
        aria-label="Loading library"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={determinate ? Math.round(pct) : undefined}
        className="h-2.5 w-80 max-w-[85vw] overflow-hidden rounded-full bg-cream/15 ring-1 ring-cream/10"
      >
        {determinate ? (
          <div className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out" style={{ width: `${pct}%` }} />
        ) : (
          <div className="parlor-loading h-full rounded-full bg-accent" />
        )}
      </div>
      <div className="flex w-80 max-w-[85vw] items-center justify-between gap-3 text-xs text-cream/65 tabular-nums">
        <span className="truncate">{label}</span>
        {determinate ? <span className="shrink-0 font-medium text-cream/85">{Math.round(pct)}%</span> : null}
      </div>
    </div>
  );
}

/** A phone that has not been paired yet: ask for the PIN shown on the PC. */
function Pair() {
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const pin = (event.currentTarget.elements.namedItem("pin") as HTMLInputElement).value.trim();
    const response = await fetch("/api/pair", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) });
    if (response.ok) window.location.reload();
    else setError(((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? "That did not work.");
  }
  return (
    <form onSubmit={submit} className="flex h-dvh flex-col items-center justify-center gap-4 px-6 text-center text-cream">
      <p className="text-3xl font-semibold tracking-tight">VayaView</p>
      <p className="text-sm text-cream/60">Enter the PIN shown on your PC under Phone.</p>
      <input
        name="pin"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        className="w-48 rounded-lg bg-bezel px-4 py-3 text-center text-2xl tracking-[0.4em] text-cream tabular-nums outline-none focus:outline-2 focus:outline-accent"
      />
      <button type="submit" className="rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-room">
        Connect
      </button>
      {error ? <p className="text-sm text-accent">{error}</p> : null}
    </form>
  );
}

async function boot() {
  const root = createRoot(document.getElementById("root")!);
  if (isTv) installTvNav();
  if (isRemote) {
    const check = await fetch("/api/store").catch(() => null);
    if (check?.status === 401) return root.render(<Pair />);
  }
  // Saved settings come from files on disk, so read them before anything uses them.
  await loadDurable();
  applyTheme(loadTheme());
  applyUiStyle(loadUiStyle());
  void applyFonts(loadFonts(), false);
  root.render(<Boot status={null} />);
  const poll = window.setInterval(() => {
    fetch("/api/status")
      .then((response) => response.json() as Promise<ScanStatus>)
      .then((status) => root.render(<Boot status={status} />))
      .catch(() => {});
  }, 250);
  // The library must be in place before the app modules build their lookups.
  await loadDiskLibrary();
  window.clearInterval(poll);
  root.render(<Boot status={null} finishing />);
  const { AppShell } = await import("./components/parlor/app-shell");
  root.render(<AppShell />);
}

void boot();
