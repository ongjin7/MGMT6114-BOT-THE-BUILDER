"use client";
import { siteRefs } from "@/lib/site-refs";
import { useState, type ReactNode } from "react";
import type { BotOption, StageId } from "@/lib/schemas";
import { STAGES } from "@/lib/schemas";
import type { ClientProject, Decision, Evaluation } from "@/lib/project-types";
import { Tag } from "./ui";

/* ------------------------- Progress route (left) ------------------------- */

export function ProgressRoute({ stage, reached }: { stage: StageId; reached: number }) {
  return (
    <ol className="relative space-y-0" aria-label="Creative journey">
      <span aria-hidden className="absolute left-[15px] top-4 bottom-4 w-[2px] bg-ink/10" />
      <span
        aria-hidden
        className="absolute left-[15px] top-4 w-[2px] bg-route transition-all duration-700"
        style={{ height: `calc(${((stage - 1) / 5) * 100}% - ${((stage - 1) / 5) * 32}px)` }}
      />
      {STAGES.map((s) => {
        const state = s.id < stage ? "done" : s.id === stage ? "current" : s.id <= reached ? "visited" : "todo";
        return (
          <li key={s.id} className="relative flex items-center gap-3 py-2.5" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 font-mono text-xs font-medium transition ${
                state === "done"
                  ? "border-route bg-route text-white"
                  : state === "current"
                    ? "animate-pulse-ring border-cobalt bg-cobalt text-white"
                    : state === "visited"
                      ? "border-route bg-sheet text-route"
                      : "border-ink/25 bg-sheet text-ink-3"
              }`}
            >
              {state === "done" ? "✓" : s.id}
            </span>
            <span className="min-w-0">
              <span className={`block text-sm ${state === "current" ? "font-semibold text-ink" : state === "todo" ? "text-ink-3" : "text-ink-2"}`}>{s.name}</span>
              {state === "current" && <span className="eyebrow block text-cobalt">In progress</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ----------------------------- Option card ------------------------------ */

export function OptionCard({
  option,
  selected,
  disabled,
  onToggle,
  index,
}: {
  option: BotOption;
  selected: boolean;
  disabled?: boolean;
  onToggle: () => void;
  index: number;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      aria-label={`${option.id}. ${option.title} — ${option.description}`}
      disabled={disabled}
      onClick={onToggle}
      data-active={selected}
      style={{ animationDelay: `${index * 70}ms` }}
      className={`crop group relative flex h-full animate-rise flex-col border bg-sheet p-5 text-left transition duration-200 disabled:opacity-60 ${
        selected
          ? "-translate-y-1 border-cobalt shadow-[var(--shadow-lift)] ring-1 ring-cobalt"
          : "border-ink/15 shadow-[var(--shadow-card)] hover:-translate-y-1 hover:border-cobalt/60 hover:shadow-[var(--shadow-lift)]"
      }`}
    >
      <span className="flex items-start justify-between">
        <span className={`display text-5xl transition ${selected ? "text-cobalt" : "text-cobalt-100 group-hover:text-cobalt/60"}`}>{option.id}</span>
        <span
          aria-hidden
          className={`flex h-6 w-6 items-center justify-center border-2 text-xs transition ${selected ? "border-cobalt bg-cobalt text-white" : "border-ink/30 bg-white text-transparent"}`}
        >
          ✓
        </span>
      </span>
      <span className="mt-3 font-display text-[1.45rem] font-bold uppercase leading-tight tracking-tight">{option.title}</span>
      <span className="mt-2 text-sm leading-relaxed text-ink-2">{option.description}</span>
      {selected && <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-signal" />}
    </button>
  );
}

/* --------------------------- Evaluation (Stage 5) ------------------------ */

const STATUS_TONE = { verified: "ok", unverified: "line", uncertain: "signal" } as const;
const FIT = {
  deliverable: "Deliverable with current capabilities",
  adaptation: "Deliverable through adaptation",
  partnership: "Deliverable through a specialist partnership",
  new_capability: "Requires building a new capability",
} as const;

export function EvaluationPanel({ evaluation }: { evaluation: Evaluation }) {
  const rows: [string, string][] = [
    ["Originality", evaluation.originality],
    ["Interestingness", evaluation.interestingness],
    ["Usefulness", evaluation.usefulness],
    ["Integrative depth", evaluation.integrativeDepth],
    ["Preliminary feasibility", evaluation.preliminaryFeasibility],
  ];
  return (
    <section className="animate-rise border border-ink/15 bg-white" aria-label="Preliminary evaluation">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 bg-ink px-5 py-3 text-paper">
        <span className="eyebrow text-signal">Preliminary evaluation · indicative only</span>
        <span className="flex items-center gap-2">
          <span className="eyebrow text-cobalt-100">Novelty</span>
          <span className="flex gap-1" aria-label={`Novelty ${evaluation.noveltyScore} of 5`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className={`h-3 w-5 ${n <= evaluation.noveltyScore ? "bg-signal" : "bg-white/15"}`} />
            ))}
          </span>
          <span className="display text-2xl">{evaluation.noveltyScore}/5</span>
        </span>
      </header>
      <div className="grid gap-px bg-ink/10 md:grid-cols-2">
        <div className="bg-white p-5">
          <dl className="space-y-3">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt className="eyebrow text-ink-3">{k}</dt>
                <dd className="mt-0.5 text-sm text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="space-y-4 bg-white p-5">
          <div className="border-l-4 border-cobalt pl-3">
            <div className="eyebrow text-cobalt">Strongest creative feature</div>
            <p className="mt-1 text-sm">{evaluation.strongestFeature}</p>
          </div>
          <div className="border-l-4 border-route pl-3">
            <div className="eyebrow text-route">Key unresolved weakness</div>
            <p className="mt-1 text-sm">{evaluation.unresolvedWeakness}</p>
          </div>
          <p className="editorial text-ink-2">{evaluation.noveltyReasoning}</p>
        </div>
      </div>
      <Precedents evaluation={evaluation} />
      <div className="border-t border-ink/10 bg-paper/60 p-5">
        <div className="eyebrow text-ink-3">Fit with practice</div>
        <p className="mt-1 font-display text-xl font-bold uppercase">{FIT[evaluation.fitWithPractice.verdict]}</p>
        <p className="mt-1 text-sm text-ink-2">{evaluation.fitWithPractice.explanation}</p>
        <p className="mt-2 text-xs text-ink-3">Assumptions: {evaluation.fitWithPractice.assumptions}</p>
      </div>
    </section>
  );
}

export function Precedents({ evaluation }: { evaluation: Evaluation }) {
  return (
    <div className="border-t border-ink/10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="eyebrow text-ink-3">Novelty check · closest precedents</div>
        <span className="eyebrow text-ink-3">
          {evaluation.retrieval === "web_search"
            ? "Checked with live web search"
            : evaluation.retrieval === "mock"
              ? "Demo Mode — no retrieval"
              : "Web search unavailable — not verified"}
        </span>
      </div>
      <ul className="mt-3 space-y-3">
        {evaluation.precedents.map((p, i) => (
          <li key={i} className="border border-ink/10 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{p.name}</span>
              {p.location && <span className="text-sm text-ink-3">· {p.location}</span>}
              <Tag tone={STATUS_TONE[p.status]}>{p.status}</Tag>
            </div>
            <p className="mt-1 text-sm text-ink-2">
              <span className="text-ink-3">Resembles:</span> {p.resemblance} <span className="text-ink-3">Differs:</span> {p.difference}
            </p>
            {p.sourceUrl ? (
              <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block break-all text-sm text-cobalt underline underline-offset-2">
                {p.sourceTitle || p.sourceUrl} ↗
              </a>
            ) : (
              <p className="mt-1 text-xs text-ink-3">No verified source available.</p>
            )}
          </li>
        ))}
        {evaluation.precedents.length === 0 && <li className="text-sm text-ink-3">No close precedents identified.</li>}
      </ul>
    </div>
  );
}

/* ------------------------ Right sidebar: concept ------------------------ */

export function Collapsible({ title, children, defaultOpen = true, badge }: { title: string; children: ReactNode; defaultOpen?: boolean; badge?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-ink/10 py-4">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between text-left">
        <span className="eyebrow text-ink-2">{title}</span>
        <span className="flex items-center gap-2">
          {badge}
          <span className={`text-ink-3 transition ${open ? "rotate-90" : ""}`}>›</span>
        </span>
      </button>
      {open && <div className="mt-3">{children}</div>}
    </section>
  );
}

export function ConceptSidebar({ project }: { project: ClientProject }) {
  const d = project.data;
  const last = [...d.turns].reverse().find((t) => t.role === "assistant");
  const summary = last?.role === "assistant" ? last.reply.conceptSummary : null;
  const ideas = d.decisions.filter((x) => !x.superseded && x.customInput);
  const b = d.brief;
  return (
    <div>
      <section className="border-b-2 border-ink pb-5">
        <div className="eyebrow text-cobalt">Your evolving concept</div>
        <h3 className="display mt-2 text-3xl">{summary?.title ?? "Taking shape…"}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">{summary?.summary ?? "Your concept will grow here as you make decisions."}</p>
        {!!summary?.keyPoints.length && (
          <ul className="mt-3 space-y-1.5">
            {summary.keyPoints.map((k, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-cobalt" />
                {k}
              </li>
            ))}
          </ul>
        )}
      </section>
      <Collapsible title="Your original ideas" badge={<Tag tone="signal">{ideas.length}</Tag>}>
        {ideas.length ? (
          <ul className="space-y-2">
            {ideas.map((x, i) => (
              <li key={i} className="border-l-2 border-signal bg-signal-50 px-3 py-2 text-sm">
                <span className="editorial">“{x.customInput}”</span>
                <span className="eyebrow mt-1 block text-ink-3">Stage {x.stage}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-3">Your own words will be credited here, verbatim.</p>
        )}
      </Collapsible>
      <Collapsible title="Design decisions">
        <DecisionList decisions={d.decisions} />
      </Collapsible>
      <Collapsible title="Project brief" defaultOpen={false}>
        <dl className="space-y-2 text-sm">
          {[
            ["Type", b.buildingType],
            ["Location", b.location],
            ["Scale", [b.storeys ? `${b.storeys} storeys` : "", b.grossFloorArea ? `${b.grossFloorArea.toLocaleString()} m²` : ""].filter(Boolean).join(" · ") || "Open"],
            ["Users", b.userRequirements],
            ["Priorities", `${b.designPriorities} · F${b.functionalLevel}/A${b.aestheticLevel}`],
            ["Constraints", b.mandatoryConstraints || "None stated"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="eyebrow text-ink-3">{k}</dt>
              <dd className="text-ink-2">{v}</dd>
            </div>
          ))}
        </dl>
        {siteRefs(d.uploads).length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {siteRefs(d.uploads).map((u) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={u.key} src={u.url} alt={u.label} className="aspect-square w-full border border-ink/10 bg-white object-contain" />
            ))}
          </div>
        )}
        {d.siteAnalysis && (
          <div className="mt-3 text-xs text-ink-2">
            <div className="eyebrow text-ink-3">Site reading {d.siteAnalysisMock && "(demo sample)"}</div>
            <p className="mt-1"><strong>Observed:</strong> {d.siteAnalysis.observed.join("; ")}</p>
            <p className="mt-1"><strong>Inferred:</strong> {d.siteAnalysis.inferred.join("; ")}</p>
            <p className="mt-1"><strong>Unknown:</strong> {d.siteAnalysis.unknown.join("; ")}</p>
          </div>
        )}
      </Collapsible>
    </div>
  );
}

export function DecisionList({ decisions }: { decisions: Decision[] }) {
  if (!decisions.length) return <p className="text-sm text-ink-3">Decisions appear as you choose.</p>;
  return (
    <ol className="space-y-2">
      {decisions.map((x, i) => (
        <li key={i} className={`text-sm ${x.superseded ? "text-ink-3 line-through decoration-route" : ""}`}>
          <span className="eyebrow mr-2 text-cobalt">S{x.stage}</span>
          {x.selected.map((s) => `${s.id}. ${s.title}`).join(" + ")}
          {x.customInput && <span className="editorial"> {x.selected.length ? "+ " : ""}“{x.customInput}”</span>}
          {x.superseded && <span className="eyebrow ml-2 no-underline">revisited</span>}
        </li>
      ))}
    </ol>
  );
}
