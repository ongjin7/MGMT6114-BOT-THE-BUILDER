"use client";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "signal" | "dark";
const variants: Record<Variant, string> = {
  primary: "bg-cobalt text-white hover:bg-navy shadow-[0_6px_0_-2px_#17258f] hover:shadow-[0_3px_0_-1px_#17258f] hover:translate-y-[2px]",
  secondary: "bg-sheet text-ink border border-ink/80 hover:bg-white hover:border-cobalt hover:text-cobalt",
  ghost: "text-ink-2 hover:text-cobalt hover:bg-cobalt-50",
  signal: "bg-signal text-ink hover:bg-[#f5d96f] shadow-[0_6px_0_-2px_#1c1d24] hover:shadow-[0_3px_0_-1px_#1c1d24] hover:translate-y-[2px]",
  dark: "bg-ink text-paper hover:bg-navy",
};
const base =
  "inline-flex items-center justify-center gap-2 rounded-[3px] px-5 py-3 font-mono text-[0.78rem] font-medium uppercase tracking-[0.1em] transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-45 disabled:translate-y-0 disabled:shadow-none";

export function Button({
  variant = "primary",
  className = "",
  loading,
  children,
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; loading?: boolean }) {
  return (
    <button {...rest} disabled={rest.disabled || loading} aria-busy={loading || undefined} className={`${base} ${variants[variant]} ${className}`}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant = "primary", className = "", ...rest }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link {...rest} className={`${base} ${variants[variant]} ${className}`} />;
}

export function Spinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return <span aria-hidden className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />;
}

export function Tag({ children, tone = "cobalt", className = "" }: { children: ReactNode; tone?: "cobalt" | "ink" | "signal" | "route" | "line" | "ok"; className?: string }) {
  const tones = {
    cobalt: "bg-cobalt text-white",
    ink: "bg-ink text-paper",
    signal: "bg-signal text-ink",
    route: "bg-route text-white",
    line: "border border-ink/25 text-ink-2",
    ok: "bg-ok text-white",
  };
  return <span className={`eyebrow inline-flex items-center gap-1 rounded-[2px] px-1.5 py-0.5 !text-[0.62rem] ${tones[tone]} ${className}`}>{children}</span>;
}

export function ErrorNote({ message, onRetry, className = "" }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-3 border-l-4 border-route bg-white px-4 py-3 text-sm ${className}`}>
      <span className="eyebrow text-route">Error</span>
      <span className="flex-1 text-ink">{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="eyebrow text-cobalt underline underline-offset-4 hover:text-navy">
          Retry
        </button>
      )}
    </div>
  );
}

/** Full-width strip shown on every page while the server is in Demo Mode. */
export function DemoBanner() {
  return (
    <div className="bg-route px-4 py-1.5 text-center text-white" role="note">
      <span className="eyebrow">Demo Mode · pre-generated demonstration — no paid AI calls. New builds use the LKCSB residential transformation brief.</span>
    </div>
  );
}

/** Compact, always-visible indicator of the current operating mode. */
export function ModeBadge({ mode }: { mode: "demo" | "live" | null }) {
  if (!mode) return null;
  const live = mode === "live";
  return (
    <span
      title={live ? "Live AI Mode — requests go to the OpenAI API" : "Demo Mode — sample output, no AI calls"}
      className={`eyebrow inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-1 !text-[0.62rem] ${
        live ? "border-ok/40 bg-white text-ok" : "border-route/40 bg-white text-route"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${live ? "animate-pulse bg-ok" : "bg-route"}`} />
      {live ? "Live AI Mode" : "Demo Mode"}
    </span>
  );
}

export function SectionLabel({ index, children }: { index?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {index && <span className="eyebrow rounded-[2px] bg-cobalt px-1.5 py-0.5 text-white">{index}</span>}
      <span className="eyebrow text-ink-2">{children}</span>
    </div>
  );
}

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" });
