"use client";
import { siteRefs } from "@/lib/site-refs";
import { AESTHETIC_LEVELS, FUNCTION_LEVELS, levelOf } from "@/lib/brief-guide";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { DecisionList, Precedents } from "@/components/studio-parts";
import { GenerationStage } from "@/components/v3/GenerationStage";
import { Button, ButtonLink, ErrorNote, Spinner, Tag, fmtDate } from "@/components/ui";
import { api, ApiError, newest } from "@/lib/client/api";
import type { ClientProject, ConfirmedConcept } from "@/lib/project-types";
import type { V2ConfirmedExtras } from "@/lib/v2/logic";
import { scaleNames } from "@/lib/v2/scale-names";
import { editorialCopy } from "@/lib/editorial-copy";
import { Illustration } from "@/components/v3/Illustration";
import { ConceptPoster, SketchFrame } from "@/components/v3/SketchFrame";
import { DesignScorecard, Disclosure, DnaStrip, SectionHead } from "@/components/v3/kit";
import type { SketchRecord } from "@/lib/v2/types";
import { POWER_UPS } from "@/lib/v2/types";
import type { ImageKind } from "@/lib/schemas";

function ViewIcon({ k }: { k: ImageKind }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
      {k === "concept_sheet" && (<><rect x="4" y="7" width="24" height="18" rx="1" {...p} /><path d="M16 7v18M8 21V13l4-2v10M20 13h5M20 17h5M20 21h3" {...p} /></>)}
      {k === "day" && (<><circle cx="16" cy="16" r="5" {...p} /><path d="M16 4v3M16 25v3M4 16h3M25 16h3M7.5 7.5l2 2M22.5 22.5l2 2M7.5 24.5l2-2M22.5 9.5l2-2" {...p} /></>)}
      {k === "night" && (<path d="M21 6a10 10 0 1 0 5 17A9 9 0 0 1 21 6z" {...p} />)}
      {k === "rain" && (<><path d="M9 17h14a5 5 0 0 0 0-10 7 7 0 0 0-13-1 5 5 0 0 0-1 11z" {...p} /><path d="M11 21l-2 5M17 21l-2 5M23 21l-2 5" {...p} /></>)}
    </svg>
  );
}

/** Subtle reveal: BOT celebrates briefly without stealing the stage from the architecture. */
function Celebration() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 6500);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div role="status" className="fixed bottom-6 left-6 z-40 flex animate-pop items-end gap-3">
      <BotMascot className="h-16 w-12 animate-[bob_1.2s_ease-in-out_infinite]" />
      <p className="rounded-2xl rounded-bl-sm bg-white px-4 py-2.5 font-display text-lg font-semibold shadow-[0_12px_30px_-16px_rgba(28,29,36,.6)] ring-1 ring-ink/10">Look what we built together.</p>
    </div>
  );
}

const TABS: { kind: ImageKind; label: string; icon: string; blurb: string }[] = [
  { kind: "concept_sheet", label: "Concept Sheet", icon: "▦", blurb: "The whole building and the principle that shapes it." },
  { kind: "day", label: "Day", icon: "☀", blurb: "The building in realistic daylight, in its setting." },
  { kind: "night", label: "Night", icon: "☾", blurb: "Architectural lighting and atmosphere after dark — an edit of the Day view." },
  { kind: "rain", label: "Rain", icon: "☂", blurb: "How the building meets weather and landscape — an edit of the Day view." },
];

/** A real architectural image — not an older Demo build's programmatic placeholder drawing. */
const isCaptured = (img?: { contentType?: string }) => !!img && !String(img.contentType ?? "").includes("svg");

type ImgState = { status: "idle" | "running" | "error"; error?: string; startedAt?: number };

/**
 * One component instance per project. With cacheComponents, Next keeps this route alive (hidden) when the
 * user leaves it and reuses it for the next /concept?id=…; keying by id gives each project fresh state, so
 * nothing transient (open dialogs, selected view, reveal flags) leaks from one project to another.
 */
export function ConceptViewForProject() {
  const id = useSearchParams().get("id");
  return <ConceptView key={id ?? "none"} />;
}

export function ConceptView() {
  const params = useSearchParams();
  const id = params.get("id");
  const reveal = params.get("reveal") === "1";
  const revealed = reveal || params.get("revealed") === "1";
  const router = useRouter();
  const [project, setProject] = useState<ClientProject | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [imgs, setImgs] = useState<Partial<Record<ImageKind, ImgState>>>({});
  const [tab, setTab] = useState<ImageKind>("concept_sheet");
  const [saveOpen, setSaveOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  // This route is kept alive (hidden) when the user navigates away: close its dialogs on the way out,
  // so returning by Back/Forward never re-shows a dialog from an earlier visit.
  useEffect(
    () => () => {
      setReturnOpen(false);
      setSaveOpen(false);
    },
    [],
  );
  const [justSaved, setJustSaved] = useState(false);
  const flow = useRef(false);
  const liveRef = useRef(false);
  // Final reveal stage: real milestones — the concept sheet request, then the image download.
  const [phase, setPhase] = useState<"drawing" | "loading" | "opening" | "error" | null>(null);

  const accept = useCallback((p: ClientProject) => {
    liveRef.current = p.projectMode === "live";
    setProject((cur) => newest(cur, p));
  }, []);

  const load = useCallback(async () => {
    if (!id) return null;
    try {
      const { project } = await api.getProject(id);
      accept(project);
      setLoadError(null);
      return project;
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "Could not load this project.");
      return null;
    }
  }, [id, accept]);

  // While this page is shown: background waits stop when it is hidden or left (route kept alive).
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  /** The server is still drawing this view (lost reply, refresh, another tab): wait for it — never pay twice. */
  const waitForImage = useCallback(
    async (kind: ImageKind): Promise<ClientProject | null> => {
      for (;;) {
        await new Promise((r) => setTimeout(r, 5000));
        if (!alive.current) return null;
        const p = await load();
        if (!p) continue; // offline or a hiccup: keep checking while the page is open
        if (p.data.images[kind] || !p.data.pendingImages[kind]) return p; // finished, or the server gave up (lock expired)
      }
    },
    [load],
  );

  const generate = useCallback(
    async (kind: ImageKind, conceptVersion: number) => {
      setImgs((s) => ({ ...s, [kind]: { status: "running", startedAt: Date.now() } }));
      try {
        const { project } = await api.image(id!, kind, conceptVersion, liveRef.current);
        accept(project);
        setImgs((s) => ({ ...s, [kind]: { status: "idle" } }));
        return project;
      } catch (e) {
        setImgs((s) => ({ ...s, [kind]: { status: "error", error: e instanceof ApiError ? `${e.message}${e.ref ? ` (reference ${e.ref})` : ""}` : "Image generation failed." } }));
        // The server may have finished (or still be finishing) after this page stopped waiting.
        let p = await load();
        if (p && !p.data.images[kind] && p.data.pendingImages[kind]) {
          setImgs((s) => ({ ...s, [kind]: { status: "running", startedAt: Date.now() } }));
          p = await waitForImage(kind);
          if (!p?.data.images[kind]) setImgs((s) => ({ ...s, [kind]: { status: "error", error: "The drawing didn't finish. Your confirmed concept is saved — try again." } }));
        }
        if (p?.data.images[kind]) {
          setImgs((s) => ({ ...s, [kind]: { status: "idle" } }));
          return p;
        }
        return null;
      }
    },
    [id, accept, load, waitForImage],
  );

  // Reveal: after "Bring it to life", generate ONLY the concept sheet. Day/night/rain wait for an explicit request.
  const drawSheet = useCallback(
    (p: ClientProject) => {
      const done = () => router.replace(`/concept?id=${p.id}&revealed=1`);
      const existing = p.data.images.concept_sheet;
      setPhase(existing ? "loading" : "drawing");
      // Already drawing on the server (refresh, another tab): wait for that drawing instead of starting another.
      const sheet = existing
        ? Promise.resolve(p)
        : p.data.pendingImages.concept_sheet
          ? waitForImage("concept_sheet")
          : generate("concept_sheet", p.data.concept!.conceptVersion);
      sheet.then((np) => {
        const url = np?.data.images.concept_sheet?.url;
        // Demo path without a captured sheet: open the gallery's preview board, not an error.
        if (!np && p.projectMode !== "live") return (setPhase(null), done());
        if (!np || (!url && !np.data.pendingImages.concept_sheet)) return setPhase("error");
        if (!url) return (setPhase(null), done());
        setPhase("loading");
        // Preload so the gallery opens on a finished image — but never wait more than 15 s for it.
        let settled = false;
        const open = () => {
          if (settled) return;
          settled = true;
          setPhase("opening");
          done();
          requestAnimationFrame(() => setPhase(null));
        };
        const img = new Image();
        img.onload = img.onerror = open;
        setTimeout(open, 15_000);
        img.src = url;
      });
    },
    [generate, router, waitForImage],
  );
  useEffect(() => {
    load().then((p) => {
      if (!p || flow.current || !reveal || !p.data.concept) return;
      flow.current = true;
      drawSheet(p);
    });
  }, [load, reveal, drawSheet]);

  // Demo builds (guided journeys and free play) load the captured Day/Night/Rain too — copies of saved
  // images, no AI call. If none were captured, the request fails quietly and the view says so.
  const journeyViews = useRef(false);
  const [preparingViews, setPreparingViews] = useState(false);
  useEffect(() => {
    if (!project || journeyViews.current || reveal || phase) return;
    if (project.projectMode === "live" || !project.data.concept?.conceptVersion) return;
    journeyViews.current = true;
    const v = project.data.concept.conceptVersion;
    const missing = (["day", "night", "rain"] as const).filter((k) => !project.data.images[k] && !project.data.pendingImages[k]);
    if (!missing.length) return;
    setPreparingViews(true);
    (async () => {
      for (const k of missing) {
        if (!(await generate(k, v))) break; // night and rain are edits of day: stop if one is missing
      }
      setPreparingViews(false);
    })();
  }, [project, reveal, phase, generate]);

  // Connection back after a drop: catch up with whatever the server finished meanwhile.
  useEffect(() => {
    const back = () => void load();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [load]);
  // While another request is generating an image, check back periodically.
  const serverPending = project ? Object.keys(project.data.pendingImages).length : 0;
  useEffect(() => {
    if (!serverPending) return;
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [serverPending, load]);

  useEffect(() => {
    if (!project?.unsavedChanges || !project.data.concept) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [project?.unsavedChanges, project?.data.concept]);

  const guardNav = (href: string) =>
    !project?.unsavedChanges || !project.data.concept || href.startsWith("/concept") || href.startsWith("/studio") ||
    window.confirm("This build hasn't been saved to My Studio. Leave without saving?");

  if (!id) {
    return (
      <AppShell>
        <div className="p-12 text-center">
          <p>No project selected.</p>
          <ButtonLink href="/" className="mt-4">My Studio</ButtonLink>
        </div>
      </AppShell>
    );
  }

  const c = project?.data.concept;
  const pkg = c?.pkg;

  return (
    <AppShell projectId={id} wide onNavigate={guardNav}>
      {loadError && !project && (
        <div className="mx-auto max-w-xl p-10">
          <ErrorNote message={loadError} onRetry={load} />
        </div>
      )}

      {project && !c && (
        <div className="mx-auto max-w-3xl px-5 py-16">
          {(
            <div className="text-center">
              <BotMascot className="mx-auto h-24 w-20" />
              <h1 className="display mt-4 text-4xl">No confirmed concept yet</h1>
              <p className="mt-2 text-ink-2">Confirm your concept in the Creative Studio to produce the final package.</p>
              <ButtonLink href={`/studio?id=${id}`} className="mt-6">Return to Studio →</ButtonLink>
              {project.data.archive.length > 0 && <Archive project={project} />}
            </div>
          )}
        </div>
      )}

      {!project && !loadError && id && (
        <div className="page-wrap py-10">
          <GenerationStage
            annotation="Almost there!"
            title="Preparing your architectural showcase."
            steps={[
              { label: "Organising your final concept", state: "active" },
              { label: "Preparing your architectural perspectives", state: "pending" },
              { label: "Completing your design presentation", state: "pending" },
            ]}
            expectMs={20_000}
            slowText="Taking a little longer than expected to open this build. BOT is still loading it — check your connection if this continues."
            slowActions={<button onClick={load} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:bg-cobalt">Try again</button>}
          />
        </div>
      )}

      {project && c && !phase && preparingViews && (
        <div className="page-wrap py-10">
          <GenerationStage
            annotation="Almost there!"
            title="Preparing your architectural showcase."
            steps={[
              { label: "Organising your final concept", state: "done" },
              { label: "Preparing your architectural perspectives", state: "active", variants: ["Retrieving your day, night and rain views"] },
              { label: "Completing your design presentation", state: "pending" },
            ]}
            note="Demo Mode — saved views from a real Live run, no AI calls."
            expectMs={15_000}
            slowText="The saved views are taking a moment longer to load. You can open the gallery now — they'll appear as they arrive."
            slowActions={<button onClick={() => setPreparingViews(false)} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:bg-cobalt">Open the gallery now →</button>}
          />
        </div>
      )}

      {project && c && phase && (
        <div className="page-wrap py-10">
          <GenerationStage
            annotation="Let's build!"
            title="Bringing your idea to life."
            steps={
              project.projectMode === "live"
                ? [
                    // Live: the concept was confirmed in BUILD; the sheet is being drawn, then the image is fetched.
                    { label: "Preparing your final concept", state: "done" },
                    { label: "Developing your architecture", state: phase === "drawing" || phase === "error" ? "active" : "done", variants: phase === "drawing" ? ["Drawing your architectural concept sheet"] : undefined },
                    { label: "Preparing your architectural presentation", state: phase === "loading" || phase === "opening" ? "active" : "pending" },
                  ]
                : [
                    // Demo: the saved sheet is retrieved, loaded, then the gallery opens.
                    { label: "Preparing your final concept", state: "done" },
                    { label: "Retrieving your saved drawings", state: phase === "drawing" || phase === "error" ? "active" : "done" },
                    { label: "Opening your design", state: phase === "loading" || phase === "opening" ? "active" : "pending" },
                  ]
            }
            note={project.projectMode === "live" ? undefined : "Demo Mode — pre-made content, no AI calls."}
            expectMs={project.projectMode === "live" && phase === "drawing" ? 150_000 : 15_000}
            slowText={
              phase === "drawing" && project.projectMode === "live"
                ? "Taking a little longer than expected. BOT is still drawing your architectural concept — high-quality sheets can take a few minutes. You can open the gallery now; the sheet appears there when it's ready."
                : undefined
            }
            slowActions={
              phase === "drawing" ? (
                <button onClick={() => { setPhase(null); router.replace(`/concept?id=${project.id}&revealed=1`); }} className="rounded-full px-5 py-2.5 text-sm font-semibold text-ink ring-1 ring-ink/30 hover:bg-white">Open the gallery now</button>
              ) : undefined
            }
            error={phase === "error" ? `${imgs.concept_sheet?.error ? `${imgs.concept_sheet.error} ` : "Something interrupted the drawing. "}Your confirmed concept is saved — try again, or open the gallery and draw it from there.` : null}
            actions={
              phase === "error" ? (
                <>
                  <button onClick={() => drawSheet(project)} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:bg-cobalt">Try again</button>
                  <button onClick={() => { setPhase(null); router.replace(`/concept?id=${project.id}&revealed=1`); }} className="rounded-full px-5 py-2.5 text-sm font-semibold text-ink ring-1 ring-ink/30 hover:bg-white">Open the gallery</button>
                </>
              ) : undefined
            }
          />
        </div>
      )}

      {project && c && !phase && revealed && <Celebration />}

      {project && c && pkg && !phase && !preparingViews && (
        <>
          {/* Compact editorial header */}
          <section className="bg-paper">
            <div className="page-wrap grid gap-x-12 gap-y-5 pb-5 pt-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={`rounded-full px-3 py-1 font-semibold ${project.status === "saved" ? "bg-ok/10 text-ok" : "bg-ink/[0.06] text-ink-2"}`}>{project.status === "saved" ? `Saved · ${project.name}` : "Approved · not saved yet"}</span>
                  <span className={`rounded-full px-3 py-1 font-semibold ${project.projectMode === "live" ? "bg-cobalt-50 text-cobalt" : "bg-[#fde7e2] text-route"}`}>{project.projectMode === "live" ? "Live AI" : "Demo · pre-generated"}</span>
                </div>
                <h1 className="mt-2 font-display text-[clamp(2.2rem,4.2vw,3.6rem)] font-extrabold uppercase leading-none tracking-tight">{pkg.conceptName}</h1>
                {(() => {
                  // Subtitle: one sentence of idea/benefit. Description: the pitch (reviewed copy, else the BUILD rationale).
                  const ed = editorialCopy(pkg.conceptName, project.data.brief.buildingType);
                  const subtitle = ed?.subtitle ?? c.v2?.proposition;
                  const description = ed?.description ?? pkg.designRationale;
                  return (
                    <>
                      {subtitle && <p className="editorial mt-2 text-[clamp(1.1rem,1.5vw,1.3rem)] leading-snug text-ink-2">{subtitle}</p>}
                      {description && description !== subtitle && <p className="mt-2 max-w-[68rem] text-[1.02rem] leading-relaxed text-ink">{description}</p>}
                    </>
                  );
                })()}
              </div>
              <div className="flex flex-wrap items-center gap-3 lg:justify-end lg:pb-1">
                {project.status === "saved" ? (
                  // Saved build: leaving the project — the dialog offers My Studio, a new draft or continuing.
                  <button onClick={() => setReturnOpen(true)} className="inline-flex min-h-11 items-center font-mono text-xs uppercase tracking-wider text-ink-2 hover:text-cobalt">
                    ← Return to Studio
                  </button>
                ) : (
                  // Still in the creative process: a step back within this build, styled as a secondary action.
                  <button
                    onClick={() => router.push(`/studio?id=${id}`)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-paper px-5 text-sm font-semibold text-ink ring-1 ring-ink/25 transition hover:ring-cobalt hover:text-cobalt"
                  >
                    <span aria-hidden>←</span> Back to Creative Studio
                  </button>
                )}
                {/* Saving belongs to the creative journey: a saved build opened from Your Projects has nothing to
                    update unless it has changed since it was last saved. */}
                {project.projectMode === "demo" ? (
                  <p className="max-w-[17rem] text-[0.85rem] leading-snug text-ink-2">Demo builds aren&apos;t saved to Your Projects. Unlock Live AI to save your own.</p>
                ) : (project.status !== "saved" || project.unsavedChanges) && (
                  <button onClick={() => setSaveOpen(true)} className="group inline-flex items-center gap-3 rounded-full bg-ink px-6 py-3 font-mono text-xs uppercase tracking-[0.14em] text-paper transition hover:bg-cobalt">
                    {project.status === "saved" ? "Update saved build" : "Save project build"}
                    <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full bg-signal text-ink">✓</span>
                  </button>
                )}
              </div>
            </div>
          </section>


          {justSaved && (
            <div role="status" className="page-wrap animate-rise">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ok/10 px-5 py-3 text-ok">
                <span><strong>Saved.</strong> “{project.name}” is in your Saved Project Builds.</span>
                <Link href="/" className="font-mono text-xs uppercase tracking-wider hover:underline">Back to My Studio →</Link>
              </div>
            </div>
          )}

          {/* 01 — Architectural exhibition: a contained wall on the page grid, the board is the hero */}
          <section aria-label="Architectural exhibition" className="page-wrap mt-2">
            <div className="grid gap-5 rounded-[22px] bg-[#16171d] p-3 text-paper sm:p-5 lg:grid-cols-[minmax(0,4fr)_minmax(13rem,1fr)]">
              <ImagePanel
                key={tab}
                tab={TABS.find((t) => t.kind === tab)!}
                project={project}
                notes={(c.v2?.dna ?? []).filter((d) => d.kind === "feature" || (!d.kind && d.origin === "joint")).map((d) => d.label).slice(0, 5)}
                sketch={c.v2?.developmentId ? project.data.v2?.sketches?.[c.v2.developmentId] : undefined}
                state={imgs[tab]}
                onGenerate={() => generate(tab, c.conceptVersion)}
                onGenerateDay={() => {
                  setTab("day");
                  generate("day", c.conceptVersion);
                }}
              />
              <div role="tablist" aria-label="Views" className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
                {TABS.map((t) => {
                  const img = isCaptured(project.data.images[t.kind]) ? project.data.images[t.kind] : undefined;
                  const running = imgs[t.kind]?.status === "running" || !!project.data.pendingImages[t.kind];
                  const live = project.projectMode === "live";
                  const action = img ? "View" : running ? (live ? "Generating…" : "Loading…") : !live ? "Not in this demo" : t.kind === "concept_sheet" ? "Generate" : "Generate · 1 image";
                  return (
                    <button
                      key={t.kind}
                      role="tab"
                      aria-selected={tab === t.kind}
                      onClick={() => setTab(t.kind)}
                      className={`group flex w-56 shrink-0 gap-3 rounded-xl p-2 text-left transition lg:w-full ${tab === t.kind ? "bg-white/[0.08] ring-2 ring-signal" : "ring-1 ring-white/10 hover:bg-white/[0.04] hover:ring-white/30"}`}
                    >
                      <span className="block aspect-[3/2] w-24 shrink-0 overflow-hidden rounded-lg bg-white/[0.06]">
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img.url.startsWith("/api/assets/") ? `${img.url}?w=320` : img.url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-white/55">{running ? <Spinner className="h-5 w-5" /> : <ViewIcon k={t.kind} />}</span>
                        )}
                      </span>
                      <span className="min-w-0 py-0.5">
                        <span className="block font-display text-base font-bold uppercase leading-tight">{t.label}</span>
                        <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-white/60">{t.blurb}</span>
                        <span className={`mt-1 block text-xs font-semibold ${img ? "text-signal" : live ? "text-cobalt-100" : "text-white/45"}`}>{action}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="mt-3 text-sm text-ink-2">Illustrative concept visualisations. Surroundings are indicative; no engineering, regulatory or survey validation is implied.</p>
            {(() => {
              const ed = editorialCopy(pkg.conceptName, project.data.brief.buildingType);
              return <SiteContext project={project} summary={ed?.siteSummary ?? c.v2?.siteSummary} note={c.v2?.siteNote} setting={ed?.siteSetting} architecture={ed?.siteArchitecture} />;
            })()}
          </section>
          {/* Owner tool: below the artwork, so the concept sheet is the first thing on screen. */}
          {project.projectMode === "live" && project.aiMode === "live" && <div className="pt-4"><CaptureJourney projectId={project.id} /></div>}

          {/* Editorial content */}
          {c.v2 ? (
            <V2Story
              c={c as ConfirmedConcept & { v2: V2ConfirmedExtras }}
              project={project}
              sketches={project.data.v2?.sketches ?? {}}
              sheetUrl={isCaptured(project.data.images.concept_sheet) ? project.data.images.concept_sheet!.url : undefined}
            />
          ) : (
          <section className="page-wrap grid gap-12 py-14 lg:grid-cols-[1fr_1fr]">
            <Block n="01" title="Creative development">
              <dl className="space-y-4">
                {[
                  ["Creativity mechanisms", pkg.creativeDevelopment.mechanisms],
                  ["Source concepts & principles", pkg.creativeDevelopment.sourcePrinciples],
                  ["Architectural transformation", pkg.creativeDevelopment.transformation],
                  ["How it shapes the whole building", pkg.creativeDevelopment.wholeBuilding],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="eyebrow text-ink-3">{k}</dt>
                    <dd className="mt-1 leading-relaxed">{v}</dd>
                  </div>
                ))}
              </dl>
            </Block>

            <Block n="02" title="Who contributed what">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="border-t-4 border-signal bg-white p-4">
                  <div className="eyebrow text-ink-2">Jin — the architect</div>
                  {c.humanIdeas.length ? (
                    <ul className="mt-2 space-y-2">
                      {c.humanIdeas.map((h, i) => (
                        <li key={i} className="editorial text-lg">“{h}”</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-ink-3">No original written ideas recorded — selections below.</p>
                  )}
                  <p className="mt-3 text-sm text-ink-2">{pkg.creativeDevelopment.architectSelections}</p>
                  <p className="eyebrow mt-3 text-ink-3">Recorded verbatim by the platform</p>
                </div>
                <div className="border-t-4 border-cobalt bg-white p-4">
                  <div className="eyebrow text-ink-2">BOT — the AI partner</div>
                  <p className="mt-2 text-sm leading-relaxed">{pkg.creativeDevelopment.botContributions}</p>
                </div>
              </div>
              <div className="mt-5">
                <div className="eyebrow mb-2 text-ink-3">Decision trail</div>
                <DecisionList decisions={c.decisions} />
              </div>
            </Block>

            <Block n="03" title="Novelty & fit">
              <div className="flex items-center gap-4">
                <span className="display text-6xl text-cobalt">{pkg.noveltyAndFit.noveltyScore}<span className="text-2xl text-ink-3">/5</span></span>
                <p className="text-sm text-ink-2">
                  <span className="eyebrow block text-ink-3">Indicative novelty</span>
                  {pkg.noveltyAndFit.noveltyReasoning}
                </p>
              </div>
              <div className="mt-4 border border-ink/10 bg-white">
                {c.evaluation ? <Precedents evaluation={c.evaluation} /> : <p className="p-4 text-sm text-ink-3">No Stage 5 precedent check was recorded.</p>}
              </div>
              <div className="mt-4">
                <div className="eyebrow text-ink-3">Fit with practice</div>
                <p className="mt-1">{pkg.noveltyAndFit.fitWithPracticeRoute}</p>
              </div>
            </Block>

            <Block n="04" title="Development steps">
              <ol className="relative space-y-5 border-l-2 border-route pl-6">
                {pkg.developmentSteps.map((s, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[33px] top-0 flex h-4 w-4 items-center justify-center rounded-full border-2 border-route bg-paper" />
                    <div className="font-display text-xl font-bold uppercase">
                      <span className="mr-2 font-mono text-sm text-route">{String(i + 1).padStart(2, "0")}</span>
                      {s.title}
                    </div>
                    <p className="text-sm text-ink-2">{s.description}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-6 border-l-4 border-route bg-white p-4">
                <div className="eyebrow text-route">Unresolved design issue</div>
                <p className="mt-1">{pkg.creativeDevelopment.unresolvedIssue}</p>
                {c.evaluation && <p className="mt-2 text-sm text-ink-2">From evaluation: {c.evaluation.unresolvedWeakness}</p>}
              </div>
            </Block>
          </section>

          )}

          <section className="page-wrap pb-20">
            {!c.v2 && (
              <details className="border border-ink/10 bg-white p-4">
                <summary className="eyebrow cursor-pointer text-ink-2">Original brief & site reading</summary>
                <BriefDetails project={project} />
              </details>
            )}
            <p className="mt-3 text-xs text-ink-3">Confirmed {fmtDate(c.confirmedAt)} · concept version {c.conceptVersion}</p>
            {project.data.archive.length > 0 && <Archive project={project} />}
          </section>
        </>
      )}

      {project && c && saveOpen && (
        <SaveDialog
          project={project}
          onClose={() => setSaveOpen(false)}
          onSaved={(p) => {
            accept(p);
            setSaveOpen(false);
            setJustSaved(true);
          }}
        />
      )}
      {project && returnOpen && (
        <ReturnDialog
          project={project}
          onClose={() => setReturnOpen(false)}
          onDone={(pid) => {
            setReturnOpen(false);
            router.push(`/studio?id=${pid}`);
          }}
        />
      )}
    </AppShell>
  );
}

/* ----------------------------- pieces ----------------------------- */

function ImagePanel({
  tab,
  project,
  notes,
  sketch,
  state,
  onGenerate,
  onGenerateDay,
}: {
  tab: (typeof TABS)[number];
  project: ClientProject;
  notes: string[];
  sketch?: SketchRecord;
  state?: ImgState;
  onGenerate: () => void;
  onGenerateDay: () => void;
}) {
  const live = project.projectMode === "live" || (project.projectMode === "legacy" && project.aiMode === "live");
  const raw = project.data.images[tab.kind];
  const img = isCaptured(raw) ? raw : undefined;
  const serverRunning = !!project.data.pendingImages[tab.kind];
  const running = state?.status === "running" || serverRunning;
  const needsDay = (tab.kind === "night" || tab.kind === "rain") && !isCaptured(project.data.images.day);
  const c = project.data.concept!;
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => {
      clearInterval(t);
      setElapsed(0);
    };
  }, [running]);

  return (
    <div role="tabpanel" aria-label={tab.label}>
      <div className={`relative mx-auto flex w-full max-w-[calc((100vh-10rem)*1.5)] items-center justify-center overflow-hidden rounded-sm bg-[#0d0e13] shadow-[0_40px_80px_-40px_rgba(0,0,0,.9)] ${!img && !live && tab.kind === "concept_sheet" ? "min-h-[18rem] sm:aspect-[3/2]" : "aspect-[3/2]"}`}>
        {img ? (
          <a href={img.url} target="_blank" rel="noopener" className="block h-full w-full bg-white" aria-label={`Open ${tab.label} at full size`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={`${tab.label}: ${c.pkg.conceptName}`} className="h-full w-full animate-rise object-contain" />
          </a>
        ) : running ? (
          <div className="text-center" role="status" aria-live="polite">
            <div className="mx-auto h-1 w-64 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/3 animate-[scan_1.4s_infinite] bg-signal" />
            </div>
            <p className="mt-5 font-display text-3xl font-bold">{live ? `Generating the ${tab.label.toLowerCase()}` : `Loading the ${tab.label.toLowerCase()}`}</p>
            <p className="mt-2 text-sm text-white/60">{live ? `${elapsed}s · usually 30–120 seconds` : "Saved image from the captured Live run — no AI call"}</p>
          </div>
        ) : state?.status === "error" && live ? (
          <div className="max-w-md px-6 text-center">
            <p className="text-[1.05rem] text-white">{state.error}</p>
            <button onClick={onGenerate} className="mt-5 rounded-full bg-signal px-6 py-3 text-sm font-semibold text-ink">Retry {tab.label}</button>
          </div>
        ) : !live && tab.kind === "concept_sheet" ? (
          <DemoPreviewBoard project={project} notes={notes} sketch={sketch} />
        ) : !live ? (
          <div className="max-w-md px-6 text-center text-white/80">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/5 text-white/60"><ViewIcon k={tab.kind} /></span>
            <p className="mt-4 font-display text-2xl font-bold text-white">{tab.label} view not in this demo</p>
            <p className="mt-2 text-[0.95rem]">Demo Mode only shows views captured from a real Live run. In Live AI Mode you can generate it on request.</p>
          </div>
        ) : (
          <div className="max-w-md px-6 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/[0.06] text-signal"><ViewIcon k={tab.kind} /></span>
            <p className="mt-4 font-display text-3xl font-bold text-white">{tab.label}</p>
            <p className="mt-2 text-[0.98rem] text-white/75">{tab.blurb}</p>
            {needsDay ? (
              <>
                <p className="mt-4 text-[0.95rem] text-signal">This view is an edit of the Day view, so the building, camera and surroundings stay identical. Generate Day first.</p>
                <button onClick={onGenerateDay} className="mt-5 rounded-full bg-signal px-6 py-3 text-sm font-semibold text-ink hover:bg-white">Generate Day first</button>
              </>
            ) : (
              <button onClick={onGenerate} className="mt-5 rounded-full bg-signal px-6 py-3 text-sm font-semibold text-ink hover:bg-white">Generate {tab.label}</button>
            )}
            <p className="mt-3 text-sm text-white/55">Optional · 1 image · uses API credit</p>
          </div>
        )}
      </div>

      {/* keyed notes: labels live here, not inside the image, so they stay accurate and readable */}
      <div className="mt-5 flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        {img && tab.kind === "concept_sheet" && notes.length > 0 ? (
          <div className="min-w-0 flex-1">
            <span className="text-sm font-semibold text-signal">On this sheet</span>
            <ol className="mt-2 grid gap-x-8 gap-y-1.5 text-[0.98rem] text-white/85 sm:grid-cols-2">
              {notes.map((n, i) => (
                <li key={n} className="flex gap-2.5"><span className="font-mono text-sm text-signal">{String(i + 1).padStart(2, "0")}</span>{n}</li>
              ))}
            </ol>
          </div>
        ) : (
          <p className="max-w-2xl text-[0.98rem] text-white/70">{tab.blurb}</p>
        )}
        <div className="flex items-center gap-3">
          {img && (raw?.mock ? <span className="rounded-full bg-white/10 px-3 py-1 text-sm text-white/75">Captured demo image</span> : <span className="rounded-full bg-white/10 px-3 py-1 text-sm text-white/75">Generated for this design</span>)}
          {img && (
            <a href={`${img.url}?download=1`} className="rounded-full px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 transition hover:text-signal hover:ring-signal">
              ↓ Download original
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/** Demo without a captured sheet: an honest presentation board of the approved design — never a stand-in drawing. */
function DemoPreviewBoard({ project, notes, sketch }: { project: ClientProject; notes: string[]; sketch?: SketchRecord }) {
  const c = project.data.concept!;
  const hasSketch = sketch?.status === "ready" && !!sketch.asset;
  return (
    <div className="grid h-full w-full gap-6 bg-[#fbfaf6] p-6 text-ink sm:grid-cols-[1.2fr_1fr] sm:p-10">
      <div className="flex min-h-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-ink/[0.07]">
        {hasSketch ? (
          <SketchFrame record={sketch} pending={false} alt={`Approved concept sketch: ${c.pkg.conceptName}`} className="h-full w-full rounded-none" fit="contain" />
        ) : (
          <ConceptPoster name={c.pkg.conceptName} principle={c.v2?.proposition} />
        )}
      </div>
      <div className="flex min-h-0 flex-col justify-center">
        <span className="text-sm font-semibold text-route">Demo preview · key features</span>
        {notes.length > 0 && (
          <ol className="mt-4 space-y-1.5 text-[0.98rem]">
            {notes.map((n, i) => <li key={n} className="flex gap-2.5"><span className="font-mono text-sm text-cobalt">{String(i + 1).padStart(2, "0")}</span>{n}</li>)}
          </ol>
        )}
        <p className="mt-5 text-sm text-ink-2">
          {hasSketch ? "This is the approved concept sketch. " : ""}The full architectural concept sheet for this demo path hasn&apos;t been captured yet — it appears once a Live run of this journey is saved to the demo library.
        </p>
      </div>
    </div>
  );
}

function Block({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <article>
      <header className="mb-5 flex items-baseline gap-3 border-b-2 border-ink pb-2">
        <span className="font-mono text-sm text-cobalt">{n}</span>
        <h2 className="display text-3xl">{title}</h2>
      </header>
      {children}
    </article>
  );
}

function SaveDialog({ project, onClose, onSaved }: { project: ClientProject; onClose: () => void; onSaved: (p: ClientProject) => void }) {
  const [name, setName] = useState(project.name ?? project.data.concept?.pkg.conceptName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // Fetch the latest revision first (image results may have advanced it).
      const { project: fresh } = await api.getProject(project.id);
      const { project: saved } = await api.saveProject(project.id, fresh.revision, name.trim());
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save. Please retry.");
      setBusy(false);
    }
  }
  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-[min(92vw,480px)] border-2 border-ink bg-paper p-0 backdrop:bg-ink/60">
      <form onSubmit={save} className="p-6">
        <div className="eyebrow text-cobalt">{project.status === "saved" ? "Update saved build" : "Save project build"}</div>
        <h2 className="display mt-1 text-4xl">Name this build</h2>
        <p className="mt-2 text-sm text-ink-2">
          Saves the brief, site references, conversation, decisions, confirmed concept, evaluation and all generated images to Jin&apos;s private library.
        </p>
        <label htmlFor="pname" className="eyebrow mt-5 block text-ink-2">Project name</label>
        <input
          id="pname"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          required
          autoFocus
          className="mt-2 w-full border-b-2 border-ink bg-transparent py-2 font-display text-2xl font-bold uppercase outline-none focus:border-cobalt"
        />
        {error && <ErrorNote message={error} className="mt-4" />}
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={() => ref.current?.close()}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!name.trim()}>
            Save ✓
          </Button>
        </div>
      </form>
    </dialog>
  );
}

function ReturnDialog({ project, onClose, onDone }: { project: ClientProject; onClose: () => void; onDone: (id: string) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "draft" | "save">(null);
  const [error, setError] = useState<string | null>(null);
  /** Shown only when this build has changes made since it was last saved. */
  const [unsaved, setUnsaved] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const home = () => {
    ref.current?.close(); // close first, then leave
    router.push("/");
  };
  const option = "crop w-full border bg-white p-4 text-left transition hover:shadow-[var(--shadow-lift)] disabled:opacity-60";
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="return-title" className="m-auto max-h-[92vh] w-[min(94vw,580px)] overflow-y-auto border-2 border-ink bg-paper p-0 backdrop:bg-ink/60">
      <div className="p-5 sm:p-6">
        {!unsaved ? (
          <>
            <h2 id="return-title" className="display text-[clamp(1.8rem,5vw,2.4rem)] leading-none">What would you like to do next?</h2>
            <p className="mt-2 text-[0.95rem] text-ink-2">Your saved build is safe. Choose how you&apos;d like to continue.</p>
            <div className="mt-5 grid gap-3">
              <button disabled={!!busy} onClick={() => (project.unsavedChanges ? setUnsaved(true) : home())} className={`${option} border-cobalt ring-2 ring-cobalt/30`} autoFocus>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-xl font-bold uppercase text-cobalt">Return to My Studio</span>
                  <Tag>Recommended</Tag>
                </span>
                <span className="mt-1 block text-[0.92rem] text-ink-2">Leave this project and return to your main studio. Your existing saved build remains unchanged.</span>
              </button>
              <button
                disabled={!!busy}
                onClick={async () => {
                  setBusy("draft");
                  setError(null);
                  try {
                    const { project: copy } = await api.forkProject(project.id, project.revision);
                    onDone(copy.id);
                  } catch (e) {
                    setError(e instanceof ApiError ? e.message : "Could not create the draft.");
                    setBusy(null);
                  }
                }}
                className={`${option} border-ink/15`}
              >
                <span className="font-display text-lg font-bold uppercase">Start a new draft</span>
                <span className="mt-1 block text-[0.92rem] text-ink-2">Create a separate copy of your current design to explore another architectural direction. Your existing saved build stays untouched.</span>
              </button>
              <button disabled={!!busy} onClick={() => onDone(project.id)} className={`${option} border-ink/15`}>
                <span className="font-display text-lg font-bold uppercase">Continue editing this build</span>
                <span className="mt-1 block text-[0.92rem] text-ink-2">Stay in this project and continue developing your design. Your previous approved versions remain available in Version History.</span>
              </button>
            </div>
            {busy === "draft" && <p className="eyebrow mt-3 text-cobalt">Creating your draft…</p>}
          </>
        ) : (
          <>
            <h2 id="return-title" className="display text-[clamp(1.8rem,5vw,2.4rem)] leading-none">Save your changes first?</h2>
            <p className="mt-2 text-[0.95rem] text-ink-2">
              You have changes since “{project.name}” was last saved. Would you like to save them before returning to My Studio?
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr]">
              <Button
                loading={busy === "save"}
                disabled={!!busy}
                onClick={async () => {
                  setBusy("save");
                  setError(null);
                  try {
                    await api.saveProject(project.id, project.revision, project.name ?? project.data.concept?.pkg.conceptName ?? "Untitled build");
                    home();
                  } catch (e) {
                    setError(e instanceof ApiError ? e.message : "Could not save. Nothing was lost — try again.");
                    setBusy(null);
                  }
                }}
              >
                Save and return
              </Button>
              <Button variant="ghost" disabled={!!busy} onClick={home}>Return without saving</Button>
            </div>
            <p className="mt-3 text-[0.85rem] text-ink-2">Returning without saving keeps this build as it is now, but it won&apos;t be marked as saved until you save it.</p>
            <div className="mt-4">
              <Button variant="ghost" disabled={!!busy} onClick={() => ref.current?.close()}>Stay here</Button>
            </div>
          </>
        )}
        {error && <ErrorNote message={error} className="mt-3" />}
        {!unsaved && (
          <div className="mt-5 text-right">
            <Button variant="ghost" onClick={() => ref.current?.close()}>Cancel</Button>
          </div>
        )}
      </div>
    </dialog>
  );
}

function BriefDetails({ project }: { project: ClientProject }) {
  const b = project.data.brief;
  const s = project.data.siteAnalysis;
  const rows: [string, string][] = [
    ["Building type", b.buildingType],
    ["Location", b.location || "Not specified"],
    ["Site context", [b.siteDescription, b.surroundings].filter(Boolean).join(" ") || "Not specified"],
    ["Site parameters", [b.siteArea ? `site ${b.siteArea.toLocaleString()} m²` : "", b.grossFloorArea ? `GFA ${b.grossFloorArea.toLocaleString()} m²` : "", b.storeys ? `${b.storeys} storeys` : "", b.heightLimit, b.otherParameters].filter(Boolean).join(" · ") || "Open"],
    ["Designing for", b.userRequirements],
    ["Key spaces and requirements", b.components],
    ["Design priorities", b.designPriorities || "Open"],
    ["Architectural preferences", b.style || "Open"],
    ...(b.designQuestion ? [["Central design question", b.designQuestion] as [string, string]] : []),
    ["Function · Aesthetic ambition", `${b.functionalLevel}/5 ${FUNCTION_LEVELS[levelOf(b.functionalLevel)].label} · ${b.aestheticLevel}/5 ${AESTHETIC_LEVELS[levelOf(b.aestheticLevel)].label}`],
    ["Non-negotiable requirements", b.mandatoryConstraints || "None stated"],
  ];
  return (
    <div className="mt-4 grid gap-6 md:grid-cols-[1fr_320px]">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="eyebrow text-ink-3">{k}</dt>
            <dd className="text-sm">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-3">
        {siteRefs(project.data.uploads).map((u) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={u.key} src={u.url} alt={u.label} className="w-full border border-ink/10 bg-white object-contain" />
        ))}
        {s && (
          <div className="text-xs text-ink-2">
            <div className="eyebrow text-ink-3">Site reading {project.data.siteAnalysisMock && "(demo sample)"}</div>
            <p className="mt-1"><strong>Observed:</strong> {s.observed.join("; ")}</p>
            <p className="mt-1"><strong>Inferred:</strong> {s.inferred.join("; ")}</p>
            <p className="mt-1"><strong>Unknown:</strong> {s.unknown.join("; ")}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Archive({ project }: { project: ClientProject }) {
  return (
    <details className="mt-6 border border-ink/10 bg-white p-4 text-left">
      <summary className="eyebrow cursor-pointer text-ink-2">Earlier confirmed concepts ({project.data.archive.length})</summary>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {project.data.archive.map((a, i) => (
          <li key={i} className="border border-ink/10">
            {a.images.day && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.images.day.url} alt="" className="aspect-[3/2] w-full object-cover" />
            )}
            <div className="p-3">
              <div className="font-display text-lg font-bold uppercase">{a.pkg.conceptName}</div>
              <div className="eyebrow text-ink-3">Confirmed {fmtDate(a.confirmedAt)} · archived {fmtDate(a.archivedAt)}</div>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}

/* ------------------------------ V2 gallery story ------------------------------ */

function V2Story({ c, project, sketches, sheetUrl }: { c: ConfirmedConcept & { v2: V2ConfirmedExtras }; project: ClientProject; sketches: Record<string, SketchRecord>; sheetUrl?: string }) {
  const x = c.v2;
  const names = scaleNames(project.data.brief.buildingType);
  const ev = x.evaluation;
  const story = x.story ?? [];
  const k = x.contributions;
  const features = x.dna.filter((d) => d.kind === "feature" || (!d.kind && d.origin === "joint"));
  const inspirations = x.dna.filter((d) => d.kind === "inspiration" || (!d.kind && d.origin !== "joint" && !d.note?.match(/twist|direction|refinement|edit/i)));
  return (
    <div className="page-wrap py-16">
      {/* 02 — How the concept evolved */}
      <section aria-label="How the concept evolved">
        {project.data.v2?.demoJourney ? (
          <SectionHead
            n="02"
            title="The creative journey"
            lead={
              <>
                <span className="flex flex-wrap gap-2">
                  {["Live AI capture", "Saved demonstration", "No new AI generation"].map((b) => (
                    <span key={b} className="rounded-full bg-white px-2.5 py-1 font-mono text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-ink-2 ring-1 ring-ink/10">{b}</span>
                  ))}
                </span>
                <span className="mt-3 block">Follow how the original inspirations developed into architectural concepts, creative transformations and the final design.</span>
              </>
            }
          />
        ) : (
          <SectionHead
            n="02"
            title="How the concept evolved"
            lead={
              x.operator
                ? "From the inspirations selected in this test run, through the concepts and creative moves, to the resulting design — developed with BOT from the architect's brief and site map."
                : "From the inspirations you chose, through the concepts and creative moves, to the design you approved — built together with BOT, step by step."
            }
          />
        )}
        <Evolution story={story} sketches={sketches} mechanisms={x.mechanisms} transformations={x.transformations} sheetUrl={sheetUrl} approvedBy={x.operator ? "kept by the test operator" : project.data.v2?.demoJourney ? "approved in this replay" : "approved by you"} />
      </section>

      {/* 03 — Why it matters: one statement */}
      <section aria-label="Why it matters" className="mt-14 grid items-baseline gap-x-10 gap-y-2 border-t border-ink/10 pt-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
        <SectionHead n="03" title="Why it matters" />
        <p className="max-w-[52rem] pl-11 font-display text-[clamp(1.2rem,1.65vw,1.5rem)] font-semibold leading-snug text-ink lg:pl-0">
          {editorialCopy(c.pkg.conceptName, project.data.brief.buildingType)?.whyItMatters ?? x.emergentValue}
        </p>
      </section>

      {/* 04 — Design record: everything, collapsed */}
      <section aria-label="Design record" className="mt-12 border-t border-ink/10 pt-8">
        <SectionHead n="04" title="Your design scorecard" aside={<span className="text-sm text-ink-2">Indicative AI assessment — not professional architectural, engineering or regulatory validation</span>} />
        <DesignScorecard scores={ev.scores} className="mt-6" />

        <SectionHead n="05" title="Design record" lead="The full creative, academic and technical record behind this design." className="mt-16" />
        <div className="mt-6 border-b border-ink/10">
          <Disclosure n="01" title="Design DNA" meta={dnaLine(inspirations.map((d) => d.label), features.map((d) => d.label))}>
            <DnaStrip items={x.dna} full />
          </Disclosure>
          <Disclosure n="02" title="Creative development" meta={`How ${listOf(x.ingredients.map((i) => i.name)) || "the inspirations"} were translated and combined into ${c.pkg.conceptName}.`}>
            <div className="grid gap-8 text-[0.95rem] md:grid-cols-3">
              <div>
                <h4 className="text-sm font-semibold text-ink-2">Creative mechanisms applied</h4>
                <ul className="mt-2 space-y-2">{x.mechanisms.map((m) => <li key={m.mechanism}><strong>{m.mechanism}</strong><span className="block text-ink-2">{m.how.join(" ")}</span></li>)}</ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-ink-2">Sources and principles</h4>
                <ul className="mt-2 space-y-1.5">{x.ingredients.map((i) => <li key={i.id}><strong>{i.name}</strong>{i.principle && <span className="text-ink-2"> — {i.principle}</span>} <span className="text-ink-3">({ORIGIN_LABEL[i.origin]})</span></li>)}</ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-ink-2">Design changes</h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-ink-2">{x.transformations.map((t, i) => <li key={i}>{t}</li>)}</ul>
              </div>
            </div>
          </Disclosure>
          <Disclosure n="03" title="Design development" meta={`How the concept works for ${names.micro.toLowerCase()}, ${names.meso.toLowerCase()} and the ${names.macro.toLowerCase()}.`}>
            <div className="grid gap-6 text-[0.98rem] md:grid-cols-3">
              <p><strong className="block font-display text-lg uppercase">{names.micro}</strong><span className="text-ink-2">{x.scale.micro}</span></p>
              <p><strong className="block font-display text-lg uppercase">{names.meso}</strong><span className="text-ink-2">{x.scale.meso}</span></p>
              <p><strong className="block font-display text-lg uppercase">{names.macro}</strong><span className="text-ink-2">{x.scale.macro}</span></p>
            </div>
            <p className="mt-4 text-sm text-ink-2">One creative principle carried through each scale. Edits you made to a scale are recorded under Human–AI contributions.</p>
          </Disclosure>
          <Disclosure
            n="04"
            title="Human–AI contributions"
            meta={
              x.operator || project.data.v2?.journeyOperator
                ? "What the architect provided, what the test operator selected and what BOT generated."
                : "What the architect provided and decided, and what BOT generated."
            }
          >
            <div className={`grid gap-8 text-[0.95rem] ${x.operator || project.data.v2?.journeyOperator ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-3"}`}>
              <div>
                <div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${ORIGIN_DOT.human}`} /><h4 className="font-display text-lg font-bold uppercase">Architect</h4></div>
                <h5 className="mt-3 text-sm font-semibold text-ink-2">Brief, requirements and site</h5>
                <ul className="mt-1 space-y-1.5">{briefInputs(project).map((it, i) => <li key={i}>{it}</li>)}</ul>
                <h5 className="mt-4 text-sm font-semibold text-ink-2">Original ideas</h5>
                {k.humanIdeas.length ? (
                  <ul className="mt-1 space-y-1.5">{k.humanIdeas.map((it, i) => <li key={i}><span className="hand text-xl">“{it.text}”</span><span className="block text-xs text-ink-3">{it.where}</span></li>)}</ul>
                ) : (
                  <p className="mt-1 text-ink-2">No free-text ideas were entered during the creative rounds.</p>
                )}
                {!x.operator && (
                  <>
                    <h5 className="mt-4 text-sm font-semibold text-ink-2">{project.data.v2?.demoJourney ? "Your choices in this demo replay" : "Selections, decisions and approval"}</h5>
                    <ul className="mt-1 space-y-1.5">{k.decisions.map((it, i) => <li key={i}>{it.text}<span className="block text-xs text-ink-3">{it.where}</span></li>)}</ul>
                  </>
                )}
              </div>
              {x.operator && (
                <div>
                  <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-ink-3" /><h4 className="font-display text-lg font-bold uppercase">Test operator</h4></div>
                  <p className="mt-3 text-ink-2">{x.operator.by} — selections made during automated testing, not by the architect.</p>
                  <ul className="mt-2 space-y-1.5">{(k.operatorDecisions ?? []).map((it, i) => <li key={i}>{it.text}<span className="block text-xs text-ink-3">{it.where}</span></li>)}</ul>
                </div>
              )}
              {!x.operator && project.data.v2?.journeyOperator && (
                <div>
                  <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-ink-3" /><h4 className="font-display text-lg font-bold uppercase">Test operator</h4></div>
                  <p className="mt-3 text-ink-2">
                    In the original Live AI run that this demo replays, the ingredients, concept selection, creative tool and keep decision were made by {project.data.v2.journeyOperator} during automated testing — not by the architect.
                  </p>
                </div>
              )}
              <div>
                <div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${ORIGIN_DOT.ai}`} /><h4 className="font-display text-lg font-bold uppercase">BOT / AI</h4></div>
                <ul className="mt-3 space-y-1.5">
                  {k.aiSuggestions.map((it, i) => <li key={i}>{it.text}<span className="block text-xs text-ink-3">{it.where}</span></li>)}
                  {botOutputs(project).map((t) => <li key={t}>{t}</li>)}
                </ul>
              </div>
              <div>
                <div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${ORIGIN_DOT.joint}`} /><h4 className="font-display text-lg font-bold uppercase">Developed together</h4></div>
                <ul className="mt-3 space-y-1.5">{k.joint.length ? k.joint.map((it, i) => <li key={i}>{it.text}<span className="block text-xs text-ink-3">{it.where}</span></li>) : <li className="text-ink-2">None recorded.</li>}</ul>
              </div>
            </div>
            <p className="mt-4 text-sm text-ink-2">
              {x.operator
                ? "In this test build the selections were made by the test operator; the architect supplied the brief, priorities, preferences and site references."
                : "Choosing one of BOT's options is recorded as a human decision, not an original idea."}
            </p>
          </Disclosure>
          {!!project.data.corrections?.length && (
            <Disclosure title="Corrections after review" meta="Factual corrections made after review, with the original wording kept for the record.">
              <ul className="space-y-4 text-[0.95rem]">
                {project.data.corrections.map((cr, i) => (
                  <li key={i}>
                    <span className="block text-ink">{cr.corrected}</span>
                    <span className="block text-ink-3 line-through decoration-ink-3/60">{cr.original}</span>
                    <span className="block text-xs text-ink-2">{cr.reason} · {cr.by}</span>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
          <Disclosure n="05" title="Detailed novelty & fit" meta={ev.novelty.precedents.length ? `How ${c.pkg.conceptName} compares with existing precedents such as ${listOf(ev.novelty.precedents.slice(0, 2).map((p) => p.name))}, and how a practice could take it forward.` : `How ${c.pkg.conceptName} compares with existing architectural precedents.`}>
            <div className="grid gap-x-12 gap-y-8 text-[0.95rem] leading-relaxed lg:grid-cols-3">
              <div className="lg:col-span-3">
                <p className="max-w-3xl text-ink-2">{ev.novelty.reasoning}</p>
              </div>
              <div>
                <h4 className="text-sm font-semibold uppercase tracking-wide text-ink">A · Closest precedents</h4>
                <ul className="mt-3 space-y-4">
                  {ev.novelty.precedents.map((p, i) => (
                    <li key={i}>
                      <span className="font-semibold text-ink">{p.name}</span>
                      {p.location && <span className="text-ink-2">, {p.location}</span>}{" "}
                      <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${p.status === "verified" ? "bg-ok/10 text-ok" : "bg-ink/[0.06] text-ink-2"}`}>{p.status === "verified" ? "Source checked" : "Unverified comparison"}</span>
                      <span className="mt-1 block text-ink-2"><strong className="font-semibold text-ink">Similar:</strong> {p.resemblance}</span>
                      <span className="block text-ink-2"><strong className="font-semibold text-ink">Differs:</strong> {p.difference}</span>
                      {p.sourceUrl && <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-cobalt underline">{p.sourceTitle || p.sourceUrl} ↗</a>}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm text-ink-3">Not finding an identical precedent does not make a concept wholly original.</p>
              </div>
              <div>
                <h4 className="text-sm font-semibold uppercase tracking-wide text-ink">B · Fit with practice</h4>
                <p className="mt-3 text-ink-2">{ev.novelty.fit.explanation}</p>
                {ev.novelty.fit.capabilityGaps && <p className="mt-2 text-ink-2"><strong className="font-semibold text-ink">Specialist input:</strong> {ev.novelty.fit.capabilityGaps}</p>}
                {ev.novelty.fit.assumptions && <p className="mt-2 text-ink-2"><strong className="font-semibold text-ink">Assumptions:</strong> {ev.novelty.fit.assumptions}</p>}
              </div>
              <div>
                <h4 className="text-sm font-semibold uppercase tracking-wide text-ink">C · To investigate</h4>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-2">{ev.novelty.technicalQuestions.map((q, i) => <li key={i}>{q}</li>)}</ul>
                <p className="mt-3 text-sm text-ink-3">Normal design-development questions, not verified deficiencies.</p>
              </div>
            </div>
          </Disclosure>
          <Disclosure n="06" title="Development steps" meta={`What needs to happen to take ${c.pkg.conceptName} towards a developable design.`}>
            <ol className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {c.pkg.developmentSteps.map((st, i) => (
                <li key={i} className="border-t-2 border-route pt-2 text-[0.95rem]">
                  <span className="font-mono text-xs text-route">{String(i + 1).padStart(2, "0")}</span>
                  <strong className="block font-display uppercase">{st.title}</strong>
                  <span className="text-ink-2">{st.description}</span>
                </li>
              ))}
            </ol>
          </Disclosure>
          <Disclosure n="07" title="Unresolved design considerations" meta={ev.challenge ? <>The questions that still need answering — starting with <em className="not-italic text-ink">{ev.challenge.replace(/^[“"]|[”"]$/g, "")}</em></> : "The architectural and technical questions that still need answering."}>
            <p className="editorial text-xl">“{ev.challenge}”</p>
            <p className="mt-3 text-sm text-ink-3">Design questions identified during BUILD — not verified technical deficiencies. No engineering, environmental or regulatory validation is implied.</p>
          </Disclosure>
          <Disclosure n="08" title="Original brief & site references" meta={`The original requirements, site information and design priorities for the ${project.data.brief.buildingType.toLowerCase()}${project.data.brief.location ? ` at ${project.data.brief.location.split(",")[0]}` : ""}.`}>
            <BriefDetails project={project} />
          </Disclosure>
        </div>
      </section>
    </div>
  );
}

const ORIGIN_LABEL = { human: "Your idea", ai: "BOT suggestion", library: "Wildcard", joint: "Developed together" } as const;
const ORIGIN_DOT = { human: "bg-signal ring-1 ring-ink/50", ai: "bg-cobalt", library: "bg-route", joint: "bg-[linear-gradient(90deg,#f1cf54_50%,#293fd5_50%)]" } as const;

function Thumb({ record, name, principle }: { record?: SketchRecord; name: string; principle?: string }) {
  if (record?.status === "ready" && record.asset)
    return <SketchFrame record={record} pending={false} alt={name} className="aspect-[4/3] w-full rounded-xl ring-1 ring-ink/[0.07]" fit="contain" />;
  // No captured sketch: say so plainly, at a size that fits — never a stand-in drawing.
  return (
    <div
      className="flex aspect-[4/3] w-full flex-col justify-end rounded-xl bg-[#fbfaf6] p-3 ring-1 ring-ink/[0.07]"
      style={{ backgroundImage: "linear-gradient(#ebe6d9 1px, transparent 1px), linear-gradient(90deg, #ebe6d9 1px, transparent 1px)", backgroundSize: "16px 16px" }}
    >
      <span className="font-display text-base font-bold uppercase leading-tight text-cobalt">{principle || name}</span>
      <span className="mt-1 text-[0.7rem] font-medium uppercase tracking-wide text-ink-3">Sketch not captured</span>
    </div>
  );
}

/** The creative journey as an editorial timeline: inspirations → principles → moves → the approved design. */
function Evolution({
  story,
  sketches,
  mechanisms,
  transformations,
  sheetUrl,
  approvedBy,
}: {
  approvedBy: string;
  story: V2ConfirmedExtras["story"];
  sketches: Record<string, SketchRecord>;
  mechanisms: V2ConfirmedExtras["mechanisms"];
  transformations: string[];
  sheetUrl?: string;
}) {
  const ings = story.find((s) => s.kind === "ingredients");
  const items = ings?.kind === "ingredients" ? ings.items : [];
  const concepts = story.filter((s): s is Extract<typeof s, { kind: "concept" }> => s.kind === "concept");
  const moves = story.filter((s) => s.kind === "power" || s.kind === "refine");
  const final = story.find((s): s is Extract<typeof s, { kind: "final" }> => s.kind === "final");
  const finalSketch = final?.id ? sketches[final.id] : undefined;
  const stage = (n: string, t: string, sub: string, last = false) => (
    <div className={`relative border-b pb-3 ${last ? "border-ink" : "border-ink/15"}`}>
      <div className="flex items-center gap-3">
        <span className="font-mono text-sm text-cobalt">{n}</span>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">{t}</h3>
      </div>
      <p className="mt-1 pl-8 text-[0.9rem] leading-snug text-ink-2">{sub}</p>
      {!last && (
        <svg viewBox="0 0 24 12" className="absolute -right-[1.85rem] top-1.5 hidden h-3 w-6 text-route xl:block" aria-hidden>
          <path d="M1 6H21M16 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
  return (
    <div className="mt-8 grid gap-x-14 gap-y-10 md:grid-cols-2 xl:grid-cols-4">
      {/* inspirations */}
      <div>
        {stage("01", "Inspirations", "Where the creative direction came from")}
        <ul className="mt-4 space-y-4">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white ring-1 ring-ink/10">
                {i.origin === "human" ? <span className="hand text-2xl">“”</span> : <Illustration icon={i.icon} className="h-10 w-10" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[1.02rem] font-semibold leading-tight text-ink">{i.name}</span>
                <span className="mt-1 flex items-center gap-1.5 text-sm text-ink-2"><span className={`h-2 w-2 rounded-full ${ORIGIN_DOT[i.origin]}`} />{ORIGIN_LABEL[i.origin]}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* principles: what was borrowed, and where it went */}
      <div>
        {stage("02", "Principles explored", "How the inspirations became architectural thinking")}
        <ul className="mt-4 space-y-2">
          {items.filter((i) => i.principle).map((i) => (
            <li key={i.id} className="text-[0.98rem] leading-snug">
              <span className="font-semibold text-ink">{i.name}:</span> <span className="text-ink-2">{i.principle}</span>
            </li>
          ))}
        </ul>
        {concepts.length > 0 && (
          <div className={`mt-5 grid gap-3 ${concepts.length > 1 ? "grid-cols-2" : ""}`}>
            {concepts.map((cpt) => (
              <figure key={cpt.label}>
                {cpt.id ? <Thumb record={sketches[cpt.id]} name={cpt.label} principle={cpt.principle} /> : <div className="hand flex aspect-[4/3] items-center justify-center rounded-xl bg-signal-50 p-3 text-center text-xl">your own direction</div>}
                <figcaption className="mt-1.5 text-sm leading-snug"><span className="font-semibold text-ink">{cpt.label}</span>{cpt.principle && <span className="block text-ink-2">Applied as: {cpt.principle}</span>}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>

      {/* creative moves: only what happened */}
      <div>
        {stage("03", "Creative moves", "How the concepts were transformed")}
        <div className="mt-4 flex flex-wrap gap-2">
          {moves.length ? (
            moves.map((m, i) =>
              m.kind === "power" ? (
                <span key={i} className="rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold uppercase tracking-wide text-signal">
                  {m.powers.map((key) => POWER_UPS.find((p) => p.key === key)?.label).join(" + ")}
                </span>
              ) : m.kind === "refine" ? (
                <span key={i} className="rounded-full bg-cobalt-50 px-3.5 py-1.5 text-sm font-semibold text-cobalt">Refined · {m.label}</span>
              ) : null,
            )
          ) : (
            <span className="text-[0.98rem] text-ink-2">Continued with the chosen concept.</span>
          )}
        </div>
        {transformations.length > 0 && (
          <ul className="mt-4 space-y-2 text-[0.98rem] leading-snug text-ink-2">{transformations.slice(0, 3).map((t, i) => <li key={i} className="flex gap-2"><span aria-hidden className="text-route">—</span>{t}</li>)}</ul>
        )}
        {mechanisms.length > 0 && <p className="mt-4 text-sm text-ink-2">{mechanisms.map((m) => m.mechanism).join(" · ")}</p>}
      </div>

      {/* the approved design — most prominent */}
      <div>
        {stage("04", "Final concept", "The resulting architectural direction", true)}
        <figure className="mt-4 rounded-2xl bg-white p-3 shadow-[0_24px_50px_-32px_rgba(23,37,143,.6)] ring-2 ring-cobalt">
          {finalSketch?.status === "ready" ? (
            <Thumb record={finalSketch} name={final?.label ?? ""} />
          ) : sheetUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={sheetUrl} alt={final?.label ?? "Final concept"} className="aspect-[4/3] w-full rounded-xl bg-white object-contain ring-1 ring-ink/[0.07]" />
          ) : (
            <Thumb name={final?.label ?? ""} />
          )}
          <figcaption className="mt-3 px-1 pb-1">
            <span className="block font-display text-2xl font-bold uppercase leading-tight">{final?.label}</span>
            <span className="mt-1 flex items-center gap-1.5 text-sm text-ink-2"><span className={`h-2 w-2 rounded-full ${ORIGIN_DOT.joint}`} />Developed with BOT · {approvedBy}</span>
          </figcaption>
        </figure>
      </div>
    </div>
  );
}

/** Owner-only: copy this finished Live build into a Demo journey slot (no AI call). */
function CaptureJourney({ projectId }: { projectId: string }) {
  const [journeys, setJourneys] = useState<{ slot: "A" | "B" | "C"; ingredients: string[]; concept: string | null }[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    api.demoJourneys().then((r) => setJourneys(r.journeys)).catch(() => setJourneys([]));
  }, []);
  const capture = async (slot: "A" | "B" | "C") => {
    const existing = journeys?.find((j) => j.slot === slot);
    if (existing && !window.confirm(`Replace demo journey ${slot} (${existing.ingredients.join(" + ")})?`)) return;
    setBusy(slot);
    setMsg(null);
    try {
      const r = await api.captureJourney(projectId, slot);
      setMsg(`Saved as demo journey ${slot} (${r.images} images copied). Demo Mode now replays it at no cost.`);
      const l = await api.demoJourneys();
      setJourneys(l.journeys);
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "Could not capture this journey.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="page-wrap pb-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white px-5 py-3 text-sm ring-1 ring-ink/10">
        <span className="eyebrow text-cobalt">Demo library</span>
        <span className="text-ink-2">Save this build as a draft demo journey (review and publish it from My Studio):</span>
        {(["A", "B", "C"] as const).map((slot) => {
          const j = journeys?.find((x) => x.slot === slot);
          return (
            <button key={slot} disabled={!!busy} onClick={() => capture(slot)} title={j ? `Currently: ${j.ingredients.join(" + ")} → ${j.concept ?? ""}` : "Empty slot"} className="rounded-full px-3 py-1 font-mono text-xs uppercase tracking-wider ring-1 ring-ink/15 transition hover:bg-ink hover:text-paper disabled:opacity-50">
              {busy === slot ? "Saving…" : `${slot}${j ? " · replace" : ""}`}
            </button>
          );
        })}
        {msg && <span role="status" className="w-full text-xs text-ink-2">{msg}</span>}
      </div>
    </div>
  );
}

/** What the architect supplied before the creative rounds — always a contribution, even with no free-text ideas. */
function briefInputs(project: ClientProject): string[] {
  const b = project.data.brief;
  const refs = Object.values(project.data.uploads ?? {}).filter(Boolean).length;
  const f = levelOf(b.functionalLevel);
  const a = levelOf(b.aestheticLevel);
  return [
    `Project brief: ${b.buildingType}${b.location ? ` — ${b.location}` : ""}`,
    "Target users, functional requirements and key spaces",
    b.designPriorities ? `Design priorities: ${b.designPriorities}` : "",
    `Preferences: Function ${f}/5 (${FUNCTION_LEVELS[f].label}) · Aesthetic Ambition ${a}/5 (${AESTHETIC_LEVELS[a].label})`,
    b.style ? "Architectural preferences" : "",
    b.mandatoryConstraints ? "Non-negotiable requirements and constraints" : "",
    refs ? `Site references: ${refs} uploaded` : "",
  ].filter(Boolean);
}

/** "A", "A and B", "A, B and C" */
function listOf(items: string[]) {
  const xs = items.filter(Boolean);
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
}

/** Design DNA in one sentence, from the saved record: sources → resulting features. */
function dnaLine(inspirations: string[], features: string[]) {
  const a = listOf(inspirations.slice(0, 3));
  const b = listOf(features.slice(0, 3).map((f) => f.toLowerCase()));
  if (a && b) return `${a}, translated into ${b}.`;
  return "The inspirations and architectural principles that shaped the design.";
}

/** What BOT produced for this build (from what is actually saved). */
function botOutputs(project: ClientProject): string[] {
  const v2 = project.data.v2;
  const imgs = project.data.images;
  const views = (["day", "night", "rain"] as const).filter((k) => imgs[k]).map((k) => k[0].toUpperCase() + k.slice(1));
  return [
    v2?.sketches && Object.keys(v2.sketches).length ? "Concept sketches and the transformed sketch" : "",
    v2?.developments.length ? "The creative transformation and design development" : "",
    v2?.evaluations.length ? "Design assessment and scorecard" : "",
    imgs.concept_sheet ? `Final concept sheet${views.length ? ` and ${listOf(views)} views` : ""}` : "",
  ].filter(Boolean);
}

/** Compact site context: a short summary, and a two-column site note on request. */
function SiteContext({ project, summary, note, setting, architecture }: { project: ClientProject; summary?: string; note?: string; setting?: string; architecture?: string }) {
  const [open, setOpen] = useState(false);
  const site = project.data.siteAnalysis;
  const fallback = site
    ? `A conceptual design for ${project.data.brief.location?.split(",")[0] || "this site"}. Surrounding context is indicative; exact site boundaries and planning constraints remain unverified.`
    : "Surroundings are indicative and illustrative only.";
  // Reviewed copy where it exists; otherwise the saved site reading and reviewer note (no list of unknowns).
  const settingText = setting ?? (site ? [site.imageContextSummary, site.roads].filter(Boolean).join(" ") : undefined);
  const contextText = architecture ?? note?.replace(/^Site note:\s*/, "");
  const hasMore = !!(settingText || contextText);
  return (
    <div className="mt-3 rounded-xl bg-white/70 px-4 py-3 ring-1 ring-ink/10 sm:px-5">
      <div className="flex gap-3">
        <svg viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-cobalt" aria-hidden>
          <circle cx="10" cy="10" r="8.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 9v5M10 6.2v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink">Site context · Important note</p>
            {hasMore && (
              <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex min-h-11 items-center text-[0.92rem] font-semibold text-cobalt hover:underline sm:min-h-0">
                {open ? "Show less" : "Read more"}
              </button>
            )}
          </div>
          <p className={`mt-0.5 max-w-[75ch] text-[0.92rem] leading-snug text-ink-2 ${open ? "" : "line-clamp-2"}`}>{summary ?? fallback}</p>
          {open && (
            <div className="mt-4 animate-rise">
              <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
                {settingText && (
                  <div>
                    <h4 className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink-2">Site setting</h4>
                    <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink">{settingText}</p>
                  </div>
                )}
                {contextText && (
                  <div>
                    <h4 className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink-2">Architectural context</h4>
                    <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink">{contextText}</p>
                  </div>
                )}
              </div>
              <p className="mt-4 border-t border-ink/10 pt-3 text-[0.85rem] text-ink-2">Site boundaries and planning parameters are indicative and require verification.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
