"use client";
import { BotMascot } from "@/components/brand";
import type { SketchRecord } from "@/lib/v2/types";

export function sketchUrl(key: string) {
  const [, projectId, file] = key.split("/");
  return `/api/assets/${projectId}/${encodeURIComponent(file)}`;
}

/**
 * A bespoke concept sketch with honest states: drawing, ready, unavailable
 * (with an explicit retry), or — in an uncaptured Demo — a clearly labelled
 * preview board. Never an unrelated image.
 */
export function SketchFrame({
  record,
  pending,
  alt,
  fallback,
  onRetry,
  className = "aspect-[4/5]",
  fit = "cover",
  dim = false,
}: {
  record?: SketchRecord;
  pending: boolean;
  alt: string;
  fallback?: React.ReactNode;
  onRetry?: () => void;
  className?: string;
  fit?: "cover" | "contain";
  dim?: boolean;
}) {
  if (record?.status === "ready" && record.asset) {
    return (
      <div className={`relative overflow-hidden rounded-[16px] bg-[#fbfaf6] ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sketchUrl(record.asset.key)} alt={alt} loading="lazy" className={`h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"} ${dim ? "opacity-75 grayscale-[45%]" : ""}`} />
        {record.mock && <span className="absolute bottom-2 left-2 rounded-full bg-white/85 px-2 py-0.5 font-mono text-[0.52rem] uppercase tracking-wider text-ink-3">Demo · captured sketch</span>}
      </div>
    );
  }
  if (pending) {
    return (
      <div className={`relative flex flex-col items-center justify-center gap-3 overflow-hidden rounded-[16px] bg-[#fbfaf6] ${className}`} role="status" aria-live="polite">
        <div aria-hidden className="absolute inset-0 opacity-60" style={{ backgroundImage: "linear-gradient(#ebe6d9 1px, transparent 1px), linear-gradient(90deg, #ebe6d9 1px, transparent 1px)", backgroundSize: "18px 18px" }} />
        <span aria-hidden className="absolute inset-0 animate-[scan_2.4s_linear_infinite] bg-gradient-to-r from-transparent via-white/70 to-transparent" />
        <BotMascot className="relative h-12 w-10 animate-[bob_1s_ease-in-out_infinite]" mood="thinking" />
        <span className="relative font-mono text-[0.62rem] uppercase tracking-[0.16em] text-ink-3">BOT is sketching…</span>
      </div>
    );
  }
  // Nothing drawn and nothing running (e.g. a request that timed out): say so — never "sketching…" forever.
  if (!record) {
    return (
      <div className={`relative overflow-hidden rounded-[16px] ${className}`}>
        {fallback ?? <div className="h-full w-full bg-[#fbfaf6]" />}
        <span className="absolute bottom-2 left-2 z-30 flex items-center gap-2 rounded-full bg-white/90 px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-wider text-ink-2">
          Sketch not drawn yet
          {onRetry && (
            <button type="button" onClick={(e) => { e.stopPropagation(); onRetry(); }} className="rounded-full bg-ink px-2 py-0.5 text-paper">
              Draw
            </button>
          )}
        </span>
      </div>
    );
  }
  // failed — in Demo, an honest typographic poster (never a library picture pretending to be the design)
  if (record.mock && fallback) {
    return (
      <div className={`relative overflow-hidden rounded-[16px] ${className}`}>
        {fallback}
        <span className="absolute bottom-2 left-2 z-30 rounded-full bg-white/85 px-2 py-0.5 font-mono text-[0.52rem] uppercase tracking-wider text-ink-3">Demo · sketch not captured</span>
      </div>
    );
  }
  return (
    <div className={`flex flex-col items-center justify-center gap-2 rounded-[16px] bg-[#fbfaf6] p-4 text-center ring-1 ring-dashed ring-ink/15 ${className}`} role="status">
      <span className="font-display text-lg font-bold uppercase">Sketch unavailable</span>
      <span className="max-w-[16rem] text-xs text-ink-3">{record.error ?? "The concept is safe; its drawing failed."}</span>
      {onRetry && !record.mock && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onRetry(); }} className="mt-1 rounded-full bg-ink px-3 py-1 font-mono text-[0.62rem] uppercase tracking-wider text-paper">
          Retry sketch
        </button>
      )}
    </div>
  );
}

/** Fallback that explains a concept in words only: principle, name, inspirations. */
export function ConceptPoster({ name, principle, icons = [] }: { name: string; principle?: string; icons?: React.ReactNode[] }) {
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#fbfaf6] p-5">
      <div aria-hidden className="absolute inset-0 opacity-70" style={{ backgroundImage: "linear-gradient(#ebe6d9 1px, transparent 1px), linear-gradient(90deg, #ebe6d9 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
      <svg aria-hidden viewBox="0 0 200 200" className="absolute -right-6 -top-6 h-40 w-40 opacity-25">
        <path d="M20 170 L20 80 L80 50 L140 80 L140 170 M80 50 L80 140 M20 110 L140 110" fill="none" stroke="#1c1d24" strokeWidth="2" strokeDasharray="5 6" />
      </svg>
      <div className="relative flex gap-1.5">{icons}</div>
      <div className="relative">
        {principle && <p className="font-display text-[clamp(1.4rem,2.4vw,2.1rem)] font-extrabold leading-[0.95] text-cobalt">{principle}</p>}
        <p className="mt-2 font-display text-sm font-bold uppercase tracking-tight text-ink-2">{name}</p>
      </div>
    </div>
  );
}
