"use client";
import { useState, type ReactNode } from "react";
import { BotMascot } from "@/components/brand";
import { Tag } from "@/components/ui";
import type { DnaItem } from "@/lib/v2/logic";
import { ROUNDS, type Evaluation2, type Ingredient, type Origin, type RoundKey } from "@/lib/v2/types";
import { Icon } from "./Icon";

/* -------------------------------- Origin tags -------------------------------- */

const ORIGIN: Record<Origin, { label: string; cls: string; dot: string }> = {
  human: { label: "You", cls: "bg-signal text-ink", dot: "bg-signal ring-1 ring-ink" },
  ai: { label: "BOT", cls: "bg-cobalt text-white", dot: "bg-cobalt" },
  library: { label: "Wildcard", cls: "bg-route text-white", dot: "bg-route" },
  joint: { label: "Together", cls: "bg-ink text-paper", dot: "bg-[linear-gradient(90deg,#f1cf54_50%,#293fd5_50%)] ring-1 ring-ink" },
};

export function OriginBadge({ origin }: { origin: Origin }) {
  return <span className={`eyebrow rounded-[2px] px-1.5 py-0.5 !text-[0.58rem] ${ORIGIN[origin].cls}`}>{ORIGIN[origin].label}</span>;
}

/* ------------------------------- BOT speaks -------------------------------- */

export function BotSays({ line, thinking = false }: { line: string; thinking?: boolean }) {
  return (
    <div className="flex items-end gap-3" aria-live="polite">
      <BotMascot className={`h-14 w-11 shrink-0 ${thinking ? "animate-[bob_1s_ease-in-out_infinite]" : ""}`} mood={thinking ? "thinking" : "idle"} />
      <div key={line} className="relative animate-pop rounded-[14px] rounded-bl-[2px] border-2 border-ink bg-white px-4 py-2.5 shadow-[3px_3px_0_#1c1d24]">
        <p className="font-display text-lg font-semibold leading-snug">{line}</p>
      </div>
    </div>
  );
}

/* ------------------------------- Round tracker ------------------------------- */

export function RoundTracker({ round, reachable, onGo }: { round: RoundKey; reachable: Record<RoundKey, boolean>; onGo: (r: RoundKey) => void }) {
  const idx = ROUNDS.findIndex((r) => r.key === round);
  return (
    <nav aria-label="Creative rounds" className="grid grid-cols-3 gap-2">
      {ROUNDS.map((r, i) => {
        const state = i < idx ? "done" : i === idx ? "now" : "next";
        const can = reachable[r.key] && i !== idx;
        return (
          <button
            key={r.key}
            disabled={!can}
            onClick={() => onGo(r.key)}
            aria-current={state === "now" ? "step" : undefined}
            title={`Underlying ARCHITECT stage${r.stages.length > 1 ? "s" : ""} ${r.stages.join(", ")}`}
            className={`group relative overflow-hidden border-2 px-3 py-2.5 text-left transition sm:px-4 ${
              state === "now" ? "border-ink bg-ink text-paper" : state === "done" ? "border-ink bg-white hover:bg-cobalt-50" : "border-ink/20 bg-sheet text-ink-3"
            } ${can ? "cursor-pointer" : "cursor-default"}`}
          >
            <span className="flex items-baseline gap-2">
              <span className={`font-mono text-xs ${state === "now" ? "text-signal" : "text-cobalt"}`}>{state === "done" ? "✓" : r.n}</span>
              <span className="display text-2xl sm:text-3xl">{r.name}</span>
            </span>
            <span className={`mt-0.5 hidden text-xs sm:block ${state === "now" ? "text-cobalt-100" : "text-ink-3"}`}>{r.tagline}</span>
            {state === "now" && <span className="absolute inset-x-0 bottom-0 h-1 bg-signal" />}
          </button>
        );
      })}
    </nav>
  );
}

/* ------------------------------ Ingredient card ------------------------------ */

export function IngredientCard({
  ing,
  selected,
  onToggle,
  index = 0,
  compact = false,
}: {
  ing: Ingredient;
  selected: boolean;
  onToggle: () => void;
  index?: number;
  compact?: boolean;
}) {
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
      aria-label={`${ing.name}: ${ing.principle}. ${selected ? "In the Blender — click to remove" : "Click to add to the Blender"}`}
      style={{ animationDelay: `${index * 55}ms` }}
      data-active={selected}
      className={`crop group relative flex animate-pop flex-col border-2 bg-sheet text-left transition duration-200 ${
        compact ? "p-3" : "p-4"
      } ${selected ? "-translate-y-1 rotate-[-1deg] border-cobalt shadow-[4px_4px_0_#293fd5]" : "border-ink/15 hover:-translate-y-1 hover:rotate-[0.6deg] hover:border-ink hover:shadow-[4px_4px_0_#1c1d24]"} cursor-grab active:cursor-grabbing`}
    >
      <span className="flex items-start justify-between gap-2">
        <span className={`flex h-12 w-12 items-center justify-center rounded-full border-2 transition ${selected ? "border-cobalt bg-cobalt text-white" : "border-ink/15 bg-white text-cobalt group-hover:border-cobalt"}`}>
          <Icon name={ing.icon} className="h-7 w-7" />
        </span>
        <span className="flex flex-col items-end gap-1">
          <OriginBadge origin={ing.origin} />
          <span className="eyebrow !text-[0.55rem] text-ink-3">{ing.distance}</span>
        </span>
      </span>
      <span className="mt-3 font-display text-xl font-bold uppercase leading-none tracking-tight">{ing.name}</span>
      {ing.principle && <span className="mt-1.5 text-[0.82rem] leading-snug text-ink-2">{ing.principle}</span>}
      {selected && <span aria-hidden className="absolute right-2 bottom-2 flex h-5 w-5 items-center justify-center bg-signal text-xs font-bold ring-1 ring-ink">✓</span>}
    </button>
  );
}

/* --------------------------------- Blender --------------------------------- */

export function Blender({
  items,
  onDropId,
  onRemove,
  children,
}: {
  items: Ingredient[];
  onDropId: (id: string) => void;
  onRemove: (id: string) => void;
  children?: ReactNode;
}) {
  const [over, setOver] = useState(false);
  const spinning = items.length > 0;
  return (
    <section
      aria-label="The Blender"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const id = e.dataTransfer.getData("text/ingredient");
        if (id) onDropId(id);
      }}
      className={`blueprint-dark relative overflow-hidden border-2 border-ink bg-navy p-5 text-paper transition ${over ? "ring-4 ring-signal" : ""}`}
    >
      <div className="flex items-center justify-between">
        <span className="display text-3xl text-white">The Blender</span>
        <span className="eyebrow text-cobalt-100">{items.length} ingredient{items.length === 1 ? "" : "s"}</span>
      </div>
      <div className="relative mx-auto my-4 flex h-44 w-44 items-center justify-center">
        <svg viewBox="0 0 200 200" className={`absolute inset-0 h-full w-full ${spinning ? "animate-[spin_14s_linear_infinite]" : ""}`} aria-hidden>
          <circle cx="100" cy="100" r="92" fill="none" stroke="#cbd1f7" strokeOpacity=".35" strokeDasharray="4 8" />
          <circle cx="100" cy="100" r="70" fill="none" stroke="#f1cf54" strokeOpacity={spinning ? ".9" : ".25"} strokeDasharray="60 20" strokeWidth="3" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <line key={a} x1="100" y1="12" x2="100" y2="22" stroke="#cbd1f7" strokeOpacity=".5" transform={`rotate(${a} 100 100)`} />
          ))}
        </svg>
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5 p-6">
          {items.length === 0 ? (
            <span className="text-center text-sm text-cobalt-100">
              Drop or tap
              <br />
              ingredients
            </span>
          ) : (
            items.slice(0, 6).map((i) => (
              <span key={i.id} className="flex h-10 w-10 animate-pop items-center justify-center rounded-full bg-white text-cobalt ring-2 ring-signal" title={i.name}>
                <Icon name={i.icon} className="h-6 w-6" />
              </span>
            ))
          )}
        </div>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((i) => (
          <li key={i.id} className="flex animate-pop items-center gap-1.5 rounded-full bg-white/10 py-1 pl-2.5 pr-1 text-sm ring-1 ring-white/20">
            <span className={`h-2 w-2 rounded-full ${ORIGIN[i.origin].dot}`} />
            {i.name}
            <button onClick={() => onRemove(i.id)} aria-label={`Remove ${i.name}`} className="flex h-5 w-5 items-center justify-center rounded-full text-cobalt-100 hover:bg-route hover:text-white">
              ×
            </button>
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}

/* -------------------------------- Design DNA -------------------------------- */

export function DesignDNA({ title, items, empty }: { title?: string | null; items: DnaItem[]; empty?: string }) {
  return (
    <section aria-label="Design DNA">
      <div className="flex items-center gap-2">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-cobalt" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M7 3c0 6 10 6 10 12s-10 6-10 6M17 3c0 6-10 6-10 12" />
          <path d="M8 7h8M8 17h8M10 12h4" />
        </svg>
        <span className="eyebrow text-cobalt">Design DNA</span>
      </div>
      <h3 className="display mt-1 text-2xl leading-none">{title ?? "Taking shape…"}</h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink-3">{empty ?? "Ingredients and decisions will build up here."}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {items.map((d) => (
            <li
              key={d.label}
              title={d.note ? `${d.note}` : undefined}
              className="flex animate-pop items-center gap-1.5 border border-ink/15 bg-white px-2 py-1 text-[0.8rem] leading-tight"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${ORIGIN[d.origin].dot}`} />
              {d.label}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-3 text-[0.68rem] text-ink-3">
        {(["human", "ai", "joint", "library"] as Origin[]).map((o) => (
          <span key={o} className="flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${ORIGIN[o].dot}`} />
            {ORIGIN[o].label}
          </span>
        ))}
      </div>
    </section>
  );
}

/* --------------------------------- Scorecard -------------------------------- */

const DIMS: [keyof Evaluation2["scores"], string][] = [
  ["originality", "Originality"],
  ["interestingness", "Interestingness"],
  ["usefulness", "Usefulness"],
  ["integrativeDepth", "Integrative depth"],
  ["feasibility", "Preliminary feasibility"],
];

export function Scorecard({ scores }: { scores: Evaluation2["scores"] }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="eyebrow text-ink-2">Scorecard</span>
        <Tag tone="line">Indicative · preliminary</Tag>
      </div>
      <ul className="mt-3 space-y-2.5">
        {DIMS.map(([k, label], i) => (
          <li key={k} title={scores[k].note}>
            <div className="flex items-baseline justify-between text-sm">
              <span>{label}</span>
              <span className="font-mono text-xs text-ink-3">{scores[k].score}/5</span>
            </div>
            <div className="mt-1 flex gap-1" aria-label={`${label} ${scores[k].score} of 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`h-2.5 flex-1 origin-left animate-[grow_.5s_ease-out_both] ${n <= scores[k].score ? (k === "feasibility" ? "bg-route" : "bg-cobalt") : "bg-ink/10"}`}
                  style={{ animationDelay: `${i * 80 + n * 40}ms` }}
                />
              ))}
            </div>
            <p className="mt-0.5 text-xs text-ink-3">{scores[k].note}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------- Scale panels ------------------------------- */

const SCALE = [
  { key: "micro", label: "Micro", sub: "Human experience", icon: (<><circle cx="12" cy="6" r="3" /><path d="M6 21v-5a6 6 0 0 1 12 0v5" /></>) },
  { key: "meso", label: "Meso", sub: "Spaces & relationships", icon: (<><rect x="3" y="4" width="8" height="7" /><rect x="13" y="4" width="8" height="7" /><rect x="3" y="13" width="18" height="7" /></>) },
  { key: "macro", label: "Macro", sub: "Whole building", icon: (<><path d="M4 21V9l8-6 8 6v12" /><path d="M9 21v-6h6v6M4 13h16" /></>) },
] as const;

export function ScalePanels({
  scale,
  edited,
  onEdit,
  busy,
}: {
  scale: { micro: string; meso: string; macro: string };
  edited: { micro?: string; meso?: string; macro?: string };
  onEdit?: (key: "micro" | "meso" | "macro", value: string) => void;
  busy?: boolean;
}) {
  const [editing, setEditing] = useState<null | "micro" | "meso" | "macro">(null);
  const [draft, setDraft] = useState("");
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {SCALE.map((s, i) => (
        <article key={s.key} style={{ animationDelay: `${i * 90}ms` }} className="relative animate-pop border-2 border-ink bg-white p-4">
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-cobalt" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              {s.icon}
            </svg>
            <div>
              <div className="display text-xl leading-none">{s.label}</div>
              <div className="eyebrow !text-[0.55rem] text-ink-3">{s.sub}</div>
            </div>
            {edited[s.key] && <span className="ml-auto"><OriginBadge origin="human" /></span>}
          </div>
          {editing === s.key ? (
            <div className="mt-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={200}
                rows={3}
                autoFocus
                className="w-full border border-cobalt bg-cobalt-50 p-2 text-sm outline-none"
                aria-label={`Edit ${s.label}`}
              />
              <div className="mt-2 flex justify-end gap-2">
                <button onClick={() => setEditing(null)} className="eyebrow text-ink-3 hover:text-ink">Cancel</button>
                <button
                  disabled={busy}
                  onClick={() => {
                    onEdit?.(s.key, draft.trim());
                    setEditing(null);
                  }}
                  className="eyebrow bg-cobalt px-2 py-1 text-white hover:bg-navy"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-3 text-[0.95rem] leading-snug">{scale[s.key]}</p>
              {onEdit && (
                <button
                  onClick={() => {
                    setDraft(scale[s.key]);
                    setEditing(s.key);
                  }}
                  className="eyebrow mt-2 text-ink-3 hover:text-cobalt"
                >
                  ✎ Adjust
                </button>
              )}
            </>
          )}
        </article>
      ))}
    </div>
  );
}
