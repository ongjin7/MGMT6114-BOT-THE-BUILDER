"use client";
import { useState, type ReactNode } from "react";
import { BotMascot } from "@/components/brand";
import { DOMAIN, DOMAIN_OF, Illustration } from "@/components/v3/Illustration";
import { dnaKind, type DnaItem, type DnaKind } from "@/lib/v2/logic";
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


export function Token({
  ing,
  selected,
  onToggle,
  index = 0,
}: {
  ing: Ingredient;
  selected: boolean;
  onToggle: () => void;
  index?: number;
}) {
  const line = ing.means || ing.principle;
  const tip = `${ing.name} — ${line || "your idea"}${ing.adds ? ` · Adds: ${ing.adds}` : ""} · ${ORIGIN_META[ing.origin].label}${ing.origin === "human" ? "" : ` · ${ing.distance} domain`}`;
  const human = ing.origin === "human";
  const dom = DOMAIN[DOMAIN_OF[ing.icon] ?? "mechanism"];
  const c = human ? { tint: "#fdf3cf", accent: "#f1cf54", deep: "#b88a0c" } : dom;
  const pips = ing.distance === "far" ? 3 : ing.distance === "middle" ? 2 : 1;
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
      style={{
        animationDelay: `${index * 50}ms`,
        background: `linear-gradient(170deg, ${c.tint} 0%, ${c.tint} 38%, #ffffff 74%)`,
        ["--deep" as string]: c.deep,
      }}
      className={`group relative isolate flex animate-pop cursor-grab flex-col items-center overflow-hidden rounded-[22px] px-3 pb-3.5 pt-3.5 text-center transition duration-300 active:cursor-grabbing ${
        selected
          ? "-translate-y-1 shadow-[0_18px_36px_-20px_var(--deep)] ring-2 ring-[var(--deep)]"
          : "shadow-[0_1px_0_rgba(28,29,36,.04)] ring-1 ring-ink/[0.06] hover:-translate-y-1 hover:shadow-[0_18px_36px_-24px_var(--deep)]"
      }`}
    >
      {/* collectible rim + hover shine */}
      <span aria-hidden className="pointer-events-none absolute inset-[5px] rounded-[18px] border border-dashed opacity-40" style={{ borderColor: c.accent }} />
      <span aria-hidden className="pointer-events-none absolute -inset-y-4 -left-1/2 w-1/3 -skew-x-12 bg-white/70 opacity-0 blur-md transition-all duration-700 group-hover:left-[120%] group-hover:opacity-100" />
      {/* conceptual distance: 1–3 pips (details in the tooltip) */}
      {!human && (
        <span aria-hidden className="absolute left-3 top-3 flex gap-[3px]">
          {[1, 2, 3].map((n) => (
            <span key={n} className="h-1.5 w-1.5 rounded-full" style={{ background: n <= pips ? c.deep : "rgba(28,29,36,.12)" }} />
          ))}
        </span>
      )}
      {ing.origin !== "ai" && (
        <span className={`absolute right-3 top-2.5 font-mono text-[0.52rem] uppercase tracking-[0.14em] ${ORIGIN_META[ing.origin].text}`}>{human ? "Yours" : "Wildcard"}</span>
      )}
      <span className="relative flex h-[4.5rem] w-[4.5rem] items-center justify-center transition duration-500 group-hover:-rotate-3 group-hover:scale-110">
        <span aria-hidden className="absolute inset-1 rounded-full bg-white/80 shadow-[inset_0_-6px_12px_rgba(28,29,36,.06)]" />
        {human ? (
          <span className="relative max-w-[4rem] text-center font-[family-name:var(--font-caveat)] text-[1.35rem] leading-[0.9] text-ink">&ldquo;{ing.name.split(" ").slice(0, 3).join(" ")}&rdquo;</span>
        ) : ing.icon === "spark" && ing.origin === "ai" ? (
          // An inspiration with no matching drawing: a designed monogram, never a wrong picture.
          <span className="relative font-display text-[1.7rem] font-extrabold uppercase tracking-tight" style={{ color: c.deep }}>
            {ing.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}
          </span>
        ) : (
          <Illustration icon={ing.icon} className="relative h-14 w-14 drop-shadow-[0_2px_0_rgba(28,29,36,.08)]" />
        )}
        {selected && <span className="absolute -right-1 -top-0.5 flex h-6 w-6 animate-pop items-center justify-center rounded-full text-xs text-white" style={{ background: c.deep }}>✓</span>}
      </span>
      <span className="mt-2 font-display text-[1.15rem] font-bold uppercase leading-none tracking-tight">{ing.name}</span>
      {line ? (
        <span className="mt-1 line-clamp-3 max-w-[15rem] text-[0.8rem] leading-snug text-ink-2">{line}</span>
      ) : ing.origin === "human" ? (
        <span className="mt-1 line-clamp-2 max-w-[14rem] text-[0.8rem] leading-snug text-ink-2">Your idea — BOT translates it when you blend</span>
      ) : null}
    </button>
  );
}

/* ------------------------------- slim progress ------------------------------- */

/**
 * Three states: completed (blue, white tick) from the saved workflow — never just because a round was opened;
 * current (solid black); upcoming (thin grey outline). The current round wins over completed.
 */
export function SlimProgress({ round, reachable, completed, onGo }: { round: RoundKey; reachable: Record<RoundKey, boolean>; completed: Record<RoundKey, boolean>; onGo: (r: RoundKey) => void }) {
  return (
    <nav aria-label="Creative rounds" className="flex items-center gap-2 sm:gap-3">
      {ROUNDS.map((r, i) => {
        const now = r.key === round;
        const done = !now && completed[r.key];
        const can = reachable[r.key] && !now;
        return (
          <div key={r.key} className="flex items-center gap-2 sm:gap-3">
            <button
              disabled={!can}
              onClick={() => onGo(r.key)}
              aria-current={now ? "step" : undefined}
              title={`${r.tagline} · ARCHITECT stage${r.stages.length > 1 ? "s" : ""} ${r.stages.join(", ")}`}
              className={`flex min-h-11 items-center gap-1.5 font-mono text-[0.72rem] uppercase tracking-[0.16em] transition ${now ? "text-ink" : done ? "text-cobalt hover:underline" : "text-ink-3"} ${can ? "cursor-pointer" : "cursor-default"}`}
            >
              <span
                aria-hidden
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.6rem] leading-none ${now ? "bg-ink" : done ? "bg-cobalt text-white" : "border border-ink/25 bg-paper"}`}
              >
                {done ? "✓" : ""}
              </span>
              {r.name}
              <span className="sr-only">{now ? " (current)" : done ? " (completed)" : " (upcoming)"}</span>
            </button>
            {/* the line after a round turns blue once that round is completed */}
            {i < ROUNDS.length - 1 && <span aria-hidden className={`h-px w-8 sm:w-16 ${completed[r.key] ? "bg-cobalt" : "bg-ink/15"}`} />}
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

const DNA_GROUPS: { kind: DnaKind; title: string; short: string }[] = [
  { kind: "inspiration", title: "Inspirations", short: "Inspirations" },
  { kind: "feature", title: "Design principles & features", short: "Design features" },
  { kind: "decision", title: "Your design decisions", short: "Your decisions" },
];

function DnaList({ items, kind }: { items: DnaItem[]; kind: DnaKind }) {
  return (
    <ul className="mt-2 space-y-1.5">
      {items.map((d) => (
        <li key={d.label} className="flex items-start gap-2 text-[0.95rem] leading-snug text-ink">
          <span aria-hidden className={`mt-[0.45rem] h-2 w-2 shrink-0 rounded-full ${kind === "feature" ? "bg-ink" : ORIGIN_META[d.origin].dot}`} />
          <span>
            {d.label}
            {kind === "inspiration" && (
              <span className="block text-sm text-ink-2">
                {ORIGIN_META[d.origin].label}
                {d.note && d.note !== d.label ? ` · ${d.note}` : ""}
              </span>
            )}
            {kind === "decision" && d.note && <span className="block text-sm text-ink-2">{d.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Design DNA: where the design came from (inspirations) and what it became
 * (design principles & features of the current version), plus the architect's
 * own decisions. Compact by default; "View all" opens the full record.
 */
export function DnaStrip({ items, className = "", full = false }: { items: DnaItem[]; className?: string; full?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const by = (k: DnaKind) => items.filter((x) => dnaKind(x) === k);
  const groups = DNA_GROUPS.map((g) => ({ ...g, items: by(g.kind) })).filter((g) => g.items.length);

  if (full)
    return (
      <section aria-label="Design DNA" className={className}>
        <span className="text-sm font-semibold text-cobalt">Design DNA</span>
        <div className="mt-3 grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {groups.map((g) => (
            <div key={g.kind} className={g.kind === "decision" ? "sm:col-span-2" : ""}>
              <h4 className="font-display text-lg font-bold uppercase tracking-tight">{g.title}</h4>
              <DnaList items={g.items} kind={g.kind} />
            </div>
          ))}
        </div>
      </section>
    );

  const short = (k: DnaKind) => by(k).slice(0, 2).map((x) => x.label.split(" ").slice(0, 3).join(" "));
  const shown = groups.filter((g) => g.kind !== "decision");
  return (
    <div className={`relative ${className}`} aria-label="Design DNA">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[0.9rem]">
        <span className="font-semibold text-ink">Design DNA</span>
        {shown.map((g) => (
          <span key={g.kind} className="animate-pop text-ink-2">
            <span className="text-ink-2">{g.short}:</span>{" "}
            <span className={g.kind === "feature" ? "font-medium text-ink" : "text-ink"}>{short(g.kind).join(" · ")}</span>
          </span>
        ))}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex min-h-11 items-center font-semibold text-cobalt hover:underline lg:min-h-0"
        >
          {open ? "Hide" : "View all"}
        </button>
      </div>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(640px,calc(100vw-2.5rem))] animate-rise rounded-2xl bg-white p-5 text-left shadow-[0_18px_50px_-20px_rgba(20,20,40,0.35)] ring-1 ring-ink/10">
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {groups.map((g) => (
              <div key={g.kind} className={g.kind === "decision" ? "sm:col-span-2" : ""}>
                <h4 className="text-sm font-semibold uppercase tracking-wide text-ink-2">{g.title}</h4>
                <DnaList items={g.items} kind={g.kind} />
              </div>
            ))}
          </div>
          {!by("feature").length && <p className="mt-4 text-sm text-ink-2">Design principles and features appear once a concept is developed.</p>}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ section heading ------------------------------ */

/** One composition for every numbered section: number, heading, optional lead — all on the same left edge. */
export function SectionHead({ n, title, lead, aside, className = "" }: { n?: string; title: string; lead?: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={`grid items-baseline gap-x-4 ${n ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-1"} ${className}`}>
      {n && <span className="w-7 font-mono text-sm text-cobalt">{n}</span>}
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="font-display text-[clamp(1.7rem,2.6vw,2.3rem)] font-extrabold uppercase leading-none tracking-tight">{title}</h2>
        {aside}
      </div>
      {lead && <div className={`${n ? "col-start-2" : ""} mt-2 max-w-3xl text-[1rem] leading-relaxed text-ink-2`}>{lead}</div>}
    </div>
  );
}

/* ------------------------------ design scorecard ------------------------------ */

export type ScoreSet = Record<"originality" | "interestingness" | "usefulness" | "integrativeDepth" | "feasibility", { score: number; note: string }>;
export const SCORE_DIMS = [
  ["originality", "Originality"],
  ["interestingness", "Interestingness"],
  ["usefulness", "Usefulness"],
  ["integrativeDepth", "Integrative depth"],
  ["feasibility", "Preliminary feasibility"],
] as const;
const SCORE_LABEL = ["Not yet assessed", "Needs rethinking", "Challenging", "Promising", "Strong", "Exceptional"];

/**
 * Five dimensions as attribute cards: score, an earned label and five segments that light up in turn.
 * Scores are shown exactly as assessed; 0 means "not yet assessed" (never invented).
 */
export function DesignScorecard({ scores, className = "" }: { scores: ScoreSet; className?: string }) {
  return (
    <ul className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-5 ${className}`}>
      {SCORE_DIMS.map(([k, label], i) => {
        const v = Math.max(0, Math.min(5, Math.round(scores[k]?.score ?? 0)));
        const tone = v >= 4 ? "text-cobalt" : v === 3 ? "text-ink" : v === 0 ? "text-ink-2" : "text-route";
        return (
          <li key={k} className="flex flex-col rounded-2xl bg-white p-5 ring-1 ring-ink/[0.07]">
            <span className="text-[0.95rem] font-semibold text-ink">{label}</span>
            <div className="mt-2 flex items-baseline gap-2">
              {v ? (
                <span className="font-display text-4xl font-extrabold tabular-nums leading-none">
                  {v}
                  <span className="text-lg text-ink-3">/5</span>
                </span>
              ) : (
                <span className="font-display text-2xl font-extrabold leading-none text-ink-2">—</span>
              )}
              <span className={`text-sm font-semibold uppercase tracking-wide ${tone}`}>{SCORE_LABEL[v]}</span>
            </div>
            <div className="mt-3 flex gap-1.5" role="img" aria-label={v ? `${label}: ${v} of 5, ${SCORE_LABEL[v]}` : `${label}: not yet assessed`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`h-3 flex-1 rounded-[3px] ${n <= v ? `${v === 5 ? "bg-signal" : v <= 2 ? "bg-route" : "bg-cobalt"} animate-[segon_.45s_ease-out_both] shadow-[0_0_10px_-2px_rgba(41,63,213,.55)]` : "bg-ink/[0.08]"}`}
                  style={n <= v ? { animationDelay: `${i * 90 + n * 70}ms` } : undefined}
                />
              ))}
            </div>
            <p className="mt-3 text-sm leading-snug text-ink-2">{scores[k]?.note}</p>
          </li>
        );
      })}
    </ul>
  );
}

/* --------------------------------- misc --------------------------------- */

export function Disclosure({ title, children, defaultOpen = false, meta, n }: { title: string; children: ReactNode; defaultOpen?: boolean; meta?: ReactNode; n?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-t border-ink/10">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="group grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 py-5 text-left">
        <svg viewBox="0 0 16 16" className={`mt-1.5 h-4 w-7 text-cobalt transition ${open ? "rotate-90" : ""}`} aria-hidden>
          <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="min-w-0">
          <span className="flex items-baseline gap-3">
            {n && <span className="font-mono text-sm text-cobalt">{n}</span>}
            <span className="font-display text-xl font-bold uppercase tracking-tight group-hover:text-cobalt">{title}</span>
          </span>
          {meta && <span className="mt-1 block max-w-3xl text-[0.97rem] leading-snug text-ink-2">{meta}</span>}
        </span>
      </button>
      {open && <div className="animate-rise pb-7 pl-11">{children}</div>}
    </section>
  );
}

export function PrimaryCta({ children, onClick, disabled, className = "" }: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group inline-flex items-center gap-3 rounded-full bg-ink px-7 py-4 font-mono text-sm font-medium uppercase tracking-[0.14em] text-paper shadow-[0_16px_34px_-20px_rgba(28,29,36,.8)] transition hover:bg-cobalt disabled:cursor-not-allowed disabled:bg-ink/30 disabled:shadow-none disabled:hover:bg-ink/30 ${className}`}
    >
      {children}
      <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-signal text-ink transition group-hover:translate-x-1">→</span>
    </button>
  );
}

/** Secondary navigation back to an earlier step (keeps all selections). */
export function BackButton({ children, onClick, className = "" }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-2 rounded-full bg-white/60 px-4 py-2 text-[0.95rem] font-semibold text-ink ring-1 ring-ink/30 transition hover:bg-white hover:ring-ink/60 ${className}`}>
      <span aria-hidden className="text-lg leading-none">←</span>
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, disabled, className = "", icon }: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string; icon?: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-full bg-white/60 px-5 py-2.5 text-[0.95rem] font-semibold text-ink ring-1 ring-ink/30 transition hover:bg-white hover:ring-ink/60 disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {icon}
      {children}
    </button>
  );
}
