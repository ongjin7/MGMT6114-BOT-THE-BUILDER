"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { Button, ButtonLink, ErrorNote } from "@/components/ui";
import { Icon } from "@/components/v2/Icon";
import { Scorecard } from "@/components/v2/parts";
import { Sketch } from "@/components/v3/Sketch";
import { DOMAIN, DOMAIN_OF, Illustration } from "@/components/v3/Illustration";
import { shortNote } from "@/lib/sketch";
import { Bot, Disclosure, DnaStrip, GhostButton, PowerIcon, PrimaryCta, SlimProgress, Token } from "@/components/v3/kit";
import { api, ApiError, newest } from "@/lib/client/api";
import type { ClientProject } from "@/lib/project-types";
import type { DiagramSpec } from "@/lib/diagrams";
import { botLine, type BotMoment } from "@/lib/v2/bot-lines";
import { activeDev, activeSet, designDna, effectiveScale, evalFor, lineage } from "@/lib/v2/logic";
import { POWER_UPS, type Development, type Ingredient, type PowerUpKey, type RoundKey, type V2State } from "@/lib/v2/types";
import { drawWildcard } from "@/lib/v2/wildcards";

type Pending = { label: string; moment: BotMoment; body: Record<string, unknown> } | null;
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
            <div className="mt-8"><PrimaryCta onClick={() => act("Gathering inspirations", "sparkLoading", { ...base, action: "spark" })}>Start with BOT</PrimaryCta></div>
          )}

        </div>
      </div>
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

  const objects: { key: string; name: string; diagram?: DiagramSpec }[] = [
    ...(base ? [{ key: base.id, name: base.name, diagram: base.diagram }] : []),
    ...set.concepts.filter((c) => picked.includes(c.id)).map((c) => ({ key: c.id, name: c.name, diagram: c.diagram })),
    ...(ownDir.trim() ? [{ key: "own", name: "Your direction" }] : []),
  ];
  const canFuse = objects.length >= 2;
  const effective = powers.filter((p) => (p === "fuse" ? canFuse : p === "twist" ? !!twist.trim() : true));
  const canGo = objects.length > 0 && !(powers.includes("twist") && !twist.trim());
  const toggleP = (k: PowerUpKey) => {
    const on = powers.includes(k);
    setPowers((x) => (on ? x.filter((p) => p !== k) : [...x, k]));
    if (!on) onSay(sayFor[k]);
  };

  return (
    <div className="mt-10">
      {!base && (
        <>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight">Three directions</h2>
            <span className="text-sm text-ink-3">Pick one, combine two, or bring your own</span>
            <button onClick={onBackToSpark} className="ml-auto font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-cobalt">← Change ingredients</button>
          </div>
          <div className="mt-8 grid gap-10 md:grid-cols-3">
            {set.concepts.map((c, i) => {
              const on = picked.includes(c.id);
              return (
                <article key={c.id} style={{ animationDelay: `${i * 90}ms` }} className="flex animate-rise flex-col">
                  <button
                    onClick={() => setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]))}
                    aria-pressed={on}
                    aria-label={`${c.name}: ${c.idea}`}
                    className={`group relative rounded-[28px] p-3 text-left transition ${on ? "bg-white shadow-[0_24px_50px_-28px_rgba(23,37,143,.6)] ring-2 ring-cobalt" : "hover:bg-white/70"}`}
                  >
                    <Sketch
                      kind="morph"
                      spec={c.diagram}
                      text={{
                        source: c.tags[0],
                        principle: shortNote(set.ingredients.find((i) => i.name === c.tags[0])?.principle || c.idea, 26),
                      }}
                      className="h-60 w-full transition duration-500 group-hover:scale-[1.02]"
                    />
                    {on && <span className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-cobalt text-sm text-white">✓</span>}
                    <div className="px-2 pb-2">
                      <span className={`eyebrow ${c.logic === "unconventional" ? "text-route" : c.logic === "hybrid" ? "text-cobalt" : "text-ink-3"}`}>{LOGIC_LABEL[c.logic]}</span>
                      <h3 className="mt-1 font-display text-3xl font-bold uppercase leading-none tracking-tight">{c.name}</h3>
                      <p className="mt-2 text-[1.02rem] leading-snug text-ink-2">{c.idea}</p>
                    </div>
                  </button>
                  <button onClick={() => setWhy(why === c.id ? null : c.id)} className="mt-2 self-start px-5 font-mono text-[0.68rem] uppercase tracking-wider text-ink-3 hover:text-cobalt" aria-expanded={why === c.id}>
                    {why === c.id ? "− Hide reasoning" : "+ How it works"}
                  </button>
                  {why === c.id && (
                    <div className="animate-rise px-5 pt-2 text-sm text-ink-2">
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

      {/* The workbench */}
      {(objects.length > 0 || base) && (
        <section className="drafting mt-12 animate-rise rounded-[32px] p-6 ring-1 ring-ink/10 sm:p-10" aria-label="Workbench">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <span className="eyebrow text-cobalt">The workbench</span>
              <h3 className="font-display text-2xl font-bold uppercase tracking-tight">{base ? `Remix “${base.name}”` : "Plan your remix"}</h3>
            </div>
            {onCancel && <button onClick={onCancel} className="font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-ink">Cancel</button>}
          </div>

          {/* objects on the bench + planned-effect stickers (decorative previews, not results) */}
          <div className="relative mt-6 flex min-h-[240px] flex-wrap items-center justify-center" style={{ gap: powers.includes("fuse") && canFuse ? "0rem" : "3rem" }}>
            {objects.map((o, i) => (
              <div key={o.key} className={`relative transition-all duration-700 ${i === 0 ? "animate-[slide-in-left_.5s_ease-out]" : "animate-[slide-in-right_.5s_ease-out]"}`}>
                {o.diagram ? (
                  <div className="relative">
                    <Sketch kind="elevation" spec={o.diagram} className={objects.length > 1 ? "h-60 w-64" : "h-72 w-72"} />
                    {i === 0 && powers.includes("break") && <span aria-hidden className="absolute inset-y-6 left-1/2 border-l-2 border-dashed border-route" />}
                  </div>
                ) : (
                  <div className="hand flex h-56 w-72 items-center justify-center p-6 text-center text-3xl text-ink-2">“{ownDir}”</div>
                )}
                <p className="text-center font-display text-lg font-bold uppercase">{o.name}</p>
              </div>
            ))}
            {powers.includes("wild") && <span aria-hidden className="absolute right-[12%] top-2 flex h-14 w-14 animate-[pop_.4s_ease-out,orbit_8s_linear_infinite] items-center justify-center rounded-full bg-route text-2xl font-extrabold text-white">?</span>}
            {powers.includes("borrow") && (
              <span aria-hidden className="absolute left-[6%] top-6 flex animate-[slide-in-left_.5s_ease-out] items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-3 text-sm shadow ring-1 ring-ink/10">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cobalt-50 text-cobalt"><PowerIcon k="borrow" className="h-5 w-5" /></span>
                {domain || "a new domain"}
              </span>
            )}
            {powers.includes("twist") && twist && <span aria-hidden className="hand absolute bottom-4 right-[8%] max-w-[16rem] rotate-[-4deg] animate-pop text-2xl text-route">“{twist}”</span>}
          </div>
          <p className="text-center text-xs text-ink-3">{powers.length ? "Planned moves — nothing changes until you remix" : "Add a power-up, or develop it as it is"}</p>

          {/* toolbar */}
          <div role="toolbar" aria-label="Creative power-ups" className="mx-auto mt-6 flex max-w-3xl flex-wrap items-start justify-center gap-2 rounded-full bg-white/90 p-2 ring-1 ring-ink/10">
            {POWER_UPS.map((p) => {
              const on = powers.includes(p.key);
              const disabled = p.key === "fuse" && !canFuse && !on;
              return (
                <button
                  key={p.key}
                  onClick={() => toggleP(p.key)}
                  disabled={disabled}
                  aria-pressed={on}
                  title={`${p.hint}${disabled ? " (needs two directions)" : ""}`}
                  aria-label={`${SHORT[p.key]}: ${p.hint}`}
                  className={`flex items-center gap-2 rounded-full px-4 py-2.5 transition ${on ? "bg-ink text-signal" : "text-ink-2 hover:bg-cobalt-50 hover:text-cobalt"} disabled:opacity-35`}
                >
                  <PowerIcon k={p.key} className="h-5 w-5" />
                  <span className="font-mono text-[0.72rem] uppercase tracking-wider">{SHORT[p.key]}</span>
                </button>
              );
            })}
            {powers.length > 0 && (
              <button onClick={() => setPowers([])} title="Clear the planned moves" className="flex items-center gap-2 rounded-full px-4 py-2.5 text-ink-3 hover:text-route">
                <PowerIcon k="undo" className="h-5 w-5" />
                <span className="font-mono text-[0.72rem] uppercase tracking-wider">Undo</span>
              </button>
            )}
          </div>
          {(powers.includes("borrow") || powers.includes("twist")) && (
            <div className="mx-auto mt-4 flex max-w-2xl flex-col gap-3 sm:flex-row">
              {powers.includes("borrow") && <input value={domain} onChange={(e) => setDomain(e.target.value)} maxLength={60} placeholder="Borrow from… (optional)" className="flex-1 rounded-full bg-white px-4 py-2 text-sm outline-none ring-1 ring-ink/15 focus:ring-cobalt" />}
              {powers.includes("twist") && <input value={twist} onChange={(e) => setTwist(e.target.value)} maxLength={240} placeholder="Your twist, in a few words" className="hand flex-1 rounded-full bg-white px-4 py-1 text-xl outline-none ring-1 ring-signal focus:ring-2" />}
            </div>
          )}

          <div className="mt-8 flex flex-col items-center gap-2">
            <PrimaryCta
              disabled={!canGo}
              onClick={() =>
                onDevelop({
                  conceptIds: base ? picked : picked,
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
  const sources = parent ? [{ name: parent.name, diagram: parent.diagram }] : set.concepts.filter((c) => dev.inputs.conceptIds.includes(c.id)).map((c) => ({ name: c.name, diagram: c.diagram }));
  const actions = dev.refinedFrom ? [dev.refinedFrom.origin === "human" ? "Your refinement" : "Refined"] : dev.inputs.powerUps.map((p) => SHORT[p]);
  const chain = lineage(v2, dev.id);
  const scale = effectiveScale(dev);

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

      {/* before → action → after */}
      <section className="mt-8 grid items-center gap-6 md:grid-cols-[1fr_auto_1.4fr]" aria-label="Transformation">
        <div className="text-center">
          <div className="flex justify-center gap-2">
            {sources.map((s) => (s.diagram ? <Sketch key={s.name} kind="elevation" spec={s.diagram} className={`opacity-45 ${sources.length > 1 ? "h-44 w-40" : "h-60 w-56"}`} /> : null))}
          </div>
          <p className="mt-1 font-mono text-xs uppercase tracking-wider text-ink-3">Before · {sources.map((s) => s.name).join(" + ") || "Your direction"}</p>
        </div>
        <div className="flex flex-col items-center gap-2">
          {actions.length ? actions.map((a) => {
            const k = (Object.keys(SHORT) as PowerUpKey[]).find((x) => SHORT[x] === a);
            return (
              <span key={a} className="flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-signal">
                {k && <PowerIcon k={k} className="h-4 w-4" />}
                <span className="font-mono text-[0.68rem] uppercase tracking-wider">{a}</span>
              </span>
            );
          }) : <span className="rounded-full bg-cobalt-50 px-3 py-1.5 font-mono text-[0.68rem] uppercase text-cobalt">Developed</span>}
          <span aria-hidden className="text-3xl text-route md:rotate-0">→</span>
        </div>
        <div className="text-center">
          <Sketch kind="street" spec={dev.diagram} text={{ feature: shortNote(dev.dna.at(-1), 26) }} palette="day" className="mx-auto aspect-[13/9] w-full max-w-xl animate-pop overflow-hidden rounded-3xl" />
          <h2 className="font-display text-[clamp(2rem,4vw,3.2rem)] font-extrabold uppercase leading-none tracking-tight">{dev.name}</h2>
          <p className="mt-1 text-ink-2">{dev.proposition}</p>
        </div>
      </section>

      <p className="editorial mx-auto mt-8 max-w-3xl text-center text-2xl leading-snug">“{dev.change}”</p>

      {/* whole-building scale-up */}
      <section className="mt-14 grid items-center gap-10 md:grid-cols-[1.15fr_1fr]" aria-label="Whole-building scale-up">
        <Sketch kind="section" spec={dev.diagram} text={{ home: shortNote(scale.micro, 22), spaces: shortNote(scale.meso, 22), building: shortNote(scale.macro, 22) }} className="aspect-[22/15] w-full" />
        <div className="space-y-7">
          <ScaleItem label="The Home" sub="Micro · individual experience" text={scale.micro} edited={!!dev.scaleEdits.micro} art={null} onEdit={(v) => onEditScale(dev.id, "micro", v)} />
          <ScaleItem label="The Spaces" sub="Meso · shared spaces" text={scale.meso} edited={!!dev.scaleEdits.meso} art={null} onEdit={(v) => onEditScale(dev.id, "meso", v)} />
          <ScaleItem label="The Building" sub="Macro · whole building & context" text={scale.macro} edited={!!dev.scaleEdits.macro} art={null} onEdit={(v) => onEditScale(dev.id, "macro", v)} />
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-2xl text-center">
        <span className="eyebrow text-cobalt">What makes it special?</span>
        <p className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2.1rem)] font-bold uppercase leading-tight">{dev.emergentValue}</p>
      </section>

      <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
        <GhostButton icon={<PowerIcon k="undo" className="h-4 w-4" />} onClick={onUndo}>Undo</GhostButton>
        <GhostButton icon={<PowerIcon k="wild" className="h-4 w-4" />} onClick={onAgain}>Remix again</GhostButton>
        <PrimaryCta onClick={onBuild}>Continue to Build</PrimaryCta>
      </div>
      <div className="mt-4 text-center">
        <button onClick={onOther} className="font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-cobalt">Other directions</button>
      </div>

      <div className="mx-auto mt-12 max-w-4xl">
        <Disclosure title="Why it works" meta="mechanisms & transformations">
          <ul className="space-y-2 text-sm">
            {dev.mechanismsApplied.map((m, i) => <li key={i}><strong>{m.mechanism}:</strong> <span className="text-ink-2">{m.how}</span></li>)}
            {dev.transformations.map((t, i) => <li key={`t${i}`} className="text-ink-2">• {t}</li>)}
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
    <article className="flex gap-4" title={sub}>
      {art && <div className="shrink-0">{art}</div>}
      <div className="min-w-0">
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
  const [choice, setChoice] = useState<string | null>(null);
  const [own, setOwn] = useState<string | null>(null);
  const chain = useMemo(() => lineage(v2, dev.id), [v2, dev.id]);
  const scale = effectiveScale(dev);
  const live = project.projectMode === "live";

  if (!ev) {
    return (
      <div className="mt-12 text-center">
        <Sketch kind="elevation" spec={dev.diagram} className="mx-auto h-64 w-64" />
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
          <Sketch kind="street" spec={dev.diagram} text={{ feature: shortNote(dev.dna.at(-1), 26) }} palette="day" className="aspect-[13/9] w-full overflow-hidden rounded-2xl" />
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
            <PrimaryCta onClick={onConfirm} className="mt-4 w-full justify-center sm:w-auto">Hard hats on — let&apos;s build</PrimaryCta>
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
