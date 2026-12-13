"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { Collapsible, ConceptSidebar, EvaluationPanel, OptionCard, ProgressRoute } from "@/components/studio-parts";
import { Button, ButtonLink, ErrorNote, Tag } from "@/components/ui";
import { api, ApiError, newest } from "@/lib/client/api";
import type { ClientProject, ConversationTurn } from "@/lib/project-types";
import { STAGES, type StageId } from "@/lib/schemas";

type Pending = { label: string; body: Record<string, unknown> } | null;

export function StudioView() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const [project, setProject] = useState<ClientProject | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<{ message: string; retry?: Pending } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [revisit, setRevisit] = useState<{ open: boolean; target: StageId | null; note: string }>({ open: false, target: null, note: "" });
  const [panel, setPanel] = useState<"none" | "journey" | "concept">("none");
  const started = useRef(false);
  const currentRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const { project } = await api.getProject(id);
      setProject((p) => newest(p, project));
      setLoadError(null);
      return project;
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "Could not load this project.");
    }
  }, [id]);

  const send = useCallback(
    async (label: string, body: Record<string, unknown>) => {
      setPending({ label, body });
      setError(null);
      try {
        const { project } = await api.ideate(body);
        setProject(project);
        setSelected([]);
        setCustom("");
        setRevisit({ open: false, target: null, note: "" });
        requestAnimationFrame(() => currentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      } catch (e) {
        const err = e as ApiError;
        if (err.status === 409) {
          const fresh = await load();
          setError({ message: err.message + (fresh ? "" : "") });
        } else {
          // The server may have advanced the revision (request lock); refresh so Retry uses the latest.
          await load();
          setError({ message: err.message, retry: { label, body } });
        }
      } finally {
        setPending(null);
      }
    },
    [load],
  );

  // Load, then auto-start the first BOT question.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    api
      .getProject(id)
      .then(({ project }) => {
        if (cancelled) return null;
        setProject((cur) => newest(cur, project));
        return project;
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof ApiError ? e.message : "Could not load this project.");
        return null;
      })
      .then((p) => {
      if (!p || started.current) return;
      const hasReply = p.data.turns.some((t) => t.role === "assistant");
      if (!hasReply && !p.data.pendingRequest) {
        started.current = true;
        send("BOT is reading your brief", { action: "start", projectId: p.id, revision: p.revision });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id, send]);

  // Warn before leaving with an unsaved build.
  useEffect(() => {
    if (!project?.unsavedChanges) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [project?.unsavedChanges]);

  const guardNav = (href: string) => {
    if (!project?.unsavedChanges || href.startsWith("/studio") || href.startsWith("/concept")) return true;
    return window.confirm("This build hasn't been saved to My Studio yet. Leave anyway? (You can return to it from the Concept Gallery link only if you keep this URL.)");
  };

  if (!id) {
    return (
      <AppShell>
        <Empty title="No project open" body="Start a new build or open one from My Studio." />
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

  const d = project?.data;
  const assistantTurns = d?.turns.filter((t): t is Extract<ConversationTurn, { role: "assistant" }> => t.role === "assistant") ?? [];
  const current = assistantTurns.at(-1);
  const stage = (d?.stage ?? 1) as StageId;
  const reached = Math.max(1, ...(d?.turns.map((t) => t.stage) ?? [1]));
  const reply = current?.reply;
  const busy = !!pending;
  const confirmedHere = !!d?.concept;

  const toggle = (oid: string) => setSelected((s) => (s.includes(oid) ? s.filter((x) => x !== oid) : [...s, oid]));
  const canSubmit = !busy && (selected.length > 0 || custom.trim().length > 0);
  const base = project ? { projectId: project.id, revision: project.revision } : {};

  const archiveGuard = () =>
    !confirmedHere || window.confirm("This changes a confirmed concept. Its package and images move to the project's history and you'll confirm again. Continue?");

  const respond = () => archiveGuard() && send("BOT is developing your response", { ...base, action: "respond", selectedOptionIds: selected, customInput: custom.trim() });

  return (
    <AppShell projectId={id} wide onNavigate={guardNav}>
      {/* Mobile panel toggles */}
      <div className="sticky top-16 z-20 flex gap-2 border-b border-ink/10 bg-paper/95 px-4 py-2 backdrop-blur lg:hidden">
        <button onClick={() => setPanel(panel === "journey" ? "none" : "journey")} className="eyebrow flex-1 border border-ink/20 py-2" aria-expanded={panel === "journey"}>
          Stage {stage}/6 · {STAGES[stage - 1].name}
        </button>
        <button onClick={() => setPanel(panel === "concept" ? "none" : "concept")} className="eyebrow flex-1 border border-ink/20 py-2" aria-expanded={panel === "concept"}>
          Concept & decisions
        </button>
      </div>

      <div className="mx-auto grid max-w-[1600px] gap-0 lg:grid-cols-[250px_minmax(0,1fr)_330px]">
        {/* LEFT: journey */}
        <aside className={`${panel === "journey" ? "block" : "hidden"} border-r border-ink/10 bg-sheet/60 p-6 lg:block`}>
          <div className="lg:sticky lg:top-24">
            <div className="eyebrow text-ink-3">Creative journey</div>
            <div className="mt-4">
              <ProgressRoute stage={stage} reached={reached} />
            </div>
            <div className="mt-6 border-t border-ink/10 pt-4 text-xs text-ink-3">
              <div className="eyebrow">Concept version {d?.conceptVersion ?? 0}</div>
              <p className="mt-2">You can revisit earlier decisions from the confirmation stage; later decisions are then reassessed.</p>
              {project?.status === "saved" && (
                <p className="mt-2">
                  <Tag tone="ok">Saved build</Tag> {project.name}
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* CENTRE: co-creation */}
        <section className="min-w-0 px-4 pb-24 pt-8 sm:px-8 lg:px-12">
          <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-4">
            <div>
              <span className="eyebrow text-cobalt">Creative Studio · Stage {stage} of 6</span>
              <h1 className="display mt-1 text-[clamp(2.2rem,4.5vw,3.6rem)]">
                {STAGES[stage - 1].name}
                <span className="ml-3 align-middle font-serif text-xl font-normal normal-case italic text-ink-3">{STAGES[stage - 1].full}</span>
              </h1>
            </div>
            {current?.mock && <Tag tone="route">Demo sample reply</Tag>}
          </header>

          {project?.unsavedChanges && (
            <p className="mt-3 text-xs text-ink-3">
              Unsaved build — it appears in <strong>My Studio</strong> only after you choose <strong>Save Project Build</strong> in the Concept Gallery. Don&apos;t close this tab before saving.
            </p>
          )}
          {confirmedHere && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-ok/40 bg-white px-4 py-3">
              <span className="text-sm">
                <Tag tone="ok">Confirmed</Tag> <strong>{d!.concept!.pkg.conceptName}</strong> has a final package.
              </span>
              <ButtonLink href={`/concept?id=${id}`} variant="secondary" className="!py-2">
                Open Concept Gallery →
              </ButtonLink>
            </div>
          )}

          {/* History */}
          {assistantTurns.length > 1 && (
            <div className="mt-6">
              <Collapsible title={`Conversation so far (${assistantTurns.length - 1} earlier steps)`} defaultOpen={false}>
                <History turns={d!.turns.slice(0, d!.turns.lastIndexOf(current!))} />
              </Collapsible>
            </div>
          )}

          <div ref={currentRef} className="scroll-mt-28" />

          {!project && <Thinking label="Opening the studio" />}
          {project && busy && <Thinking label={pending!.label} />}
          {project && !busy && !reply && d?.pendingRequest && (
            <div className="mt-8">
              <Thinking label="BOT is already working on this project" />
              <Button variant="secondary" onClick={load} className="mt-4">
                Check again
              </Button>
            </div>
          )}

          {project && !busy && !reply && !d?.pendingRequest && (
            <div className="mt-8 border border-dashed border-ink/30 bg-sheet p-6">
              <p className="text-ink-2">BOT hasn&apos;t asked its first question for this build yet.</p>
              <Button className="mt-4" onClick={() => send("BOT is reading your brief", { ...base, action: "start" })}>
                Begin with BOT →
              </Button>
            </div>
          )}

          {error && (
            <ErrorNote
              className="mt-6"
              message={error.message}
              onRetry={error.retry ? () => send(error.retry!.label, { ...error.retry!.body, revision: project?.revision }) : load}
            />
          )}

          {project && reply && !busy && (
            <div key={current!.at} className="mt-8 animate-rise">
              {/* BOT says */}
              <div className="flex gap-4">
                <BotMascot className="hidden h-16 w-12 shrink-0 sm:block" />
                <div className="min-w-0 flex-1">
                  <p className="editorial text-xl leading-relaxed text-ink-2">{reply.message}</p>
                  <h2 className="mt-4 font-display text-[clamp(1.7rem,3vw,2.4rem)] font-bold uppercase leading-[1.05] text-ink">{reply.question}</h2>
                </div>
              </div>

              {stage === 5 && current!.evaluation && (
                <div className="mt-8">
                  <EvaluationPanel evaluation={current!.evaluation} />
                </div>
              )}

              {/* Options */}
              {stage !== 6 && reply.options.length > 0 && (
                <>
                  <div className="mt-8 flex items-center justify-between">
                    <span className="eyebrow text-ink-3">
                      {stage === 5 ? "Targeted refinements" : "Options"} · select one, or combine several
                    </span>
                    {selected.length > 0 && (
                      <button onClick={() => setSelected([])} className="eyebrow text-ink-3 hover:text-route">
                        Clear
                      </button>
                    )}
                  </div>
                  <div className={`mt-3 grid gap-4 ${reply.options.length <= 2 ? "sm:grid-cols-2" : reply.options.length === 4 ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2 xl:grid-cols-3"}`}>
                    {reply.options.map((o, i) => (
                      <OptionCard key={o.id} option={o} index={i} selected={selected.includes(o.id)} onToggle={() => toggle(o.id)} />
                    ))}
                  </div>
                </>
              )}

              {/* Stage 6: confirmation */}
              {stage === 6 ? (
                <div className="mt-10 border-2 border-ink bg-white">
                  <div className="blueprint flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink px-5 py-4">
                    <div>
                      <div className="eyebrow text-cobalt">Ready to confirm</div>
                      <div className="display mt-1 text-3xl">{reply.conceptSummary.title ?? "Your concept"}</div>
                    </div>
                    <Tag tone="ink">Version {d!.conceptVersion}</Tag>
                  </div>
                  <div className="flex flex-col gap-3 p-5 sm:flex-row sm:flex-wrap">
                    <Button variant="secondary" onClick={() => archiveGuard() && send("Returning to refinement", { ...base, action: "refine_again" })}>
                      Make Another Refinement
                    </Button>
                    <Button variant="secondary" onClick={() => setRevisit((r) => ({ ...r, open: !r.open }))} aria-expanded={revisit.open}>
                      Revisit Earlier Decision
                    </Button>
                    <Button
                      variant="signal"
                      className="sm:ml-auto !px-8"
                      disabled={!reply.confirmationReady || confirmedHere}
                      onClick={() => router.push(`/concept?id=${project.id}&confirm=${d!.conceptVersion}&rev=${project.revision}`)}
                    >
                      Confirm & Generate →
                    </Button>
                  </div>
                  {!reply.confirmationReady && <p className="px-5 pb-4 text-sm text-route">BOT hasn&apos;t presented a final summary yet — reply below to continue.</p>}
                  {revisit.open && (
                    <div className="animate-rise border-t border-ink/10 bg-paper/60 p-5">
                      <div className="eyebrow text-ink-2">Which decision would you like to revisit?</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {STAGES.slice(0, 5).map((s) => (
                          <button
                            key={s.id}
                            onClick={() => setRevisit((r) => ({ ...r, target: s.id as StageId }))}
                            aria-pressed={revisit.target === s.id}
                            className={`border px-3 py-2 text-sm transition ${revisit.target === s.id ? "border-cobalt bg-cobalt text-white" : "border-ink/20 bg-white hover:border-cobalt"}`}
                          >
                            <span className="eyebrow mr-1">{s.id}</span> {s.name}
                          </button>
                        ))}
                      </div>
                      <input
                        value={revisit.note}
                        onChange={(e) => setRevisit((r) => ({ ...r, note: e.target.value }))}
                        placeholder="Optional: what would you change?"
                        maxLength={1200}
                        className="mt-3 w-full border border-ink/20 bg-white px-3 py-2 text-sm outline-none focus:border-cobalt"
                      />
                      <p className="mt-2 text-xs text-ink-3">Decisions from that stage onward will be marked as revisited and reassessed.</p>
                      <Button
                        className="mt-3"
                        disabled={!revisit.target}
                        onClick={() =>
                          archiveGuard() &&
                          send(`Revisiting Stage ${revisit.target}`, { ...base, action: "revisit", targetStage: revisit.target, customInput: revisit.note.trim() })
                        }
                      >
                        Revisit Stage {revisit.target ?? "…"} →
                      </Button>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Custom input + submit */}
              {(stage !== 6 || !reply.confirmationReady) && reply.allowCustomInput !== false && (
                <div className="mt-8 border border-ink/15 bg-white p-4 shadow-[var(--shadow-card)] focus-within:border-cobalt">
                  <label htmlFor="custom" className="eyebrow flex items-center gap-2 text-ink-2">
                    <span className="inline-block h-2 w-2 bg-signal" /> Your own idea or modification <span className="text-ink-3">(optional — no justification needed)</span>
                  </label>
                  <textarea
                    id="custom"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canSubmit) respond();
                    }}
                    maxLength={1200}
                    rows={2}
                    placeholder={stage === 1 ? "e.g. “a building that breathes like a lung”" : "Add, combine or twist an idea in a few words…"}
                    className="mt-2 w-full resize-none bg-transparent text-lg outline-none placeholder:text-ink-3/70"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3">
                    <span className="text-xs text-ink-3">
                      {selected.length ? `Selected: ${selected.join(" + ")}` : "Nothing selected"}
                      {custom.trim() && " · + your idea"}
                    </span>
                    <div className="flex flex-wrap gap-3">
                      {stage === 5 && (
                        <Button variant="secondary" disabled={busy} onClick={() => send("Moving to final confirmation", { ...base, action: "keep_concept" })}>
                          Keep Current Concept →
                        </Button>
                      )}
                      <Button onClick={respond} disabled={!canSubmit}>
                        {stage === 5 ? "Submit Refinement" : "Submit Response →"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* RIGHT: concept */}
        <aside className={`${panel === "concept" ? "block" : "hidden"} border-l border-ink/10 bg-sheet/60 p-6 lg:block`}>
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overflow-x-hidden lg:pr-1">{project && <ConceptSidebar project={project} />}</div>
        </aside>
      </div>
    </AppShell>
  );
}

function Thinking({ label }: { label: string }) {
  return (
    <div className="mt-8" role="status" aria-live="polite">
      <div className="flex items-center gap-4">
        <BotMascot className="h-16 w-12" mood="thinking" />
        <div>
          <div className="eyebrow text-cobalt">{label}…</div>
          <p className="editorial text-lg text-ink-2">Borrowing, blending, sketching. This can take up to a minute.</p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="shimmer h-40 border border-ink/10 bg-sheet" />
        ))}
      </div>
    </div>
  );
}

function History({ turns }: { turns: ConversationTurn[] }) {
  return (
    <ol className="space-y-4 border-l-2 border-route/30 pl-5">
      {turns.map((t, i) =>
        t.role === "assistant" ? (
          <li key={i} className="relative">
            <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-route bg-paper" />
            <div className="eyebrow text-ink-3">BOT · Stage {t.stage}</div>
            <p className="mt-1 text-sm text-ink-2">{t.reply.message}</p>
            <p className="mt-1 text-sm font-semibold">{t.reply.question}</p>
            {t.reply.options.length > 0 && (
              <p className="mt-1 text-xs text-ink-3">{t.reply.options.map((o) => `${o.id}. ${o.title}`).join(" · ")}</p>
            )}
          </li>
        ) : t.action === "start" ? null : (
          <li key={i} className="relative">
            <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-signal ring-2 ring-ink" />
            <div className="eyebrow text-ink-3">You</div>
            <p className="mt-1 text-sm">
              {t.action === "keep_concept"
                ? "Keep the current concept"
                : t.action === "refine_again"
                  ? "Make another refinement"
                  : t.action === "revisit"
                    ? `Revisit Stage ${t.targetStage}`
                    : t.action === "confirm"
                      ? "Confirmed the concept"
                      : t.selected.map((s) => `${s.id}. ${s.title}`).join(" + ")}
              {t.customInput && <span className="editorial"> “{t.customInput}”</span>}
            </p>
          </li>
        ),
      )}
    </ol>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-xl p-12 text-center">
      <BotMascot className="mx-auto h-24 w-20" />
      <h1 className="display mt-4 text-4xl">{title}</h1>
      <p className="mt-2 text-ink-2">{body}</p>
      <div className="mt-6 flex justify-center gap-3">
        <ButtonLink href="/setup">+ Start New Build</ButtonLink>
        <Link href="/" className="eyebrow self-center text-ink-2 hover:text-cobalt">
          My Studio
        </Link>
      </div>
    </div>
  );
}
