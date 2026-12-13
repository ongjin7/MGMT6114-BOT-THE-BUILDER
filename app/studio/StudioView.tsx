"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { Button, ButtonLink, ErrorNote } from "@/components/ui";
import { Icon } from "@/components/v2/Icon";
import { Scorecard } from "@/components/v2/parts";
import { Moodboard, Specimen, type BoardSubject } from "@/components/v3/Moodboard";
import { SketchFrame, sketchUrl } from "@/components/v3/SketchFrame";
import { EnvironmentArt, ExperienceArt, MATERIAL_BASE, MaterialSwatch, PrincipleArt, ToolArt } from "@/components/v3/BoardArt";
import { DOMAIN, DOMAIN_OF, Illustration } from "@/components/v3/Illustration";
import { boardDiff, boardOf } from "@/lib/v2/board";
import { Bot, Disclosure, DnaStrip, GhostButton, PowerIcon, PrimaryCta, SlimProgress, Token } from "@/components/v3/kit";
import { api, ApiError, newest } from "@/lib/client/api";
import type { ClientProject } from "@/lib/project-types";
import { botLine, type BotMoment } from "@/lib/v2/bot-lines";
import { activeDev, activeSet, designDna, effectiveScale, evalFor, lineage } from "@/lib/v2/logic";
import { POWER_UPS, type ConceptOption, type Development, type Ingredient, type PowerUpKey, type RoundKey, type SketchRecord, type V2State } from "@/lib/v2/types";
import { drawWildcard } from "@/lib/v2/wildcards";

type Pending = { label: string; moment: BotMoment; body: Record<string, unknown> } | null;

/** Sketch state for the whole studio: records come from the server, pending is local + server lock. */
type SketchCtx = {
  rec: (id: string) => SketchRecord | undefined;
  pending: (id: string) => boolean;
  retry: (target: "set" | "concept" | "dev", sid: string, ids: string[], redraw?: boolean) => void;
  live: boolean;
  scale: { micro: string; meso: string; macro: string };
};
const SkContext = createContext<SketchCtx | null>(null);
const useSk = () => useContext(SkContext)!;

/** User-facing names for micro / meso / macro, adapted to the building type. */
function scaleNames(buildingType: string) {
  const t = buildingType.toLowerCase();
  if (/school|campus|educat|classroom|universit|college/.test(t)) return { micro: "The Classroom", meso: "Shared Learning Spaces", macro: "The Campus" };
  if (/library/.test(t)) return { micro: "The Study Space", meso: "The Shared Spaces", macro: "The Library" };
  if (/office|workplace/.test(t)) return { micro: "The Workspace", meso: "The Shared Spaces", macro: "The Building" };
  if (/hotel|resort/.test(t)) return { micro: "The Room", meso: "The Shared Spaces", macro: "The Hotel" };
  if (/clinic|hospital|health/.test(t)) return { micro: "The Care Room", meso: "The Shared Spaces", macro: "The Building" };
  if (/museum|gallery/.test(t)) return { micro: "The Encounter", meso: "The Galleries", macro: "The Building" };
  return { micro: "The Home", meso: "The Shared Spaces", macro: "The Building" };
}
const SHORT: Record<PowerUpKey, string> = { fuse: "Fuse it", borrow: "Borrow it", wild: "Go wild", break: "Break it", twist: "My twist" };

export function StudioView() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const [project, setProject] = useState<ClientProject | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<{ message: string; retry?: Pending } | null>(null);
  const [view, setView] = useState<RoundKey | null>(null);
  const [moment, setMoment] = useState<{ m: BotMoment; seed: number; text?: string }>({ m: "welcome", seed: 0 });
  const started = useRef(false);
  const say = useCallback((m: BotMoment, text?: string) => setMoment((p) => ({ m, seed: p.seed + 1, text })), []);

  const load = useCallback(async () => {
    if (!id) return null;
    try {
      const { project } = await api.getProject(id);
      setProject((p) => newest(p, project));
      setLoadError(null);
      return project;
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "Could not load this build.");
      return null;
    }
  }, [id]);

  const act = useCallback(
    async (label: string, m: BotMoment, body: Record<string, unknown>, after?: (p: ClientProject, cached: boolean) => void) => {
      setPending({ label, moment: m, body });
      setError(null);
      say(m);
      try {
        const r = await api.studio(body);
        setProject(r.project);
        setView(null);
        after?.(r.project, !!r.cached);
      } catch (e) {
        await load(); // the server may have advanced the revision (request lock)
        say("error");
        setError({ message: e instanceof ApiError ? e.message : "Something went wrong.", retry: e instanceof ApiError && e.status === 409 ? undefined : { label, moment: m, body } });
      } finally {
        setPending(null);
      }
    },
    [load, say],
  );

  // Load, then run SPARK (AI call 1) once if this build has no inspirations yet.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    api
      .getProject(id)
      .then(({ project }) => {
        if (cancelled) return;
        setProject((cur) => newest(cur, project));
        const v2 = project.data.v2;
        if (v2 && !v2.spark && !project.data.pendingRequest && !started.current) {
          started.current = true;
          act("Gathering inspirations", "sparkLoading", { action: "spark", projectId: project.id, revision: project.revision }, (p) =>
            setMoment((x) => ({ m: "welcome", seed: x.seed + 1, text: p.data.v2?.spark?.botLine })),
          );
        }
      })
      .catch((e) => !cancelled && setLoadError(e instanceof ApiError ? e.message : "Could not load this build."));
    return () => {
      cancelled = true;
    };
  }, [id, act]);

  useEffect(() => {
    if (!project?.unsavedChanges) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [project?.unsavedChanges]);

  // Sketches: drawn after the architect blends (3 concepts) or remixes (new version).
  const projectId = project?.id;
  const sketchBusy = useRef(new Set<string>());
  const sketchTried = useRef(new Set<string>());
  const [sketchPend, setSketchPend] = useState<Record<string, true>>({});
  const drawSketch = useCallback(
    async (target: "set" | "concept" | "dev", sid: string, ids: string[], redraw = false) => {
      if (!projectId) return;
      const k = `${target}:${sid}:${redraw}`;
      if (sketchBusy.current.has(k)) return;
      sketchBusy.current.add(k);
      setSketchPend((p) => ({ ...p, ...Object.fromEntries(ids.map((i) => [i, true as const])) }));
      try {
        const r = await api.sketch(projectId, target, sid, redraw);
        setProject((p) => newest(p, r.project));
      } catch (e) {
        await load();
        if (redraw) setError({ message: e instanceof ApiError ? e.message : "The sketch could not be drawn." });
      } finally {
        sketchBusy.current.delete(k);
        setSketchPend((p) => {
          const n = { ...p };
          for (const i of ids) delete n[i];
          return n;
        });
      }
    },
    [projectId, load],
  );
  const pv2 = project?.data.v2;
  const canSketch = !!project && (project.projectMode !== "live" || project.aiMode === "live");
  useEffect(() => {
    if (!pv2 || !canSketch || pending) return;
    const set = activeSet(pv2);
    if (set && !sketchTried.current.has(set.id) && set.concepts.some((c) => !pv2.sketches?.[c.id] && !pv2.sketchPending?.[c.id])) {
      sketchTried.current.add(set.id);
      void drawSketch("set", set.id, set.concepts.map((c) => c.id));
    }
    const d = activeDev(pv2);
    if (d && !sketchTried.current.has(d.id) && !pv2.sketches?.[d.id] && !pv2.sketchPending?.[d.id]) {
      sketchTried.current.add(d.id);
      void drawSketch("dev", d.id, [d.id]);
    }
  }, [pv2, canSketch, pending, drawSketch]);
  const sk: SketchCtx = {
    rec: (sid) => pv2?.sketches?.[sid],
    pending: (sid) => !!sketchPend[sid] || !!pv2?.sketchPending?.[sid],
    retry: (target, sid, ids, redraw = true) => void drawSketch(target, sid, ids, redraw),
    live: project?.projectMode === "live",
    scale: scaleNames(project?.data.brief.buildingType ?? ""),
  };

  const guardNav = (href: string) =>
    !project?.unsavedChanges || href.startsWith("/studio") || href.startsWith("/concept") || window.confirm("This build isn't saved to My Studio yet. Leave anyway?");

  if (!id) return <AppShell><Centered title="No build open" body="Start a new build or open one from My Studio." /></AppShell>;
  if (loadError && !project) return <AppShell><div className="mx-auto max-w-xl p-10"><ErrorNote message={loadError} onRetry={load} /></div></AppShell>;
  if (project && !project.data.v2) return <LegacyNotice project={project} />;

  const v2 = project?.data.v2 as V2State | undefined;
  const round: RoundKey = view ?? v2?.round ?? "spark";
  const dev = v2 ? activeDev(v2) : null;
  const reachable = { spark: !!v2?.spark, remix: !!v2?.conceptSets.length, build: !!dev };
  const base = project ? { projectId: project.id, revision: project.revision } : {};
  const busy = !!pending;
  const line = pending ? botLine(pending.moment, moment.seed) : (moment.text ?? botLine(moment.m, moment.seed));

  const evaluate = () => act("Reviewing on the drawing board", "evaluateLoading", { ...base, action: "evaluate" }, (p) => setMoment((x) => ({ m: "evaluated", seed: x.seed + 1, text: p.data.v2 && evalFor(p.data.v2, p.data.v2.activeDevelopmentId)?.botLine })));

  return (
    <AppShell projectId={id} wide onNavigate={guardNav}>
      <SkContext.Provider value={sk}>
      <div className="min-h-[calc(100vh-4rem)] bg-paper">
        <div className="mx-auto max-w-[1440px] px-5 pb-28 pt-6 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <SlimProgress round={round} reachable={reachable} onGo={(r) => setView(r)} />
            {v2 && round !== "build" && <DnaStrip items={designDna(v2)} className="hidden max-w-[52%] justify-end lg:flex" />}
          </div>

          <div className="mt-8">
            <Bot line={line} busy={busy} />
          </div>

          {error && (
            <ErrorNote
              className="mt-6 rounded-xl"
              message={error.message}
              onRetry={error.retry ? () => act(error.retry!.label, error.retry!.moment, { ...error.retry!.body, revision: project?.revision }) : load}
            />
          )}
          {busy && <Working label={pending!.label} />}

          {project && v2 && !busy && round === "spark" && (
            <Spark
              project={project}
              v2={v2}
              onSay={say}
              onCreate={(ingredients) => act("Mixing your ingredients", "conceptsLoading", { ...base, action: "concepts", ingredients }, (_p, c) => say(c ? "restore" : "remixReady"))}
            />
          )}
          {project && v2 && !busy && round === "remix" && (
            <Remix
              v2={v2}
              onSay={say}
              onDevelop={(payload) => act("Remixing", "developLoading", { ...base, action: "develop", ...payload }, (_p, c) => say(c ? "restore" : "transformed"))}
              onEditScale={(devId, k, v) => act("Saving your edit", "scaleEdited", { ...base, action: "edit_scale", developmentId: devId, [k]: v })}
              onRestore={(devId) => act("Rewinding", "restore", { ...base, action: "restore", round: "remix", developmentId: devId })}
              onBuild={() => (dev && evalFor(v2, dev.id) ? setView("build") : evaluate())}
              onBackToSpark={() => setView("spark")}
            />
          )}
          {project && v2 && !busy && round === "build" && dev && (
            <Build
              project={project}
              v2={v2}
              dev={dev}
              onEvaluate={evaluate}
              onRefine={(payload) => act("Refining", "refineLoading", { ...base, action: "refine", ...payload }, () => say("transformed"))}
              onRestore={(devId) => act("Rewinding", "restore", { ...base, action: "restore", round: "build", developmentId: devId })}
              onBack={() => setView("remix")}
              onConfirm={async () => {
                say("confirm");
                setPending({ label: "Bringing it to life", moment: "confirm", body: {} });
                try {
                  const { project: p } = await api.confirm(project.id, project.revision, dev.id);
                  router.push(`/concept?id=${p.id}&reveal=1`);
                } catch (e) {
                  await load();
                  setError({ message: e instanceof ApiError ? e.message : "Could not confirm." });
                  setPending(null);
                }
              }}
            />
          )}
          {project && v2 && !busy && !v2.spark && !project.data.pendingRequest && (
            <div className="mt-8"><PrimaryCta onClick={() => act("Gathering inspirations", "sparkLoading", { ...base, action: "spark" })}>Start with BOT</PrimaryCta></div>
          )}

        </div>
      </div>
      </SkContext.Provider>
    </AppShell>
  );
}

/* ================================ 01 · SPARK ================================ */

function useDraft<T>(key: string, init: () => T) {
  const [v, setV] = useState<T>(() => {
    if (typeof window === "undefined") return init();
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : init();
    } catch {
      return init();
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(v));
    } catch {}
  }, [key, v]);
  return [v, setV] as const;
}

function Spark({ project, v2, onSay, onCreate }: { project: ClientProject; v2: V2State; onSay: (m: BotMoment) => void; onCreate: (i: Ingredient[]) => void }) {
  const spark = v2.spark;
  const set = activeSet(v2);
  // Board state is client-only until the architect submits: selecting, dragging, wildcards and undo cost nothing.
  const [board, setBoard] = useDraft<{ extras: Ingredient[]; picked: string[]; shuffled: boolean; history: string[][] }>(`bot-board3-${project.id}`, () => ({
    extras: (set?.ingredients ?? []).filter((i) => i.origin !== "ai"),
    picked: (set?.ingredients ?? []).map((i) => i.id),
    shuffled: false,
    history: [],
  }));
  if (!spark) return null;
  const deck = board.shuffled ? spark.alternates : spark.inspirations;
  const all = [...spark.inspirations, ...spark.alternates, ...board.extras];
  const picked = board.picked.map((pid) => all.find((a) => a.id === pid)).filter((x): x is Ingredient => !!x);
  const visible = [...deck, ...board.extras.filter((e) => !deck.some((d) => d.id === e.id))];
  const push = (next: Partial<typeof board>) => setBoard((b) => ({ ...b, ...next, history: [...b.history.slice(-20), b.picked] }));
  const react = (count: number, ing?: Ingredient) =>
    onSay(ing && (ing.distance === "far" || ing.origin === "library") ? "weirdPick" : count >= 3 ? "blendMany" : count === 2 ? "blendTwo" : "blendAdd");
  const toggle = (ing: Ingredient) => {
    const on = board.picked.includes(ing.id);
    const next = on ? board.picked.filter((x) => x !== ing.id) : [...board.picked, ing.id].slice(0, 6);
    push({ picked: next });
    if (on) onSay("blendRemove");
    else react(next.length, ing);
  };
  const add = (ing: Ingredient) => setBoard((b) => ({ ...b, extras: [...b.extras, ing], picked: [...b.picked, ing.id].slice(0, 6), history: [...b.history, b.picked] }));

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_460px]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <h2 className="font-display text-3xl font-bold uppercase tracking-tight">The ingredients</h2>
          <span className="text-sm text-ink-3">Tap or drag into the Blender</span>
          <span className="ml-auto flex gap-2">
            <GhostButton icon={<Icon name="loom" className="h-4 w-4" />} onClick={() => { setBoard((b) => ({ ...b, shuffled: !b.shuffled })); onSay("shuffle"); }}>Shuffle</GhostButton>
            <GhostButton icon={<PowerIcon k="undo" className="h-4 w-4" />} disabled={!board.history.length} onClick={() => setBoard((b) => ({ ...b, picked: b.history.at(-1) ?? b.picked, history: b.history.slice(0, -1) }))}>Undo</GhostButton>
          </span>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {visible.map((ing, i) => (
            <Token key={ing.id} ing={ing} index={i} selected={board.picked.includes(ing.id)} onToggle={() => toggle(ing)} />
          ))}
          <WildcardTile
            onDraw={() => {
              const w = drawWildcard(all.map((a) => a.name));
              if (w) add(w);
              onSay("wildDraw");
            }}
          />
          <OwnIdeaTile
            onAdd={(text) => {
              add({ id: `own-${Date.now().toString(36)}`, name: text.slice(0, 60), principle: "", icon: "seed", distance: "middle", origin: "human" });
              onSay("ownIdea");
            }}
          />
        </div>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <Blender
          items={picked}
          onDrop={(did) => {
            const ing = all.find((a) => a.id === did);
            if (ing && !board.picked.includes(did)) toggle(ing);
          }}
          onRemove={(rid) => {
            push({ picked: board.picked.filter((x) => x !== rid) });
            onSay("blendRemove");
          }}
          onCreate={() => onCreate(picked)}
        />
      </div>
    </div>
  );
}

function WildcardTile({ onDraw }: { onDraw: () => void }) {
  const [flip, setFlip] = useState(0);
  const sparks = [
    [-46, -40], [44, -44], [-54, 6], [56, 2], [-30, 44], [34, 46], [0, -56], [2, 52],
  ];
  return (
    <button
      type="button"
      onClick={() => {
        setFlip((f) => f + 1);
        setTimeout(onDraw, 300);
      }}
      title="Surprise me: draw a wildcard from an unexpected domain"
      aria-label="Surprise me — draw a wildcard ingredient"
      className="group relative isolate flex flex-col items-center overflow-hidden rounded-[22px] bg-[#16172a] px-3 pb-3.5 pt-3.5 text-center text-paper shadow-[0_18px_40px_-24px_rgba(23,37,143,.9)] transition duration-300 hover:-translate-y-1 [perspective:600px]"
    >
      {/* holographic foil */}
      <span aria-hidden className="absolute -inset-1/2 -z-10 animate-[foil_9s_linear_infinite] bg-[conic-gradient(from_0deg,#293fd5,#e2402a,#f1cf54,#56a7ab,#86ad6e,#293fd5)] opacity-50 blur-2xl transition group-hover:opacity-80" />
      <span aria-hidden className="absolute inset-[5px] -z-10 rounded-[18px] bg-[#16172a]/80" />
      <span aria-hidden className="absolute inset-[5px] rounded-[18px] border border-dashed border-white/25" />
      {[[14, 16], [82, 22], [22, 70], [78, 64], [50, 10]].map(([x, y], k) => (
        <span key={k} aria-hidden className="absolute h-1.5 w-1.5 animate-[twinkle_2.4s_ease-in-out_infinite] rounded-full bg-signal" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${k * 0.45}s` }} />
      ))}
      <span key={flip} className={`relative flex h-[4.5rem] w-[4.5rem] items-center justify-center ${flip ? "animate-[flip_.6s_ease-in-out]" : ""}`}>
        <svg viewBox="0 0 64 64" className="h-[4.5rem] w-[4.5rem] transition duration-500 group-hover:rotate-6 group-hover:scale-110" aria-hidden>
          <rect x="14" y="6" width="36" height="52" rx="6" fill="#e2402a" stroke="#fff" strokeWidth="1.6" transform="rotate(-10 32 32)" />
          <rect x="14" y="6" width="36" height="52" rx="6" fill="#f1cf54" stroke="#1c1d24" strokeWidth="1.6" transform="rotate(8 32 32)" />
          <rect x="19" y="12" width="26" height="40" rx="4" fill="none" stroke="#1c1d24" strokeWidth="1" strokeDasharray="2 3" transform="rotate(8 32 32)" />
          <text x="33" y="43" textAnchor="middle" transform="rotate(8 32 32)" style={{ font: "800 30px var(--font-display), sans-serif" }} fill="#1c1d24">?</text>
        </svg>
        {flip > 0 &&
          sparks.map(([bx, by], k) => (
            <span key={`${flip}-${k}`} aria-hidden className="absolute left-1/2 top-1/2 h-2 w-2 animate-[burst_.7s_ease-out_both] rounded-full" style={{ background: ["#f1cf54", "#e2402a", "#56a7ab", "#ffffff"][k % 4], ["--bx" as string]: `${bx}px`, ["--by" as string]: `${by}px` }} />
          ))}
      </span>
      <span className="mt-2 font-display text-[1.15rem] font-bold uppercase leading-none tracking-tight">Surprise me</span>
      <span className="mt-1 text-[0.8rem] text-paper/70">A wildcard from far away</span>
    </button>
  );
}

function OwnIdeaTile({ onAdd }: { onAdd: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="group flex flex-col items-center rounded-[22px] border-2 border-dashed border-ink/20 px-3 pb-3.5 pt-3.5 text-center transition hover:-translate-y-1 hover:border-signal hover:bg-white">
        <span className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-signal-50 ring-1 ring-ink/10 transition duration-500 group-hover:rotate-90">
          <svg viewBox="0 0 32 32" className="h-9 w-9" fill="none" stroke="#1c1d24" strokeWidth="1.6" strokeLinecap="round"><path d="M16 9v14M9 16h14" /></svg>
        </span>
        <span className="mt-2 font-display text-[1.15rem] font-bold uppercase leading-none tracking-tight">My own idea</span>
        <span className="mt-1 text-[0.8rem] text-ink-3">A phrase is plenty</span>
      </button>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onAdd(text.trim());
        setText("");
        setOpen(false);
      }}
      className="flex animate-pop flex-col justify-center rounded-[22px] bg-signal-50 p-4 ring-2 ring-signal"
    >
      <label htmlFor="own" className="eyebrow text-ink-2">My own idea</label>
      <input id="own" autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder="a building that breathes" className="hand mt-2 border-b-2 border-ink/30 bg-transparent py-1 text-2xl outline-none focus:border-ink" />
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={!text.trim()} className="rounded-full bg-ink px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-paper disabled:opacity-40">Add</button>
        <button type="button" onClick={() => setOpen(false)} className="font-mono text-xs uppercase tracking-wider text-ink-3">Cancel</button>
      </div>
    </form>
  );
}

const colourOf = (i: Ingredient) => (i.origin === "human" ? "#f1cf54" : DOMAIN[DOMAIN_OF[i.icon] ?? "mechanism"].accent);

function Blender({ items, onDrop, onRemove, onCreate }: { items: Ingredient[]; onDrop: (id: string) => void; onRemove: (id: string) => void; onCreate: () => void }) {
  const [over, setOver] = useState(false);
  // A splash each time something lands in the bowl (a pure CSS animation).
  const [splash, setSplash] = useState(0);
  const [prev, setPrev] = useState(items.length);
  if (items.length !== prev) {
    setPrev(items.length);
    if (items.length > prev) setSplash((n) => n + 1);
  }
  const mixing = items.length >= 2;
  const R = items.length > 4 ? 110 : 100;
  const swirl = items.length ? items.map(colourOf) : ["#cbd1f7"];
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
        if (id) onDrop(id);
      }}
      className="flex flex-col items-center overflow-x-clip"
    >
      <div className="flex w-full items-baseline justify-between">
        <h2 className="font-display text-3xl font-bold uppercase tracking-tight">The Blender</h2>
        <span className="eyebrow text-ink-3">{items.length ? `${items.length} in the mix` : "empty"}</span>
      </div>
      <div key={splash} className={`relative mt-4 h-[340px] w-[340px] shrink-0 rounded-full transition max-sm:-my-3 max-sm:scale-[.9] ${over ? "scale-[1.03]" : ""} ${splash ? "animate-[slosh_.7s_ease-out]" : ""}`}>
        {/* bowl */}
        <div className={`absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_35%,#ffffff_0%,#f3f4fd_50%,#d9ddf8_100%)] shadow-[inset_0_-18px_40px_rgba(23,37,143,.16),0_30px_60px_-30px_rgba(23,37,143,.5)] ${over ? "ring-4 ring-signal" : "ring-1 ring-cobalt/20"}`} />
        {/* the mix: a swirl tinted by what's inside */}
        <div
          aria-hidden
          className={`absolute inset-[34px] rounded-full opacity-35 blur-[18px] transition-[background] duration-700 ${mixing ? "animate-[orbit_7s_linear_infinite]" : ""}`}
          style={{ background: `conic-gradient(from 0deg, ${[...swirl, swirl[0]].join(", ")})` }}
        />
        <svg viewBox="0 0 340 340" className={`absolute inset-0 ${mixing ? "animate-[orbit_14s_linear_infinite]" : ""}`} aria-hidden>
          <circle cx="170" cy="170" r="152" fill="none" stroke="#293fd5" strokeOpacity=".22" strokeDasharray="2 9" />
          {mixing && (
            <>
              <path d="M70 170 C 110 112, 230 228, 270 170" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8" />
              <path d="M110 110 C 150 150, 190 120, 230 230" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".5" />
            </>
          )}
        </svg>
        {splash > 0 && <span aria-hidden className="absolute inset-[30%] animate-[splash_.7s_ease-out_both] rounded-full border-4" style={{ borderColor: swirl.at(-1) }} />}
        {/* ingredients, named, inside the bowl */}
        <div className={`absolute inset-0 ${mixing ? "animate-[orbit_28s_linear_infinite]" : ""}`}>
          {items.map((i, k) => {
            const a = (k / Math.max(items.length, 1)) * Math.PI * 2 - Math.PI / 2;
            const x = items.length === 1 ? 170 : 170 + Math.cos(a) * R;
            const y = items.length === 1 ? 170 : 170 + Math.sin(a) * R;
            return (
              <div key={i.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: x, top: y }}>
                <div className={mixing ? "animate-[orbit_28s_linear_infinite_reverse]" : ""}>
                  <button
                    onClick={() => onRemove(i.id)}
                    title={`${i.name} — click to take out`}
                    aria-label={`Take ${i.name} out of the Blender`}
                    className="group flex animate-pop flex-col items-center"
                  >
                    <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-[0_10px_22px_-12px_rgba(23,37,143,.7)] ring-2 transition group-hover:ring-route" style={{ ["--tw-ring-color" as string]: colourOf(i) }}>
                      {i.origin === "human" ? (
                        <span className="font-[family-name:var(--font-caveat)] text-2xl leading-none">“…”</span>
                      ) : (
                        <Illustration icon={i.icon} className="h-11 w-11 transition group-hover:opacity-25" />
                      )}
                      <span className="absolute hidden text-xl text-route group-hover:block">×</span>
                    </span>
                    <span className="mt-1 max-w-[6.5rem] truncate rounded-full bg-white/90 px-2 py-0.5 font-display text-[0.72rem] font-bold uppercase leading-tight tracking-tight shadow-sm ring-1 ring-ink/10">
                      {i.name}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {items.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-cobalt/70">
            <svg viewBox="0 0 40 40" className="h-10 w-10 animate-[bob_2.4s_ease-in-out_infinite]" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M20 6v20m-7-7 7 7 7-7" /><path d="M8 32h24" /></svg>
            <span className="mt-2 font-display text-xl font-semibold uppercase">Drop ingredients here</span>
          </div>
        )}
      </div>
      <PrimaryCta onClick={onCreate} disabled={!items.length} className="mt-6">
        {items.length >= 2 ? "Blend my ideas" : "Let's create"}
      </PrimaryCta>
      {!items.length && <p className="mt-2 text-xs text-ink-3">One inspiration is enough to start</p>}
    </section>
  );
}

/* ================================ 02 · REMIX ================================ */

const LOGIC_LABEL = { conventional: "Close to practice", hybrid: "Hybrid", unconventional: "Unconventional" } as const;

function Remix({
  v2,
  onSay,
  onDevelop,
  onEditScale,
  onRestore,
  onBuild,
  onBackToSpark,
}: {
  v2: V2State;
  onSay: (m: BotMoment) => void;
  onDevelop: (p: Record<string, unknown>) => void;
  onEditScale: (devId: string, k: "micro" | "meso" | "macro", v: string) => void;
  onRestore: (devId: string) => void;
  onBuild: () => void;
  onBackToSpark: () => void;
}) {
  const set = activeSet(v2);
  const dev = activeDev(v2);
  const hasDev = !!dev && dev.inputs.conceptSetId === set?.id;
  const [mode, setMode] = useState<"explore" | "reveal" | "again">(hasDev ? "reveal" : "explore");
  if (!set) return null;

  if (mode === "reveal" && hasDev && dev) {
    return (
      <Reveal
        v2={v2}
        dev={dev}
        onEditScale={onEditScale}
        onRestore={onRestore}
        onUndo={() => {
          const parent = dev.refinedFrom?.developmentId ?? dev.inputs.baseDevelopmentId;
          if (parent) onRestore(parent);
          else setMode("explore");
        }}
        onAgain={() => setMode("again")}
        onOther={() => setMode("explore")}
        onBuild={onBuild}
      />
    );
  }
  return (
    <Workbench
      v2={v2}
      base={mode === "again" && dev ? dev : null}
      onSay={onSay}
      onDevelop={onDevelop}
      onBackToSpark={onBackToSpark}
      onCancel={hasDev ? () => setMode("reveal") : undefined}
    />
  );
}

/** Ingredient names a development descends from (for its board's inspiration imagery). */
function devTags(v2: V2State, dev: Development): string[] {
  const set = v2.conceptSets.find((c) => c.id === dev.inputs.conceptSetId);
  const own = set?.concepts.filter((c) => dev.inputs.conceptIds.includes(c.id)).flatMap((c) => c.tags) ?? [];
  const parentId = dev.refinedFrom?.developmentId ?? dev.inputs.baseDevelopmentId;
  const parent = parentId ? v2.developments.find((d) => d.id === parentId) : null;
  return Array.from(new Set([...(parent && parent.id !== dev.id ? devTags(v2, parent) : []), ...own])).slice(0, 4);
}
const VARIANT = { conventional: "editorial", hybrid: "diptych", unconventional: "collage" } as const;
const TOOL_HINT: Record<PowerUpKey, string> = {
  fuse: "Melt two directions into one",
  borrow: "Steal a principle from elsewhere",
  wild: "Take a distant, unexpected leap",
  break: "Crack the most predictable part",
  twist: "Add your own move",
};

function IngredientDots({ tags, ingredients }: { tags: string[]; ingredients: Ingredient[] }) {
  const used = tags.map((t) => ingredients.find((i) => i.name.toLowerCase() === t.toLowerCase())).filter((x): x is Ingredient => !!x);
  if (!used.length) return null;
  return (
    <span className="flex -space-x-2" aria-label={`Uses ${used.map((u) => u.name).join(", ")}`}>
      {used.map((u) => (
        <span key={u.id} title={u.name} className="flex h-7 w-7 items-center justify-center rounded-full bg-white ring-2 ring-paper">
          {u.origin === "human" ? <span className="hand text-sm">“”</span> : <Illustration icon={u.icon} className="h-5 w-5" />}
        </span>
      ))}
    </span>
  );
}

function Workbench({
  v2,
  base,
  onSay,
  onDevelop,
  onBackToSpark,
  onCancel,
}: {
  v2: V2State;
  base: Development | null;
  onSay: (m: BotMoment) => void;
  onDevelop: (p: Record<string, unknown>) => void;
  onBackToSpark: () => void;
  onCancel?: () => void;
}) {
  const set = activeSet(v2)!;
  const [picked, setPicked] = useState<string[]>([]);
  const [powers, setPowers] = useState<PowerUpKey[]>([]);
  const [twist, setTwist] = useState("");
  const [domain, setDomain] = useState("");
  const [ownDir, setOwnDir] = useState("");
  const [ownOpen, setOwnOpen] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const sayFor: Record<PowerUpKey, BotMoment> = { fuse: "powerFuse", borrow: "powerBorrow", wild: "powerWild", break: "powerBreak", twist: "powerTwist" };

  type Obj = { key: string; name: string; subject?: BoardSubject; sketchId?: string };
  const objects: Obj[] = [
    ...(base ? [{ key: base.id, name: base.name, subject: { name: base.name, diagram: base.diagram, board: base.board, tags: devTags(v2, base) }, sketchId: base.id }] : []),
    ...set.concepts.filter((c) => picked.includes(c.id)).map((c) => ({ key: c.id, name: c.name, subject: c, sketchId: c.id })),
    ...(ownDir.trim() ? [{ key: "own", name: "Your direction" }] : []),
  ];
  const canFuse = objects.length >= 2;
  const fused = powers.includes("fuse") && canFuse;
  const effective = powers.filter((p) => (p === "fuse" ? canFuse : p === "twist" ? !!twist.trim() : true));
  const canGo = objects.length > 0 && !(powers.includes("twist") && !twist.trim());
  const toggleP = (k: PowerUpKey) => {
    const on = powers.includes(k);
    setPowers((x) => (on ? x.filter((p) => p !== k) : [...x, k]));
    if (!on) onSay(sayFor[k]);
  };
  const anyPicked = picked.length > 0;
  const sk = useSk();

  return (
    <div className="mt-10">
      {!base && (
        <>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight">Three directions</h2>
            <span className="text-sm text-ink-3">Pick one, combine two, or bring your own</span>
            <button onClick={onBackToSpark} className="ml-auto font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-cobalt">← Change ingredients</button>
          </div>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {set.concepts.map((c, i) => {
              const on = picked.includes(c.id);
              return (
                <article key={c.id} style={{ animationDelay: `${i * 110}ms` }} className={`flex animate-rise flex-col transition duration-300 ${anyPicked && !on ? "opacity-60 hover:opacity-100" : ""}`}>
                  <button
                    onClick={() => setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]))}
                    aria-pressed={on}
                    aria-label={`${c.name}: ${c.idea}`}
                    className={`group relative rounded-[22px] bg-white p-2.5 text-left outline-none transition duration-300 focus-visible:ring-4 focus-visible:ring-cobalt/30 ${
                      on ? "-translate-y-1.5 shadow-[0_30px_60px_-30px_rgba(23,37,143,.75)] ring-2 ring-cobalt" : "shadow-[0_14px_40px_-30px_rgba(28,29,36,.6)] ring-1 ring-ink/[0.06] hover:-translate-y-1 hover:shadow-[0_26px_50px_-30px_rgba(23,37,143,.6)]"
                    }`}
                  >
                    <SketchFrame
                      record={sk.rec(c.id)}
                      pending={sk.pending(c.id)}
                      alt={`Concept sketch: ${c.name}`}
                      className="aspect-[4/5] transition duration-500 group-hover:scale-[1.01]"
                      fallback={<Moodboard subject={c} ingredients={set.ingredients} variant={VARIANT[c.logic]} />}
                    />
                    <div className="px-1.5 pb-1 pt-3.5">
                      <span className={`eyebrow ${c.logic === "unconventional" ? "text-route" : c.logic === "hybrid" ? "text-cobalt" : "text-ink-3"}`}>{LOGIC_LABEL[c.logic]}</span>
                      <h3 className="mt-1 font-display text-[1.75rem] font-bold uppercase leading-[0.95] tracking-tight">{c.name}</h3>
                      {/* inspiration → principle → application */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5" aria-label="From inspiration to principle">
                        <IngredientDots tags={c.tags} ingredients={set.ingredients} />
                        {c.principle && (
                          <>
                            <span aria-hidden className="text-ink-3">→</span>
                            <span className="rounded-full bg-cobalt-50 px-2.5 py-0.5 text-[0.8rem] font-semibold text-cobalt">{c.principle}</span>
                          </>
                        )}
                      </div>
                      <p className="mt-2 text-[0.95rem] leading-snug text-ink-2">{c.idea}</p>
                    </div>
                    <span className={`absolute right-4 top-4 z-30 flex h-8 w-8 items-center justify-center rounded-full text-sm shadow-md transition ${on ? "scale-100 bg-cobalt text-white" : "scale-75 bg-white/90 text-ink-3 opacity-0 group-hover:scale-100 group-hover:opacity-100"}`}>{on ? "✓" : "+"}</span>
                  </button>
                  {sk.rec(c.id)?.status === "failed" && sk.live && (
                    <button onClick={() => sk.retry("concept", c.id, [c.id])} className="mt-2 self-start px-3 font-mono text-[0.66rem] uppercase tracking-wider text-route hover:text-ink">
                      ↻ Retry this sketch
                    </button>
                  )}
                  <button onClick={() => setWhy(why === c.id ? null : c.id)} className="mt-2 self-start px-3 font-mono text-[0.66rem] uppercase tracking-wider text-ink-3 hover:text-cobalt" aria-expanded={why === c.id}>
                    {why === c.id ? "− Hide reasoning" : "+ How it works"}
                  </button>
                  {why === c.id && (
                    <div className="animate-rise px-3 pt-1 text-sm text-ink-2">
                      <p>{c.how}</p>
                      <p className="mt-2 text-xs text-ink-3">
                        {c.mechanism === "analogy" ? "Analogical Thinking" : c.mechanism === "blend" ? "Creative Blending" : "Analogical Thinking + Creative Blending"}
                        {c.tags.length > 0 && ` · from ${c.tags.join(", ")}`}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <div className="mt-6 px-3">
            {!ownOpen ? (
              <button onClick={() => setOwnOpen(true)} className="font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-ink">+ None of these? Bring your own direction</button>
            ) : (
              <input autoFocus value={ownDir} onChange={(e) => setOwnDir(e.target.value)} maxLength={240} placeholder="Your direction, in a line" className="hand w-full max-w-xl border-b-2 border-signal bg-transparent py-1 text-2xl outline-none" />
            )}
          </div>
        </>
      )}

      {/* The Fusion Lab — the Blender's sibling for concepts */}
      {(objects.length > 0 || base) && (
        <section className="mt-14 animate-rise" aria-label="Fusion Lab">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="font-display text-3xl font-bold uppercase tracking-tight">{base ? `Remix “${base.name}”` : "The Fusion Lab"}</h3>
            {onCancel && <button onClick={onCancel} className="font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-ink">Cancel</button>}
          </div>
          <div className="mt-6 grid items-center gap-10 overflow-x-clip lg:grid-cols-[minmax(0,400px)_1fr]">
            {/* the lab table */}
            <div className="relative mx-auto h-[360px] w-[360px] shrink-0 max-sm:-my-4 max-sm:scale-[.86]">
              <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_35%,#ffffff_0%,#f6f3ea_50%,#e4ded0_100%)] shadow-[inset_0_-18px_40px_rgba(28,29,36,.12),0_30px_60px_-34px_rgba(28,29,36,.55)] ring-1 ring-ink/10" />
              <svg viewBox="0 0 360 360" className={`absolute inset-0 ${fused ? "animate-[orbit_10s_linear_infinite]" : ""}`} aria-hidden>
                <circle cx="180" cy="180" r="160" fill="none" stroke="#1c1d24" strokeOpacity=".18" strokeDasharray="2 8" />
                <circle cx="180" cy="180" r="118" fill="none" stroke="#293fd5" strokeOpacity=".12" />
                {fused && <path d="M80 180 C 130 110, 230 250, 280 180" fill="none" stroke="#f1cf54" strokeWidth="4" strokeLinecap="round" />}
              </svg>
              {objects.map((o, i) => {
                const n = objects.length;
                const spread = fused ? 34 : n > 1 ? 82 : 0;
                const a = n > 1 ? (i / n) * Math.PI * 2 + Math.PI : 0;
                const x = 180 + Math.cos(a) * spread;
                const y = 170 + Math.sin(a) * spread * 0.55;
                return (
                  <div key={o.key} className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ease-out" style={{ left: x, top: y, zIndex: 10 + i }}>
                    <div className={`relative flex flex-col items-center ${i === 0 ? "animate-[slide-in-left_.5s_ease-out]" : "animate-[slide-in-right_.5s_ease-out]"}`}>
                      {o.subject ? (
                        <div className="relative">
                          {o.sketchId && sk.rec(o.sketchId)?.asset ? (
                            <div className={`overflow-hidden rounded-full bg-white shadow-[0_12px_28px_-16px_rgba(23,37,143,.7)] ring-4 ring-white ${n > 2 ? "h-28 w-28" : "h-36 w-36"}`}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={sketchUrl(sk.rec(o.sketchId)!.asset!.key)} alt="" className="h-full w-full scale-[1.35] object-cover" />
                            </div>
                          ) : (
                            <Specimen subject={o.subject} ingredients={set.ingredients} className={n > 2 ? "h-28 w-28" : "h-36 w-36"} />
                          )}
                          {i === 0 && powers.includes("break") && (
                            <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 animate-pop" aria-hidden>
                              <path d="M52 2 L44 30 L58 46 L40 70 L50 98" fill="none" stroke="#e2402a" strokeWidth="3.5" strokeLinejoin="round" />
                            </svg>
                          )}
                        </div>
                      ) : (
                        <div className="hand flex h-32 w-32 items-center justify-center rounded-full bg-signal-50 p-4 text-center text-xl leading-tight ring-4 ring-white">“{ownDir}”</div>
                      )}
                      {!fused && <span className="mt-1.5 max-w-[10rem] truncate rounded-full bg-white px-2.5 py-0.5 font-display text-[0.8rem] font-bold uppercase shadow-sm ring-1 ring-ink/10">{o.name}</span>}
                    </div>
                  </div>
                );
              })}
              {fused && (
                <span className="absolute left-1/2 top-[74%] z-20 max-w-[18rem] -translate-x-1/2 animate-pop rounded-full bg-ink px-3 py-1 text-center font-display text-[0.8rem] font-bold uppercase leading-tight text-signal shadow">
                  {objects.map((o) => o.name).join(" + ")}
                </span>
              )}
              {/* attached tools orbit the table */}
              {powers.map((k, i) => {
                const a = -Math.PI / 2 + (i - (powers.length - 1) / 2) * 0.5;
                return (
                  <span key={k} aria-hidden className="absolute z-30 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 animate-pop items-center justify-center rounded-full bg-white shadow-lg ring-2 ring-signal" style={{ left: 180 + Math.cos(a) * 166, top: 180 + Math.sin(a) * 166 }}>
                    <ToolArt k={k} className="h-8 w-8" />
                  </span>
                );
              })}
              {powers.includes("borrow") && <span className="absolute bottom-6 left-1/2 z-30 -translate-x-1/2 -rotate-3 animate-pop rounded-sm bg-cobalt px-2 py-1 font-mono text-[0.6rem] uppercase tracking-wider text-white shadow">Borrowing · {domain || "a new domain"}</span>}
              {powers.includes("twist") && twist && <span className="hand absolute bottom-14 right-2 z-30 max-w-[11rem] rotate-[-4deg] animate-pop text-xl leading-tight text-route">“{twist}”</span>}
            </div>

            {/* the tool tray */}
            <div>
              <div role="toolbar" aria-label="Creative power-ups" className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {POWER_UPS.map((p) => {
                  const on = powers.includes(p.key);
                  const disabled = p.key === "fuse" && !canFuse && !on;
                  return (
                    <button
                      key={p.key}
                      onClick={() => toggleP(p.key)}
                      disabled={disabled}
                      aria-pressed={on}
                      title={`${TOOL_HINT[p.key]}${disabled ? " (needs two directions)" : ""}`}
                      aria-label={`${SHORT[p.key]}: ${p.hint}`}
                      className={`group flex flex-col items-center gap-1.5 rounded-2xl px-2 pb-2.5 pt-3 transition duration-300 disabled:cursor-not-allowed disabled:opacity-35 ${
                        on ? "-translate-y-1 bg-ink text-signal shadow-[0_16px_30px_-18px_rgba(28,29,36,.9)]" : "bg-white text-ink ring-1 ring-ink/[0.07] hover:-translate-y-1 hover:shadow-[0_16px_30px_-22px_rgba(23,37,143,.6)]"
                      }`}
                    >
                      <span className={`flex h-12 w-12 items-center justify-center rounded-full transition duration-500 ${on ? "rotate-[-8deg] bg-white/95" : "bg-paper group-hover:rotate-[-8deg]"}`}>
                        <ToolArt k={p.key} className="h-9 w-9" />
                      </span>
                      <span className="font-mono text-[0.62rem] uppercase tracking-wider">{SHORT[p.key]}</span>
                    </button>
                  );
                })}
                <button
                  onClick={() => setPowers([])}
                  disabled={!powers.length}
                  title="Clear the planned moves"
                  className="group flex flex-col items-center gap-1.5 rounded-2xl bg-white px-2 pb-2.5 pt-3 text-ink-2 ring-1 ring-ink/[0.07] transition hover:-translate-y-1 disabled:opacity-35"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-paper"><ToolArt k="undo" className="h-9 w-9" /></span>
                  <span className="font-mono text-[0.62rem] uppercase tracking-wider">Undo</span>
                </button>
              </div>
              <p className="mt-3 min-h-5 text-sm text-ink-3">
                {powers.length ? powers.map((k) => TOOL_HINT[k]).join(" · ") : base ? "Pick the moves for this remix" : "Add tools, or develop it as it is"}
              </p>
              {(powers.includes("borrow") || powers.includes("twist")) && (
                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  {powers.includes("borrow") && <input value={domain} onChange={(e) => setDomain(e.target.value)} maxLength={60} placeholder="Borrow from… (optional)" className="flex-1 rounded-full bg-white px-4 py-2 text-sm outline-none ring-1 ring-ink/15 focus:ring-cobalt" />}
                  {powers.includes("twist") && <input value={twist} onChange={(e) => setTwist(e.target.value)} maxLength={240} placeholder="Your twist, in a few words" className="hand flex-1 rounded-full bg-white px-4 py-1 text-xl outline-none ring-1 ring-signal focus:ring-2" />}
                </div>
              )}
              <div className="mt-7">
                <PrimaryCta
                  disabled={!canGo}
                  onClick={() =>
                    onDevelop({
                      conceptIds: picked,
                      baseDevelopmentId: base?.id ?? null,
                      powerUps: effective,
                      twist: twist.trim(),
                      borrowDomain: domain.trim(),
                      ownDirection: base ? "" : ownDir.trim(),
                    })
                  }
                >
                  {effective.length || objects.length > 1 ? "Remix my design" : "Develop this concept"}
                </PrimaryCta>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function Reveal({
  v2,
  dev,
  onEditScale,
  onRestore,
  onUndo,
  onAgain,
  onOther,
  onBuild,
}: {
  v2: V2State;
  dev: Development;
  onEditScale: (devId: string, k: "micro" | "meso" | "macro", v: string) => void;
  onRestore: (devId: string) => void;
  onUndo: () => void;
  onAgain: () => void;
  onOther: () => void;
  onBuild: () => void;
}) {
  const set = v2.conceptSets.find((c) => c.id === dev.inputs.conceptSetId)!;
  const parentId = dev.refinedFrom?.developmentId ?? dev.inputs.baseDevelopmentId;
  const parent = parentId ? v2.developments.find((d) => d.id === parentId) : null;
  const sources: BoardSubject[] = parent
    ? [{ name: parent.name, diagram: parent.diagram, board: parent.board, tags: devTags(v2, parent) }]
    : set.concepts.filter((c) => dev.inputs.conceptIds.includes(c.id));
  const actions: PowerUpKey[] = dev.refinedFrom ? [] : dev.inputs.powerUps;
  const chain = lineage(v2, dev.id);
  const scale = effectiveScale(dev);
  const tags = devTags(v2, dev);
  const after: BoardSubject = { name: dev.name, diagram: dev.diagram, board: dev.board, tags };
  const before = sources[0] ? boardOf(sources[0]) : null;
  const diff = boardDiff(before, boardOf(after));
  const principleChanged = !!sources[0] && JSON.stringify(sources[0].diagram) !== JSON.stringify(dev.diagram);
  const newIngredients = new Set(tags.filter((t) => sources.length > 0 && !sources.some((s) => s.tags.includes(t))));
  const b = boardOf(after);
  const hero = set.ingredients.find((i) => tags[0] && i.name.toLowerCase() === tags[0].toLowerCase());
  const dom = hero && hero.origin !== "human" ? DOMAIN[DOMAIN_OF[hero.icon] ?? "mechanism"] : DOMAIN.city;
  const single = !parent && sources.length === 1 ? (sources[0] as ConceptOption) : null;
  const sourceIds = parent ? [parent.id] : (sources as ConceptOption[]).map((c) => c.id);
  const sk = useSk();
  const look = dev.transformation?.visibleDifferences ?? [];

  return (
    <div className="mt-10">
      {/* evolution timeline */}
      <nav aria-label="Design evolution" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="eyebrow mr-1 text-ink-3">Evolution</span>
        {chain.map((d, i) => {
          const parentOf = v2.developments.find((x) => x.id === (d.refinedFrom?.developmentId ?? d.inputs.baseDevelopmentId));
          const step = d.refinedFrom ? "Refine" : d.inputs.powerUps.map((p) => SHORT[p]).join(" + ") || "Develop";
          return (
            <span key={d.id} className="flex items-center gap-2">
              {i === 0 && !parentOf && <span className="text-ink-3">{set.concepts.filter((c) => d.inputs.conceptIds.includes(c.id)).map((c) => c.name).join(" + ") || "Your direction"} →</span>}
              <span className="rounded-full bg-cobalt-50 px-2 py-0.5 font-mono text-[0.68rem] uppercase text-cobalt">{step}</span>
              <span aria-hidden>→</span>
              <button onClick={() => d.id !== dev.id && onRestore(d.id)} aria-current={d.id === dev.id ? "true" : undefined} className={`rounded-full px-3 py-1 transition ${d.id === dev.id ? "bg-ink text-paper" : "bg-white ring-1 ring-ink/15 hover:ring-cobalt"}`}>
                {d.name}
              </button>
            </span>
          );
        })}
      </nav>

      {/* original → creative action → new concept */}
      <section className="mt-8 grid items-center gap-6 lg:grid-cols-[0.8fr_auto_1.35fr]" aria-label="Transformation">
        <div>
          <div className={`grid gap-3 ${sources.length > 1 ? "grid-cols-2" : ""}`}>
            {sources.length ? (
              sources.map((s, i) => (
                <div key={s.name} className="rounded-[18px] bg-white p-2 ring-1 ring-ink/5">
                  <SketchFrame record={sk.rec(sourceIds[i])} pending={sk.pending(sourceIds[i])} dim alt={`Before: ${s.name}`} className="aspect-square" fallback={<Moodboard subject={s} ingredients={set.ingredients} compact />} />
                </div>
              ))
            ) : (
              <div className="hand flex aspect-[3/2] items-center justify-center rounded-[18px] bg-signal-50 p-6 text-center text-2xl">“{dev.inputs.ownDirection || "Your direction"}”</div>
            )}
          </div>
          <p className="mt-2 font-mono text-[0.66rem] uppercase tracking-wider text-ink-3">Before · {sources.map((s) => s.name).join(" + ") || "Your direction"}</p>
        </div>
        <div className="flex flex-row items-center justify-center gap-2 lg:flex-col">
          {actions.length ? (
            actions.map((k) => (
              <span key={k} className="flex animate-pop items-center gap-2 rounded-full bg-ink py-1 pl-1 pr-3 text-signal shadow-lg">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white"><ToolArt k={k} className="h-6 w-6" /></span>
                <span className="font-mono text-[0.66rem] uppercase tracking-wider">{SHORT[k]}</span>
              </span>
            ))
          ) : (
            <span className="rounded-full bg-cobalt-50 px-3 py-1.5 font-mono text-[0.66rem] uppercase text-cobalt">{dev.refinedFrom ? "Refined" : "Developed"}</span>
          )}
          <svg viewBox="0 0 60 24" className="h-6 w-14" aria-hidden><path d="M2 12 C 20 2, 40 22, 56 12" fill="none" stroke="#e2402a" strokeWidth="2.2" strokeLinecap="round" /><path d="M48 6l8 6-8 6" fill="none" stroke="#e2402a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <div>
          <div className="max-w-[520px] rounded-[24px] bg-white p-3 shadow-[0_30px_60px_-34px_rgba(23,37,143,.7)] ring-1 ring-ink/5">
            <SketchFrame
              record={sk.rec(dev.id)}
              pending={sk.pending(dev.id)}
              alt={`After: ${dev.name}`}
              className="aspect-square animate-pop"
              onRetry={sk.live ? () => sk.retry("dev", dev.id, [dev.id]) : undefined}
              fallback={
            <Moodboard
              subject={after}
              ingredients={set.ingredients}
              variant={tags.length >= 2 ? "diptych" : single ? VARIANT[single.logic] : "editorial"}
              highlight={{ ...diff, principle: principleChanged, ingredients: newIngredients }}
              borrowed={dev.inputs.powerUps.includes("borrow") ? dev.inputs.borrowDomain || undefined : undefined}
              twist={dev.inputs.powerUps.includes("twist") ? dev.inputs.twist || undefined : undefined}
            />
              }
            />
          </div>
          <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3.2rem)] font-extrabold uppercase leading-none tracking-tight">{dev.name}</h2>
          {dev.principle && <span className="mt-2 inline-block rounded-full bg-cobalt-50 px-2.5 py-0.5 text-[0.8rem] font-semibold text-cobalt">{dev.principle}</span>}
          <p className="mt-1.5 text-ink-2">{dev.proposition}</p>
          {look.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="What to look for in the new sketch">
              <span className="eyebrow mr-1 text-route">Look for</span>
              {look.map((l) => <span key={l} className="rounded-full bg-signal-50 px-2.5 py-0.5 text-[0.8rem] ring-1 ring-signal">{l}</span>)}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto mt-10 grid max-w-5xl gap-6 md:grid-cols-2">
        <p className="rounded-2xl bg-white px-6 py-5 ring-1 ring-ink/5"><span className="eyebrow block text-ink-3">What changed</span><span className="editorial mt-1 block text-xl leading-snug">{dev.change}</span></p>
        <p className="rounded-2xl bg-ink px-6 py-5 text-paper"><span className="eyebrow block text-signal">Why it matters</span><span className="mt-1 block font-display text-xl font-bold uppercase leading-tight">{dev.emergentValue}</span></p>
      </div>

      {/* whole-building scale-up: one principle, three scales */}
      <section className="mt-16" aria-label="Whole-building scale-up">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <h3 className="font-display text-3xl font-bold uppercase tracking-tight">One idea, three scales</h3>
          <span className="text-sm text-ink-3">The same principle shapes every level</span>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <ScaleItem
            label={sk.scale.micro}
            sub="Micro · individual experience"
            text={scale.micro}
            edited={!!dev.scaleEdits.micro}
            onEdit={(v) => onEditScale(dev.id, "micro", v)}
            art={
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl" style={{ background: dom.tint }}>
                <ExperienceArt k={b.experience} colour={dom.accent} className="absolute inset-[6%] h-[88%] w-[70%]" />
                <div className="absolute bottom-3 right-3 h-[42%] w-[30%] overflow-hidden rounded-lg shadow-md ring-2 ring-white"><MaterialSwatch k={b.materials[0]} className="h-full w-full" /></div>
              </div>
            }
          />
          <ScaleItem
            label={sk.scale.meso}
            sub="Meso · shared spaces and relationships"
            text={scale.meso}
            edited={!!dev.scaleEdits.meso}
            onEdit={(v) => onEditScale(dev.id, "meso", v)}
            art={
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-ink/5" style={{ background: `linear-gradient(160deg, #ffffff, ${dom.tint})` }}>
                {/* a magnified detail of the principle: where neighbours meet */}
                <div className="absolute left-[10%] top-1/2 aspect-square h-[82%] -translate-y-1/2 overflow-hidden rounded-full bg-[#fbfaf6] shadow-[0_14px_30px_-18px_rgba(28,29,36,.6)] ring-4 ring-white">
                  <PrincipleArt form={dev.diagram.form} accent={dev.diagram.accent} mods={dev.diagram.mods} colour={dom.accent} className="absolute inset-0 h-full w-full scale-[2.1]" />
                </div>
                <div className="absolute bottom-[10%] right-[7%] aspect-square h-[46%] overflow-hidden rounded-xl shadow-md ring-2 ring-white" style={{ background: b.environment === "night-glow" ? "#141a3a" : "#ffffff" }}>
                  <EnvironmentArt k={b.environment} colour={dom.accent} className="h-full w-full" />
                </div>
                <div className="absolute right-[7%] top-[10%] aspect-square h-[26%] overflow-hidden rounded-lg shadow ring-2 ring-white"><MaterialSwatch k={b.materials[1] ?? b.materials[0]} className="h-full w-full" /></div>
              </div>
            }
          />
          <ScaleItem
            label={sk.scale.macro}
            sub="Macro · whole building and urban context"
            text={scale.macro}
            edited={!!dev.scaleEdits.macro}
            onEdit={(v) => onEditScale(dev.id, "macro", v)}
            art={
              sk.rec(dev.id)?.asset ? (
                <SketchFrame record={sk.rec(dev.id)} pending={false} alt={`${sk.scale.macro}: ${dev.name}`} className="aspect-[4/3] ring-1 ring-ink/5" fit="contain" />
              ) : (
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#fbfaf6] ring-1 ring-ink/5">
                  <PrincipleArt form={dev.diagram.form} accent={dev.diagram.accent} mods={dev.diagram.mods} colour={dom.accent} className="absolute inset-[6%] h-[70%] w-[88%]" />
                  <div aria-hidden className="absolute inset-x-3 bottom-3 flex h-2.5 overflow-hidden rounded-full">
                    {[dom.deep, dom.accent, ...b.materials.map((m) => MATERIAL_BASE[m])].map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
                  </div>
                </div>
              )
            }
          />
        </div>
      </section>

      <div className="mt-14 flex flex-wrap items-center justify-center gap-3">
        <GhostButton icon={<ToolArt k="undo" className="h-5 w-5" />} onClick={onUndo}>Undo</GhostButton>
        <GhostButton icon={<ToolArt k="wild" className="h-5 w-5" />} onClick={onAgain}>Remix again</GhostButton>
        <PrimaryCta onClick={onBuild}>Continue to Build</PrimaryCta>
      </div>
      <div className="mt-4 text-center">
        <button onClick={onOther} className="font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-cobalt">Other directions</button>
      </div>

      <div className="mx-auto mt-12 max-w-4xl">
        <Disclosure title="Why it works" meta="mechanisms, transformations & scales">
          <ul className="space-y-2 text-sm">
            {dev.mechanismsApplied.map((m, i) => <li key={i}><strong>{m.mechanism}:</strong> <span className="text-ink-2">{m.how}</span></li>)}
            {dev.transformations.map((t, i) => <li key={`t${i}`} className="text-ink-2">• {t}</li>)}
            <li className="pt-2 text-ink-3">Micro (the home) · Meso (shared spaces) · Macro (the building): one creative principle carried through all three.</li>
          </ul>
        </Disclosure>
      </div>
    </div>
  );
}

function ScaleItem({ label, sub, text, art, edited, onEdit }: { label: string; sub: string; text: string; art: React.ReactNode; edited: boolean; onEdit: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  return (
    <article title={sub} className="flex flex-col">
      {art}
      <div className="mt-3 min-w-0">
        <h4 className="font-display text-xl font-bold uppercase leading-none">{label}</h4>
        {editing ? (
          <div className="mt-2">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} rows={2} autoFocus className="hand w-full rounded-lg bg-white p-2 text-xl outline-none ring-1 ring-cobalt" aria-label={`Edit ${label}`} />
            <div className="mt-1 flex gap-3">
              <button onClick={() => { onEdit(draft.trim()); setEditing(false); }} className="font-mono text-[0.68rem] uppercase tracking-wider text-cobalt">Save</button>
              <button onClick={() => setEditing(false)} className="font-mono text-[0.68rem] uppercase tracking-wider text-ink-3">Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <p className={`mt-1.5 leading-snug ${edited ? "hand text-xl" : "text-ink-2"}`}>{text}</p>
            <button onClick={() => { setDraft(text); setEditing(true); }} className="mt-1 font-mono text-[0.66rem] uppercase tracking-wider text-ink-3 hover:text-cobalt">{edited ? "Your edit · adjust" : "Adjust"}</button>
          </>
        )}
      </div>
    </article>
  );
}

/* ================================ 03 · BUILD ================================ */

function Build({
  project,
  v2,
  dev,
  onEvaluate,
  onRefine,
  onRestore,
  onBack,
  onConfirm,
}: {
  project: ClientProject;
  v2: V2State;
  dev: Development;
  onEvaluate: () => void;
  onRefine: (p: Record<string, unknown>) => void;
  onRestore: (devId: string) => void;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const ev = evalFor(v2, dev.id);
  const sk = useSk();
  const [choice, setChoice] = useState<string | null>(null);
  const [own, setOwn] = useState<string | null>(null);
  const chain = useMemo(() => lineage(v2, dev.id), [v2, dev.id]);
  const scale = effectiveScale(dev);
  const live = project.projectMode === "live";

  if (!ev) {
    return (
      <div className="mt-12 text-center">
        <div className="mx-auto max-w-md"><SketchFrame record={sk.rec(dev.id)} pending={sk.pending(dev.id)} alt={dev.name} className="aspect-square" fallback={<Moodboard subject={{ name: dev.name, diagram: dev.diagram, board: dev.board, tags: devTags(v2, dev) }} ingredients={v2.conceptSets.find((c) => c.id === dev.inputs.conceptSetId)?.ingredients ?? []} compact />} /></div>
        <h2 className="font-display text-4xl font-extrabold uppercase">{dev.name}</h2>
        <p className="mt-2 text-ink-2">This version hasn&apos;t been reviewed yet.</p>
        <div className="mt-6"><PrimaryCta onClick={onEvaluate}>Review on the drawing board</PrimaryCta></div>
      </div>
    );
  }
  const chosen = ev.refinements.find((r) => r.id === choice);

  return (
    <div className="mt-10">
      <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr]">
        {/* the drawing board */}
        <section className="drafting rounded-[32px] p-6 ring-1 ring-ink/10 sm:p-10" aria-label="Drawing board">
          <SketchFrame
            record={sk.rec(dev.id)}
            pending={sk.pending(dev.id)}
            alt={dev.name}
            className="aspect-[4/3]"
            fit="contain"
            onRetry={sk.live ? () => sk.retry("dev", dev.id, [dev.id]) : undefined}
            fallback={<Moodboard subject={{ name: dev.name, diagram: dev.diagram, board: dev.board, tags: devTags(v2, dev) }} ingredients={v2.conceptSets.find((c) => c.id === dev.inputs.conceptSetId)?.ingredients ?? []} />}
          />
          {sk.live && dev.refinedFrom && sk.rec(dev.id)?.source === "inherited" && (
            <button onClick={() => sk.retry("dev", dev.id, [dev.id])} className="mt-2 font-mono text-[0.66rem] uppercase tracking-wider text-ink-3 hover:text-cobalt">
              ↻ Redraw the sketch for this refinement (1 image)
            </button>
          )}
          <h2 className="mt-4 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-extrabold uppercase leading-none tracking-tight">{dev.name}</h2>
          <p className="editorial mt-2 text-xl text-ink-2">{dev.proposition}</p>
          {dev.refinedFrom && <p className="mt-3 animate-rise text-sm text-cobalt"><span className="eyebrow mr-2">What changed</span>{dev.change}</p>}
          <DnaStrip items={designDna(v2)} className="mt-5" />
          {chain.length > 1 && (
            <div className="mt-5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="eyebrow mr-1 text-ink-3">Versions</span>
              {chain.map((d, i) => (
                <button key={d.id} onClick={() => d.id !== dev.id && onRestore(d.id)} title={d.change} className={`rounded-full px-2.5 py-1 ${d.id === dev.id ? "bg-ink text-paper" : "bg-white ring-1 ring-ink/15 hover:ring-cobalt"}`}>
                  {i + 1}. {d.refinedFrom ? "Refined" : d.name}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* one last challenge + approval */}
        <section className="flex flex-col" aria-label="One last challenge">
          <span className="eyebrow text-route">One last challenge</span>
          <p className="editorial mt-3 text-[1.7rem] leading-snug">“{ev.challenge}”</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {ev.refinements.map((r) => (
              <button
                key={r.id}
                onClick={() => {
                  setChoice(choice === r.id ? null : r.id);
                  setOwn(null);
                }}
                aria-pressed={choice === r.id}
                aria-label={`${r.title}: ${r.description}`}
                title={r.description}
                className={`rounded-full px-4 py-2 text-sm transition ${choice === r.id ? "bg-cobalt text-white" : "bg-white ring-1 ring-ink/15 hover:ring-cobalt"}`}
              >
                {r.title}
              </button>
            ))}
            <button onClick={() => { setOwn(own === null ? "" : null); setChoice(null); }} className={`rounded-full px-4 py-2 text-sm transition ${own !== null ? "bg-signal" : "ring-1 ring-dashed ring-ink/30 hover:bg-white"}`}>
              + My own solution
            </button>
          </div>
          {chosen && <p className="mt-3 animate-rise text-sm text-ink-2">{chosen.description}</p>}
          {own !== null && <input autoFocus value={own} onChange={(e) => setOwn(e.target.value)} maxLength={300} placeholder="How would you solve it?" className="hand mt-3 animate-rise border-b-2 border-signal bg-transparent py-1 text-2xl outline-none" />}
          {(chosen || (own && own.trim())) && (
            <div className="mt-4 animate-rise">
              <GhostButton onClick={() => onRefine({ refinementId: choice, ownSolution: (own ?? "").trim() })} icon={<PowerIcon k="break" className="h-4 w-4" />}>
                Apply refinement
              </GhostButton>
            </div>
          )}

          <div className="mt-auto border-t border-ink/10 pt-8">
            <p className="text-sm text-ink-2">Happy with it? Approving this version draws the concept sheet.</p>
            <PrimaryCta onClick={onConfirm} className="mt-4 w-full justify-center sm:w-auto">Bring it to life</PrimaryCta>
            {live && <p className="mt-2 text-xs text-ink-3">Generates 1 image (uses API credit). Other views only on request.</p>}
            <button onClick={onBack} className="mt-4 font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-cobalt">← Back to Remix</button>
          </div>
        </section>
      </div>

      <div className="mt-14 max-w-5xl">
        <Disclosure title="Design assessment" meta="indicative · preliminary">
          <div className="grid gap-10 md:grid-cols-[1fr_320px]">
            <div className="space-y-5 text-sm">
              <p><span className="eyebrow block text-cobalt">Strongest creative feature</span>{ev.strongestFeature}</p>
              <div>
                <span className="eyebrow block text-ink-3">Whole-building scale-up</span>
                <ul className="mt-1 space-y-1 text-ink-2">
                  <li><strong>Home:</strong> {scale.micro}</li>
                  <li><strong>Spaces:</strong> {scale.meso}</li>
                  <li><strong>Building:</strong> {scale.macro}</li>
                </ul>
              </div>
              <div>
                <span className="eyebrow block text-ink-3">Novelty {ev.novelty.score}/5 · {ev.novelty.retrieval === "web_search" ? "checked with web search" : ev.novelty.retrieval === "demo" ? "demo — not verified" : "not verified"}</span>
                <p className="mt-1 text-ink-2">{ev.novelty.reasoning}</p>
                <ul className="mt-2 space-y-1.5">
                  {ev.novelty.precedents.map((p, i) => (
                    <li key={i}>
                      <strong>{p.name}</strong>{p.location && `, ${p.location}`} <span className="text-ink-3">({p.status})</span> — <span className="text-ink-2">{p.difference}</span>
                      {p.sourceUrl && <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-1 text-cobalt underline">source ↗</a>}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-ink-2"><strong>Fit with practice:</strong> {ev.novelty.fit.explanation} <span className="text-ink-3">Gaps: {ev.novelty.fit.capabilityGaps}.</span></p>
              <p className="text-ink-2"><strong>Open questions:</strong> {ev.novelty.technicalQuestions.join(" · ")}</p>
              <p className="text-xs text-ink-3">AI assessment for early-stage ideation only. No engineering, regulatory or environmental validation is implied.</p>
            </div>
            <Scorecard scores={ev.scores} />
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

/* --------------------------------- misc --------------------------------- */

function Working({ label }: { label: string }) {
  return (
    <div className="mt-12 flex flex-col items-center" role="status" aria-live="polite">
      <div className="relative h-40 w-40">
        <div className="absolute inset-0 animate-[orbit_6s_linear_infinite] rounded-full border-2 border-dashed border-cobalt/30" />
        <div className="absolute inset-6 animate-[orbit_4s_linear_infinite_reverse] rounded-full border border-signal" />
        <BotMascot className="absolute inset-0 m-auto h-20 w-16 animate-[bob_1s_ease-in-out_infinite]" mood="thinking" />
      </div>
      <p className="mt-4 font-mono text-xs uppercase tracking-[0.16em] text-cobalt">{label}…</p>
    </div>
  );
}

function Centered({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-xl p-12 text-center">
      <BotMascot className="mx-auto h-24 w-20" />
      <h1 className="display mt-4 text-4xl">{title}</h1>
      <p className="mt-2 text-ink-2">{body}</p>
      <div className="mt-6 flex justify-center gap-3">
        <ButtonLink href="/setup">+ Start New Build</ButtonLink>
        <Link href="/" className="eyebrow self-center text-ink-2 hover:text-cobalt">My Studio</Link>
      </div>
    </div>
  );
}

function LegacyNotice({ project }: { project: ClientProject }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <AppShell projectId={project.id}>
      <div className="mx-auto max-w-2xl p-10 text-center">
        <BotMascot className="mx-auto h-24 w-20" />
        <h1 className="display mt-4 text-4xl">Made with the classic studio</h1>
        <p className="mt-2 text-ink-2">
          “{project.name ?? "This build"}” was created with the original six-stage studio. Its gallery is unchanged. To play Spark → Remix → Build, start a new build from the same brief and site images.
        </p>
        {err && <ErrorNote message={err} className="mt-4" />}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const { project: p } = await api.restartProject(project.id, project.revision);
                router.push(`/studio?id=${p.id}`);
              } catch (e) {
                setErr(e instanceof ApiError ? e.message : "Could not start a new build.");
                setBusy(false);
              }
            }}
          >
            New build from this brief →
          </Button>
          <ButtonLink href={`/concept?id=${project.id}`} variant="secondary">Open its gallery</ButtonLink>
        </div>
      </div>
    </AppShell>
  );
}
