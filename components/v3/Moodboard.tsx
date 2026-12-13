"use client";
/**
 * Creative direction board — composes the in-house asset library into a
 * competition-board / studio-moodboard collage. Used identically in Demo and
 * Live Mode: only the structured references (inspirations, principle,
 * materials, experience, environment) differ.
 */
import type { DiagramSpec } from "@/lib/diagrams";
import { boardOf, ENVIRONMENT_LABEL, EXPERIENCE_LABEL, MATERIAL_LABEL, PRINCIPLE_LABEL, type BoardRefs, type MaterialKey } from "@/lib/v2/board";
import type { Ingredient } from "@/lib/v2/types";
import { EnvironmentArt, ExperienceArt, MATERIAL_BASE, MaterialSwatch, PrincipleArt } from "./BoardArt";
import { DOMAIN, DOMAIN_OF, Illustration } from "./Illustration";

export type BoardSubject = { name: string; diagram: DiagramSpec; board?: BoardRefs | null; tags: string[] };
export type BoardVariant = "editorial" | "diptych" | "collage";
export type BoardHighlight = { materials?: Set<string>; experience?: boolean; environment?: boolean; principle?: boolean; ingredients?: Set<string> };

const cap = "font-mono text-[0.55rem] uppercase tracking-[0.16em]";

function Caption({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return <span className={`absolute bottom-1.5 left-2 ${cap} ${dark ? "text-white/90" : "text-ink/70"}`}>{children}</span>;
}

function NewTag() {
  return <span className={`absolute right-1.5 top-1.5 z-10 rounded-full bg-signal px-1.5 py-0.5 ${cap} !tracking-[0.1em] text-ink shadow`}>New</span>;
}

function Cell({ area, className = "", style, hi, children }: { area: string; className?: string; style?: React.CSSProperties; hi?: boolean; children: React.ReactNode }) {
  return (
    <div className={`relative overflow-hidden rounded-[10px] ${hi ? "ring-2 ring-signal ring-offset-2 ring-offset-white" : ""} ${className}`} style={{ gridArea: area, ...style }}>
      {children}
      {hi && <NewTag />}
    </div>
  );
}

function Hero({ ing, hi, big = true }: { ing: Ingredient | undefined; hi?: boolean; big?: boolean }) {
  if (!ing) return null;
  const human = ing.origin === "human";
  const dom = DOMAIN[DOMAIN_OF[ing.icon] ?? "mechanism"];
  const tint = human ? "#fdf3cf" : dom.tint;
  const accent = human ? "#e3b146" : dom.accent;
  return (
    <>
      <div
        className="absolute inset-0"
        style={{ background: `radial-gradient(circle at 30% 25%, #ffffff 0%, ${tint} 55%, ${accent}55 100%)` }}
      />
      <div className="absolute inset-0 opacity-[0.18]" style={{ backgroundImage: `radial-gradient(${dom.deep} 1px, transparent 1.2px)`, backgroundSize: "7px 7px" }} />
      <div className="absolute inset-0 flex items-center justify-center">
        {human ? (
          <span className="hand px-3 text-center text-[clamp(1.2rem,2.2vw,1.9rem)] leading-tight text-ink">“{ing.name}”</span>
        ) : (
          <Illustration icon={ing.icon} className={`${big ? "h-[68%] w-[68%]" : "h-[62%] w-[62%]"} drop-shadow-[0_6px_10px_rgba(28,29,36,.12)]`} />
        )}
      </div>
      <Caption>{human ? "Your idea" : ing.name}</Caption>
      {hi && <NewTag />}
    </>
  );
}

const LIGHT = new Set<MaterialKey>(["travertine", "terrazzo", "concrete", "glass", "rattan", "bamboo", "stone"]);

function Swatch({ k, hi }: { k: MaterialKey; hi?: boolean }) {
  return (
    <>
      <MaterialSwatch k={k} className="absolute inset-0 h-full w-full" />
      <div className={`absolute inset-0 ${LIGHT.has(k) ? "shadow-[inset_0_0_0_1px_rgba(28,29,36,.08)]" : "shadow-[inset_0_0_0_1px_rgba(28,29,36,.08),inset_0_-24px_30px_-20px_rgba(0,0,0,.35)]"}`} />
      <Caption dark={!LIGHT.has(k)}>{MATERIAL_LABEL[k]}</Caption>
      {hi && <NewTag />}
    </>
  );
}

export function Moodboard({
  subject,
  ingredients,
  variant = "editorial",
  highlight,
  borrowed,
  twist,
  className = "",
  compact = false,
}: {
  subject: BoardSubject;
  ingredients: Ingredient[];
  variant?: BoardVariant;
  highlight?: BoardHighlight;
  borrowed?: string;
  twist?: string;
  className?: string;
  compact?: boolean;
}) {
  const b = boardOf(subject);
  const used = subject.tags.map((t) => ingredients.find((i) => i.name.toLowerCase() === t.toLowerCase())).filter((x): x is Ingredient => !!x);
  const heroA = used[0];
  const heroB = used[1];
  const dom = heroA && heroA.origin !== "human" ? DOMAIN[DOMAIN_OF[heroA.icon] ?? "mechanism"] : DOMAIN.city;
  const colour = dom.accent;
  const [m1, m2] = b.materials;
  const h = highlight ?? {};
  const principle = (
    <>
      <div className="absolute inset-0 bg-[#fbfaf6]" />
      <div className="absolute inset-0 opacity-50" style={{ backgroundImage: "linear-gradient(#e6e2d6 1px, transparent 1px), linear-gradient(90deg, #e6e2d6 1px, transparent 1px)", backgroundSize: "12px 12px" }} />
      <PrincipleArt form={subject.diagram.form} accent={subject.diagram.accent} mods={subject.diagram.mods} colour={colour} className="absolute inset-[8%] h-[84%] w-[84%]" />
      <Caption>{PRINCIPLE_LABEL[subject.diagram.form]}</Caption>
    </>
  );
  const experience = (
    <>
      <div className="absolute inset-0" style={{ background: `${dom.tint}` }} />
      <ExperienceArt k={b.experience} colour={colour} className="absolute inset-[6%] h-[80%] w-[88%]" />
      <Caption>{EXPERIENCE_LABEL[b.experience]}</Caption>
    </>
  );
  const environment = (
    <>
      <div className="absolute inset-0" style={{ background: b.environment === "night-glow" ? "#141a3a" : "#ffffff" }} />
      <EnvironmentArt k={b.environment} colour={colour} className="absolute inset-[6%] h-[80%] w-[88%]" />
      <Caption dark={b.environment === "night-glow"}>{ENVIRONMENT_LABEL[b.environment]}</Caption>
    </>
  );
  const palette = [dom.deep, colour, ...b.materials.map((m) => MATERIAL_BASE[m]), "#fbfaf6"];

  const stickers = (
    <>
      {subject.diagram.mods.includes("wild") && (
        <span aria-hidden className="absolute -right-2 -top-2 z-20 flex h-11 w-11 rotate-12 items-center justify-center rounded-full bg-route font-display text-lg font-extrabold text-white shadow-lg ring-2 ring-white">?!</span>
      )}
      {borrowed && (
        <span className={`absolute -left-2 top-1/3 z-20 -rotate-6 rounded-sm bg-cobalt px-2 py-1 text-white shadow-lg ${cap}`}>Borrowed · {borrowed}</span>
      )}
      {twist && <span className="hand absolute -bottom-3 right-3 z-20 max-w-[60%] rotate-[-3deg] rounded-sm bg-signal-50 px-2 py-0.5 text-lg leading-tight text-route shadow ring-1 ring-signal">“{twist}”</span>}
    </>
  );

  if (variant === "collage") {
    return (
      <div className={`relative aspect-[5/4] w-full ${className}`}>
        <div className="absolute inset-0 rounded-[14px] bg-[#f4efe2]" />
        <div className="absolute left-[3%] top-[4%] h-[62%] w-[60%] -rotate-[3deg] overflow-hidden rounded-[10px] bg-white shadow-[0_14px_30px_-18px_rgba(28,29,36,.6)] ring-4 ring-white">
          <Hero ing={heroA} hi={h.ingredients?.has(heroA?.name ?? "")} />
        </div>
        <div className={`absolute right-[4%] top-[6%] h-[44%] w-[34%] rotate-[4deg] overflow-hidden rounded-full bg-white shadow-[0_14px_30px_-18px_rgba(28,29,36,.6)] ring-4 ring-white ${h.principle ? "outline outline-2 outline-offset-2 outline-signal" : ""}`}>{principle}</div>
        <div className="absolute bottom-[6%] left-[8%] h-[30%] w-[24%] rotate-[5deg] overflow-hidden rounded-[8px] shadow-lg ring-2 ring-white">
          <Swatch k={m1} hi={h.materials?.has(m1)} />
        </div>
        <div className="absolute bottom-[4%] left-[36%] h-[34%] w-[30%] -rotate-[2deg] overflow-hidden rounded-[8px] bg-white shadow-lg ring-2 ring-white">{heroB ? <Hero ing={heroB} big={false} hi={h.ingredients?.has(heroB.name)} /> : experience}</div>
        <div className="absolute bottom-[8%] right-[5%] h-[34%] w-[26%] rotate-[3deg] overflow-hidden rounded-[8px] shadow-lg ring-2 ring-white">
          <Swatch k={m2} hi={h.materials?.has(m2)} />
        </div>
        <span aria-hidden className="absolute left-[24%] top-[1%] h-4 w-14 -rotate-6 bg-signal/70" />
        <span aria-hidden className="absolute right-[16%] top-[48%] h-4 w-12 rotate-12 bg-cobalt/40" />
        {stickers}
      </div>
    );
  }

  const areas =
    variant === "diptych"
      ? `"a p b" "a p b" "m1 x m2"`
      : compact
        ? `"a a p" "a a m1"`
        : `"a a p" "a a m1" "x e m2"`;
  const rows = variant === "diptych" ? "1fr 1fr 0.8fr" : compact ? "1fr 1fr" : "1fr 1fr 0.85fr";
  const cols = variant === "diptych" ? "1fr 0.8fr 1fr" : "1fr 1fr 1fr";
  return (
    <div className={`relative ${className}`}>
      <div className={`grid gap-1.5 ${compact ? "aspect-[3/2]" : "aspect-[5/4]"}`} style={{ gridTemplateAreas: areas, gridTemplateRows: rows, gridTemplateColumns: cols }}>
        <Cell area="a">
          <Hero ing={heroA} hi={h.ingredients?.has(heroA?.name ?? "")} />
        </Cell>
        {variant === "diptych" && (
          <Cell area="b">{heroB ? <Hero ing={heroB} hi={h.ingredients?.has(heroB.name)} /> : environment}</Cell>
        )}
        <Cell area="p" hi={h.principle}>
          {principle}
        </Cell>
        <Cell area="m1">
          <Swatch k={m1} hi={h.materials?.has(m1)} />
        </Cell>
        {!compact && (
          <>
            <Cell area="x" hi={h.experience}>
              {experience}
            </Cell>
            {variant === "editorial" && (
              <Cell area="e" hi={h.environment}>
                {environment}
              </Cell>
            )}
            <Cell area="m2">
              <Swatch k={m2} hi={h.materials?.has(m2)} />
            </Cell>
          </>
        )}
      </div>
      {!compact && (
        <div aria-hidden className="mt-1.5 flex h-2 overflow-hidden rounded-full">
          {palette.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
        </div>
      )}
      {stickers}
    </div>
  );
}

/** Small round "specimen" used in the Fusion Lab and story strips. */
export function Specimen({ subject, ingredients, className = "h-24 w-24" }: { subject: BoardSubject; ingredients: Ingredient[]; className?: string }) {
  const b = boardOf(subject);
  const ing = subject.tags.map((t) => ingredients.find((i) => i.name.toLowerCase() === t.toLowerCase())).find(Boolean);
  const dom = ing && ing.origin !== "human" ? DOMAIN[DOMAIN_OF[ing.icon] ?? "mechanism"] : DOMAIN.city;
  return (
    <div className={`relative overflow-hidden rounded-full bg-white shadow-[0_12px_28px_-16px_rgba(23,37,143,.7)] ring-4 ring-white ${className}`}>
      <div className="absolute inset-0" style={{ background: `conic-gradient(from 200deg, ${dom.tint}, ${MATERIAL_BASE[b.materials[0]]}88, ${dom.tint})` }} />
      <PrincipleArt form={subject.diagram.form} accent={subject.diagram.accent} mods={subject.diagram.mods} colour={dom.accent} className="absolute inset-[14%] h-[72%] w-[72%] opacity-70" />
      {ing && ing.origin !== "human" && <Illustration icon={ing.icon} className="absolute bottom-[6%] right-[8%] h-[42%] w-[42%] drop-shadow" />}
    </div>
  );
}
