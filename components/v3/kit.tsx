"use client";
import { useState, type ReactNode } from "react";
import { BotMascot } from "@/components/brand";
import { Icon } from "@/components/v2/Icon";
import type { DnaItem } from "@/lib/v2/logic";
import { ROUNDS, type Ingredient, type Origin, type PowerUpKey, type RoundKey } from "@/lib/v2/types";

/* --------------------------- custom power-up icons --------------------------- */

export function PowerIcon({ k, className = "h-6 w-6" }: { k: PowerUpKey | "undo"; className?: string }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      {k === "fuse" && (<><circle cx="12" cy="16" r="7" {...s} /><circle cx="20" cy="16" r="7" {...s} /><path d="M16 10.5v11" {...s} strokeDasharray="2 2" /></>)}
      {k === "borrow" && (<><rect x="15" y="9" width="12" height="14" rx="2" {...s} /><path d="M4 16h13m-4-4 4 4-4 4" {...s} /><circle cx="21" cy="16" r="2" fill="currentColor" /></>)}
      {k === "wild" && (<><path d="M16 4l2.8 7.2L26 12l-5.6 4.6L22 24l-6-4-6 4 1.6-7.4L6 12l7.2-.8z" {...s} /><circle cx="25" cy="25" r="1.4" fill="currentColor" /><circle cx="6" cy="24" r="1" fill="currentColor" /></>)}
      {k === "break" && (<><path d="M6 24V10l6-3v17M14 26V12l6-3v17M22 24V10l4-2v14" {...s} /><path d="M12 15l2 1M20 17l2 1" {...s} strokeDasharray="1.5 2" /></>)}
      {k === "twist" && (<><path d="M5 23c4-8 7 4 11-3s5-9 9-6" {...s} /><path d="M22 6l4 4-11 11-5 1 1-5z" {...s} /></>)}
      {k === "undo" && (<><path d="M9 12h11a6 6 0 0 1 0 12h-6" {...s} /><path d="M13 7l-5 5 5 5" {...s} /></>)}
    </svg>
  );
}

/* ------------------------------ scale vignettes ------------------------------ */

export function ScaleVignette({ k, className = "h-20 w-24" }: { k: "micro" | "meso"; className?: string }) {
  const s = { fill: "none", stroke: "#1c1d24", strokeWidth: 1.3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 120 90" className={className} aria-hidden>
      {k === "micro" ? (
        <>
          <rect x="18" y="14" width="84" height="64" rx="2" {...s} fill="#fbfaf6" />
          <rect x="30" y="24" width="36" height="44" {...s} fill="#edf0fd" />
          {[0, 1, 2, 3].map((i) => <line key={i} x1={70 + i * 7} y1="24" x2={74 + i * 7} y2="68" {...s} stroke="#293fd5" />)}
          <circle cx="48" cy="44" r="5" {...s} fill="#f1cf54" />
          <path d="M48 49v12m-6-7 6-3 6 3" {...s} />
          <circle cx="96" cy="72" r="6" fill="#8fb07d" stroke="#1c1d24" strokeWidth="1" />
        </>
      ) : (
        <>
          <rect x="10" y="12" width="100" height="66" rx="2" {...s} fill="#fbfaf6" />
          <path d="M10 44h40M50 12v66M50 52h60M80 12v40" {...s} />
          <rect x="54" y="16" width="22" height="32" fill="#f1cf54" opacity=".5" />
          {[[24, 28], [34, 60], [66, 66], [94, 30]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="#293fd5" />)}
          <path d="M24 28 C 40 30, 58 24, 66 30 M34 60 C 46 56, 60 60, 66 66" {...s} strokeDasharray="2 3" stroke="#293fd5" />
        </>
      )}
    </svg>
  );
}

/* ------------------------------- origin colours ------------------------------- */

export const ORIGIN_META: Record<Origin, { label: string; dot: string; text: string }> = {
  human: { label: "Your idea", dot: "bg-signal ring-1 ring-ink/60", text: "text-ink" },
  ai: { label: "BOT suggestion", dot: "bg-cobalt", text: "text-cobalt" },
  library: { label: "Wildcard", dot: "bg-route", text: "text-route" },
  joint: { label: "Developed together", dot: "bg-[linear-gradient(90deg,#f1cf54_50%,#293fd5_50%)]", text: "text-navy" },
};

/* ------------------------------- ingredient token ------------------------------- */

const MEDAL: Record<Origin, string> = {
  ai: "from-cobalt-50 to-white text-cobalt",
  human: "from-signal-50 to-white text-ink",
  library: "from-[#fde7e2] to-white text-route",
  joint: "from-cobalt-50 to-signal-50 text-navy",
};

export function Token({
  ing,
  selected,
  onToggle,
  index = 0,
  size = "md",
}: {
  ing: Ingredient;
  selected: boolean;
  onToggle: () => void;
  index?: number;
  size?: "md" | "sm";
}) {
  const tip = `${ing.name} — ${ing.principle || "your idea"} · ${ORIGIN_META[ing.origin].label}${ing.origin === "human" ? "" : ` · ${ing.distance} domain`}`;
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/ingredient", ing.id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      onClick={onToggle}
      aria-pressed={selected}
      aria-label={`${tip}. ${selected ? "In the Blender — click to take out" : "Click to add to the Blender"}`}
      title={tip}
      style={{ animationDelay: `${index * 50}ms` }}
      className={`group relative flex animate-pop flex-col items-center rounded-[22px] px-3 pb-4 pt-5 text-center transition duration-300 ${
        selected ? "-translate-y-1 bg-white shadow-[0_18px_40px_-22px_rgba(23,37,143,.55)] ring-2 ring-cobalt" : "bg-white/70 hover:-translate-y-1 hover:bg-white hover:shadow-[0_18px_40px_-24px_rgba(23,37,143,.45)]"
      } cursor-grab active:cursor-grabbing`}
    >
      <span
        className={`relative flex items-center justify-center rounded-full bg-gradient-to-b ${MEDAL[ing.origin]} ${size === "md" ? "h-24 w-24" : "h-16 w-16"} ring-1 ring-ink/10 transition duration-300 group-hover:rotate-[-4deg]`}
      >
        <span aria-hidden className="absolute inset-1.5 rounded-full border border-dashed border-current opacity-25" />
        <Icon name={ing.icon} className={size === "md" ? "h-12 w-12" : "h-8 w-8"} />
        {selected && <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-xs text-white">✓</span>}
      </span>
      <span className={`mt-3 font-display font-bold uppercase leading-none tracking-tight ${size === "md" ? "text-xl" : "text-base"}`}>{ing.name}</span>
      {size === "md" && ing.principle && <span className="mt-1.5 max-w-[14rem] text-[0.82rem] leading-snug text-ink-2">{ing.principle}</span>}
      {ing.origin !== "ai" && (
        <span className={`eyebrow mt-2 !text-[0.55rem] ${ORIGIN_META[ing.origin].text}`}>{ing.origin === "human" ? "Your idea" : "Wildcard"}</span>
      )}
    </button>
  );
}

/* ------------------------------- slim progress ------------------------------- */

export function SlimProgress({ round, reachable, onGo }: { round: RoundKey; reachable: Record<RoundKey, boolean>; onGo: (r: RoundKey) => void }) {
  const idx = ROUNDS.findIndex((r) => r.key === round);
  return (
    <nav aria-label="Creative rounds" className="flex items-center gap-2 sm:gap-3">
      {ROUNDS.map((r, i) => {
        const done = i < idx;
        const now = i === idx;
        const can = reachable[r.key] && !now;
        return (
          <div key={r.key} className="flex items-center gap-2 sm:gap-3">
            <button
              disabled={!can}
              onClick={() => onGo(r.key)}
              aria-current={now ? "step" : undefined}
              title={`${r.tagline} · ARCHITECT stage${r.stages.length > 1 ? "s" : ""} ${r.stages.join(", ")}`}
              className={`flex items-center gap-1.5 font-mono text-[0.72rem] uppercase tracking-[0.16em] transition ${now ? "text-ink" : done ? "text-cobalt hover:underline" : "text-ink-3"} ${can ? "cursor-pointer" : "cursor-default"}`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[0.6rem] ${now ? "bg-ink text-paper" : done ? "bg-cobalt text-white" : "border border-ink/25"}`}>{done ? "✓" : now ? "●" : ""}</span>
              {r.name}
            </button>
            {i < ROUNDS.length - 1 && <span aria-hidden className={`h-px w-8 sm:w-16 ${i < idx ? "bg-cobalt" : "bg-ink/15"}`} />}
          </div>
        );
      })}
    </nav>
  );
}

/* --------------------------------- BOT --------------------------------- */

export function Bot({ line, busy = false, size = "md" }: { line: string; busy?: boolean; size?: "md" | "lg" }) {
  return (
    <div className="flex items-end gap-3" aria-live="polite">
      <BotMascot className={`${size === "lg" ? "h-20 w-16" : "h-14 w-11"} shrink-0 ${busy ? "animate-[bob_1s_ease-in-out_infinite]" : "animate-[bob_4s_ease-in-out_infinite]"}`} mood={busy ? "thinking" : "idle"} />
      <p key={line} className="relative max-w-md animate-pop rounded-2xl rounded-bl-sm bg-white px-4 py-2.5 font-display text-lg font-semibold leading-snug shadow-[0_8px_24px_-16px_rgba(28,29,36,.5)] ring-1 ring-ink/10">
        {line}
      </p>
    </div>
  );
}

/* ------------------------------ Design DNA strip ------------------------------ */

export function DnaStrip({ items, className = "" }: { items: DnaItem[]; className?: string }) {
  if (!items.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="Design DNA">
      <span className="eyebrow mr-1 text-ink-3">DNA</span>
      {items.map((d) => (
        <span key={d.label} title={`${ORIGIN_META[d.origin].label}${d.note ? ` · ${d.note}` : ""}`} className="flex animate-pop items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[0.78rem] ring-1 ring-ink/10">
          <span className={`h-2 w-2 rounded-full ${ORIGIN_META[d.origin].dot}`} />
          {d.label}
        </span>
      ))}
    </div>
  );
}

/* --------------------------------- misc --------------------------------- */

export function Disclosure({ title, children, defaultOpen = false, meta }: { title: string; children: ReactNode; defaultOpen?: boolean; meta?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-t border-ink/10">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 py-4 text-left">
        <span className={`text-cobalt transition ${open ? "rotate-90" : ""}`}>›</span>
        <span className="font-display text-xl font-bold uppercase tracking-tight">{title}</span>
        <span className="ml-auto text-sm text-ink-3">{meta}</span>
      </button>
      {open && <div className="animate-rise pb-6 pl-6">{children}</div>}
    </section>
  );
}

export function PrimaryCta({ children, onClick, disabled, className = "" }: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group inline-flex items-center gap-3 rounded-full bg-ink px-7 py-4 font-mono text-sm font-medium uppercase tracking-[0.14em] text-paper transition hover:bg-cobalt disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-ink ${className}`}
    >
      {children}
      <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-signal text-ink transition group-hover:translate-x-1">→</span>
    </button>
  );
}

export function GhostButton({ children, onClick, disabled, className = "", icon }: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string; icon?: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-ink-2 ring-1 ring-ink/15 transition hover:bg-white hover:text-cobalt hover:ring-cobalt/40 disabled:opacity-40 ${className}`}
    >
      {icon}
      {children}
    </button>
  );
}
