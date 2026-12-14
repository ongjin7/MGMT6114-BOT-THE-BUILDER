"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { StudioHero } from "@/components/v3/StudioHero";
import { ErrorNote, fmtDate } from "@/components/ui";
import { api, ApiError, type DemoJourney } from "@/lib/client/api";
import { EXAMPLE_BRIEF } from "@/lib/example-brief";
import { UnlockLiveModal } from "@/components/UnlockLiveModal";
import type { ProjectSummary } from "@/lib/project-types";
import { briefSchema } from "@/lib/schemas";

export function Dashboard() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [name, setName] = useState("Jin");
  const [mode, setMode] = useState<"demo" | "live" | null>(null);
  const [unlockable, setUnlockable] = useState(false);
  const [choose, setChoose] = useState(false);
  const [unlock, setUnlock] = useState(false);
  const startLive = () => (mode === "live" ? router.push("/setup?mode=live") : setUnlock(true));
  useEffect(() => {
    api
      .status()
      .then((s) => {
        setMode(s.aiMode);
        setUnlockable(s.liveUnlockable);
      })
      .catch(() => setMode("demo"));
  }, []);

  useEffect(() => {
    api
      .session()
      .then((s) => {
        const first = s.user?.displayName?.split(" ")[0];
        // A warm greeting in sentence case, not a shouted code.
        if (first) setName(first === first.toUpperCase() ? first[0] + first.slice(1).toLowerCase() : first);
      })
      .catch(() => {});
  }, []);

  const remove = async (p: ProjectSummary) => {
    setDeleting(p.id);
    try {
      await api.deleteProject(p.id);
      setProjects((list) => (list ?? []).filter((x) => x.id !== p.id));
      setConfirming(null);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete that project.");
    } finally {
      setDeleting(null);
    }
  };

  const load = useCallback(() => {
    api
      .listProjects()
      .then((r) => {
        setProjects(r.projects);
        setError(null);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not load your projects."));
  }, []);
  useEffect(load, [load]);

  // Published demo journeys (captured from real Live builds; replayed at zero cost).
  const [journeys, setJourneys] = useState<DemoJourney[] | null>(null);
  const [picker, setPicker] = useState(false);
  /** Drafts + published, for reviewers (Live AI unlocked). */
  const [allJourneys, setAllJourneys] = useState<DemoJourney[] | null>(null);
  const manage = async (slot: "A" | "B" | "C", change: { publish?: boolean; name?: string }) => {
    try {
      const r = await api.updateJourney(slot, change);
      setJourneys(r.journeys);
      setAllJourneys(r.all);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update that journey.");
    }
  };
  useEffect(() => {
    api
      .demoJourneys()
      .then((r) => {
        setJourneys(r.journeys);
        setAllJourneys(r.all ?? null);
      })
      .catch(() => setJourneys([]));
  }, []);

  /** Into a free Demo build (never Live AI, so no API cost): a chosen journey, or the example brief. */
  const startDemo = async (journey?: "A" | "B" | "C") => {
    if (starting) return;
    setStarting(true);
    try {
      const brief = briefSchema.parse({ ...EXAMPLE_BRIEF, grossFloorArea: EXAMPLE_BRIEF.grossFloorArea || null });
      const { project } = await api.createProject(journey ? null : brief, journey ? { journey } : { demo: true });
      router.push(`/studio?id=${project.id}`);
      // The page can be kept alive and restored when the visitor comes back: never leave the cards disabled.
      setTimeout(() => setStarting(false), 4000);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not start the demo.");
      setStarting(false);
    }
  };
  // Re-enable on return (Back, bfcache restore or a kept-alive route becoming visible again).
  useEffect(() => {
    const reset = () => setStarting(false);
    window.addEventListener("pageshow", reset);
    return () => {
      window.removeEventListener("pageshow", reset);
      reset();
      // Kept alive while hidden: close transient choosers and dialogs so My Studio reopens clean.
      setChoose(false);
      setPicker(false);
      setUnlock(false);
      setConfirming(null);
    };
  }, []);
  /** Demo Mode from Start creating: straight to Setup, or — once journeys are captured — offer them too. */
  // While the journey list is still loading, open the picker (it fills in) rather than skipping the journeys.
  const chooseDemo = () => (journeys === null || journeys.length ? setPicker((x) => !x) : router.push("/setup?mode=demo"));
  const openChooser = () => {
    setChoose(true);
    setPicker(false);
    document.getElementById("start")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const MOVE: Record<string, string> = { fuse: "Fuse it", borrow: "Borrow it", wild: "Go wild", break: "Break it", twist: "My twist" };
  const removeJourney = async (slot: "A" | "B" | "C") => {
    if (!window.confirm(`Delete demo journey ${slot} (its copied text and images)? Your original Live project is not affected.`)) return;
    try {
      const r = await api.removeJourney(slot);
      setJourneys(r.journeys);
      setAllJourneys(r.all ?? null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not remove that journey.");
    }
  };


  return (
    <AppShell>
      {/* ---------------------------- hero ---------------------------- */}
      <section className="relative overflow-x-clip">
        <div className="page-wrap grid items-center gap-8 pb-10 pt-12 lg:grid-cols-[1fr_1.05fr] lg:pb-4 lg:pt-8">
          <div className="animate-rise">
            <h1 className="max-w-[13ch] font-display text-[clamp(2.8rem,6vw,5.4rem)] font-extrabold leading-[0.92] tracking-[-0.02em]">
              What shall we build today, <span className="text-cobalt">{name}</span>?
            </h1>
            <p className="mt-8 font-display text-[clamp(1.25rem,2.1vw,1.7rem)] lg:mt-6 font-extrabold uppercase tracking-[0.08em]">
              Borrow. Blend. <span className="text-cobalt">Build.</span>
            </p>
            <p className="editorial mt-2 text-[clamp(1.2rem,1.7vw,1.45rem)] leading-snug text-ink-2">Where architectural creativity meets play.</p>
            <div className="mt-9 flex flex-wrap items-center gap-3 lg:mt-7">
              <button
                id="start"
                onClick={() => {
                  setChoose((c) => !c);
                  setPicker(false);
                }}
                aria-expanded={choose}
                className="group inline-flex items-center gap-3 rounded-full bg-ink py-4 pl-7 pr-4 font-mono text-sm uppercase tracking-[0.14em] text-paper shadow-[0_18px_40px_-22px_rgba(28,29,36,.8)] transition hover:bg-cobalt"
              >
                Start creating
                <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-signal text-ink transition group-hover:translate-x-1">→</span>
              </button>
              <Link href="/guide" className="px-2 py-3 text-[0.95rem] font-medium text-ink-2 underline decoration-ink/25 underline-offset-4 transition hover:text-cobalt hover:decoration-cobalt">
                New here? Read the User Guide
              </Link>
            </div>
            {choose && (
              <div className="mt-6 grid max-w-2xl animate-rise gap-3 sm:grid-cols-2" role="dialog" aria-label="Choose how to build">
                <button onClick={chooseDemo} aria-expanded={journeys && journeys.length ? picker : undefined} className={`rounded-2xl bg-white p-5 text-left ring-1 transition hover:-translate-y-0.5 hover:ring-cobalt ${picker ? "ring-2 ring-cobalt" : "ring-ink/10"}`}>
                  <span className="font-display text-xl font-bold uppercase">Demo Mode</span>
                  <span className="mt-1 block text-[0.95rem] text-ink-2">Explore with pre-generated content. No password, no AI costs.</span>
                </button>
                <button
                  onClick={startLive}
                  disabled={!unlockable && mode !== "live"}
                  className="rounded-2xl bg-ink p-5 text-left text-paper transition hover:-translate-y-0.5 hover:bg-cobalt disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:bg-ink"
                >
                  <span className="flex items-center gap-2 font-display text-xl font-bold uppercase">
                    Live AI Mode
                    <span className="rounded-full bg-signal px-2 py-0.5 font-sans text-xs font-semibold normal-case text-ink">{mode === "live" ? "Unlocked" : "Access code"}</span>
                  </span>
                  <span className="mt-1 block text-[0.95rem] text-paper/75">
                    {unlockable || mode === "live" ? "BOT's AI-powered studio: bespoke inspirations, concepts and sketches." : "Not available on this server yet."}
                  </span>
                </button>
              </div>
            )}
            <UnlockLiveModal open={unlock} onClose={() => setUnlock(false)} onUnlocked={() => router.push("/setup?mode=live")} />
            {choose && picker && (journeys === null || journeys.length > 0) && (
              <div className="mt-4 max-w-2xl animate-rise" role="dialog" aria-label="Choose a demo">
                <p className="text-[0.95rem] font-semibold text-ink">Demo Mode — free, no AI calls</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <button
                    onClick={() => router.push("/setup?mode=demo")}
                    className="flex items-center gap-3 rounded-2xl bg-white p-2 pr-4 text-left ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:ring-cobalt/50"
                  >
                    <span className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-paper font-display text-2xl text-ink-2">✎</span>
                    <span className="min-w-0">
                      <span className="block font-display text-lg font-bold uppercase leading-tight">Start from a brief</span>
                      <span className="block text-sm text-ink-2">Edit a sample brief in Project Setup</span>
                    </span>
                  </button>
                  {journeys === null && <div className="shimmer h-20 rounded-2xl bg-paper-2" aria-label="Loading demo journeys" />}
                  {(journeys ?? []).map((j) => (
                    <button
                      key={j.slot}
                      onClick={() => router.push(`/setup?mode=demo&journey=${j.slot}`)}
                      disabled={starting}
                      className="group flex items-center gap-3 overflow-hidden rounded-2xl bg-white p-2 pr-4 text-left ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:ring-cobalt/50 disabled:opacity-60"
                    >
                      <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[#121319]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {j.cover && <img src={`${j.cover}?w=320`} alt="" className="h-full w-full object-cover" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-display text-lg font-bold uppercase leading-tight">{j.name ?? j.concept ?? `Journey ${j.slot}`}</span>
                        {j.subtitle ? (
                          <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-ink-2">{j.subtitle}</span>
                        ) : (
                          <span className="block truncate text-sm text-ink-2">
                            {j.ingredients.join(" + ")}
                            {j.moves.length > 0 && ` → ${j.moves.map((m) => MOVE[m] ?? m).join(" + ")}`}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {mode === "live" && (
              <p className="mt-4 flex items-center gap-2 text-sm text-ink-2">
                <span className="h-2 w-2 rounded-full bg-ok" aria-hidden />
                Live AI is unlocked on this browser. Demo Mode is always free.
              </p>
            )}
          </div>
          <StudioHero />
        </div>
      </section>

      {/* ------------------------- your projects ------------------------- */}
      <section id="projects" className="page-wrap scroll-mt-20 pb-24 pt-2">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-extrabold uppercase tracking-tight">Your projects</h2>
          {projects && projects.length > 0 && <span className="font-mono text-sm text-ink-3">{String(projects.length).padStart(2, "0")}</span>}
        </div>

        {error && <ErrorNote message={error} onRetry={load} className="mt-6" />}

        {!projects && !error && (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="shimmer aspect-[3/2] rounded-[28px] bg-paper-2" />)}
          </div>
        )}

        {projects?.length === 0 && (
          <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl bg-white/50 px-6 py-14 text-center">
            <p className="font-display text-2xl font-bold uppercase">Your first project will live here</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button onClick={openChooser} className="rounded-full bg-ink px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-paper hover:bg-cobalt">Start creating</button>
            </div>
          </div>
        )}

        {projects && projects.length > 0 && (
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p, i) => (
              <li key={p.id} className="group/card relative min-w-0 animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
                <Link href={`/concept?id=${p.id}`} className="block overflow-hidden rounded-[28px] bg-white shadow-[0_24px_60px_-40px_rgba(28,29,36,.6)] transition duration-500 hover:shadow-[0_30px_70px_-34px_rgba(23,37,143,.55)]">
                  <div className="relative aspect-[3/2] overflow-hidden bg-[#121319]">
                    {p.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb(p.coverUrl, 960)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover/card:scale-[1.04]" />
                    ) : (
                      <div className="blueprint-dark flex h-full items-center justify-center">
                        <span className="font-display text-6xl font-extrabold uppercase text-cobalt-100/30">{(p.conceptName ?? p.name).slice(0, 2)}</span>
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                      <h3 className="font-display text-2xl font-extrabold uppercase leading-[0.95] tracking-tight text-white">{p.conceptName ?? p.name}</h3>
                      <p className="mt-1.5 truncate text-sm text-white/75">
                        {p.conceptName && p.name !== p.conceptName ? `${p.name} · ` : ""}
                        {p.buildingType}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-5 py-3 font-mono text-[0.66rem] uppercase tracking-[0.14em] text-ink-3 sm:px-6">
                    <span>{fmtDate(p.updatedAt)}</span>
                    <span className="text-cobalt transition group-hover/card:translate-x-1">Open →</span>
                  </div>
                </Link>
                {confirming === p.id ? (
                  <div role="alertdialog" aria-label={`Delete ${p.name}?`} className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-[28px] bg-paper/95 p-6 text-center backdrop-blur-sm">
                    <p className="font-display text-2xl font-bold uppercase">Delete “{p.name}”?</p>
                    <p className="max-w-xs text-sm text-ink-2">This permanently removes the project, its history and its images.</p>
                    <div className="flex gap-3">
                      <button type="button" onClick={() => remove(p)} disabled={deleting === p.id} className="rounded-full bg-[#c4321f] px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-white disabled:opacity-60">
                        {deleting === p.id ? "Deleting…" : "Delete forever"}
                      </button>
                      <button type="button" onClick={() => setConfirming(null)} disabled={deleting === p.id} className="rounded-full px-5 py-2.5 font-mono text-xs uppercase tracking-wider ring-1 ring-ink/20">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : mode !== "live" ? null : (
                  <button
                    type="button"
                    onClick={() => setConfirming(p.id)}
                    aria-label={`Delete ${p.name}`}
                    title="Delete project"
                    className="absolute right-3 top-3 z-10 inline-flex min-h-11 items-center rounded-full bg-white/90 px-3.5 font-mono text-[10px] sm:right-4 sm:top-4 sm:min-h-0 sm:py-1.5 uppercase tracking-wider text-ink-2 shadow-sm transition hover:text-[#c4321f] focus-visible:opacity-100 sm:opacity-0 sm:group-hover/card:opacity-100"
                  >
                    Delete
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {mode === "live" && allJourneys && (
          <div className="mt-14 border-t border-ink/10 pt-6">
            <h3 className="font-display text-xl font-bold uppercase tracking-tight">Demo journeys <span className="ml-2 align-middle text-sm font-normal normal-case text-ink-2">Captured Live builds · drafts stay hidden until published</span></h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-3">
              {(["A", "B", "C"] as const).map((slot) => {
                const j = allJourneys.find((x) => x.slot === slot);
                return (
                  <li key={slot} className="rounded-2xl bg-white p-4 ring-1 ring-ink/10">
                    <p className="flex items-center justify-between text-sm font-semibold text-ink-2">
                      Journey {slot}
                      {j && <span className={`rounded-full px-2 py-0.5 text-xs ${j.published ? "bg-ok/10 text-ok" : "bg-signal-50 text-ink"}`}>{j.published ? "Published" : "Draft"}</span>}
                    </p>
                    {j ? (
                      <>
                        <p className="mt-1 truncate font-display text-lg font-bold uppercase">{j.name ?? j.concept ?? "Untitled"}</p>
                        <p className="truncate text-sm text-ink-2">{j.ingredients.join(" + ")}</p>
                        <p className="mt-1 text-sm text-ink-2">Views: {j.views.map((v) => v.replace("_", " ")).join(", ") || "none"}</p>
                        {(j.operator || j.corrections > 0) && (
                          <p className="mt-1 text-sm text-ink-2">
                            {j.operator && "Selections by test operator"}
                            {j.operator && j.corrections > 0 && " · "}
                            {j.corrections > 0 && `${j.corrections} reviewed corrections`}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button onClick={() => startDemo(slot)} className="rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-paper hover:bg-cobalt">Preview</button>
                          <button onClick={() => manage(slot, { publish: !j.published })} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink ring-1 ring-ink/25 hover:ring-cobalt">
                            {j.published ? "Unpublish" : "Publish"}
                          </button>
                          <button
                            onClick={() => {
                              const name = window.prompt("Name this demo journey", j.name ?? j.concept ?? "");
                              if (name && name.trim()) manage(slot, { name: name.trim() });
                            }}
                            className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink ring-1 ring-ink/25 hover:ring-cobalt"
                          >
                            Rename
                          </button>
                          <button onClick={() => removeJourney(slot)} className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink-2 hover:text-[#c4321f]">Delete</button>
                        </div>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-ink-2">Empty — save a finished Live project from its Concept Gallery.</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </AppShell>
  );
}

/** A resized copy for cards (only our own private asset URLs support ?w=). */
function thumb(url: string, w: 320 | 640 | 960) {
  return url.startsWith("/api/assets/") && !url.includes("?") ? `${url}?w=${w}` : url;
}
