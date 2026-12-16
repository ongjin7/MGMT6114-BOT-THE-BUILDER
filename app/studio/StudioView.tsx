"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { Button, ButtonLink, ErrorNote } from "@/components/ui";
import { Icon } from "@/components/v2/Icon";
import type { BoardSubject } from "@/components/v3/Moodboard";
import { createPortal } from "react-dom";
import { ConceptPoster, ContactSheet, SketchFrame } from "@/components/v3/SketchFrame";
import { GenerationStage, type StageStep } from "@/components/v3/GenerationStage";
import { ToolArt } from "@/components/v3/BoardArt";
import { DOMAIN, DOMAIN_OF, Illustration } from "@/components/v3/Illustration";
import { BackButton, Bot, DesignScorecard, Disclosure, DnaStrip, GhostButton, PowerIcon, PrimaryCta, SCORE_DIMS, SectionHead, SlimProgress, Token } from "@/components/v3/kit";
import { api, ApiError, newest, type DemoJourney } from "@/lib/client/api";
import type { ClientProject } from "@/lib/project-types";
import { botLine, type BotMoment } from "@/lib/v2/bot-lines";
import { scaleNames } from "@/lib/v2/scale-names";
import { activeDev, activeSet, designDna, effectiveScale, evalFor, lineage } from "@/lib/v2/logic";
import { POWER_UPS, type ConceptOption, type Development, type Evaluation2, type Ingredient, type PowerUpKey, type RoundKey, type SketchRecord, type V2State } from "@/lib/v2/types";
import { drawWildcard } from "@/lib/v2/wildcards";

type Pending = { label: string; moment: BotMoment; body: Record<string, unknown>; confirmed?: boolean } | null;

/** Sketch state for the whole studio: records come from the server, pending is local + server lock. */
type SketchCtx = {
  rec: (id: string) => SketchRecord | undefined;
  pending: (id: string) => boolean;
  retry: (target: "set" | "concept" | "dev", sid: string, ids: string[], redraw?: boolean) => void;
  live: boolean;
  scale: { micro: string; meso: string; macro: string };
};
const SkContext = createContext<SketchCtx | null>(null);

/** Demo journeys: the captured path, so visitors always know the next click. */
type GuidePath = DemoJourney["path"];
const GuideContext = createContext<GuidePath | null>(null);
/** Every published demo journey's path (Demo builds only): which designs have saved gallery images. */
const DemoPathsContext = createContext<GuidePath[]>([]);
const sameName = (a?: string | null, b?: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const POWER_LABEL = Object.fromEntries(POWER_UPS.map((p) => [p.key, p.label])) as Record<string, string>;

function JourneyStep({ step, children, action, onAction }: { step: number; children: React.ReactNode; action?: string; onAction?: () => void }) {
  return (
    <div role="note" className="mb-6 flex flex-col gap-3 rounded-2xl bg-cobalt-50 px-4 py-3.5 ring-1 ring-cobalt/20 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
      <span className="flex shrink-0 items-center gap-2 font-mono text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-cobalt">
        <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-[0.72rem] text-white">{step}</span>
        Demo journey · step {step} of 4
      </span>
      <p className="min-w-0 flex-1 text-[0.98rem] leading-snug text-ink">{children}</p>
      {action && onAction && (
        <button type="button" onClick={onAction} className="min-h-11 shrink-0 rounded-full bg-ink px-5 py-2.5 text-[0.95rem] font-semibold text-paper transition hover:bg-cobalt">
          {action} →
        </button>
      )}
    </div>
  );
}
const useSk = () => useContext(SkContext)!;

const SHORT: Record<PowerUpKey, string> = { fuse: "Fuse it", borrow: "Borrow it", wild: "Go wild", break: "Break it", twist: "My twist" };

/** One instance per project (see ConceptViewForProject): no state carries over between builds. */
export function StudioViewForProject() {
  const id = useSearchParams().get("id");
  return <StudioView key={id ?? "none"} />;
}

export function StudioView() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const [project, setProject] = useState<ClientProject | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  useEffect(() => () => setPending(null), []);
  const [error, setError] = useState<{ message: string; retry?: Pending; ref?: string } | null>(null);
  const liveRef = useRef(false);
  const [view, setView] = useState<RoundKey | null>(null);
  const [guide, setGuide] = useState<GuidePath | null>(null);
  const [demoPaths, setDemoPaths] = useState<GuidePath[]>([]);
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

  useEffect(() => {
    liveRef.current = project?.projectMode === "live";
  }, [project?.projectMode]);
  // The server is still finishing a request this page stopped waiting for (time-out, refresh, second tab):
  // check back until it settles, instead of leaving the screen idle or stuck.
  // Connection back after a drop: catch up with whatever the server finished meanwhile.
  useEffect(() => {
    const back = () => void load();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [load]);
  const serverBusy = !!project?.data.pendingRequest && !pending;
  useEffect(() => {
    if (!serverBusy) return;
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [serverBusy, load]);
  const act = useCallback(
    async (label: string, m: BotMoment, body: Record<string, unknown>, after?: (p: ClientProject, cached: boolean) => void) => {
      setPending({ label, moment: m, body });
      setError(null);
      say(m);
      try {
        const r = await api.studio(body, liveRef.current);
        setProject(r.project);
        setView(null);
        after?.(r.project, !!r.cached);
      } catch (e) {
        const p = await load(); // the server may have advanced the revision (request lock)
        const sent = typeof body.revision === "number" ? body.revision : null;
        if (p && p.data.pendingRequest) return; // still running on the server: the "still working" stage takes over and polls
        if (p && sent !== null && p.revision > sent && !(e instanceof ApiError && e.status === 409)) {
          // The server finished; only the reply was lost. Use the saved result — never pay for it twice.
          setView(null);
          after?.(p, false);
          return;
        }
        say("error");
        setError({
          message: e instanceof ApiError ? e.message : "Something went wrong.",
          retry: e instanceof ApiError && e.status === 409 ? undefined : { label, moment: m, body },
          ref: e instanceof ApiError ? e.ref : undefined,
        });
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
        if (redraw) setError({ message: e instanceof ApiError ? e.message : "The sketch could not be drawn.", ref: e instanceof ApiError ? e.ref : undefined });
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
  const journeySlot = pv2?.demoJourney;
  const demoBuild = !!project && project.projectMode !== "live";
  useEffect(() => {
    if (!journeySlot && !demoBuild) return;
    api
      .demoJourneys()
      .then((r) => {
        const all = r.all ?? r.journeys;
        setDemoPaths(all.map((j) => j.path));
        if (journeySlot) setGuide(all.find((j) => j.slot === journeySlot)?.path ?? null);
      })
      .catch(() => {});
  }, [journeySlot, demoBuild]);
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
  const serverSketching =
    !!pv2?.sketchPending && Object.keys(pv2.sketchPending).some((sid) => !sketchPend[sid] && !pv2.sketches?.[sid]);
  useEffect(() => {
    if (!serverSketching) return;
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [serverSketching, load]);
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
  // Completion from the saved workflow: blended → SPARK; taken into the BUILD review → REMIX; confirmed → BUILD.
  const completed = { spark: !!v2?.conceptSets.length, remix: !!v2?.evaluations.length, build: !!project?.data.concept };
  const base = project ? { projectId: project.id, revision: project.revision } : {};
  const busy = !!pending;
  const line = pending ? botLine(pending.moment, moment.seed) : (moment.text ?? botLine(moment.m, moment.seed));

  // The generation stage: real milestones only — the text request, then the sketch it needs.
  const activeSetNow = v2 ? activeSet(v2) : null;
  const drawing = (sid: string) => (!!sketchPend[sid] || !!v2?.sketchPending?.[sid]) && !v2?.sketches?.[sid];
  const sketchingSet = !busy && round === "remix" && !!activeSetNow && activeSetNow.concepts.some((c) => drawing(c.id));
  const sketchingDev = !busy && round === "remix" && !!dev && drawing(dev.id);
  const live = project?.projectMode === "live";
  // Expected durations: after these an honest "still working" note appears (never a fake failure).
  const exp = (liveMs: number) => (live ? liveMs : 12_000);
  type Stage = { title: string; steps: StageStep[]; note?: string; annotation: string; expectMs: number; slowText?: string; slowActions?: React.ReactNode };
  const stage: Stage | null = (() => {
    const steps = (labels: (string | [string, string[]])[], active: number) =>
      labels.map((l, i) => {
        const [label, variants] = typeof l === "string" ? [l, undefined] : l;
        return { label, variants: i === active ? variants : undefined, state: (i < active ? "done" : i === active ? "active" : "pending") as StageStep["state"] };
      });
    const note = live ? undefined : "Demo Mode — pre-made content, no AI calls.";
    const SPARK = { annotation: "Let's explore!", title: "Finding unexpected inspiration." };
    const REMIX = { annotation: "What if...?", title: "Exploring new possibilities." };
    const BUILD = { annotation: "Let's build!" };
    const concepts: [string, string[]] = ["Combining your selected ideas", ["Exploring unexpected directions", "Writing three different concepts"]];
    const develop: [string, string[]] = ["Developing your architectural transformation", ["Combining creative directions", "Exploring your selected concepts"]];
    if (sketchingSet) return { ...REMIX, steps: steps([concepts[0], ["Sketching each concept", ["Drawing three architectural sketches"]]], 1), note, expectMs: exp(150_000) };
    if (sketchingDev) return { ...REMIX, steps: steps([develop[0], ["Drawing the new version", ["Sketching your transformed design"]]], 1), note, expectMs: exp(150_000) };
    if (!pending) {
      if (!serverBusy) return null;
      // A request this page stopped waiting for (refresh, time-out, another tab) is still running on the server.
      const r = v2?.round ?? "spark";
      return {
        ...(r === "spark" ? SPARK : r === "remix" ? REMIX : { ...BUILD, title: "Developing your design." }),
        steps: steps([["Finishing your last step", ["BOT is still working on the server"]]], 0),
        note: "This page checks back by itself and updates when it's done. Your earlier work is saved.",
        expectMs: exp(120_000),
        slowText: "Taking longer than expected. BOT is still working on the server — if it can't finish, the step unlocks within a few minutes so you can try again. Your earlier work is saved.",
      };
    }
    const m = pending.moment;
    if (m === "sparkLoading") return { ...SPARK, steps: steps([["Exploring your architectural brief", ["Discovering unexpected connections", "Preparing your creative ingredients"]]], 0), note, expectMs: exp(60_000) };
    if (m === "conceptsLoading") return { ...REMIX, steps: steps([concepts, "Sketching each concept"], 0), note, expectMs: exp(90_000) };
    if (m === "developLoading") return { ...REMIX, steps: steps([develop, "Drawing the new version"], 0), note, expectMs: exp(100_000) };
    if (m === "evaluateLoading") return { ...BUILD, title: "Reviewing your design.", steps: steps([["Assessing your concept", ["Checking it against your brief", "Comparing it with built precedents"]]], 0), note, expectMs: exp(120_000) };
    if (m === "refineLoading") return { ...BUILD, title: "Refining your design.", steps: steps([["Applying your refinement", ["Updating your design review"]]], 0), note, expectMs: exp(100_000) };
    if (m === "confirm")
      return {
        ...BUILD,
        title: "Bringing your idea to life.",
        // Same milestones the gallery continues with: the confirmation, then the drawing, then the presentation.
        steps: steps(live ? ["Preparing your final concept", "Developing your architecture", "Preparing your architectural presentation"] : ["Preparing your final concept", "Retrieving your saved drawings", "Opening your design"], pending.confirmed ? 1 : 0),
        note,
        expectMs: pending.confirmed ? 10_000 : 20_000,
        slowText: pending.confirmed ? "Your concept is confirmed and saved. Opening the gallery is taking a moment longer than usual." : undefined,
        slowActions: pending.confirmed && project ? <ButtonLink href={`/concept?id=${project.id}&reveal=1`}>Open the gallery →</ButtonLink> : undefined,
      };
    return { ...BUILD, title: `${pending.label}.`, steps: steps([pending.label], 0), note, expectMs: exp(90_000) };
  })();
  const blocking = busy || !!stage;

  const evaluate = () => act("Reviewing the design", "evaluateLoading", { ...base, action: "evaluate" }, (p) => setMoment((x) => ({ m: "evaluated", seed: x.seed + 1, text: p.data.v2 && evalFor(p.data.v2, p.data.v2.activeDevelopmentId)?.botLine })));

  return (
    <AppShell projectId={id} wide onNavigate={guardNav} buildMode={project?.projectMode}>
      <SkContext.Provider value={sk}>
      <GuideContext.Provider value={guide}>
      <DemoPathsContext.Provider value={demoPaths}>
      <div className="min-h-[calc(100vh-4rem)] bg-paper">
        <div className="page-wrap pb-28 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <SlimProgress round={round} reachable={reachable} completed={completed} onGo={(r) => setView(r)} />
            {v2 && round !== "build" && !stage && <DnaStrip items={designDna(v2)} className="hidden max-w-[56%] lg:block" />}
          </div>

          {!stage && (
            <div className="mt-6">
              <Bot line={line} busy={busy} />
            </div>
          )}

          {error && (
            <ErrorNote
              className="mt-6 rounded-xl"
              message={`${error.message}${error.ref ? ` (reference ${error.ref})` : ""}`}
              onRetry={error.retry ? () => act(error.retry!.label, error.retry!.moment, { ...error.retry!.body, revision: project?.revision }) : load}
            />
          )}
          {stage && (
            <GenerationStage
              title={stage.title}
              steps={stage.steps}
              note={stage.note}
              annotation={stage.annotation}
              expectMs={stage.expectMs}
              slowText={stage.slowText}
              slowActions={stage.slowActions}
            />
          )}

          {project && v2 && !blocking && round === "spark" && (
            <Spark
              project={project}
              v2={v2}
              onSay={say}
              onCreate={(ingredients) => act("Mixing your ingredients", "conceptsLoading", { ...base, action: "concepts", ingredients }, (_p, c) => say(c ? "restore" : "remixReady"))}
            />
          )}
          {project && v2 && !blocking && round === "remix" && (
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
          {project && v2 && !blocking && round === "build" && dev && (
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
                  // A background sketch can bump the revision at any moment: confirm against the latest one,
                  // and once more if it changed in between. Nothing is lost or repeated (no AI call).
                  const attempt = async () => api.confirm(project.id, (await api.getProject(project.id)).project.revision, dev.id);
                  const { project: p } = await attempt().catch((e) => (e instanceof ApiError && e.status === 409 && e.code !== "busy" ? attempt() : Promise.reject(e)));
                  // Confirmed and saved: step 1 is done; the gallery continues with the drawing.
                  setPending((x) => (x ? { ...x, confirmed: true } : x));
                  router.push(`/concept?id=${p.id}&reveal=1`);
                } catch (e) {
                  await load();
                  setError({ message: e instanceof ApiError ? e.message : "Could not confirm." });
                  setPending(null);
                }
              }}
            />
          )}
          {project && v2 && !blocking && !v2.spark && !project.data.pendingRequest && (
            <div className="mt-8"><PrimaryCta onClick={() => act("Gathering inspirations", "sparkLoading", { ...base, action: "spark" })}>Start with BOT</PrimaryCta></div>
          )}

        </div>
      </div>
      </DemoPathsContext.Provider>
      </GuideContext.Provider>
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
  const [board, setBoard] = useDraft<{ extras: Ingredient[]; picked: string[]; shuffled: boolean; page?: number; history: string[][] }>(`bot-board3-${project.id}`, () => ({
    extras: (set?.ingredients ?? []).filter((i) => i.origin !== "ai"),
    picked: (set?.ingredients ?? []).map((i) => i.id),
    shuffled: false,
    page: 0,
    history: [],
  }));
  const guide = useContext(GuideContext);
  const blendPreview = useBlendPreview(project, spark ? board.picked.map((pid) => [...spark.inspirations, ...spark.alternates, ...(spark.wildcards ?? []), ...board.extras].find((x) => x.id === pid)).filter((x): x is Ingredient => !!x) : []);
  if (!spark) return null;
  // Shuffle steps through decks of six from the same SPARK call (Live: 6 + 12 alternates), no new request.
  const decks = [spark.inspirations, ...Array.from({ length: Math.ceil(spark.alternates.length / 6) }, (_, i) => spark.alternates.slice(i * 6, i * 6 + 6))].filter((d) => d.length);
  const page = (board.page ?? (board.shuffled ? 1 : 0)) % decks.length;
  const deck = decks[page];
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
  // The journey's own ingredients — including the architect's own ideas, which aren't BOT cards: those come
  // back as "My own idea" cards with their original words, so the blend matches the captured run exactly.
  // BOT's Surprise Me wildcards count as BOT's cards, never as the architect's.
  const guideIngs = (guide?.ingredients ?? []).map((n, i): Ingredient => {
    const same = (a: Ingredient) => a.name.toLowerCase() === n.toLowerCase();
    const card = guide?.ingredientCards?.find(same);
    return (
      [...all, ...(spark.wildcards ?? [])].find(same) ??
      (card ? { ...card, id: `guide-${i}-${card.id}` } : { id: `own-guide-${i}`, name: n, principle: "", icon: "spark", distance: "middle", origin: "human" })
    );
  });
  const guideReady = guideIngs.length > 0 && guideIngs.length === picked.length && guideIngs.every((g) => board.picked.includes(g.id));

  return (
    <>
    {guideIngs.length > 0 && (
      <div className="mt-8">
        {guideReady ? (
          <JourneyStep step={1} action="Blend my ideas" onAction={() => onCreate(picked)}>
            The journey&apos;s ingredients are in the Blender. Blend them to see the three concepts BOT proposed.
          </JourneyStep>
        ) : (
          <JourneyStep
            step={1}
            action="Use these ingredients"
            onAction={() => {
              const own = guideIngs.filter((g) => !all.some((a) => a.id === g.id));
              setBoard((b) => ({ ...b, extras: [...b.extras, ...own], picked: guideIngs.map((g) => g.id), history: [...b.history, b.picked] }));
              onSay("blendMany");
            }}
          >
            This run blended <strong className="font-semibold">{guideIngs.map((g) => g.name).join(" + ")}</strong>. Use them to follow the journey — or explore other ingredients freely.
          </JourneyStep>
        )}
      </div>
    )}
    <div className={`${guideIngs.length ? "mt-2" : "mt-10"} grid gap-10 lg:grid-cols-[minmax(0,1fr)_460px]`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <h2 className="font-display text-3xl font-bold uppercase tracking-tight">The ingredients</h2>
          <span className="text-sm text-ink-3">Tap or drag into the Blender</span>
          <span className="ml-auto flex gap-2">
            <GhostButton icon={<Icon name="loom" className="h-4 w-4" />} onClick={() => { setBoard((b) => ({ ...b, page: (page + 1) % decks.length })); onSay("shuffle"); }}>Shuffle</GhostButton>
            <GhostButton icon={<PowerIcon k="undo" className="h-4 w-4" />} disabled={!board.history.length} onClick={() => setBoard((b) => ({ ...b, picked: b.history.at(-1) ?? b.picked, history: b.history.slice(0, -1) }))}>Undo</GhostButton>
          </span>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {visible.map((ing, i) => (
            <Token key={ing.id} ing={ing} index={i} selected={board.picked.includes(ing.id)} onToggle={() => toggle(ing)} />
          ))}
          <WildcardTile
            onDraw={() => {
              // Live: this brief's contextual wildcards, then its unseen far-distance alternates; the curated library only when both run out.
              const used = new Set([...deck, ...board.extras].map((a) => a.name.toLowerCase()));
              const fresh = [...(spark.wildcards ?? []), ...(spark.mock ? [] : spark.alternates.filter((x) => x.distance === "far"))].filter((x) => !used.has(x.name.toLowerCase()));
              // Live: only BOT's brief-specific surprises, recycled once all are on the table — never the curated list.
              const recycled = spark.mock ? [] : (spark.wildcards ?? []).filter((x) => !board.picked.some((pid) => all.find((a) => a.id === pid)?.name.toLowerCase() === x.name.toLowerCase()));
              const pool = fresh.length ? fresh : recycled;
              const w = pool.length ? { ...pool[Math.floor(Math.random() * pool.length)], id: `wild-${Date.now().toString(36)}` } : spark.mock ? drawWildcard(all.map((a) => a.name)) : null;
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
          preview={blendPreview}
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
    {/* Phones/tablets: the Blender sits below the ingredients, so keep the mix and its action in reach. */}
    {picked.length > 0 && (
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <p className="min-w-0 flex-1 text-[0.92rem] leading-tight text-ink">
            <strong className="font-semibold">{picked.length} in the Blender</strong>
            <span className="block truncate text-ink-2">{picked.map((p) => p.name).join(" + ")}</span>
          </p>
          <button type="button" onClick={() => onCreate(picked)} className="min-h-12 shrink-0 rounded-full bg-ink px-5 font-mono text-[0.8rem] font-semibold uppercase tracking-[0.12em] text-paper">
            Blend →
          </button>
        </div>
      </div>
    )}
    {picked.length > 0 && <div aria-hidden className="h-20 lg:hidden" />}
    </>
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
      <label htmlFor="own" className="text-sm font-semibold text-ink">My own idea</label>
      <input id="own" autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder="a building that breathes" className="hand mt-2 border-b-2 border-ink/30 bg-transparent py-1 text-2xl outline-none focus:border-ink" />
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={!text.trim()} className="rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-paper disabled:opacity-40">Add</button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink ring-1 ring-ink/25">Cancel</button>
      </div>
    </form>
  );
}

const colourOf = (i: Ingredient) => (i.origin === "human" ? "#f1cf54" : DOMAIN[DOMAIN_OF[i.icon] ?? "mechanism"].accent);

function Blender({ items, onDrop, onRemove, onCreate, preview }: { items: Ingredient[]; onDrop: (id: string) => void; onRemove: (id: string) => void; onCreate: () => void; preview?: { text: string; loading: boolean } | null }) {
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
        <span className="text-sm font-semibold text-ink-2">{items.length ? `${items.length} in the mix` : "Empty"}</span>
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
            <span className="mt-2 font-display text-xl font-semibold uppercase"><span className="hidden lg:inline">Drop ingredients here</span><span className="lg:hidden">Tap ingredients to add them</span></span>
          </div>
        )}
      </div>
      {items.length > 0 && preview && (
        <p aria-live="polite" className={`mx-auto mt-4 max-w-[26rem] text-center text-[0.95rem] leading-snug text-ink-2 transition-opacity ${preview.loading ? "opacity-50" : ""}`}>
          {preview.loading && !preview.text ? "BOT is imagining what this mix could become…" : preview.text}
        </p>
      )}
      <PrimaryCta onClick={onCreate} disabled={!items.length} className="mt-5">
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
const TOOL_ACCENT: Record<PowerUpKey, string> = { fuse: "#6476ea", borrow: "#ec7a5c", wild: "#f1cf54", break: "#9aa1a8", twist: "#e2402a" };
const TOOL_HINT: Record<PowerUpKey, string> = {
  fuse: "Combine two architectural concepts",
  borrow: "Borrow a working principle from another domain",
  wild: "Explore an unexpected architectural direction",
  break: "Challenge an established design assumption",
  twist: "Introduce your own design modification",
};
/** Fuse it combines two designs (Creative Blending); more than two would blur the principles. */
const MAX_ON_BENCH = 2;

function IngredientDots({ tags, ingredients }: { tags: string[]; ingredients: Ingredient[] }) {
  const used = tags.map((t) => ingredients.find((i) => i.name.toLowerCase() === t.toLowerCase())).filter((x): x is Ingredient => !!x);
  if (!used.length) return null;
  return (
    <span className="flex -space-x-2" aria-label={`Inspired by ${used.map((u) => u.name).join(", ")}`}>
      {used.map((u) => (
        <span key={u.id} title={u.name} className="flex h-7 w-7 items-center justify-center rounded-full bg-white ring-2 ring-paper">
          {u.origin === "human" ? <span className="hand text-sm">“”</span> : <Illustration icon={u.icon} className="h-5 w-5" />}
        </span>
      ))}
    </span>
  );
}

const posterIcons = (tags: string[], ingredients: Ingredient[]) =>
  tags
    .map((t) => ingredients.find((i) => i.name.toLowerCase() === t.toLowerCase()))
    .filter((x): x is Ingredient => !!x && x.origin !== "human")
    .map((u) => (
      <span key={u.id} className="flex h-9 w-9 items-center justify-center rounded-full bg-white ring-1 ring-ink/10">
        <Illustration icon={u.icon} className="h-6 w-6" />
      </span>
    ));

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
  const sk = useSk();
  const [picked, setPicked] = useState<string[]>([]);
  const [powers, setPowers] = useState<PowerUpKey[]>([]);
  const [twist, setTwist] = useState("");
  const [domain, setDomain] = useState("");
  const [ownDir, setOwnDir] = useState("");
  const [ownOpen, setOwnOpen] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const [fuseHint, setFuseHint] = useState(false);
  const [limitHint, setLimitHint] = useState(false);
  const sayFor: Record<PowerUpKey, BotMoment> = { fuse: "powerFuse", borrow: "powerBorrow", wild: "powerWild", break: "powerBreak", twist: "powerTwist" };

  type Obj = { key: string; name: string; principle?: string; tags: string[]; sketchId?: string };
  const objects: Obj[] = [
    ...(base ? [{ key: base.id, name: base.name, principle: base.principle, tags: devTags(v2, base), sketchId: base.id }] : []),
    ...set.concepts.filter((c) => picked.includes(c.id)).map((c) => ({ key: c.id, name: c.name, principle: c.principle, tags: c.tags, sketchId: c.id })),
    ...(ownDir.trim() ? [{ key: "own", name: "Your direction", tags: [] }] : []),
  ];
  const canFuse = objects.length >= 2;
  const effective = powers.filter((p) => (p === "fuse" ? canFuse : p === "twist" ? !!twist.trim() : true));
  const selectedAny = objects.length > 0;
  const canKeep = !base && objects.length === 1;
  const canRemix = selectedAny && effective.length > 0 && !(powers.includes("twist") && !twist.trim());
  const onBench = picked.length + (base ? 1 : 0) + (ownDir.trim() ? 1 : 0);
  const togglePick = (id: string) => {
    if (!picked.includes(id) && onBench >= MAX_ON_BENCH) {
      setLimitHint(true);
      return;
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    setFuseHint(false);
    setLimitHint(false);
  };
  const toggleP = (k: PowerUpKey) => {
    if (k === "fuse" && !canFuse && !powers.includes("fuse")) {
      setFuseHint(true);
      return;
    }
    const on = powers.includes(k);
    setPowers((x) => (on ? x.filter((p) => p !== k) : [...x, k]));
    if (!on) onSay(sayFor[k]);
  };
  const first = objects[0]?.name ?? "your design";
  const action: Record<PowerUpKey, string> = {
    fuse: `Combine ${objects.map((o) => `“${o.name}”`).join(" and ")} into one design.`,
    borrow: `Bring in a working principle from ${domain.trim() || "a new inspiration"}.`,
    wild: `Push “${first}” somewhere far more unconventional.`,
    break: `Challenge the most predictable part of “${first}”.`,
    twist: twist.trim() ? `Apply your idea: “${twist.trim()}”.` : "Write your idea below.",
  };
  const submit = (withTools: boolean) =>
    onDevelop({
      conceptIds: picked,
      baseDevelopmentId: base?.id ?? null,
      powerUps: withTools ? effective : [],
      twist: withTools ? twist.trim() : "",
      borrowDomain: withTools ? domain.trim() : "",
      ownDirection: base ? "" : ownDir.trim(),
    });

  const guide = useContext(GuideContext);
  const guideIds = (guide?.concepts ?? []).map((n) => set.concepts.find((c) => c.name.toLowerCase() === n.toLowerCase())?.id).filter((x): x is string => !!x);
  const guidePowers = (guide?.powerUps ?? []).filter((k): k is PowerUpKey => POWER_UPS.some((p) => p.key === k));
  const guideOn = !base && guideIds.length > 0;
  const guideFollowed = guideOn && guideIds.length === picked.length && guideIds.every((g) => picked.includes(g)) && guidePowers.every((k) => powers.includes(k)) && guidePowers.length === powers.length;
  const compact = selectedAny || !!base;
  // First pick: bring the workspace into view so tools and actions are visible without hunting.
  const yoursRef = useRef<HTMLElement>(null);
  const wasSelected = useRef(false);
  const [contactSheet, setContactSheet] = useState(false);
  const sketchesReady = set.concepts.filter((c) => sk.rec(c.id)?.status === "ready").length;
  useEffect(() => {
    if (selectedAny && !wasSelected.current) yoursRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    wasSelected.current = selectedAny;
  }, [selectedAny]);

  return (
    <div className="mt-8">
      {guideOn &&
        (guideFollowed ? (
          <JourneyStep step={2} action="Remix my design" onAction={() => submit(true)}>
            Selected and ready. Remix to see how {guidePowers.map((k) => POWER_LABEL[k]).join(" + ") || "the change"} transforms the design.
          </JourneyStep>
        ) : (
          <JourneyStep
            step={2}
            action="Follow the journey"
            onAction={() => {
              setPicked(guideIds);
              setPowers(guidePowers);
              if (guide?.twist) setTwist(guide.twist);
              if (guide?.borrowDomain) setDomain(guide.borrowDomain);
              setFuseHint(false);
              setLimitHint(false);
            }}
          >
            This run selected <strong className="font-semibold">{(guide?.concepts ?? []).join(" + ")}</strong>
            {guidePowers.length ? <> and applied <strong className="font-semibold">{guidePowers.map((k) => POWER_LABEL[k]).join(" + ")}</strong></> : null}.
          </JourneyStep>
        ))}
      {/* ---------------- the three directions ---------------- */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {!base && <BackButton onClick={onBackToSpark}>Edit inspirations</BackButton>}
        {base && onCancel && <BackButton onClick={onCancel}>Back to your design</BackButton>}
        <div className="min-w-0">
          <h2 className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-extrabold uppercase leading-none tracking-tight">{base ? "Remix your design" : "Explore the possibilities"}</h2>
          <p className="mt-1.5 text-[0.98rem] text-ink-2">{base ? "Pick your tools — or add another concept to fuse." : "Select one concept or combine two."}</p>
        </div>
        {!base && sketchesReady > 0 && (
          <button type="button" onClick={() => setContactSheet(true)} className="rounded-full px-4 py-2 sm:ml-auto text-[0.92rem] font-semibold text-ink ring-1 ring-ink/25 transition hover:ring-cobalt">
            View sketches full size
          </button>
        )}
        {contactSheet &&
          createPortal(<ContactSheet items={set.concepts.map((c) => ({ name: c.name, record: sk.rec(c.id) }))} onClose={() => setContactSheet(false)} />, document.body)}
        {objects.length > 0 && (
          <span role="status" aria-live="polite" className={`ml-auto flex animate-pop items-center gap-2 rounded-full px-3.5 py-1.5 text-[0.92rem] font-semibold ${objects.length > 1 ? "bg-signal-50 text-ink ring-1 ring-signal" : "bg-cobalt-50 text-cobalt"}`}>
            {objects.length > 1 ? (
              <>
                <ToolArt k="fuse" className="h-5 w-5" />
                {base ? "Your design + 1 concept" : "2 concepts selected"} — ready to combine with Fuse it
              </>
            ) : (
              <>
                <span aria-hidden className="flex h-4 w-4 items-center justify-center rounded-full bg-cobalt text-[0.6rem] text-white">✓</span>
                {base ? "Your design" : "1 concept selected"}
              </>
            )}
          </span>
        )}
      </div>
      {limitHint && <p role="alert" className="mt-3 text-[0.95rem] font-medium text-route">You can combine two concepts at a time — deselect one first.</p>}

      <p className="mt-4 text-sm text-ink-2 md:hidden">Swipe to compare all three →</p>
      {/* Phones: a swipeable row (never three squeezed columns); tablet/desktop: the three-up grid. */}
      <div className="-mx-5 mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:px-8 md:mx-0 md:mt-6 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 md:pb-0">
        {set.concepts.map((c, i) => {
          const on = picked.includes(c.id);
          const poster = <ConceptPoster name={c.name} principle={c.principle} icons={posterIcons(c.tags, set.ingredients)} />;
          return (
            <article key={c.id} style={{ animationDelay: `${i * 90}ms` }} className={`flex min-w-0 shrink-0 snap-center animate-rise flex-col md:w-auto ${compact ? "w-[58%]" : "w-[84%]"}`}>
              <button
                onClick={() => togglePick(c.id)}
                aria-pressed={on}
                aria-label={`${c.name}: ${c.idea}`}
                className={`group relative overflow-hidden rounded-[22px] bg-white text-left outline-none transition duration-300 focus-visible:ring-4 focus-visible:ring-cobalt/30 ${
                  on ? "shadow-[0_26px_50px_-28px_rgba(23,37,143,.75)] ring-[3px] ring-cobalt" : "shadow-[0_14px_40px_-30px_rgba(28,29,36,.6)] ring-1 ring-ink/[0.06] hover:-translate-y-1 hover:shadow-[0_26px_50px_-30px_rgba(23,37,143,.6)]"
                } ${compact && !on ? "opacity-75 hover:opacity-100" : ""}`}
              >
                <SketchFrame
                  record={sk.rec(c.id)}
                  pending={sk.pending(c.id)}
                  alt={`Concept sketch: ${c.name}`}
                  className={`${compact ? "aspect-[16/10]" : "aspect-square"} rounded-none transition-all duration-500`}
                  fit="contain"
                  natural={!compact}
                  fallback={poster}
                />
                <div className={compact ? "flex items-center gap-2 px-3 py-2.5" : "px-4 pb-4 pt-3.5"}>
                  {compact && <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${on ? "bg-cobalt text-white" : "bg-paper text-ink-2 ring-1 ring-ink/15"}`}>{"ABC"[i]}</span>}
                  {!compact && (
                    <span className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-paper text-xs font-bold text-ink-2 ring-1 ring-ink/15">{"ABC"[i]}</span>
                      <span className={`text-sm font-semibold ${c.logic === "unconventional" ? "text-route" : c.logic === "hybrid" ? "text-cobalt" : "text-ink-2"}`}>{LOGIC_LABEL[c.logic]}</span>
                    </span>
                  )}
                  <h3 className={`font-display font-bold uppercase leading-[0.95] tracking-tight ${compact ? "truncate text-base sm:text-lg" : "mt-2 text-[1.7rem]"}`}>{c.name}</h3>
                  {!compact && (
                    <>
                      <p className="mt-2 text-[1rem] leading-snug text-ink-2">{c.idea}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <IngredientDots tags={c.tags} ingredients={set.ingredients} />
                        {c.principle && <span className="truncate text-[0.82rem] font-semibold text-cobalt">{c.principle}</span>}
                      </div>
                    </>
                  )}
                </div>
                <span className={`absolute right-3 top-3 z-30 flex h-8 w-8 items-center justify-center rounded-full text-sm shadow-md transition ${on ? "bg-cobalt text-white" : "bg-white/95 text-ink-2 opacity-0 group-hover:opacity-100"}`}>{on ? "✓" : "+"}</span>
              </button>
              {!compact && (
                <>
                  <button onClick={() => setWhy(why === c.id ? null : c.id)} className="mt-1 inline-flex min-h-11 items-center self-start rounded-full px-2 text-sm font-semibold text-cobalt hover:underline" aria-expanded={why === c.id}>
                    {why === c.id ? "− Hide the reasoning" : "+ Why this works"}
                  </button>
                  {why === c.id && (
                    <div className="animate-rise px-2 pt-1 text-sm text-ink-2">
                      <p>{c.how}</p>
                      <p className="mt-2 text-xs text-ink-3">
                        {c.mechanism === "analogy" ? "Analogical Thinking" : c.mechanism === "blend" ? "Creative Blending" : "Analogical Thinking + Creative Blending"}
                        {c.tags.length > 0 && ` · from ${c.tags.join(", ")}`}
                      </p>
                    </div>
                  )}
                </>
              )}
              {sk.rec(c.id)?.status === "failed" && sk.live && (
                <button onClick={() => sk.retry("concept", c.id, [c.id])} className="mt-1.5 self-start rounded-full px-2 py-1 text-sm font-semibold text-route hover:underline">↻ Retry sketch</button>
              )}
            </article>
          );
        })}
      </div>
      {!base && (
        <div className="mt-5">
          {!ownOpen ? (
            picked.length < MAX_ON_BENCH && <GhostButton onClick={() => setOwnOpen(true)}>+ Create my own concept</GhostButton>
          ) : (
            <div className="max-w-2xl animate-rise rounded-2xl bg-white p-4 ring-1 ring-ink/10">
              <label htmlFor="own-concept" className="text-[0.95rem] font-semibold text-ink">Your own concept</label>
              <p className="mt-0.5 text-sm text-ink-2">Describe a new direction in a sentence — BOT will develop it alongside or instead of the ideas above.</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  id="own-concept"
                  autoFocus
                  value={ownDir}
                  onChange={(e) => setOwnDir(e.target.value)}
                  maxLength={240}
                  placeholder="e.g. Homes that grow around a shared courtyard garden"
                  className="min-w-0 flex-1 rounded-xl bg-paper px-4 py-2.5 text-[1rem] text-ink outline-none ring-1 ring-ink/20 placeholder:text-ink-3 focus:ring-2 focus:ring-cobalt"
                />
                <GhostButton onClick={() => { setOwnDir(""); setOwnOpen(false); }}>Cancel</GhostButton>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- MAKE IT YOURS ---------------- */}
      {selectedAny && (
        <section ref={yoursRef} className="mt-8 scroll-mt-24 animate-rise border-t border-ink/10 pt-7" aria-label="Make it yours">
          <h3 className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-extrabold uppercase leading-none tracking-tight">Make it yours</h3>
          <p className="mt-1.5 text-[0.98rem] text-ink-2">Choose one or more creative tools — or continue with this concept as it is.</p>
          <div className="mt-5 grid items-start gap-8 lg:grid-cols-[1.15fr_1fr]">
            {/* the design(s) on the bench */}
            <div className={`relative grid items-center gap-4 ${objects.length > 1 ? "grid-cols-2" : ""}`}>
              {objects.map((o, i) => (
                <figure key={o.key} className="relative min-w-0">
                  <div className={`relative overflow-hidden rounded-[22px] bg-white ring-1 ring-ink/5 transition ${powers.length ? "ring-2 ring-signal" : ""}`}>
                    {o.sketchId ? (
                      <SketchFrame
                        record={sk.rec(o.sketchId)}
                        pending={sk.pending(o.sketchId)}
                        alt={o.name}
                        className={objects.length > 1 ? "aspect-[3/4] rounded-none" : "aspect-[4/3] max-h-[52vh] rounded-none lg:max-h-[72vh]"}
                        fit="contain"
                        natural
                        fallback={<ConceptPoster name={o.name} principle={o.principle} icons={posterIcons(o.tags, set.ingredients)} />}
                      />
                    ) : (
                      <div className={`hand flex items-center justify-center bg-signal-50 p-6 text-center text-2xl ${objects.length > 1 ? "aspect-[3/4]" : "aspect-[4/3]"}`}>“{ownDir}”</div>
                    )}
                    {/* attached tools, pinned to the design they act on */}
                    {i === 0 && powers.length > 0 && (
                      <div className="absolute left-3 top-3 z-30 flex flex-wrap gap-1.5">
                        {powers.map((k) => (
                          <span key={k} className="flex animate-pop items-center gap-1.5 rounded-full bg-ink py-1 pl-1 pr-2.5 text-signal shadow-lg">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white"><ToolArt k={k} className="h-5 w-5" /></span>
                            <span className="text-xs font-semibold">{SHORT[k]}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {i === 0 && powers.includes("twist") && twist.trim() && <span className="hand absolute bottom-3 right-3 z-30 max-w-[70%] rotate-[-3deg] rounded-md bg-signal-50/95 px-2 py-0.5 text-xl leading-tight text-route shadow ring-1 ring-signal">“{twist.trim()}”</span>}
                  </div>
                  <figcaption className="mt-2 flex items-center gap-2">
                    {set.concepts.findIndex((c) => c.id === o.key) >= 0 && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cobalt text-xs font-bold text-white">{"ABC"[set.concepts.findIndex((c) => c.id === o.key)]}</span>}
                    {objects.length > 1 || base ? (
                      <span className="truncate font-display text-lg font-bold uppercase">{o.name}</span>
                    ) : (
                      o.principle && <span className="truncate text-[0.98rem] font-semibold text-cobalt">{o.principle}</span>
                    )}
                  </figcaption>
                </figure>
              ))}
              {objects.length > 1 && (
                <span aria-hidden className={`absolute left-1/2 top-[42%] z-20 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full shadow-lg ring-4 ring-paper transition ${powers.includes("fuse") ? "bg-signal" : "bg-white"}`}>
                  {powers.includes("fuse") ? <ToolArt k="fuse" className="h-8 w-8" /> : <span className="text-xl text-ink-3">+</span>}
                </span>
              )}
            </div>

            {/* the tools and the request */}
            <div className="lg:sticky lg:top-24">
              <p className="mb-2 text-[0.95rem] font-semibold text-ink">Creative tools</p>
              <div role="toolbar" aria-label="Creative tools" className="grid gap-2.5 sm:grid-cols-2">
                {POWER_UPS.map((p) => {
                  const on = powers.includes(p.key);
                  const needsTwo = p.key === "fuse" && !canFuse && !on;
                  const fuseReady = p.key === "fuse" && canFuse && !on;
                  return (
                    <div key={p.key} className={on && (p.key === "borrow" || p.key === "twist") ? "sm:col-span-2" : ""}>
                      <button
                        onClick={() => toggleP(p.key)}
                        aria-pressed={on}
                        aria-label={`${SHORT[p.key]}: ${TOOL_HINT[p.key]}`}
                        className={`group relative flex min-h-[5.25rem] w-full items-start gap-3 overflow-hidden rounded-2xl p-3.5 text-left transition duration-200 ${on ? "bg-ink text-paper shadow-[0_16px_34px_-18px_rgba(28,29,36,.9)]" : fuseReady ? "bg-white ring-2 ring-signal hover:-translate-y-0.5" : "bg-white ring-1 ring-ink/10 hover:-translate-y-0.5 hover:ring-ink/30"}`}
                      >
                        <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: TOOL_ACCENT[p.key] }} />
                        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition duration-300 group-hover:rotate-[-6deg] ${on ? "bg-white" : ""}`} style={on ? undefined : { background: `${TOOL_ACCENT[p.key]}22` }}>
                          <ToolArt k={p.key} className="h-9 w-9" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`flex items-center justify-between gap-2 font-display text-lg font-bold uppercase leading-none ${on ? "text-signal" : ""}`}>
                            {SHORT[p.key]}
                            <span aria-hidden className={`flex h-5 w-5 items-center justify-center rounded-full text-[0.7rem] ${on ? "bg-signal text-ink" : "text-ink-3 ring-1 ring-ink/25"}`}>{on ? "✓" : "+"}</span>
                          </span>
                          <span className={`mt-1.5 block text-[0.9rem] leading-snug ${on ? "text-paper/85" : needsTwo ? "text-route" : "text-ink-2"}`}>{on ? action[p.key] : needsTwo ? "Needs a second concept — select one above" : fuseReady ? "Ready — combine your two concepts" : TOOL_HINT[p.key]}</span>
                        </span>
                      </button>
                      {p.key === "fuse" && fuseHint && !canFuse && <p className="mt-1.5 px-1 text-sm font-medium text-route">Fusing needs two concepts — select a second one above.</p>}
                      {p.key === "borrow" && on && (
                        <label className="mt-2 block">
                          <span className="sr-only">Borrow from</span>
                          <input autoFocus value={domain} onChange={(e) => setDomain(e.target.value)} maxLength={60} placeholder="Borrow from… e.g. coral reefs (optional)" className="w-full rounded-xl bg-white px-4 py-2.5 text-[1rem] text-ink outline-none ring-1 ring-ink/20 placeholder:text-ink-3 focus:ring-2 focus:ring-cobalt" />
                        </label>
                      )}
                      {p.key === "twist" && on && (
                        <label className="mt-2 block">
                          <span className="sr-only">Your twist</span>
                          <input autoFocus value={twist} onChange={(e) => setTwist(e.target.value)} maxLength={240} placeholder="How should it change? e.g. lift it on stilts over a garden" className="w-full rounded-xl bg-white px-4 py-2.5 text-[1rem] text-ink outline-none ring-1 ring-ink/20 placeholder:text-ink-3 focus:ring-2 focus:ring-cobalt" />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                {canKeep && (
                  <GhostButton onClick={() => submit(false)} className="flex-1 justify-center py-3.5">
                    Continue with this concept
                  </GhostButton>
                )}
                <PrimaryCta disabled={!canRemix} onClick={() => submit(true)} className="flex-1 justify-center">
                  Remix my design
                </PrimaryCta>
              </div>
              <p className={`mt-3 text-[0.95rem] ${canRemix ? "text-ink-2" : "font-medium text-ink"}`}>
                {canRemix
                  ? "BOT will redraw the design and develop it from the home to the whole building."
                  : powers.includes("twist") && !twist.trim()
                    ? "Remix is off until you write your twist — or continue with this concept."
                    : canKeep
                      ? "Remix is off until you select a creative tool — or continue with this concept."
                      : objects.length > 1
                        ? "Remix is off until you select a creative tool — Fuse it combines your two concepts."
                        : "Remix is off until you select a creative tool."}
              </p>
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
  const sourceIds = parent ? [parent.id] : (sources as ConceptOption[]).map((c) => c.id);
  const sk = useSk();
  const [devOpen, setDevOpen] = useState(false);

  return (
    <div className="mt-8">
      <RevealGuide dev={dev} onBuild={onBuild} />
      {/* evolution timeline */}
      <nav aria-label="Design evolution" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="mr-1 text-sm font-semibold text-ink-2">Design evolution</span>
        {chain.map((d, i) => {
          const parentOf = v2.developments.find((x) => x.id === (d.refinedFrom?.developmentId ?? d.inputs.baseDevelopmentId));
          const step = d.refinedFrom ? "Refine" : d.inputs.powerUps.map((p) => SHORT[p]).join(" + ") || "Develop";
          return (
            <span key={d.id} className="flex items-center gap-2">
              {i === 0 && !parentOf && <span className="text-ink-3">{set.concepts.filter((c) => d.inputs.conceptIds.includes(c.id)).map((c) => c.name).join(" + ") || "Your direction"} →</span>}
              <span className="rounded-full bg-cobalt-50 px-2.5 py-0.5 text-[0.8rem] font-semibold text-cobalt">{step}</span>
              <span aria-hidden>→</span>
              <button onClick={() => d.id !== dev.id && onRestore(d.id)} aria-current={d.id === dev.id ? "true" : undefined} className={`rounded-full px-3 py-1 transition ${d.id === dev.id ? "bg-ink text-paper" : "bg-white ring-1 ring-ink/15 hover:ring-cobalt"}`}>
                {d.name}
              </button>
            </span>
          );
        })}
      </nav>

      {/* BEFORE → ACTION → AFTER — one composition: labels share a row, the action sits on the line between the drawings */}
      <section
        aria-label="Transformation"
        className="mt-8 grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,2.1fr)] lg:grid-rows-[auto_auto_auto]"
      >
        <h3 className="text-sm font-semibold uppercase tracking-wide text-ink-2 lg:col-start-1 lg:row-start-1">Before</h3>

        {/* the original concept(s): sketch-shaped tiles (sheet panels are tall, single sketches square) */}
        <div className={`grid content-center gap-3 lg:col-start-1 lg:row-start-2 ${sources.length > 1 ? "grid-cols-2" : ""}`}>
          {sources.length ? (
            sources.map((s, i) => (
              <figure key={s.name} className="min-w-0">
                <div className="overflow-hidden rounded-[14px] bg-white ring-1 ring-ink/[0.07]">
                  <SketchFrame
                    record={sk.rec(sourceIds[i])}
                    pending={sk.pending(sourceIds[i])}
                    alt={`Before: ${s.name}`}
                    className={`${sources.length > 1 ? "aspect-[4/5]" : "aspect-square"} rounded-none`}
                    fit="contain"
                    natural
                    fallback={<ConceptPoster name={s.name} principle={(s as ConceptOption).principle} />}
                  />
                </div>
                <figcaption className="mt-1.5 truncate text-[0.95rem] font-medium text-ink">{s.name}</figcaption>
              </figure>
            ))
          ) : (
            <figure>
              <div className="hand flex aspect-square items-center justify-center rounded-[14px] bg-signal-50 p-5 text-center text-2xl">“{dev.inputs.ownDirection || "Your direction"}”</div>
              <figcaption className="mt-1.5 text-[0.95rem] font-medium text-ink">Your own concept</figcaption>
            </figure>
          )}
        </div>

        {/* the creative action: one indicator on the BEFORE → AFTER line (pointing down on small screens) */}
        <div className="flex flex-col items-center justify-center gap-1.5 py-2 lg:col-start-2 lg:row-start-2 lg:gap-3 lg:py-0">
          <span className="max-w-[11rem] rounded-full bg-ink px-4 py-2 text-center text-sm font-semibold uppercase leading-tight tracking-wide text-signal">
            {actions.length ? actions.map((k) => SHORT[k]).join(" + ") : dev.refinedFrom ? "Refined" : "Continued as is"}
          </span>
          <svg viewBox="0 0 64 16" className="my-3 h-4 w-10 rotate-90 text-route lg:my-0 lg:w-16 lg:rotate-0" aria-hidden>
            <path d="M2 8H56M48 2l8 6-8 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <h3 className="text-sm font-semibold uppercase tracking-wide text-cobalt lg:col-start-3 lg:row-start-1">After</h3>

        {/* after — the hero: shaped for the bespoke sketch (square drawings), shown whole */}
        <div className="overflow-hidden rounded-[18px] bg-white shadow-[0_30px_60px_-34px_rgba(23,37,143,.7)] ring-2 ring-cobalt lg:col-start-3 lg:row-start-2">
          <SketchFrame
            record={sk.rec(dev.id)}
            pending={sk.pending(dev.id)}
            alt={`After: ${dev.name}`}
            className="aspect-square animate-pop rounded-none sm:aspect-[6/5]"
            natural
            fit="contain"
            onRetry={sk.live ? () => sk.retry("dev", dev.id, [dev.id]) : undefined}
            fallback={<ConceptPoster name={dev.name} principle={dev.principle} />}
          />
        </div>

        <div className="lg:col-start-3 lg:row-start-3">
          <h2 className="mt-2 font-display text-[clamp(2rem,3.4vw,2.8rem)] font-extrabold uppercase leading-none tracking-tight">{dev.name}</h2>
          <p className="mt-2 max-w-3xl text-[1.1rem] leading-snug text-ink-2">{dev.proposition}</p>

          {/* what changed / why it matters — light, one sentence each */}
          <dl className="mt-7 grid gap-x-10 gap-y-5 border-t border-ink/10 pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold text-ink-2">What changed</dt>
              <dd className="mt-1 text-[1.05rem] leading-snug text-ink">{dev.change}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-ink-2">Why it matters</dt>
              <dd className="mt-1 text-[1.05rem] leading-snug text-ink">{dev.emergentValue}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* design development — secondary, collapsed by default */}
      <section className="mt-10 border-t border-ink/10" aria-label="Design development">
        <button onClick={() => setDevOpen((o) => !o)} aria-expanded={devOpen} className="flex w-full items-center gap-3 py-4 text-left">
          <span className="font-display text-xl font-bold uppercase tracking-tight">Design development</span>
          <span className="text-sm font-semibold text-cobalt">{devOpen ? "Hide details" : "View details"}</span>
          <span className="ml-auto text-sm text-ink-2">{sk.scale.micro} · {sk.scale.meso} · {sk.scale.macro}</span>
        </button>
        {devOpen && (
          <div className="animate-rise pb-6">
            <div className="grid gap-8 md:grid-cols-3">
              <ScaleItem label={sk.scale.micro} sub="Micro · individual experience" text={scale.micro} edited={!!dev.scaleEdits.micro} onEdit={(v) => onEditScale(dev.id, "micro", v)} />
              <ScaleItem label={sk.scale.meso} sub="Meso · shared spaces and relationships" text={scale.meso} edited={!!dev.scaleEdits.meso} onEdit={(v) => onEditScale(dev.id, "meso", v)} />
              <ScaleItem label={sk.scale.macro} sub="Macro · whole building and urban context" text={scale.macro} edited={!!dev.scaleEdits.macro} onEdit={(v) => onEditScale(dev.id, "macro", v)} />
            </div>
            {dev.mechanismsApplied.length > 0 && (
              <p className="mt-6 text-[0.95rem] text-ink-2">
                {dev.mechanismsApplied.map((m) => <span key={m.mechanism} className="mr-5 inline-block"><strong className="text-ink">{m.mechanism}:</strong> {m.how}</span>)}
              </p>
            )}
          </div>
        )}
      </section>

      {/* one action area */}
      <div className="flex flex-col-reverse items-stretch gap-4 border-t border-ink/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <BackButton onClick={onOther}>See other concepts</BackButton>
        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          <GhostButton icon={<ToolArt k="undo" className="h-5 w-5" />} onClick={onUndo}>Undo</GhostButton>
          <GhostButton icon={<ToolArt k="wild" className="h-5 w-5" />} onClick={onAgain}>Remix again</GhostButton>
          <PrimaryCta onClick={onBuild}>Continue to Build</PrimaryCta>
        </div>
      </div>
    </div>
  );
}

function ScaleItem({ label, sub, text, edited, onEdit }: { label: string; sub: string; text: string; edited: boolean; onEdit: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  return (
    <article title={sub} className="flex flex-col">
      <h4 className="font-display text-lg font-bold uppercase leading-none">{label}</h4>
      {editing ? (
        <div className="mt-3">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} rows={2} autoFocus className="hand w-full rounded-lg bg-paper p-2 text-xl outline-none ring-1 ring-cobalt" aria-label={`Edit ${label}`} />
          <div className="mt-2 flex gap-2">
            <button onClick={() => { onEdit(draft.trim()); setEditing(false); }} className="rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-paper">Save</button>
            <button onClick={() => setEditing(false)} className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink ring-1 ring-ink/25">Cancel</button>
          </div>
        </div>
      ) : (
        <>
          <p className={`mt-2 flex-1 leading-snug ${edited ? "hand text-xl" : "text-ink-2"}`}>{text}</p>
          <button
            onClick={() => { setDraft(text); setEditing(true); }}
            className="mt-3 flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-sm font-semibold text-cobalt ring-1 ring-cobalt/40 transition hover:bg-cobalt-50"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden><path d="M3 13l1-3 7-7 2 2-7 7z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
            {edited ? "Your edit · adjust" : "Adjust"}
          </button>
        </>
      )}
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
  const demoPaths = useContext(DemoPathsContext);

  if (!ev) {
    return (
      <div className="mt-12 text-center">
        <div className="mx-auto max-w-md"><SketchFrame record={sk.rec(dev.id)} pending={sk.pending(dev.id)} alt={dev.name} className="aspect-square" natural fallback={<ConceptPoster name={dev.name} principle={dev.principle} />} /></div>
        <h2 className="font-display text-4xl font-extrabold uppercase">{dev.name}</h2>
        <p className="mt-2 text-ink-2">This version hasn&apos;t been reviewed yet.</p>
        <div className="mt-6"><PrimaryCta onClick={onEvaluate}>Review this design</PrimaryCta></div>
      </div>
    );
  }
  const chosen = ev.refinements.find((r) => r.id === choice);
  // Demo: this version is the one a saved run went on to refine — its gallery images belong to the refined
  // version, so approving here would open an empty gallery. Apply the run's refinement first.
  const preRefine = live ? undefined : dev.refinedFrom ? undefined : demoPaths.find((p) => p.refinement && sameName(p.result, dev.name));
  const preMatch = preRefine ? ev.refinements.find((r) => `${r.title} — ${r.description}` === preRefine.refinement) : undefined;
  const preTitle = preMatch?.title ?? preRefine?.refinement?.split(" — ")[0];

  return (
    <div className="mt-10">
      <BuildGuide dev={dev} ev={ev} onConfirm={onConfirm} onRefine={onRefine} />
      <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr]">
        {/* the drawing board */}
        <section className="drafting rounded-[32px] p-6 ring-1 ring-ink/10 sm:p-10" aria-label="Drawing board">
          <SketchFrame
            record={sk.rec(dev.id)}
            pending={sk.pending(dev.id)}
            alt={dev.name}
            className="aspect-[4/3]"
            fit="contain"
            natural
            onRetry={sk.live ? () => sk.retry("dev", dev.id, [dev.id]) : undefined}
            fallback={<ConceptPoster name={dev.name} principle={dev.principle} />}
          />
          {sk.live && dev.refinedFrom && sk.rec(dev.id)?.source === "inherited" && (
            <button onClick={() => sk.retry("dev", dev.id, [dev.id])} className="mt-2 text-sm font-semibold text-cobalt hover:underline">
              ↻ Redraw the sketch for this refinement (1 image)
            </button>
          )}
          <h2 className="mt-4 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-extrabold uppercase leading-none tracking-tight">{dev.name}</h2>
          <p className="editorial mt-2 text-xl text-ink-2">{dev.proposition}</p>
          {dev.refinedFrom && <p className="mt-3 animate-rise text-sm text-cobalt"><span className="mr-2 text-sm font-semibold">What changed</span>{dev.change}</p>}
          <DnaStrip items={designDna(v2)} className="mt-5" />
          {chain.length > 1 && (
            <div className="mt-5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="mr-1 text-sm font-semibold text-ink-2">Design evolution</span>
              {chain.map((d, i) => (
                <button key={d.id} onClick={() => d.id !== dev.id && onRestore(d.id)} title={d.change} className={`rounded-full px-2.5 py-1 ${d.id === dev.id ? "bg-ink text-paper" : "bg-white ring-1 ring-ink/15 hover:ring-cobalt"}`}>
                  {i + 1}. {d.refinedFrom ? "Refined" : d.name}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* challenge → suggested refinements → the architect's decision → approval */}
        <section className="flex flex-col" aria-label="Key design challenge">
          <span className="text-sm font-semibold text-route">Key design challenge</span>
          <p className="editorial mt-2 text-[1.6rem] leading-snug">“{ev.challenge}”</p>

          <span className="mt-6 text-sm font-semibold text-ink-2">Suggested refinements</span>
          <div className="mt-2 flex flex-wrap gap-2">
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
                className={`rounded-full px-4 py-2 text-[0.95rem] transition ${choice === r.id ? "bg-cobalt text-white" : "bg-white ring-1 ring-ink/15 hover:ring-cobalt"}`}
              >
                {r.title}
              </button>
            ))}
            <button
              onClick={() => { setOwn(own === null ? "" : null); setChoice(null); }}
              aria-pressed={own !== null}
              className={`rounded-full px-4 py-2 text-[0.95rem] transition ${own !== null ? "bg-signal text-ink" : "border border-dashed border-ink/30 hover:bg-white"}`}
            >
              + My own solution
            </button>
          </div>
          {chosen && <p className="mt-3 animate-rise text-[0.95rem] text-ink-2">{chosen.description}</p>}
          {own !== null && (
            <input
              autoFocus
              value={own}
              onChange={(e) => setOwn(e.target.value)}
              maxLength={300}
              placeholder="How would you solve it?"
              aria-label="Your own solution"
              className="mt-3 animate-rise rounded-xl bg-white px-4 py-2.5 text-[1rem] text-ink outline-none ring-1 ring-ink/20 placeholder:text-ink-3 focus:ring-2 focus:ring-cobalt"
            />
          )}

          {/* the architect's decision */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <GhostButton
              onClick={() => onRefine({ refinementId: choice, ownSolution: (own ?? "").trim() })}
              icon={<PowerIcon k="break" className="h-4 w-4" />}
              disabled={!(chosen || (own && own.trim()))}
            >
              Apply refinement
            </GhostButton>
            <span className="text-[0.95rem] text-ink-2">
              {chosen || (own && own.trim()) ? "Creates a new version, then you review it here." : "Or keep the design as it is and approve it below."}
            </span>
          </div>

          {/* final approval */}
          <div className="mt-7 rounded-2xl bg-white p-5 ring-1 ring-ink/[0.07]">
            <p className="text-[0.95rem] font-semibold text-ink">Approve this version</p>
            {preRefine ? (
              <>
                <p className="mt-0.5 text-[0.95rem] text-ink-2">
                  In Demo Mode, the saved concept sheet and Day, Night and Rain views belong to the refined version
                  {preRefine.refined && !sameName(preRefine.refined, dev.name) ? <>, <span className="font-semibold text-ink">{preRefine.refined}</span></> : null}. Apply{" "}
                  {preMatch ? <span className="font-semibold text-ink">{preTitle}</span> : <>the run&apos;s refinement, “<span className="font-semibold text-ink">{preRefine.refinement}</span>”,</>} first, then bring it to life.
                </p>
                <PrimaryCta
                  onClick={() => onRefine(preMatch ? { refinementId: preMatch.id, ownSolution: "" } : { refinementId: null, ownSolution: preRefine.refinement! })}
                  className="mt-4 w-full justify-center sm:w-auto"
                >
                  {preMatch ? `Apply ${preTitle}` : "Apply the run's refinement"}
                </PrimaryCta>
              </>
            ) : (
              <>
                <p className="mt-0.5 text-[0.95rem] text-ink-2">
                  Bring it to life generates the final architectural concept sheet for <span className="font-semibold text-ink">{dev.name}</span>.
                  {live ? " Uses 1 image of API credit; day, night and rain views only on request." : " Demo Mode shows pre-made images — no API cost."}
                </p>
                <PrimaryCta onClick={onConfirm} className="mt-4 w-full justify-center sm:w-auto">Bring it to life</PrimaryCta>
              </>
            )}
          </div>
          <BackButton onClick={onBack} className="mt-5 self-start">Back to Remix</BackButton>
        </section>
      </div>

      <section className="mt-12" aria-label="Design scorecard">
        <SectionHead title="Your design scorecard" aside={<span className="text-sm text-ink-2">Indicative AI assessment — not professional architectural, engineering or regulatory validation</span>} />
        <DesignScorecard scores={ev.scores} className="mt-5" />
      </section>

      <div className="mt-6">
        <Disclosure title="Detailed design review" meta="strengths, development, novelty, fit and open questions">
          <div className="grid max-w-5xl gap-x-12 gap-y-7 text-[0.95rem] leading-relaxed md:grid-cols-2">
            <div>
              <h4 className="text-sm font-semibold text-cobalt">Strongest feature</h4>
              <p className="mt-1 text-ink">{ev.strongestFeature}</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-ink-2">Design development</h4>
              <ul className="mt-1 space-y-1.5 text-ink-2">
                <li><strong className="text-ink">{sk.scale.micro}:</strong> {scale.micro}</li>
                <li><strong className="text-ink">{sk.scale.meso}:</strong> {scale.meso}</li>
                <li><strong className="text-ink">{sk.scale.macro}:</strong> {scale.macro}</li>
              </ul>
            </div>
            <div className="md:col-span-2">
              <h4 className="text-sm font-semibold text-ink-2">
                Novelty {ev.novelty.score}/5 · {ev.novelty.retrieval === "web_search" ? "checked with web search" : ev.novelty.retrieval === "demo" ? "demo — not verified" : "not verified"}
              </h4>
              <p className="mt-1 text-ink-2">{ev.novelty.reasoning}</p>
              {ev.novelty.precedents.length > 0 && (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {ev.novelty.precedents.map((p, i) => (
                    <li key={i} className="rounded-xl bg-white px-4 py-3 ring-1 ring-ink/[0.07]">
                      <span className="font-semibold text-ink">{p.name}</span>
                      {p.location && <span className="text-ink-2">, {p.location}</span>} <span className="text-sm text-ink-3">({p.status})</span>
                      <p className="mt-1 text-ink-2">{p.difference}</p>
                      {p.sourceUrl && <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm text-cobalt underline">Source ↗</a>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h4 className="text-sm font-semibold text-ink-2">Fit with practice</h4>
              <p className="mt-1 text-ink-2">{ev.novelty.fit.explanation}</p>
              {ev.novelty.fit.capabilityGaps && <p className="mt-1 text-ink-2"><strong className="text-ink">Capability gaps:</strong> {ev.novelty.fit.capabilityGaps}</p>}
            </div>
            <div>
              <h4 className="text-sm font-semibold text-ink-2">Open questions and unresolved risks</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-2">
                {ev.novelty.technicalQuestions.map((q, i) => <li key={i}>{q}</li>)}
              </ul>
            </div>
            <div className="md:col-span-2">
              <h4 className="text-sm font-semibold text-ink-2">Score notes</h4>
              <ul className="mt-1 grid gap-x-8 gap-y-1 text-ink-2 sm:grid-cols-2">
                {SCORE_DIMS.map(([k, label]) => <li key={k}><strong className="text-ink">{label}:</strong> {ev.scores[k].note}</li>)}
              </ul>
            </div>
            <p className="text-sm text-ink-3 md:col-span-2">AI assessment for early-stage ideation only. No professional architectural, engineering, regulatory or environmental validation is implied.</p>
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

/* --------------------------------- misc --------------------------------- */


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
    <AppShell projectId={project.id} buildMode={project.projectMode}>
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

function RevealGuide({ dev, onBuild }: { dev: Development; onBuild: () => void }) {
  const guide = useContext(GuideContext);
  if (!guide?.result || guide.result.toLowerCase() !== dev.name.toLowerCase()) return null;
  return (
    <JourneyStep step={3} action="Continue to Build" onAction={onBuild}>
      Before → creative action → after: this is how the journey transformed the design. Next, BOT reviews it.
    </JourneyStep>
  );
}

function BuildGuide({ dev, ev, onConfirm, onRefine }: { dev: Development; ev: Evaluation2; onConfirm: () => void; onRefine: (p: { refinementId: string | null; ownSolution: string }) => void }) {
  const guide = useContext(GuideContext);
  const at = (n?: string | null) => !!n && n.toLowerCase() === dev.name.toLowerCase();
  if (!at(guide?.result) && !at(guide?.refined)) return null;
  // The run refined its design in BUILD: apply the same refinement first — the gallery images belong to that version.
  if (guide?.refinement && at(guide.result) && !dev.refinedFrom) {
    const match = ev.refinements.find((r) => `${r.title} — ${r.description}` === guide.refinement);
    // A refinement written by the architect (own solution) is quoted in full; a suggested one by its title.
    const title = match?.title ?? (guide.refinement.includes(" — ") ? guide.refinement.split(" — ")[0] : `“${guide.refinement}”`);
    return (
      <JourneyStep step={4} action="Apply this refinement" onAction={() => onRefine(match ? { refinementId: match.id, ownSolution: "" } : { refinementId: null, ownSolution: guide.refinement! })}>
        Review the scorecard and design challenge. This run answered it with <strong className="font-semibold">{title}</strong>
        {guide.refined && !at(guide.refined) ? <>, which became <strong className="font-semibold">{guide.refined}</strong></> : null}.
      </JourneyStep>
    );
  }
  return (
    <JourneyStep step={4} action="Bring it to life" onAction={onConfirm}>
      Review the scorecard and design challenge, then open the gallery: concept sheet, Day, Night and Rain — all saved images, no AI cost.
    </JourneyStep>
  );
}

/**
 * "Your combination could…" for the ingredients in the Blender. One ingredient: its own "adds" line.
 * Two or more: Live asks the light model (debounced, cached per combination, capped per session);
 * Demo composes it from the saved copy. Never blocks blending.
 */
const PREVIEW_CAP = 15;
function useBlendPreview(project: ClientProject, picked: Ingredient[]) {
  const asked = useRef(0);
  const [cache, setCache] = useState<Record<string, string>>({});
  const key = picked.map((i) => `${i.origin}:${i.name.toLowerCase()}`).sort().join("|");
  const cached = cache[key];
  useEffect(() => {
    if (picked.length < 2 || cached) return;
    const local = composeLocal(picked);
    const t = setTimeout(async () => {
      if (asked.current >= PREVIEW_CAP) {
        setCache((c) => ({ ...c, [key]: local }));
        return;
      }
      asked.current += 1;
      let text = local;
      try {
        text = (await api.blendPreview(project.id, picked)).preview;
      } catch {
        /* keep the composed sentence */
      }
      setCache((c) => ({ ...c, [key]: text }));
    }, 900);
    return () => clearTimeout(t);
  }, [key, cached]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!picked.length) return null;
  if (picked.length === 1) return { text: composeLocal(picked), loading: false };
  return cached ? { text: cached, loading: false } : { text: "", loading: true };
}

function composeLocal(ings: Ingredient[]): string {
  if (ings.length === 1) return ings[0].adds || (ings[0].origin === "human" ? "BOT will translate your idea into architecture when you blend." : ings[0].means || ings[0].principle);
  const names = ings.map((i) => (i.origin === "human" ? `your idea “${i.name}”` : i.name));
  const list = names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(" and ");
  const scenes = ings.filter((i) => i.means).slice(0, 2).map((i) => i.means!.replace(/\.?$/, "."));
  return `Together, ${list} could shape one building. ${scenes.join(" ")}`.trim();
}
