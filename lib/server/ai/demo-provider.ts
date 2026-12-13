import { HttpError } from "../http";
import type { VisualBrief } from "@/lib/v2/types";
import { FORM_BOARD, type BoardRefs, type EnvironmentKey, type ExperienceKey, type MaterialKey } from "@/lib/v2/board";
import "server-only";
import { esc, type DiagramForm, type DiagramMod, type DiagramSpec } from "@/lib/diagrams";
import { shortNote, sketchSvg } from "@/lib/sketch";
import type { ConceptOption, DevelopmentOut, EvaluationOut, Ingredient, SparkOut } from "@/lib/v2/types";
import { ARCHETYPES, INGREDIENT_FORM, type Archetype } from "./demo-archetypes";
import type { ConceptForModel, DevelopTask, StudioProvider } from "./studio";

/**
 * DEMO MODE implementation — no network calls of any kind.
 *
 * Every output is derived from one structured source of truth: the concept's
 * diagram spec (form = primary archetype, accent = fused archetype, mods =
 * power-ups/refinements). Names, scale-up, review, refinements, package and
 * images all come from the same archetypes, so they cannot contradict each
 * other. Where Demo Mode cannot genuinely interpret free text (own idea, twist,
 * typed domain, own refinement) it records it and says so honestly.
 */

const A = (f: DiagramForm): Archetype => ARCHETYPES[f];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const SPARK: SparkOut = {
  botLine: "Inspiration can come from anywhere.",
  inspirations: [
    { name: "Opera House", principle: "Life staged as performance", icon: "theatre", distance: "near" },
    { name: "Vineyard", principle: "Productive, terraced landscapes", icon: "leaf", distance: "middle" },
    { name: "Beehive", principle: "Interconnected cells, one community", icon: "hive", distance: "far" },
    { name: "Mechanical Watch", principle: "Interdependent parts in precise harmony", icon: "gear", distance: "far" },
    { name: "Italian Hill Town", principle: "Vertical neighbourhoods around piazzas", icon: "hill", distance: "near" },
    { name: "Octopus", principle: "Distributed, adaptable reaching arms", icon: "octopus", distance: "far" },
  ],
  alternates: [
    { name: "Venetian Canal", principle: "Routes that double as front doors", icon: "water", distance: "middle" },
    { name: "Sartoria", principle: "Bespoke layers fitted to each person", icon: "loom", distance: "far" },
    { name: "Murano Glass", principle: "Light shaped by craft", icon: "light", distance: "far" },
    { name: "Roman Aqueduct", principle: "Infrastructure that is also landmark", icon: "bridge", distance: "near" },
    { name: "Ferrari", principle: "Precision, elegance, tuned performance", icon: "car", distance: "far" },
    { name: "Lungs", principle: "Branching surfaces that breathe", icon: "lungs", distance: "far" },
  ],
  wildcards: [],
  siteReading: null,
};

/* ------------------------------- text builders ------------------------------- */

function fusion(p: Archetype, q: Archetype) {
  return {
    name: `The ${q.adj} ${p.noun}`,
    idea: `${cap(p.place)} connected by ${q.motif}.`,
    how: `${cap(p.place)} keep the logic of ${lc(p.essence)}; ${q.motif} link them and add shared space between them.`,
    micro: p.micro,
    meso: q.meso,
    macro: `${cap(p.place)} and ${q.motif} organise the whole building.`,
    value: `Combines ${p.gives} with ${q.gives}.`,
    dna: [p.dna[0], p.dna[1], q.dna[0], q.dna[1]],
    change: `Fused two concepts: ${q.motif} now connect the ${p.place}.`,
    mech: { mechanism: "Creative Blending" as const, how: `Combined ${lc(p.essence)} with ${lc(q.essence)}.` },
  };
}

const formsOf = (ings: Ingredient[]) => {
  const map = new Map<DiagramForm, string[]>();
  for (const i of ings) {
    const f = INGREDIENT_FORM[i.name.trim().toLowerCase()];
    if (f) map.set(f, [...(map.get(f) ?? []), i.name]);
  }
  return map;
};

/* ------------------------------- demo boards ------------------------------- */
// Curated visual references per archetype. Each choice expresses that archetype's
// own principle, so the board can never show assets from an unrelated concept.

const ALT_BOARD: Record<DiagramForm, BoardRefs> = {
  "stacked-stages": { materials: ["copper", "travertine", "glass"], experience: "gathering", environment: "night-glow" },
  "stepped-terraces": { materials: ["planting", "water", "terracotta"], experience: "wander", environment: "rain" },
  "cellular-cluster": { materials: ["bamboo", "planting", "terrazzo"], experience: "play", environment: "breeze" },
  "rotating-modules": { materials: ["metal-mesh", "copper", "timber"], experience: "making", environment: "sun-path" },
  "branching-arms": { materials: ["glass", "planting", "metal-mesh"], experience: "wander", environment: "daylight" },
  "vertical-village": { materials: ["stone", "terracotta", "timber"], experience: "gathering", environment: "night-glow" },
  "perforated-volume": { materials: ["water", "planting", "concrete"], experience: "retreat", environment: "cooling" },
  "woven-bands": { materials: ["bamboo", "rattan", "copper"], experience: "dining", environment: "shade" },
  "sky-bridges": { materials: ["glass", "metal-mesh", "timber"], experience: "viewing", environment: "breeze" },
};
const WILD_ENV: Record<DiagramForm, EnvironmentKey> = {
  "stacked-stages": "night-glow", "stepped-terraces": "rain", "cellular-cluster": "night-glow", "rotating-modules": "sun-path",
  "branching-arms": "night-glow", "vertical-village": "sun-path", "perforated-volume": "cooling", "woven-bands": "night-glow", "sky-bridges": "night-glow",
};
const WILD_EXP: Record<DiagramForm, ExperienceKey> = {
  "stacked-stages": "performance", "stepped-terraces": "harvest", "cellular-cluster": "play", "rotating-modules": "performance",
  "branching-arms": "viewing", "vertical-village": "dining", "perforated-volume": "wellness", "woven-bands": "making", "sky-bridges": "wander",
};
const BORROW_MAT: Record<DiagramForm, MaterialKey> = {
  "stacked-stages": "timber", "stepped-terraces": "water", "cellular-cluster": "bamboo", "rotating-modules": "metal-mesh",
  "branching-arms": "copper", "vertical-village": "brick", "perforated-volume": "terrazzo", "woven-bands": "copper", "sky-bridges": "timber",
};
const uniq = <T,>(xs: T[]) => Array.from(new Set(xs));
const fuseBoards = (a: BoardRefs, b: BoardRefs): BoardRefs => ({
  materials: uniq([a.materials[0], b.materials[0], a.materials[1], b.materials[1]]).slice(0, 3) as MaterialKey[],
  experience: a.experience,
  environment: b.environment,
});
const withMaterial = (b: BoardRefs, m: MaterialKey): BoardRefs => ({ ...b, materials: uniq([m, ...b.materials]).slice(0, 3) as MaterialKey[] });

const visualFor = (a: Archetype, b?: Archetype | null): VisualBrief => ({
  format: "axonometric",
  centralIdea: b ? `${a.essence} blended with ${b.motif}` : a.essence,
  mustShow: [a.place, a.motif],
  relationships: [b ? `${b.motif} woven into the ${a.place}` : `${a.motif} organise the whole building`],
  highlight: a.motif,
  avoid: ["a literal copy of the inspiration"],
});

/* --------------------------------- develop --------------------------------- */

type State = {
  p: DiagramForm;
  q: DiagramForm | null;
  mods: DiagramMod[];
  name: string;
  proposition: string;
  micro: string;
  meso: string;
  macro: string;
  dna: string[];
  value: string;
  board: BoardRefs;
};

function fromConcept(c: Omit<ConceptOption, "id">): State {
  const p = A(c.diagram.form);
  if (c.diagram.accent) {
    const f = fusion(p, A(c.diagram.accent));
    return { p: p.form, q: c.diagram.accent, mods: [...c.diagram.mods], name: c.name, proposition: c.idea, micro: f.micro, meso: f.meso, macro: f.macro, dna: f.dna, value: f.value, board: c.board ?? fuseBoards(FORM_BOARD[p.form], FORM_BOARD[c.diagram.accent]) };
  }
  return { p: p.form, q: null, mods: [...c.diagram.mods], name: c.name, proposition: c.idea, micro: p.micro, meso: p.meso, macro: p.macro, dna: [...p.dna], value: p.value, board: c.board ?? FORM_BOARD[p.form] };
}

function fromBase(b: ConceptForModel): State {
  return { p: b.diagram.form, q: b.diagram.accent, mods: [...b.diagram.mods], name: b.name, proposition: b.proposition, micro: b.micro, meso: b.meso, macro: b.macro, dna: [...b.dna], value: b.emergentValue, board: b.board ?? FORM_BOARD[b.diagram.form] };
}

function developDemo(t: DevelopTask): DevelopmentOut {
  const notes: string[] = [];
  let s: State;
  if (t.base) s = fromBase(t.base);
  else if (t.selected[0]) s = fromConcept(t.selected[0]);
  else {
    const f = [...formsOf(t.ingredients).keys()][0] ?? "stacked-stages";
    s = fromConcept({ ...A(f).conventional, principle: A(f).essence, visual: visualFor(A(f)), tags: [], logic: "conventional", mechanism: "analogy", diagram: { form: f, accent: null, mods: [] }, board: FORM_BOARD[f] });
  }
  if (t.ownDirection) notes.push(`Your direction “${t.ownDirection}” is recorded — Demo Mode can't interpret free text; Live AI develops it.`);
  const p = A(s.p);
  const changes: string[] = [];
  const mechs: DevelopmentOut["mechanismsApplied"] = [];

  if (t.powerUps.includes("fuse")) {
    // Fuse with another selected concept's archetype; otherwise BOT's natural pairing.
    const candidates = (t.base ? t.selected : t.selected.slice(1)).map((c) => c.diagram.form).filter((f) => f !== s.p);
    const q = A(candidates[0] ?? (s.q && s.q !== s.p ? s.q : p.partner));
    const f = fusion(p, q);
    s = { ...s, q: q.form, name: f.name, proposition: f.idea, meso: f.meso, macro: f.macro, value: f.value, dna: Array.from(new Set([...s.dna.slice(0, 2), ...f.dna.slice(2)])), board: fuseBoards(s.board, FORM_BOARD[q.form]) };
    changes.push(f.change);
    mechs.push(f.mech);
  }
  if (t.powerUps.includes("break")) {
    s = { ...s, name: s.q ? `${s.name}, Unstacked` : `${p.noun} Unstacked`, macro: p.breakMacro, mods: [...s.mods, "unstacked"], dna: [...s.dna, "Varied floor plates"] };
    changes.push(p.breakChange);
    mechs.push({ mechanism: "Creative Challenge", how: `Challenged ${p.breakFeature}.` });
  }
  if (t.powerUps.includes("wild")) {
    // Only the first renaming move names the concept; later moves show in the change log, not stacked suffixes.
    const renamed = t.powerUps.includes("fuse") || t.powerUps.includes("break");
    s = { ...s, name: renamed ? s.name : `${s.name} ${p.wildWord}`, macro: renamed ? `${s.macro.replace(/\.$/, "")}; ${lc(p.wildMacro)}` : p.wildMacro, mods: [...s.mods, "wild"], dna: [...s.dna, p.wildDna], board: { ...s.board, environment: WILD_ENV[p.form], experience: s.board.experience === WILD_EXP[p.form] ? s.board.experience : WILD_EXP[p.form] } };
    changes.push(p.wildChange);
    mechs.push({ mechanism: "Analogical Thinking", how: `A distant leap: ${lc(p.wildChange)}` });
  }
  if (t.powerUps.includes("borrow")) {
    if (t.borrowDomain && t.borrowDomain.toLowerCase() !== p.borrow.domain.toLowerCase()) {
      changes.push(`Borrowed a principle from ${t.borrowDomain} — recorded in Demo Mode; Live AI interprets it.`);
      s = { ...s, mods: [...s.mods, "borrowed"] }; // the domain is recorded as an inspiration; Demo invents no feature for it
    } else {
      changes.push(p.borrow.change);
      s = { ...s, mods: [...s.mods, "borrowed"], dna: [...s.dna, p.borrow.dna], board: withMaterial(s.board, BORROW_MAT[p.form]) };
    }
    mechs.push({ mechanism: "Analogical Thinking", how: `Transferred a working principle from ${t.borrowDomain || p.borrow.domain}.` });
  }
  if (t.powerUps.includes("twist") && t.twist) {
    changes.push(`Your twist “${t.twist}” is recorded — Live AI integrates it into the design.`);
    s = { ...s, mods: [...s.mods, "twisted"] }; // the twist is recorded as a human decision, not a feature
  }
  if (!mechs.length) {
    const sel = t.selected[0];
    mechs.push(
      sel?.diagram.accent
        ? fusion(p, A(sel.diagram.accent)).mech
        : { mechanism: "Analogical Thinking", how: `Transferred “${lc(p.essence)}” into the whole building.` },
    );
  }
  const change = changes[0] ?? (t.base ? "No changes applied." : `Developed “${s.name}” across home, spaces and building.`);
  const before = new Set(t.base?.dna ?? []);
  return {
    botLine: changes.length ? "Look what we just changed." : "Now it shapes the whole building, not just the façade.",
    name: s.name,
    proposition: s.proposition,
    principle: s.q ? `${p.essence} + ${A(s.q).motif}` : p.essence,
    change,
    transformation: {
      retained: s.dna.filter((d) => before.has(d)).slice(0, 3),
      transformed: changes.slice(0, 3),
      introduced: s.dna.filter((d) => !before.has(d)).slice(0, 3),
      visibleDifferences: (changes.length ? changes : [change]).map((c) => c.split(/[.;—]/)[0].split(" ").slice(0, 10).join(" ")).slice(0, 3),
    },
    materialChange: changes.length > 0,
    visual: visualFor(p, s.q ? A(s.q) : null),
    diagram: { form: s.p, accent: s.q, mods: Array.from(new Set(s.mods)) as DiagramMod[] },
    board: s.board,
    dna: Array.from(new Set(s.dna)).slice(-6),
    micro: s.micro,
    meso: s.meso,
    macro: s.macro,
    mechanismsApplied: mechs.slice(0, 3),
    transformations: [...changes, ...notes].slice(0, 3),
    emergentValue: s.value,
  };
}

/* -------------------------------- evaluation -------------------------------- */

function evaluationDemo(c: ConceptForModel): EvaluationOut {
  const p = A(c.diagram.form);
  const q = c.diagram.accent ? A(c.diagram.accent) : null;
  const m = c.diagram.mods;
  const clamp = (n: number) => Math.max(1, Math.min(5, n));
  const [o, i, u, d, f] = p.scores;
  const orig = clamp(o + (m.includes("wild") ? 1 : 0) + (m.includes("unstacked") ? 1 : 0) + (q ? 1 : 0) - 1);
  const feas = clamp(f - (m.includes("wild") ? 1 : 0) + (m.includes("refined") ? 1 : 0));
  const precedents = [...p.precedents, ...(q ? q.precedents.slice(0, 1) : [])]
    .filter((x, k, arr) => arr.findIndex((y) => y.name === x.name) === k)
    .slice(0, 3)
    .map((x) => ({ ...x, sourceUrl: null, sourceTitle: null, confidence: "uncertain" as const }));
  return {
    botLine: "Brilliant idea. Let's make sure gravity agrees.",
    scores: {
      originality: { score: orig, note: q ? "Two principles fused, not side by side" : `Rooted in ${lc(p.essence)}` },
      interestingness: { score: clamp(i + (m.includes("wild") ? 1 : 0)), note: "A memorable way to live" },
      usefulness: { score: u, note: "Serves residents' daily life" },
      integrativeDepth: { score: clamp(d + (q ? 1 : 0)), note: "Shapes home, spaces and building" },
      feasibility: { score: feas, note: m.includes("refined") ? "Simplified by your refinement" : "Needs specialist input" },
    },
    strongestFeature: p.strongest,
    challenge: m.includes("refined") ? p.nextChallenge : m.includes("unstacked") ? p.breakChallenge : p.challenge,
    // Don't re-offer refinements this version already contains.
    refinements: p.refinements.filter((r) => !c.dna.includes(r.dna)).slice(0, 3).map(({ title, description }) => ({ title, description })),
    novelty: {
      score: clamp(orig),
      reasoning: q ? `Each idea has precedents; ${lc(p.essence)} fused with ${q.motif} is less common.` : `Precedents exist for ${lc(p.essence)}; this organises the whole building around it.`,
      precedents,
      fit: { verdict: p.fit.verdict, explanation: p.fit.explanation, capabilityGaps: p.fit.gaps, assumptions: "No information about the practice was provided." },
      technicalQuestions: [...p.questions],
    },
    package: packageFor(c, p, q),
  };
}

function packageFor(c: ConceptForModel, p: Archetype, q: Archetype | null): EvaluationOut["package"] {
  return {
    designRationale: `${c.name} organises the building around one idea: ${lc(c.proposition)} ${c.macro} The same principle shapes each home and the shared spaces.`,
    developmentSteps: [
      { title: "Site & feasibility study", description: "Test massing, setbacks and capacity on the site." },
      { title: "Concept design", description: `Develop the ${p.place} and shared spaces.` },
      { title: "Design development", description: "Coordinate structure, services and specialist inputs." },
      { title: "Authority approvals", description: "Planning, fire and accessibility submissions." },
      { title: "Tender & construction", description: "Procure and build with specialist partners." },
    ],
    designSpecification: `${c.name}: ${p.spec}${q ? `, fused with ${q.motif}` : ""}. ${c.macro} Warm stone, bronze and dense planting; surroundings indicative.`,
    imagePrompts: {
      conceptSheet: `Concept sheet of ${c.name}: whole building in context; diagram of ${lc(p.essence)}.`,
      day: `Daytime perspective of ${c.name} in its indicative street context.`,
      night: "Change only the lighting of the day render to night.",
      rain: "Change only the weather of the day render to heavy tropical rain.",
    },
  };
}

/* --------------------------------- provider --------------------------------- */

export const demoProvider: StudioProvider = {
  mode: "demo",

  async spark(t) {
    return {
      ...SPARK,
      siteReading: t.images.length
        ? {
            observed: [`${t.images.length} site reference image(s) received — not analysed in Demo Mode`],
            inferred: [],
            unknown: ["Site boundary, orientation and neighbours (Live AI reads the images)"],
            orientation: "unknown (demo)",
            boundary: "not analysed (demo)",
            roads: "not analysed (demo)",
            neighbouringMassing: "indicative only (demo)",
            openSpaceAndLandscape: "indicative only (demo)",
            imageContextSummary: "Indicative surroundings (Demo Mode does not analyse site images).",
          }
        : null,
    };
  },

  async concepts(t) {
    const map = formsOf(t.ingredients);
    const forms = [...map.keys()];
    const hasHuman = t.ingredients.some((i) => i.origin === "human");
    // Three different organising principles, drawn only from the chosen inspirations:
    // two or more → each concept is led by a different one; one → the blend is led by BOT's
    // pairing (labelled as BOT's), so not all three revolve around the same idea.
    const a = forms[0] ?? "stacked-stages";
    const bSel = forms[1] ?? null;
    const b = bSel ?? A(a).partner;
    const c = forms[2] ?? forms[1] ?? a;
    const lead = bSel ? a : b;
    const second = bSel ? b : a;
    const tags = (f: DiagramForm) => map.get(f) ?? [];
    const f = fusion(A(lead), A(second));
    const concepts: Omit<ConceptOption, "id">[] = [
      { ...A(a).conventional, principle: A(a).essence, visual: visualFor(A(a)), tags: tags(a), logic: "conventional", mechanism: "analogy", diagram: { form: a, accent: null, mods: [] }, board: FORM_BOARD[a] },
      { name: f.name, idea: f.idea, how: f.how, principle: `${A(lead).essence} + ${A(second).motif}`, visual: visualFor(A(lead), A(second)), tags: (bSel ? [...tags(a), ...tags(b)] : [`${A(b).adj} pairing (BOT)`, ...tags(a)]).slice(0, 4), logic: "hybrid", mechanism: "blend", diagram: { form: lead, accent: second, mods: [] }, board: fuseBoards(FORM_BOARD[lead], FORM_BOARD[second]) },
      { ...A(c).unconventional, principle: A(c).essence, visual: visualFor(A(c)), tags: tags(c), logic: "unconventional", mechanism: "analogy", diagram: { form: c, accent: null, mods: [] }, board: ALT_BOARD[c] },
    ];
    return {
      botLine: forms.length === 0
        ? "Demo Mode can't read free text — here are library directions. Live AI uses your idea."
        : hasHuman
          ? "Your own idea is kept as a seed; Live AI would weave it in."
          : forms.length > 1
            ? "Two ideas walk into a building…"
            : "Three different logics. Pick, combine or overrule me.",
      concepts,
    };
  },

  async develop(t) {
    return developDemo(t);
  },

  async evaluate(t) {
    return { out: evaluationDemo(t.concept), retrieved: [], searched: false };
  },

  async refine(t) {
    const c = t.concept;
    const p = A(c.diagram.form);
    const human = t.refinement.origin === "human";
    const match = human ? undefined : p.refinements.find((r) => t.refinement.text.startsWith(r.title));
    const scale = { micro: c.micro, meso: c.meso, macro: c.macro, ...(match ? match.scale : {}) };
    const change = match ? match.change : `Your refinement “${t.refinement.text}” is recorded — Live AI would integrate it.`;
    const development: DevelopmentOut = {
      botLine: "Tightened the bolts, kept the magic.",
      name: c.name,
      proposition: c.proposition,
      principle: p.essence,
      change,
      transformation: { retained: [c.name], transformed: [change], introduced: match ? [match.dna] : [], visibleDifferences: [match ? match.title : "Your refinement"] },
      materialChange: false,
      visual: visualFor(p),
      diagram: { ...c.diagram, mods: Array.from(new Set([...c.diagram.mods, "refined"])) as DiagramMod[] },
      board: c.board,
      dna: Array.from(new Set([...c.dna, ...(match ? [match.dna] : [])])).slice(-6),
      ...scale,
      mechanismsApplied: [{ mechanism: "Creative Challenge", how: `Resolved: ${lc(t.previous.challenge)}`.slice(0, 140) }],
      transformations: [change],
      emergentValue: c.emergentValue,
    };
    const next = evaluationDemo({ ...c, ...development, emergentValue: c.emergentValue, humanScaleEdits: c.humanScaleEdits, transformations: development.transformations });
    const { novelty: _n, ...evaluation } = next;
    void _n;
    return { development, evaluation };
  },

  async sketch() {
    // The pre-written library has no bespoke sketches; captured demo journeys provide them.
    throw new HttpError(422, "Demo preview: bespoke sketches appear once demo journeys are captured.", "demo_preview");
  },

  async image(req) {
    const spec = req.spec ?? { form: "stacked-stages", accent: null, mods: [] };
    return { bytes: new TextEncoder().encode(demoIllustration(req.kind, req.conceptName, spec, req.scale, req.proposition)), contentType: "image/svg+xml" };
  },
};

/* --------------------- pre-made demo illustrations (SVG) --------------------- */

function nest(svg: string, x: number, y: number, w: number, h: number) {
  return svg.replace(/^<svg[^>]*?viewBox="([^"]+)"[^>]*>/, `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="$1">`);
}

function wrap(text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    if ((line + " " + w).trim().length > max) {
      out.push(line.trim());
      line = w;
    } else line += ` ${w}`;
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

function demoIllustration(kind: string, name: string, spec: DiagramSpec, scale?: { micro: string; meso: string; macro: string }, proposition?: string) {
  const W = 1536;
  const H = 1024;
  const note = (t?: string, n = 24) => shortNote(t, n);
  if (kind === "concept_sheet") {
    const street = nest(sketchSvg("street", spec, { feature: note(scale?.macro, 28) }, "paper", { w: 520, h: 360 }), 30, 160, 900, 623);
    const section = nest(sketchSvg("section", spec, { home: note(scale?.micro, 22), spaces: note(scale?.meso, 22), building: note(scale?.macro, 22) }, "paper", { w: 440, h: 300 }), 950, 180, 556, 379);
    const lines = (["micro", "meso", "macro"] as const)
      .map((k, i) => {
        const y = 640 + i * 96;
        const label = k === "micro" ? "THE HOME" : k === "meso" ? "THE SPACES" : "THE BUILDING";
        const body = wrap(scale?.[k] ?? "", 40)
          .slice(0, 2)
          .map((l, j) => `<text x="980" y="${y + 30 + j * 28}" font-family="Georgia, serif" font-style="italic" font-size="22" fill="#1c1d24">${esc(l)}</text>`)
          .join("");
        return `<text x="980" y="${y}" font-family="monospace" font-size="16" letter-spacing="3" fill="#293fd5">${label}</text>${body}`;
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fbfaf6"/>
<text x="40" y="70" font-family="Arial Narrow, Arial, sans-serif" font-weight="800" font-size="52" fill="#1c1d24">${esc(name.toUpperCase())}</text>
<text x="40" y="112" font-family="Georgia, serif" font-style="italic" font-size="26" fill="#4a4b55">${esc(proposition ?? "")}</text>
<text x="40" y="150" font-family="monospace" font-size="16" letter-spacing="3" fill="#7b7c86">WHOLE BUILDING · STREET VIEW</text>
<text x="980" y="160" font-family="monospace" font-size="16" letter-spacing="3" fill="#7b7c86">THE CREATIVE PRINCIPLE · SECTION</text>
<line x1="950" y1="140" x2="950" y2="${H - 70}" stroke="#1c1d24" stroke-dasharray="6 6" stroke-opacity=".35"/>
${street}${section}${lines}<text x="40" y="${H - 28}" font-family="monospace" font-size="18" fill="#7b7c86">DEMO MODE · pre-made schematic sketch, not AI-generated · surroundings indicative</text></svg>`;
  }
  const palette = kind === "night" ? "night" : kind === "rain" ? "rain" : "day";
  // Title band on top, then the street scene scaled to fit below it (no overlap with hand notes).
  const sh = H - 100;
  const sw = Math.round((sh * 520) / 360);
  const scene = nest(sketchSvg("street", spec, { feature: note(scale?.macro, 28) }, palette, { w: 520, h: 360 }), Math.round((W - sw) / 2), 100, sw, sh);
  const fg = kind === "day" ? "#1c1d24" : "#f4f1e7";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${palette === "night" ? "#0f1430" : palette === "rain" ? "#6f7b88" : "#fbfaf6"}"/>${scene}
<text x="40" y="70" font-family="Arial Narrow, Arial, sans-serif" font-weight="800" font-size="40" fill="${fg}">${esc(name.toUpperCase())}</text>
<text x="${W - 40}" y="66" text-anchor="end" font-family="monospace" font-size="17" fill="${fg}" opacity=".85">DEMO MODE · pre-made schematic ${esc(kind)} sketch · not AI-generated</text></svg>`;
}
