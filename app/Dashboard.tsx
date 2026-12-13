"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { EvolutionHero } from "@/components/v3/EvolutionHero";
import { ButtonLink, ErrorNote, Tag, fmtDate } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";
import type { ProjectSummary } from "@/lib/project-types";

export function Dashboard() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const remove = async (p: ProjectSummary) => {
    setDeleting(p.id);
    try {
      await api.deleteProject(p.id);
      setProjects((list) => (list ?? []).filter((x) => x.id !== p.id));
      setConfirming(null);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete that build.");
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
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not load your saved builds."));
  }, []);
  useEffect(load, [load]);

  return (
    <AppShell>
      <div>
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-6 pt-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="animate-rise">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-signal font-display text-xl font-bold ring-1 ring-ink/40">JO</span>
              <span className="eyebrow text-ink-3">My Studio</span>
            </div>
            <h1 className="mt-5 font-display text-[clamp(2.4rem,4.6vw,3.8rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
              Welcome back, <span className="text-cobalt">JO</span>
            </h1>
            <p className="mt-3 font-display text-[clamp(1.3rem,2.2vw,1.8rem)] font-extrabold uppercase tracking-wide">
              <span className="text-cobalt">Borrow.</span> <span>Blend.</span> <span className="rounded-sm bg-signal px-1.5">Build.</span>
            </p>
            <p className="editorial mt-2 max-w-md text-lg text-ink-2">Make creativity feel like play.</p>
            <div className="mt-7 flex flex-wrap items-center gap-5">
              <Link href="/setup" className="group inline-flex items-center gap-3 rounded-full bg-ink px-7 py-4 font-mono text-sm uppercase tracking-[0.14em] text-paper transition hover:bg-cobalt">
                Start new build
                <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-signal text-ink transition group-hover:translate-x-1">+</span>
              </Link>
              <a href="#saved" className="font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-cobalt">Saved builds ↓</a>
            </div>
          </div>
          <div className="hidden lg:block">
            <EvolutionHero />
          </div>
        </section>
      </div>

      <section id="saved" className="mx-auto max-w-7xl px-5 pb-20 pt-6">
        <div className="flex items-end justify-between border-b border-ink/15 pb-3">
          <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
            Saved Project Builds{" "}
            {projects && <span className="font-mono text-base font-normal text-ink-3">({projects.length})</span>}
          </h2>
          <span className="eyebrow hidden text-ink-3 sm:block">Your private library · reopen anytime</span>
        </div>

        {error && <ErrorNote message={error} onRetry={load} className="mt-6" />}

        {!projects && !error && (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="shimmer h-80 bg-paper-2" />
            ))}
          </div>
        )}

        {projects?.length === 0 && (
          <div className="mt-8 grid items-center gap-8 rounded-3xl border border-dashed border-ink/20 bg-white/60 p-10 md:grid-cols-[auto_1fr]">
            <svg viewBox="0 0 120 90" className="h-28 w-36" aria-hidden>
              <path d="M10 70 L60 45 L110 70 L60 95 Z" fill="none" stroke="#293fd5" strokeDasharray="4 4" />
              <path d="M40 60 L60 50 L80 60 V30 L60 20 L40 30 Z" fill="#fff" stroke="#1c1d24" />
              <circle cx="60" cy="12" r="5" fill="#f1cf54" stroke="#1c1d24" />
            </svg>
            <div>
              <h3 className="display text-3xl">No saved builds yet</h3>
              <p className="mt-2 max-w-lg text-ink-2">
                Your first confirmed concept — with its brief, co-creation journey and renders — will live here once you
                choose <strong>Save Project Build</strong> in the Concept Gallery.
              </p>
              <ButtonLink href="/setup" className="mt-5">
                + Start your first build →
              </ButtonLink>
            </div>
          </div>
        )}

        {projects && projects.length > 0 && (
          <ul className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p, i) => (
              <li key={p.id} className="group/card relative min-w-0 animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
                <Link
                  href={`/concept?id=${p.id}`}
                  className="group block overflow-hidden rounded-2xl bg-white ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(23,37,143,.5)]"
                >
                  <div className="relative aspect-[3/2] overflow-hidden bg-[#121319]">
                    {p.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="blueprint-dark flex h-full items-center justify-center text-cobalt-100">
                        <span className="eyebrow">No render yet</span>
                      </div>
                    )}
                    <span className="absolute left-3 top-3">
                      {p.conceptName ? <Tag tone="ink">Confirmed</Tag> : <Tag tone="line">In progress</Tag>}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <h3 className="display truncate text-2xl group-hover:text-cobalt">{p.name}</h3>
                      <p className="mt-1 truncate text-sm text-ink-2">
                        {p.buildingType} · {p.location}
                      </p>
                      <p className="eyebrow mt-3 text-ink-3">Updated {fmtDate(p.updatedAt)}</p>
                    </div>
                    <span className="mt-1 text-xl text-cobalt transition group-hover:translate-x-1">→</span>
                  </div>
                </Link>
                {confirming === p.id ? (
                  <div role="alertdialog" aria-label={`Delete ${p.name}?`} className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-2xl bg-paper/95 p-6 text-center backdrop-blur-sm">
                    <p className="display text-2xl">Delete “{p.name}”?</p>
                    <p className="max-w-xs text-sm text-ink-2">This permanently removes the build, its history and its images. It can’t be undone.</p>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => remove(p)}
                        disabled={deleting === p.id}
                        className="rounded-full bg-[#c4321f] px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-white disabled:opacity-60"
                      >
                        {deleting === p.id ? "Deleting…" : "Delete forever"}
                      </button>
                      <button type="button" onClick={() => setConfirming(null)} disabled={deleting === p.id} className="rounded-full px-5 py-2.5 font-mono text-xs uppercase tracking-wider ring-1 ring-ink/20">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirming(p.id)}
                    aria-label={`Delete ${p.name}`}
                    title="Delete build"
                    className="absolute right-3 top-3 z-10 rounded-full bg-paper/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-2 opacity-100 shadow-sm ring-1 ring-ink/10 transition hover:text-[#c4321f] sm:opacity-0 sm:group-hover/card:opacity-100 focus-visible:opacity-100"
                  >
                    Delete
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
