"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { IsoCity } from "@/components/brand";
import { ButtonLink, ErrorNote, Tag, fmtDate } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";
import type { ProjectSummary } from "@/lib/project-types";
import { STAGES } from "@/lib/schemas";

export function Dashboard() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      <div className="blueprint">
        <section className="mx-auto grid max-w-7xl gap-10 px-5 pb-10 pt-12 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <div className="animate-rise">
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-signal font-display text-2xl font-bold ring-2 ring-ink">JO</span>
              <span className="eyebrow text-ink-2">My Studio · 01</span>
            </div>
            <h1 className="display mt-6 text-[clamp(3.4rem,8vw,6.5rem)]">
              Welcome back, <span className="text-cobalt">JO</span>
            </h1>
            <p className="mt-5 font-display text-[clamp(1.6rem,3vw,2.4rem)] font-extrabold uppercase tracking-wide">
              <span className="text-cobalt">Borrow.</span> <span className="text-ink">Blend.</span> <span className="bg-signal px-1.5">Build.</span>
            </p>
            <p className="editorial mt-2 max-w-xl text-xl text-ink-2">Three playful rounds from a spark of inspiration to a concept sheet. Make creativity feel like play.</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <ButtonLink href="/setup" variant="primary" className="!px-7 !py-4 !text-sm">
                + Start New Build →
              </ButtonLink>
              <a href="#saved" className="eyebrow text-ink-2 underline-offset-4 hover:text-cobalt hover:underline">
                Saved Project Builds ↓
              </a>
            </div>
          </div>
          <div className="relative hidden lg:block">
            <IsoCity className="w-full" />
            <div className="absolute bottom-2 left-0 flex gap-6">
              {["Spark", "Remix", "Build"].map((s, i) => (
                <span key={s} className="eyebrow text-ink-3">
                  <span className="text-route">●</span> {String(i + 1).padStart(2, "0")} {s}
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>

      <section id="saved" className="mx-auto max-w-7xl px-5 pb-20 pt-6">
        <div className="flex items-end justify-between border-b-2 border-ink pb-3">
          <h2 className="display text-4xl">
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
          <div className="mt-8 grid items-center gap-8 border border-dashed border-ink/30 bg-sheet p-10 md:grid-cols-[auto_1fr]">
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
              <li key={p.id} className="animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
                <Link
                  href={`/concept?id=${p.id}`}
                  className="crop group block bg-sheet shadow-[var(--shadow-card)] transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]"
                >
                  <div className="relative aspect-[3/2] overflow-hidden bg-ink">
                    {p.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="blueprint-dark flex h-full items-center justify-center text-cobalt-100">
                        <span className="eyebrow">No render yet</span>
                      </div>
                    )}
                    <span className="absolute left-3 top-3">
                      <Tag tone="ink">{STAGES[p.stage - 1].name}</Tag>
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
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
