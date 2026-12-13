"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { Button, ButtonLink, ErrorNote, Tag } from "@/components/ui";
import { Icon } from "@/components/v2/Icon";
import { Blender, BotSays, DesignDNA, IngredientCard, OriginBadge, RoundTracker, ScalePanels, Scorecard } from "@/components/v2/parts";
import { api, ApiError, newest } from "@/lib/client/api";
import type { ClientProject } from "@/lib/project-types";
import { botLine, type BotMoment } from "@/lib/v2/bot-lines";
import { activeDev, activeSet, designDna, effectiveScale, evalFor, journeyChain, lineage } from "@/lib/v2/logic";
import { POWER_UPS, type Ingredient, type PowerUpKey, type RoundKey, type V2State } from "@/lib/v2/types";
import { drawWildcard } from "@/lib/v2/wildcards";

type Pending = { label: string; moment: BotMoment; body: Record<string, unknown> } | null;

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

  const say = (m: BotMoment, text?: string) => setMoment((p) => ({ m, seed: p.seed + 1, text }));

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
    [load],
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
          act("BOT is gathering inspirations", "sparkLoading", { action: "spark", projectId: project.id, revision: project.revision }, (p) =>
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

  const guardNav = (href: string) =>
    !project?.unsavedChanges ||
    href.startsWith("/studio") ||
    href.startsWith("/concept") ||
    window.confirm("This build isn't saved to My Studio yet. Leave anyway? It stays reachable from this page's link.");

  if (!id) {
    return (
      <AppShell>
        <Centered title="No build open" body="Start a new build or open one from My Studio." />
      </AppShell>
    );
  }
  if (loadError && !project) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl p-10">
          <ErrorNote message={loadError} onRetry={load} />
        </div>
      </AppShell>
    );
  }
  if (project && !project.data.v2) return <LegacyNotice project={project} />;

  const v2 = project?.data.v2 as V2State | undefined;
  const round: RoundKey = view ?? v2?.round ?? "spark";
  const reachable = { spark: !!v2?.spark, remix: !!v2?.conceptSets.length, build: !!(v2 && activeDev(v2)) };
  const base = project ? { projectId: project.id, revision: project.revision } : {};
  const busy = !!pending;
  const dev = v2 ? activeDev(v2) : null;
  const line = pending ? botLine(pending.moment, moment.seed) : (moment.text ?? botLine(moment.m, moment.seed));
  const liveCalls = v2?.aiCalls.filter((c) => !c.mock).length ?? 0;

  return (
    <AppShell projectId={id} wide onNavigate={guardNav}>
      <div className="blueprint min-h-[calc(100vh-4rem)]">
        <div className="mx-auto max-w-[1500px] px-4 pb-24 pt-6 sm:px-6">
          {/* Top: rounds + BOT */}
          <div className="grid items-end gap-4 lg:grid-cols-[1fr_auto]">
            <RoundTracker round={round} reachable={reachable} onGo={(r) => setView(r)} />
            <div className="flex items-center gap-2 text-xs text-ink-3 lg:justify-end">
              {v2?.mode === "demo" ? (
                <Tag tone="route">Demo build · pre-generated · no API usage</Tag>
              ) : (
                <Tag tone="ok">Live AI build · {liveCalls} AI call{liveCalls === 1 ? "" : "s"} so far</Tag>
              )}
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <main className="min-w-0">
              <BotSays line={line} thinking={busy} />
              {error && (
                <ErrorNote
                  className="mt-4"
                  message={error.message}
                  onRetry={error.retry ? () => act(error.retry!.label, error.retry!.moment, { ...error.retry!.body, revision: project?.revision }) : load}
                />
              )}
              {busy && <Working label={pending!.label} />}

              {project && v2 && !busy && round === "spark" && (
                <SparkRound project={project} v2={v2} onSay={say} onCreate={(ingredients) => act("Mixing your ingredients", "conceptsLoading", { ...base, action: "concepts", ingredients }, (_p, c) => say(c ? "restore" : "conceptsReady"))} />
              )}
              {project && v2 && !busy && round === "remix" && (
                <RemixRound
                  v2={v2}
                  onSay={say}
                  onDevelop={(payload) => act("Remixing and scaling up", "developLoading", { ...base, action: "develop", ...payload }, (_p, c) => say(c ? "restore" : "developed"))}
                  onEditScale={(devId, k, v) => act("Saving your edit", "scaleEdited", { ...base, action: "edit_scale", developmentId: devId, [k]: v })}
                  onRestore={(devId) => act("Rewinding", "restore", { ...base, action: "restore", round: "remix", developmentId: devId })}
                  onBuild={() => act("Reviewing the concept", "evaluateLoading", { ...base, action: "evaluate" }, (p) => setMoment((x) => ({ m: "evaluated", seed: x.seed + 1, text: p.data.v2 && evalFor(p.data.v2, p.data.v2.activeDevelopmentId)?.botLine })))}
                  onBackToSpark={() => setView("spark")}
                />
              )}
              {project && v2 && !busy && round === "build" && dev && (
                <BuildRound
                  project={project}
                  v2={v2}
                  onSay={say}
                  onEvaluate={() => act("Reviewing the concept", "evaluateLoading", { ...base, action: "evaluate" })}
                  onRefine={(payload) => act("Refining", "refineLoading", { ...base, action: "refine", ...payload })}
                  onKeep={() => act("Locking it in", "keep", { ...base, action: "keep" })}
                  onRestore={(devId) => act("Rewinding", "restore", { ...base, action: "restore", round: "build", developmentId: devId })}
                  onRevisit={(r) => setView(r)}
                  onConfirm={async () => {
                    say("confirm");
                    setPending({ label: "Hard hats on", moment: "confirm", body: {} });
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
                <div className="mt-6">
                  <Button onClick={() => act("BOT is gathering inspirations", "sparkLoading", { ...base, action: "spark" })}>Start with BOT →</Button>
                </div>
              )}
            </main>

            <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
              {v2 && (
                <div className="border-2 border-ink bg-sheet p-4 shadow-[4px_4px_0_#1c1d24]">
                  <DesignDNA title={dev?.name ?? null} items={designDna(v2)} />
                </div>
              )}
              {v2 && v2.journey.length > 0 && (
                <details className="border border-ink/15 bg-white p-3">
                  <summary className="eyebrow cursor-pointer text-ink-2">Creative journey ({v2.journey.length})</summary>
                  <ol className="mt-3 space-y-2 border-l-2 border-route/40 pl-3">
                    {v2.journey.map((j, i) => (
                      <li key={i} className="text-xs">
                        <OriginBadge origin={j.actor === "human" ? "human" : j.actor === "ai" ? "ai" : "joint"} /> <span className="ml-1">{j.label}</span>
                        {j.aiCall && <span className="ml-1 text-ink-3">· AI call</span>}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              {project?.unsavedChanges && <p className="text-xs text-ink-3">Save this build from the Concept Gallery to keep it in My Studio.</p>}
            </aside>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

/* =============================== 01 · SPARK =============================== */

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

function SparkRound({
  project,
  v2,
  onSay,
  onCreate,
}: {
  project: ClientProject;
  v2: V2State;
  onSay: (m: BotMoment) => void;
  onCreate: (ings: Ingredient[]) => void;
}) {
  const spark = v2.spark;
  const set = activeSet(v2);
  // Board state is client-only until LET'S CREATE: selecting, dragging, drawing wildcards and undo cost nothing.
  const [board, setBoard] = useDraft<{ extras: Ingredient[]; picked: string[]; shuffled: boolean; history: string[][] }>(`bot-board-${project.id}`, () => ({
    extras: (set?.ingredients ?? []).filter((i) => i.origin !== "ai"),
    picked: (set?.ingredients ?? []).map((i) => i.id),
    shuffled: false,
    history: [],
  }));
  const [own, setOwn] = useState("");

  if (!spark) return null;
  const deck = board.shuffled ? spark.alternates : spark.inspirations;
  const all = [...spark.inspirations, ...spark.alternates, ...board.extras];
  const picked = board.picked.map((pid) => all.find((a) => a.id === pid)).filter((x): x is Ingredient => !!x);
  const visible = [...deck, ...board.extras.filter((e) => !deck.some((d) => d.id === e.id))];

  const commit = (next: Partial<typeof board>) => setBoard((b) => ({ ...b, ...next, history: [...b.history.slice(-20), b.picked] }));
  const toggle = (ing: Ingredient) => {
    const on = board.picked.includes(ing.id);
    commit({ picked: on ? board.picked.filter((x) => x !== ing.id) : [...board.picked, ing.id].slice(0, 8) });
    if (!on && ing.distance === "far") onSay("weirdPick");
  };

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        {/* MY OWN IDEA — prominent human inspiration */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = own.trim();
            if (!name) return;
            const ing: Ingredient = { id: `own-${Date.now().toString(36)}`, name: name.slice(0, 60), principle: "", icon: "seed", distance: "middle", origin: "human" };
            setBoard((b) => ({ ...b, extras: [...b.extras, ing], picked: [...b.picked, ing.id].slice(0, 8), history: [...b.history, b.picked] }));
            setOwn("");
            onSay("ownIdea");
          }}
          className="flex flex-col gap-2 border-2 border-ink bg-signal p-3 shadow-[4px_4px_0_#1c1d24] sm:flex-row sm:items-center"
        >
          <label htmlFor="own" className="display shrink-0 text-2xl">My own idea</label>
          <input
            id="own"
            value={own}
            onChange={(e) => setOwn(e.target.value)}
            maxLength={60}
            placeholder="a phrase, principle or inspiration — e.g. “a building that breathes”"
            className="min-w-0 flex-1 border-b-2 border-ink bg-transparent px-1 py-1.5 text-lg outline-none placeholder:text-ink/50"
          />
          <Button type="submit" variant="dark" disabled={!own.trim()} className="!py-2">
            + Add card
          </Button>
        </form>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="eyebrow mr-auto text-ink-2">{board.shuffled ? "Alternative" : "Contextual"} inspirations · drag or tap into the Blender</span>
          <ToolButton
            icon="spark"
            onClick={() => {
              const w = drawWildcard(all.map((a) => a.name));
              if (!w) return;
              setBoard((b) => ({ ...b, extras: [...b.extras, w], picked: [...b.picked, w.id].slice(0, 8), history: [...b.history, b.picked] }));
              onSay("weirdPick");
            }}
          >
            Surprise me
          </ToolButton>
          <ToolButton
            icon="loom"
            onClick={() => {
              setBoard((b) => ({ ...b, shuffled: !b.shuffled }));
              onSay("shuffle");
            }}
          >
            Shuffle
          </ToolButton>
          <ToolButton icon="compass" disabled={!board.history.length} onClick={() => setBoard((b) => ({ ...b, picked: b.history.at(-1) ?? b.picked, history: b.history.slice(0, -1) }))}>
            Undo
          </ToolButton>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
          {visible.map((ing, i) => (
            <IngredientCard key={ing.id} ing={ing} index={i} selected={board.picked.includes(ing.id)} onToggle={() => toggle(ing)} />
          ))}
        </div>
      </div>

      <div className="xl:sticky xl:top-24 xl:self-start">
        <Blender
          items={picked}
          onDropId={(did) => {
            const ing = all.find((a) => a.id === did);
            if (ing && !board.picked.includes(did)) toggle(ing);
          }}
          onRemove={(rid) => commit({ picked: board.picked.filter((x) => x !== rid) })}
        >
          <button
            disabled={picked.length === 0}
            onClick={() => onCreate(picked)}
            className="mt-5 w-full border-2 border-ink bg-signal py-4 font-display text-2xl font-extrabold uppercase tracking-wide text-ink shadow-[0_6px_0_#1c1d24] transition hover:translate-y-[2px] hover:shadow-[0_3px_0_#1c1d24] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Let&apos;s create →
          </button>
          <p className="mt-2 text-center text-xs text-cobalt-100">
            {picked.length < 2 ? "Tip: two or more ingredients make a better blend." : `${picked.length} ingredients · one AI call`}
          </p>
        </Blender>
      </div>
    </div>
  );
}

function ToolButton({ icon, children, onClick, disabled }: { icon: Parameters<typeof Icon>[0]["name"]; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1.5 border-2 border-ink bg-white px-3 py-1.5 font-mono text-[0.72rem] uppercase tracking-wider shadow-[2px_2px_0_#1c1d24] transition hover:-translate-y-0.5 hover:bg-cobalt-50 disabled:opacity-40 disabled:hover:translate-y-0"
    >
      <Icon name={icon} className="h-4 w-4" />
      {children}
    </button>
  );
}

/* =============================== 02 · REMIX =============================== */

function RemixRound({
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
  const [picked, setPicked] = useState<string[]>([]);
  const [powers, setPowers] = useState<PowerUpKey[]>([]);
  const [twist, setTwist] = useState("");
  const [domain, setDomain] = useState("");
  const [ownDir, setOwnDir] = useState("");
  const [onBase, setOnBase] = useState(true);
  const versions = useMemo(() => v2.developments.filter((d) => d.inputs.conceptSetId === set?.id && !d.refinedFrom), [v2.developments, set?.id]);
  if (!set) return null;

  const baseDev = dev && onBase && !dev.refinedFrom ? dev : null;
  const sources = picked.length + (ownDir.trim() ? 1 : 0) + (baseDev ? 1 : 0);
  const canFuse = sources >= 2;
  const effective = powers.filter((p) => (p === "fuse" ? canFuse : p === "twist" ? !!twist.trim() : true));
  const canGo = !!baseDev || picked.length > 0 || !!ownDir.trim();
  const sayFor: Record<PowerUpKey, BotMoment> = { fuse: "powerFuse", borrow: "powerBorrow", wild: "powerWild", break: "powerBreak", twist: "powerTwist" };

  return (
    <div className="mt-6 space-y-8">
      {/* Developed concept (if any) */}
      {dev && (
        <section className="border-2 border-ink bg-sheet p-5 shadow-[6px_6px_0_#293fd5]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="eyebrow text-cobalt">Developed concept {dev.mock && "· demo"}</span>
              <h2 className="display mt-1 text-[clamp(2rem,4vw,3.2rem)]">{dev.name}</h2>
              <p className="editorial mt-1 text-xl text-ink-2">{dev.proposition}</p>
            </div>
            {versions.length > 1 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="eyebrow mr-1 text-ink-3">Versions</span>
                {versions.map((d, i) => (
                  <button
                    key={d.id}
                    onClick={() => d.id !== dev.id && onRestore(d.id)}
                    aria-pressed={d.id === dev.id}
                    title={d.name}
                    className={`h-8 w-8 border-2 font-mono text-xs ${d.id === dev.id ? "border-ink bg-ink text-paper" : "border-ink/30 bg-white hover:border-cobalt"}`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mt-5">
            <ScalePanels scale={effectiveScale(dev)} edited={dev.scaleEdits} onEdit={(k, val) => onEditScale(dev.id, k, val)} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {dev.mechanismsApplied.map((m, i) => (
              <span key={i} title={m.how} className="border border-cobalt/40 bg-cobalt-50 px-2 py-1 text-xs text-navy">
                <strong>{m.mechanism}</strong> · {m.how}
              </span>
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-2">
            <strong className="text-ink">Emergent value:</strong> {dev.emergentValue}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <span className="mr-auto text-xs text-ink-3">Happy with it? No more rounds needed.</span>
            <Button variant="signal" onClick={onBuild} className="!px-7 !py-3.5 !text-sm">
              On to Build →
            </Button>
          </div>
        </section>
      )}

      {/* Concept cards */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="display text-3xl">{dev ? "Or remix from the directions" : "Three directions"}</h3>
          <button onClick={onBackToSpark} className="eyebrow text-ink-3 hover:text-cobalt">← Change ingredients</button>
        </div>
        <p className="mt-1 text-sm text-ink-2">Pick one, combine several, or write your own. Selecting costs nothing.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {set.concepts.map((c, i) => {
            const on = picked.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => {
                  setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]));
                  setOnBase(false);
                }}
                aria-pressed={on}
                aria-label={`${c.name} (${c.logic}): ${c.idea} ${c.how}`}
                data-active={on}
                style={{ animationDelay: `${i * 80}ms` }}
                className={`crop relative flex animate-pop flex-col border-2 bg-white p-4 text-left transition ${on ? "-translate-y-1 border-cobalt shadow-[5px_5px_0_#293fd5]" : "border-ink/15 hover:-translate-y-1 hover:border-ink hover:shadow-[5px_5px_0_#1c1d24]"}`}
              >
                <span className="flex flex-wrap gap-1">
                  <Tag tone={c.logic === "unconventional" ? "route" : c.logic === "conventional" ? "line" : "cobalt"}>{c.logic}</Tag>
                  <Tag tone="ink">{c.mechanism === "analogy" ? "Borrow" : c.mechanism === "blend" ? "Blend" : "Borrow + Blend"}</Tag>
                </span>
                <span className="mt-3 font-display text-2xl font-bold uppercase leading-none">{c.name}</span>
                <span className="mt-2 text-[0.95rem] font-medium leading-snug">{c.idea}</span>
                <span className="mt-1.5 text-sm leading-snug text-ink-2">{c.how}</span>
                <span className="mt-3 flex flex-wrap gap-1">
                  {c.tags.map((t) => (
                    <span key={t} className="bg-paper px-1.5 py-0.5 text-[0.7rem] text-ink-2">{t}</span>
                  ))}
                </span>
                {on && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center bg-cobalt text-sm text-white">✓</span>}
              </button>
            );
          })}
          <label className="flex flex-col border-2 border-dashed border-ink/40 bg-sheet p-4 focus-within:border-ink">
            <span className="flex items-center gap-2"><OriginBadge origin="human" /><span className="eyebrow text-ink-2">Your own direction</span></span>
            <textarea
              value={ownDir}
              onChange={(e) => {
                setOwnDir(e.target.value);
                if (e.target.value) setOnBase(false);
              }}
              maxLength={240}
              rows={4}
              placeholder="None of these? Describe yours in a line."
              className="mt-2 flex-1 resize-none bg-transparent text-sm outline-none"
            />
          </label>
        </div>
      </section>

      {/* Power-ups */}
      <section className="border-2 border-ink bg-ink p-5 text-paper">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="display text-3xl text-white">Creative power-ups</h3>
          {dev && !dev.refinedFrom && (
            <label className="flex items-center gap-2 text-sm text-cobalt-100">
              <input type="checkbox" checked={onBase} onChange={(e) => setOnBase(e.target.checked)} className="accent-[#f1cf54]" />
              Apply to “{dev.name}”
            </label>
          )}
        </div>
        <p className="mt-1 text-sm text-cobalt-100">Combine as many as fit. Nothing happens until you press the button.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {POWER_UPS.map((p) => {
            const on = powers.includes(p.key);
            const blocked = p.key === "fuse" && !canFuse;
            return (
              <button
                key={p.key}
                onClick={() => {
                  setPowers((x) => (on ? x.filter((k) => k !== p.key) : [...x, p.key]));
                  if (!on) onSay(sayFor[p.key]);
                }}
                aria-pressed={on}
                aria-label={`${p.label} — ${p.mechanism}: ${p.hint}`}
                title={p.hint}
                className={`flex flex-col border-2 p-3 text-left transition ${on ? "border-signal bg-signal text-ink" : "border-white/20 hover:border-signal"} ${blocked && on ? "opacity-60" : ""}`}
              >
                <span className="display text-xl">{p.label}</span>
                <span className={`eyebrow !text-[0.55rem] ${on ? "text-ink/70" : "text-cobalt-100"}`}>{p.mechanism}</span>
                <span className={`mt-1 text-xs leading-snug ${on ? "text-ink/80" : "text-white/70"}`}>{p.hint}</span>
              </button>
            );
          })}
        </div>
        {powers.includes("fuse") && !canFuse && <p className="mt-2 text-sm text-signal">Fuse it needs two concepts (or a concept plus your own direction).</p>}
        {(powers.includes("borrow") || powers.includes("twist")) && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {powers.includes("borrow") && (
              <input value={domain} onChange={(e) => setDomain(e.target.value)} maxLength={60} placeholder="Borrow from… (optional — e.g. airport, coral reef)" className="border-b-2 border-white/40 bg-transparent px-1 py-2 outline-none placeholder:text-white/50 focus:border-signal" />
            )}
            {powers.includes("twist") && (
              <input value={twist} onChange={(e) => setTwist(e.target.value)} maxLength={240} placeholder="Your twist, in a few words" className="border-b-2 border-signal bg-transparent px-1 py-2 outline-none placeholder:text-white/50" />
            )}
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
          <span className="mr-auto text-xs text-cobalt-100">
            {canGo ? `${baseDev ? `Starting from “${baseDev.name}”` : `${picked.length} direction${picked.length === 1 ? "" : "s"}${ownDir.trim() ? " + your own" : ""}`} · one AI call (scale-up included)` : "Pick a direction to remix."}
          </span>
          <button
            disabled={!canGo || (powers.includes("twist") && !twist.trim())}
            onClick={() =>
              onDevelop({
                conceptIds: baseDev ? [] : picked,
                baseDevelopmentId: baseDev?.id ?? null,
                powerUps: effective,
                twist: twist.trim(),
                borrowDomain: domain.trim(),
                ownDirection: baseDev ? "" : ownDir.trim(),
              })
            }
            className="border-2 border-signal bg-signal px-6 py-3 font-display text-xl font-extrabold uppercase text-ink shadow-[0_5px_0_#f1cf54aa] transition hover:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {effective.length ? "Remix my concept →" : "Develop this concept →"}
          </button>
        </div>
      </section>
    </div>
  );
}

/* =============================== 03 · BUILD =============================== */

function BuildRound({
  project,
  v2,
  onSay,
  onEvaluate,
  onRefine,
  onKeep,
  onRestore,
  onRevisit,
  onConfirm,
}: {
  project: ClientProject;
  v2: V2State;
  onSay: (m: BotMoment) => void;
  onEvaluate: () => void;
  onRefine: (p: Record<string, unknown>) => void;
  onKeep: () => void;
  onRestore: (devId: string) => void;
  onRevisit: (r: RoundKey) => void;
  onConfirm: () => void;
}) {
  const dev = activeDev(v2)!;
  const ev = evalFor(v2, dev.id);
  const [choice, setChoice] = useState<string | null>(null);
  const [ownFix, setOwnFix] = useState("");
  const chain = lineage(v2, dev.id);
  const kept = v2.readyToConfirmId === dev.id;
  void onSay;

  if (!ev) {
    return (
      <div className="mt-6 border-2 border-ink bg-sheet p-6">
        <h2 className="display text-3xl">{dev.name}</h2>
        <p className="mt-2 text-ink-2">This version hasn&apos;t been reviewed yet.</p>
        <Button className="mt-4" onClick={onEvaluate}>Review it →</Button>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Review board */}
      <section className="border-2 border-ink bg-sheet shadow-[6px_6px_0_#1c1d24]">
        <div className="blueprint flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink p-5">
          <div className="min-w-0">
            <span className="eyebrow text-cobalt">Design review board {ev.mock && "· demo"}</span>
            <h2 className="display mt-1 text-[clamp(2.2rem,5vw,4rem)]">{dev.name}</h2>
            <p className="editorial mt-1 text-xl text-ink-2">{dev.proposition}</p>
          </div>
          {chain.length > 1 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="eyebrow mr-1 text-ink-3">Versions</span>
              {chain.map((d, i) => (
                <button
                  key={d.id}
                  onClick={() => d.id !== dev.id && onRestore(d.id)}
                  aria-pressed={d.id === dev.id}
                  title={d.refinedFrom ? `Refined: ${d.refinedFrom.refinement}` : d.name}
                  className={`h-8 w-8 border-2 font-mono text-xs ${d.id === dev.id ? "border-ink bg-ink text-paper" : "border-ink/30 bg-white hover:border-cobalt"}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="grid gap-px bg-ink/15 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5 bg-sheet p-5">
            <ScalePanels scale={effectiveScale(dev)} edited={dev.scaleEdits} />
            <div className="grid gap-3 md:grid-cols-2">
              <div className="border-l-4 border-cobalt bg-white p-3">
                <div className="eyebrow text-cobalt">Strongest creative feature</div>
                <p className="mt-1">{ev.strongestFeature}</p>
              </div>
              <div className="border-l-4 border-route bg-white p-3">
                <div className="eyebrow text-route">The challenge</div>
                <p className="editorial mt-1 text-lg leading-snug">“{ev.challenge}”</p>
              </div>
            </div>
          </div>
          <div className="bg-white p-5">
            <Scorecard scores={ev.scores} />
          </div>
        </div>
      </section>

      {/* Challenge & refinement */}
      {!kept && (
        <section>
          <h3 className="display text-3xl">Refine, keep or rewind?</h3>
          <p className="mt-1 text-sm text-ink-2">You decide. Refinements keep the creative value — they don&apos;t play it safe.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {ev.refinements.map((r) => (
              <button
                key={r.id}
                onClick={() => {
                  setChoice(choice === r.id ? null : r.id);
                  setOwnFix("");
                }}
                aria-pressed={choice === r.id}
                className={`border-2 bg-white p-4 text-left transition ${choice === r.id ? "-translate-y-1 border-cobalt shadow-[4px_4px_0_#293fd5]" : "border-ink/15 hover:border-ink"}`}
              >
                <span className="font-display text-xl font-bold uppercase leading-none">{r.title}</span>
                <span className="mt-2 block text-sm text-ink-2">{r.description}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-col gap-2 border-2 border-dashed border-ink/40 bg-sheet p-3 sm:flex-row sm:items-center">
            <OriginBadge origin="human" />
            <input
              value={ownFix}
              onChange={(e) => {
                setOwnFix(e.target.value);
                if (e.target.value) setChoice(null);
              }}
              maxLength={300}
              placeholder="…or your own solution to the challenge"
              className="min-w-0 flex-1 bg-transparent py-1.5 outline-none"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button disabled={!choice && !ownFix.trim()} onClick={() => onRefine({ refinementId: choice, ownSolution: ownFix.trim() })}>
              Apply refinement · 1 AI call
            </Button>
            <Button variant="signal" onClick={onKeep}>Keep this concept ✓</Button>
            <span className="ml-auto flex gap-3 text-sm">
              <button onClick={() => onRevisit("remix")} className="eyebrow text-ink-3 hover:text-cobalt">← Revisit Remix</button>
              <button onClick={() => onRevisit("spark")} className="eyebrow text-ink-3 hover:text-cobalt">← Revisit Spark</button>
            </span>
          </div>
        </section>
      )}

      {/* Novelty & fit — collapsed by default */}
      <details className="border-2 border-ink/20 bg-white p-4">
        <summary className="flex cursor-pointer flex-wrap items-center gap-3">
          <span className="display text-2xl">Novelty & fit</span>
          <span className="flex gap-1" aria-label={`Novelty ${ev.novelty.score} of 5`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className={`h-2.5 w-5 ${n <= ev.novelty.score ? "bg-signal ring-1 ring-ink" : "bg-ink/10"}`} />
            ))}
          </span>
          <span className="text-sm text-ink-3">indicative · {ev.novelty.retrieval === "web_search" ? "checked with web search" : ev.novelty.retrieval === "demo" ? "demo — no retrieval" : "not verified"}{ev.novelty.reusedFrom ? " · reused from earlier review" : ""}</span>
        </summary>
        <p className="mt-3 text-sm">{ev.novelty.reasoning}</p>
        <ul className="mt-3 grid gap-2 md:grid-cols-3">
          {ev.novelty.precedents.map((p, i) => (
            <li key={i} className="border border-ink/10 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{p.name}</strong>
                {p.location && <span className="text-ink-3">{p.location}</span>}
                <Tag tone={p.status === "verified" ? "ok" : p.status === "uncertain" ? "signal" : "line"}>{p.status}</Tag>
              </div>
              <p className="mt-1 text-ink-2">Differs: {p.difference}</p>
              {p.sourceUrl ? (
                <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block break-all text-cobalt underline">{p.sourceTitle || p.sourceUrl} ↗</a>
              ) : (
                <p className="mt-1 text-xs text-ink-3">No verified source.</p>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
          <p><strong>Fit with practice:</strong> {ev.novelty.fit.explanation} <span className="text-ink-3">Gaps: {ev.novelty.fit.capabilityGaps}. Assumes: {ev.novelty.fit.assumptions}</span></p>
          <div>
            <strong>Open technical questions</strong>
            <ul className="mt-1 list-disc pl-5 text-ink-2">{ev.novelty.technicalQuestions.map((q, i) => <li key={i}>{q}</li>)}</ul>
          </div>
        </div>
      </details>

      {/* Final confirmation */}
      {kept && (
        <section className="animate-pop border-4 border-ink bg-signal p-6 shadow-[8px_8px_0_#1c1d24]">
          <span className="eyebrow text-ink">Final confirmation</span>
          <h3 className="display mt-1 text-[clamp(2.4rem,5vw,4rem)]">{dev.name}</h3>
          <p className="mt-1 text-lg">{dev.proposition}</p>
          <p className="mt-3 text-sm"><strong>Journey:</strong> {journeyChain(v2, dev.id).join(" → ")}</p>
          <p className="mt-2 text-sm">
            Next: BOT draws the <strong>architectural concept sheet</strong>
            {v2.mode === "live" ? " (1 image · uses API credit)" : " (pre-made demo illustration)"}. Day, night and rain perspectives are optional and only made when you ask.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              onClick={onConfirm}
              className="border-4 border-ink bg-ink px-8 py-4 font-display text-[clamp(1.4rem,3vw,2.2rem)] font-extrabold uppercase tracking-wide text-signal shadow-[0_7px_0_#000] transition hover:translate-y-[3px] hover:shadow-[0_4px_0_#000]"
            >
              Hard hats on — let&apos;s build ⛑
            </button>
            <button onClick={() => onRestore(dev.id)} className="eyebrow text-ink/70 hover:text-ink">Not yet — keep refining</button>
          </div>
        </section>
      )}
      <p className="text-xs text-ink-3">Indicative AI assessment for early-stage ideation. No engineering, environmental or regulatory validation is implied.{project.data.v2?.mode === "demo" && " Demo content is pre-generated."}</p>
    </div>
  );
}

/* ------------------------------- Misc pieces ------------------------------- */

function Working({ label }: { label: string }) {
  return (
    <div className="mt-6" role="status" aria-live="polite">
      <div className="eyebrow text-cobalt">{label}…</div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="shimmer h-36 border-2 border-ink/10 bg-sheet" style={{ animationDelay: `${i * 120}ms` }} />
        ))}
      </div>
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
          “{project.name ?? "This build"}” was created with the original six-stage studio. Its gallery is unchanged. To use Spark → Remix → Build, start a new build from the same brief and site images.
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
