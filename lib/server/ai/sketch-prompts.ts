import "server-only";
import { AESTHETIC_LEVELS, FUNCTION_LEVELS, levelOf } from "@/lib/brief-guide";
import type { SiteAnalysis } from "@/lib/schemas";
import type { Brief } from "@/lib/schemas";
import type { VisualBrief } from "@/lib/v2/types";

/**
 * Architecture-specific image prompts for REMIX concept sketches.
 * Built from the model's structured visual brief for EACH concept — never one
 * generic prompt. All words are rendered by the frontend, so images carry no text.
 */

const STYLE =
  "Style: a professional architectural competition concept drawing / early design-studio sketch. Confident black ink linework on warm off-white paper, light grey wash shading, layered volumes and clear spatial relationships, a few small human figures for scale, light vegetation, minimal indicative site context. Use ONE accent colour only on the highlighted feature, with thin accent-coloured arrows or dashed lines where they explain movement, connection or airflow. Not photorealistic, not a cartoon, not a box diagram, no generic rectangular tower. Absolutely no text, letters, numbers, labels, titles, logos or watermarks.";

const FORMAT: Record<VisualBrief["format"], string> = {
  axonometric: "an axonometric drawing of the whole building",
  "exploded-axonometric": "an exploded axonometric that separates the key components",
  cutaway: "a cutaway perspective that opens the building to show interior spaces",
  section: "a long architectural section through the building",
  perspective: "a street-level or aerial perspective",
  "relationship-diagram": "an architectural relationship drawing in axonometric showing how the parts connect to the central system",
};


const SITE_FIRST = "SITE FIRST: the actual site geography takes precedence over aspirational wishes in the brief. Never move the building to a shoreline, waterfront, hilltop or open setting the site references do not show; never invent direct water access, coastal edges or unobstructed views. Where a wish such as sea views depends on the site, show it only as far as the site allows.";
export type SketchSubject = { name: string; principle: string; idea: string; visual: VisualBrief; inspirations?: string[] };

/** The project as the drawing needs it: what it is, for whom, what it holds, where, and the two preferences. */
function site(brief: Brief, reading?: SiteAnalysis | null) {
  const scale = [brief.storeys ? `${brief.storeys} storeys` : "", brief.heightLimit ? `height limit: ${brief.heightLimit}` : ""].filter(Boolean).join(", ") || "scale as appropriate to the brief";
  const context = [brief.siteDescription, brief.surroundings].filter((x) => x && x.trim()).join(" ");
  const f = FUNCTION_LEVELS[levelOf(brief.functionalLevel)].label;
  const a = AESTHETIC_LEVELS[levelOf(brief.aestheticLevel)].label;
  return [
    `Project: ${brief.buildingType}, ${scale}${brief.location ? `, ${brief.location}` : ""}.`,
    `For: ${brief.userRequirements} Must contain: ${brief.components}`,
    brief.style ? `Architectural preferences: ${brief.style}.` : "",
    `Function: ${f} — ${FUNCTION_LEVELS[levelOf(brief.functionalLevel)].ai} Aesthetic ambition: ${a} — ${AESTHETIC_LEVELS[levelOf(brief.aestheticLevel)].ai}`,
    context ? `Site context (indicative): ${context}` : "Site not specified: use a simple, neutral, indicative setting.",
    reading
      ? `Site as read from the architect's site references (respect the footprint, orientation, roads and neighbours; approximate unless marked measured): ${[...reading.observed, ...reading.inferred].join("; ")}. ${reading.imageContextSummary} ${SITE_FIRST}`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function subject(s: SketchSubject, accent?: string) {
  const v = s.visual;
  return [
    `Concept: ${s.idea} Creative principle: ${s.principle}.`,
    s.inspirations?.length ? `Inspired by ${s.inspirations.join(" + ")} — translate the working principle into architecture; never draw the source itself.` : "",
    `Draw it as ${FORMAT[v.format]}.`,
    `The drawing must make obvious: ${v.centralIdea}.`,
    `Must show: ${v.mustShow.join("; ")}.`,
    `Spatial relationships: ${v.relationships.join("; ")}.`,
    `Highlight${accent ? ` in ${accent}` : " in the accent colour"}: ${v.highlight}.`,
    v.avoid.length ? `Avoid: ${v.avoid.join("; ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

const ACCENTS = ["cobalt blue", "warm coral", "sage green"];

/** What every exploration sketch must make understandable (not merely attractive). */
const EXPLAIN =
  "Make the architecture readable: overall massing; how the spaces are organised; façade articulation; the distinctive feature of this concept; the relationship between private homes/rooms and shared spaces; landscaping; and the relevant site context. Use the whole frame for the building and its immediate setting.";

/** Shared look for the three drawings of one exploration, so they read as a set. */
const SERIES =
  "SERIES: this is one drawing in a set of three separate drawings made for the same design exploration. All three use the identical drawing style, paper tone, ink weight, grey wash, level of detail, viewpoint height and framing, with small human figures for scale. Only the architecture differs: draw THIS concept's own building and spatial logic, not a variation of a generic building.";

/**
 * One concept as its own full-resolution landscape drawing (3:2).
 * With `series`, it is one of the three exploration sketches and shares their style.
 */
export function singlePrompt(brief: Brief, c: SketchSubject, reading?: SiteAnalysis | null, series?: { index: number; siblings: string[] }) {
  const accent = series ? ACCENTS[series.index % ACCENTS.length] : undefined;
  return [
    "One landscape (3:2) architectural concept drawing of a single building, centred with comfortable margins.",
    series ? `${SERIES} The other two concepts in the set are ${series.siblings.map((n) => `“${n}”`).join(" and ")} — do not draw them.` : "",
    site(brief, reading),
    subject(c, accent),
    EXPLAIN,
    STYLE,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** The next version of a concept, edited from the previous sketch(es) for continuity. */
export function editPrompt(
  brief: Brief,
  next: SketchSubject,
  t: { retained: string[]; transformed: string[]; introduced: string[]; visibleDifferences: string[] },
  refs: string[],
  reading?: SiteAnalysis | null,
) {
  return [
    `The attached image${refs.length > 1 ? "s are" : " is"} ${refs.join(" and ")}. Draw the NEXT version of this design as one landscape (3:2) drawing in the same drawing style and a comparable viewpoint, centred with comfortable margins. Keep continuity, but let the architecture genuinely change where the transformation requires — do not just recolour or relabel the old drawing.`,
    t.retained.length ? `Keep: ${t.retained.join("; ")}.` : "",
    t.transformed.length ? `Transform: ${t.transformed.join("; ")}.` : "",
    t.introduced.length ? `Introduce: ${t.introduced.join("; ")}.` : "",
    `A viewer must clearly SEE: ${t.visibleDifferences.join("; ")}.`,
    site(brief, reading),
    subject(next),
    EXPLAIN,
    STYLE,
  ]
    .filter(Boolean)
    .join("\n\n");
}
