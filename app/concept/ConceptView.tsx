"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { DecisionList, Precedents } from "@/components/studio-parts";
import { Button, ButtonLink, ErrorNote, Spinner, Tag, fmtDate } from "@/components/ui";
import { api, ApiError, newest } from "@/lib/client/api";
import type { ClientProject } from "@/lib/project-types";
import type { ImageKind } from "@/lib/schemas";

const TABS: { kind: ImageKind; label: string; icon: string; blurb: string }[] = [
  { kind: "concept_sheet", label: "Concept Sheet", icon: "▦", blurb: "Whole-building design and the creative principle, in line drawing." },
  { kind: "day", label: "Day", icon: "☀", blurb: "Realistic daytime perspective in its site context." },
  { kind: "night", label: "Night", icon: "☾", blurb: "An edit of the day render — lighting only." },
  { kind: "rain", label: "Rain", icon: "☂", blurb: "An edit of the day render — weather only." },
];

type ImgState = { status: "idle" | "running" | "error"; error?: string; startedAt?: number };

export function ConceptView() {
  const params = useSearchParams();
  const id = params.get("id");
  const confirmVersion = params.get("confirm");
  const router = useRouter();
  const [project, setProject] = useState<ClientProject | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pkgState, setPkgState] = useState<{ running: boolean; error?: string }>({ running: false });
  const [imgs, setImgs] = useState<Partial<Record<ImageKind, ImgState>>>({});
  const [tab, setTab] = useState<ImageKind>("concept_sheet");
  const [saveOpen, setSaveOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const flow = useRef(false);

  const accept = useCallback((p: ClientProject) => setProject((cur) => newest(cur, p)), []);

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

  const generate = useCallback(
    async (kind: ImageKind, conceptVersion: number) => {
      setImgs((s) => ({ ...s, [kind]: { status: "running", startedAt: Date.now() } }));
      try {
        const { project } = await api.image(id!, kind, conceptVersion);
        accept(project);
        setImgs((s) => ({ ...s, [kind]: { status: "idle" } }));
        return project;
      } catch (e) {
        setImgs((s) => ({ ...s, [kind]: { status: "error", error: e instanceof ApiError ? e.message : "Image generation failed." } }));
        return null;
      }
    },
    [id, accept],
  );

  const runPackage = useCallback(
    async (p: ClientProject, version: number) => {
      setPkgState({ running: true });
      try {
        const { project } = await api.concept(p.id, p.revision, version);
        accept(project);
        setPkgState({ running: false });
        // Concept sheet and day render from the same confirmed specification, in parallel.
        await Promise.all(
          (["concept_sheet", "day"] as const).filter((k) => !project.data.images[k]).map((k) => generate(k, project.data.concept!.conceptVersion)),
        );
        router.replace(`/concept?id=${p.id}`);
      } catch (e) {
        await load(); // refresh revision so Retry is not rejected as stale
        setPkgState({ running: false, error: e instanceof ApiError ? e.message : "Could not produce the concept package." });
      }
    },
    [accept, generate, router, load],
  );

  useEffect(() => {
    load().then((p) => {
      if (!p || flow.current) return;
      if (confirmVersion && !p.data.concept) {
        flow.current = true;
        runPackage(p, Number(confirmVersion));
      } else if (confirmVersion && p.data.concept) {
        flow.current = true;
        const v = p.data.concept.conceptVersion;
        Promise.all((["concept_sheet", "day"] as const).filter((k) => !p.data.images[k] && !p.data.pendingImages[k]).map((k) => generate(k, v))).then(() =>
          router.replace(`/concept?id=${p.id}`),
        );
      }
    });
  }, [load, confirmVersion, runPackage, generate, router]);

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
          {pkgState.running ? (
            <Progress steps={[["Writing the final concept package", "running"], ["Drawing the concept sheet", "todo"], ["Rendering the day perspective", "todo"]]} />
          ) : pkgState.error ? (
            <>
              <ErrorNote message={pkgState.error} onRetry={() => runPackage(project, Number(confirmVersion ?? project.data.conceptVersion))} />
              <ButtonLink href={`/studio?id=${id}`} variant="secondary" className="mt-4">← Return to Studio</ButtonLink>
            </>
          ) : (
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

      {project && c && pkg && (
        <>
          {/* Title band */}
          <section className="border-b border-ink/10 bg-paper">
            <div className="mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-6 px-5 pb-6 pt-10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="eyebrow text-cobalt">Concept Gallery · 04</span>
                  {project.status === "saved" ? <Tag tone="ok">Saved · {project.name}</Tag> : <Tag tone="signal">Not yet saved</Tag>}
                  {c.mock && <Tag tone="route">Demo sample package</Tag>}
                </div>
                <h1 className="display mt-3 text-[clamp(3rem,7vw,6rem)]">{pkg.conceptName}</h1>
                <p className="editorial mt-3 max-w-3xl text-xl leading-relaxed text-ink-2">{pkg.designRationale}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" onClick={() => (project.status === "saved" ? setReturnOpen(true) : router.push(`/studio?id=${id}`))}>
                  ← Return to Studio
                </Button>
                <Button variant="signal" onClick={() => setSaveOpen(true)} className="!px-7">
                  {project.status === "saved" ? "Update Saved Build" : "Save Project Build →"}
                </Button>
              </div>
            </div>
          </section>

          {justSaved && (
            <div role="status" className="animate-rise bg-ok text-white">
              <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span>
                  <strong>Saved.</strong> “{project.name}” is in your Saved Project Builds.
                </span>
                <Link href="/" className="eyebrow rounded-[2px] bg-white px-3 py-2 text-ok hover:bg-paper">
                  Back to My Studio →
                </Link>
              </div>
            </div>
          )}

          {/* Exhibition wall */}
          <section className="blueprint-dark bg-ink text-paper">
            <div className="mx-auto max-w-[1600px] px-5 py-8">
              <div role="tablist" aria-label="Concept views" className="flex flex-wrap gap-2">
                {TABS.map((t) => {
                  const has = !!project.data.images[t.kind];
                  const running = imgs[t.kind]?.status === "running" || !!project.data.pendingImages[t.kind];
                  return (
                    <button
                      key={t.kind}
                      role="tab"
                      aria-selected={tab === t.kind}
                      onClick={() => setTab(t.kind)}
                      className={`flex items-center gap-2 border px-4 py-2.5 text-sm transition ${tab === t.kind ? "border-signal bg-signal text-ink" : "border-white/20 text-paper hover:border-cobalt-100"}`}
                    >
                      <span aria-hidden>{t.icon}</span>
                      <span className="font-medium">{t.label}</span>
                      {running ? <Spinner className="h-3 w-3" /> : has ? <span className="h-1.5 w-1.5 rounded-full bg-ok" /> : <span className="h-1.5 w-1.5 rounded-full bg-white/30" />}
                    </button>
                  );
                })}
              </div>
              <ImagePanel
                key={tab}
                tab={TABS.find((t) => t.kind === tab)!}
                project={project}
                state={imgs[tab]}
                onGenerate={() => generate(tab, c.conceptVersion)}
              />
              <p className="mt-4 text-xs text-cobalt-100/80">
                Illustrative concept visualisation. Surroundings are indicative where reference data is incomplete; views may not be exactly consistent; no engineering, regulatory or survey validation is implied.
              </p>
            </div>
          </section>

          {/* Editorial content */}
          <section className="mx-auto grid max-w-[1600px] gap-12 px-5 py-14 lg:grid-cols-[1fr_1fr]">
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
                  <div className="eyebrow text-ink-2">JO — the architect</div>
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

          <section className="mx-auto max-w-[1600px] px-5 pb-20">
            <details className="border border-ink/10 bg-white p-4">
              <summary className="eyebrow cursor-pointer text-ink-2">Original brief & site reading</summary>
              <BriefDetails project={project} />
            </details>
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
        <ReturnDialog project={project} onClose={() => setReturnOpen(false)} onDone={(pid) => router.push(`/studio?id=${pid}`)} />
      )}
    </AppShell>
  );
}

/* ----------------------------- pieces ----------------------------- */

function ImagePanel({
  tab,
  project,
  state,
  onGenerate,
}: {
  tab: (typeof TABS)[number];
  project: ClientProject;
  state?: ImgState;
  onGenerate: () => void;
}) {
  const img = project.data.images[tab.kind];
  const serverRunning = !!project.data.pendingImages[tab.kind];
  const running = state?.status === "running" || serverRunning;
  const needsDay = (tab.kind === "night" || tab.kind === "rain") && !project.data.images.day;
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
    <div role="tabpanel" className="mt-5">
      <div className="relative mx-auto flex aspect-[3/2] w-full max-w-[calc((100vh-12rem)*1.5)] items-center justify-center overflow-hidden border border-white/10 bg-[#121319]">
        {img ? (
          <a href={img.url} target="_blank" rel="noopener" className="block h-full w-full" aria-label={`Open ${tab.label} full size`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={`${tab.label} of the confirmed concept`} className="h-full w-full animate-rise object-contain" />
          </a>
        ) : running ? (
          <div className="text-center" role="status" aria-live="polite">
            <div className="mx-auto h-1 w-64 overflow-hidden bg-white/10">
              <div className="h-full w-1/3 animate-[scan_1.4s_infinite] bg-signal" />
            </div>
            <p className="display mt-5 text-3xl">Generating {tab.label}</p>
            <p className="eyebrow mt-2 text-cobalt-100">{elapsed}s · typically 30–120s</p>
          </div>
        ) : state?.status === "error" ? (
          <div className="max-w-md px-6 text-center">
            <p className="text-route">{state.error}</p>
            <Button variant="signal" className="mt-4" onClick={onGenerate}>
              Retry {tab.label}
            </Button>
          </div>
        ) : (
          <div className="max-w-md px-6 text-center">
            <p className="display text-3xl">{tab.label}</p>
            <p className="mt-2 text-sm text-cobalt-100">{tab.blurb}</p>
            {needsDay ? (
              <p className="eyebrow mt-4 text-signal">Generate the Day render first — it is the edit reference.</p>
            ) : (
              <Button variant="signal" className="mt-5" onClick={onGenerate}>
                Generate {tab.label}
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-cobalt-100">
          {tab.blurb} {img?.mock && <Tag tone="route">Demo placeholder</Tag>}
        </span>
        {img && (
          <a href={`${img.url}?download=1`} className="eyebrow border border-white/30 px-3 py-2 hover:border-signal hover:text-signal">
            ↓ Download
          </a>
        )}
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

function Progress({ steps }: { steps: [string, "running" | "todo" | "done"][] }) {
  return (
    <div role="status" aria-live="polite" className="border-2 border-ink bg-white p-8">
      <BotMascot className="h-20 w-16" mood="thinking" />
      <h1 className="display mt-4 text-4xl">Confirmed — producing your package</h1>
      <ol className="mt-6 space-y-3">
        {steps.map(([label, s]) => (
          <li key={label} className="flex items-center gap-3">
            {s === "running" ? <Spinner className="h-4 w-4 text-cobalt" /> : <span className="h-4 w-4 rounded-full border-2 border-ink/20" />}
            <span className={s === "running" ? "font-semibold" : "text-ink-3"}>{label}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-ink-3">Please keep this tab open.</p>
    </div>
  );
}

function SaveDialog({ project, onClose, onSaved }: { project: ClientProject; onClose: () => void; onSaved: (p: ClientProject) => void }) {
  const [name, setName] = useState(project.name ?? project.data.concept?.pkg.conceptName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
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
          Saves the brief, site references, conversation, decisions, confirmed concept, evaluation and all generated images to JO&apos;s private library.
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-[min(92vw,560px)] border-2 border-ink bg-paper p-0 backdrop:bg-ink/60">
      <div className="p-6">
        <div className="eyebrow text-cobalt">Return to Studio</div>
        <h2 className="display mt-1 text-4xl">Keep refining</h2>
        <p className="mt-2 text-sm text-ink-2">Your saved build won&apos;t be silently overwritten. Choose how to continue:</p>
        <div className="mt-5 grid gap-3">
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const { project: copy } = await api.forkProject(project.id, project.revision);
                onDone(copy.id);
              } catch (e) {
                setError(e instanceof ApiError ? e.message : "Could not create a copy.");
                setBusy(false);
              }
            }}
            className="crop border border-cobalt bg-white p-4 text-left hover:shadow-[var(--shadow-lift)]"
          >
            <span className="font-display text-xl font-bold uppercase">Refine a copy</span> <Tag>Recommended</Tag>
            <span className="mt-1 block text-sm text-ink-2">Opens a new draft with everything so far. “{project.name}” stays exactly as saved.</span>
          </button>
          <button disabled={busy} onClick={() => onDone(project.id)} className="crop border border-ink/20 bg-white p-4 text-left hover:shadow-[var(--shadow-lift)]">
            <span className="font-display text-xl font-bold uppercase">Continue in this build</span>
            <span className="mt-1 block text-sm text-ink-2">If you change the concept, the current confirmed package and images move to this build&apos;s history.</span>
          </button>
        </div>
        {busy && <p className="eyebrow mt-3 text-cobalt">Copying build…</p>}
        {error && <ErrorNote message={error} className="mt-3" />}
        <div className="mt-5 text-right">
          <Button variant="ghost" onClick={() => ref.current?.close()}>Cancel</Button>
        </div>
      </div>
    </dialog>
  );
}

function BriefDetails({ project }: { project: ClientProject }) {
  const b = project.data.brief;
  const s = project.data.siteAnalysis;
  const rows: [string, string][] = [
    ["Building type", b.buildingType],
    ["Location", b.location],
    ["Site", b.siteDescription],
    ["Scale", `${b.storeys} storeys${b.grossFloorArea ? `, about ${b.grossFloorArea.toLocaleString()} m²` : ""}`],
    ["Surroundings", b.surroundings],
    ["Users & requirements", b.userRequirements],
    ["Components", b.components],
    ["Design priorities", b.designPriorities],
    ["Style", b.style || "—"],
    ["Green features", b.greenFeatures || "—"],
    ["Priorities", `Functional ${b.functionalLevel}/5 · Aesthetic ${b.aestheticLevel}/5`],
    ["Mandatory constraints", b.mandatoryConstraints || "None stated"],
    ["Additional details", b.additionalDetails || "—"],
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
        {[project.data.uploads.site_plan, project.data.uploads.location_map].filter(Boolean).map((u) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={u!.key} src={u!.url} alt="Site reference" className="w-full border border-ink/10 bg-white object-contain" />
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
