"use client";
import { useEffect, useState } from "react";
import { BotMascot } from "@/components/brand";
import { DIAGRAM_FORMS, type DiagramForm } from "@/lib/diagrams";
import { Diagram } from "./Diagram";

/**
 * My Studio hero: simple form → unexpected inspiration → creative
 * transformation → distinctive architecture. Pure SVG/CSS; the final building
 * quietly cycles through the diagram library as BOT experiments.
 */
const CYCLE: { form: DiagramForm; accent: DiagramForm | null }[] = [
  { form: "stacked-stages", accent: "stepped-terraces" },
  { form: "rotating-modules", accent: null },
  { form: "vertical-village", accent: "stepped-terraces" },
  { form: "branching-arms", accent: null },
  { form: "perforated-volume", accent: null },
  { form: "sky-bridges", accent: null },
];

export function EvolutionHero() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % CYCLE.length), 3200);
    return () => clearInterval(t);
  }, []);
  const c = CYCLE[i];
  void DIAGRAM_FORMS;
  return (
    <div className="relative" aria-label="BOT turns a simple form into distinctive architecture" role="img">
      <div className="flex items-end justify-between gap-2">
        {/* 1 · simple form */}
        <figure className="flex w-[18%] flex-col items-center">
          <svg viewBox="0 0 80 110" className="h-28 w-full" aria-hidden>
            <path d="M20 100 L20 34 L40 24 L60 34 L60 100 L40 108 Z" fill="#fbfaf6" stroke="#1c1d24" strokeWidth="1.2" />
            <path d="M40 24 L40 108 M20 34 L40 44 L60 34" fill="none" stroke="#1c1d24" strokeWidth="1.2" />
            <path d="M40 44 L60 34 L60 100 L40 108 Z" fill="#d9d4c6" stroke="#1c1d24" strokeWidth="1.2" />
          </svg>
          <figcaption className="eyebrow mt-1 !text-[0.58rem] text-ink-3">Simple form</figcaption>
        </figure>
        <Arrow />
        {/* 2 · unexpected inspiration */}
        <figure className="flex w-[16%] flex-col items-center">
          <span className="flex h-20 w-20 animate-[flip_3.2s_ease-in-out_infinite] items-center justify-center rounded-full bg-route font-display text-4xl font-extrabold text-white shadow-[0_10px_24px_-12px_rgba(226,64,42,.8)]">?</span>
          <figcaption className="eyebrow mt-3 !text-[0.58rem] text-ink-3">Inspiration</figcaption>
        </figure>
        <Arrow />
        {/* 3 · transformation (BOT at work) */}
        <figure className="flex w-[18%] flex-col items-center">
          <div className="relative h-28 w-full">
            <BotMascot className="absolute inset-0 m-auto h-24 w-20 animate-[bob_2.4s_ease-in-out_infinite]" />
            <span aria-hidden className="absolute right-1 top-2 h-3 w-3 animate-ping rounded-full bg-signal" />
          </div>
          <figcaption className="eyebrow mt-1 !text-[0.58rem] text-ink-3">Transformation</figcaption>
        </figure>
        <Arrow />
        {/* 4 · distinctive architecture */}
        <figure className="flex w-[34%] flex-col items-center">
          <div key={i} className="h-48 w-full animate-pop">
            <Diagram spec={{ form: c.form, accent: c.accent, mods: [] }} className="h-full w-full" />
          </div>
          <figcaption className="eyebrow mt-1 !text-[0.58rem] text-cobalt">Distinctive architecture</figcaption>
        </figure>
      </div>
      <svg viewBox="0 0 600 20" className="mt-1 w-full" aria-hidden preserveAspectRatio="none">
        <path d="M10 10 H590" stroke="#e2402a" strokeWidth="1.5" strokeDasharray="400" className="animate-draw" />
        {[10, 160, 300, 470].map((x) => <circle key={x} cx={x} cy="10" r="4" fill="#fbfaf6" stroke="#e2402a" strokeWidth="1.5" />)}
      </svg>
    </div>
  );
}

function Arrow() {
  return <span aria-hidden className="mb-12 text-xl text-ink/30">→</span>;
}
