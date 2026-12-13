import "server-only";
import type { ConceptOption, DevelopmentOut, EvaluationOut, PowerUpKey, SparkOut } from "@/lib/v2/types";
import type { ConceptForModel, DevelopTask, StudioProvider } from "./studio";

/**
 * DEMO MODE implementation — the pre-generated Italian luxury condominium case.
 * No network calls of any kind. Text is hand-written in advance and assembled
 * deterministically from the architect's real choices (ingredients, own ideas,
 * power-ups, twists, refinements), so the workflow behaves like the live one.
 * Everything it returns is flagged mock=true and labelled "Demo" in the UI.
 */

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SPARK: SparkOut = {
  botLine: "Another boring rectangle? Not on my watch.",
  inspirations: [
    { name: "Opera House", principle: "Life staged as a spatial performance", icon: "theatre", distance: "near" },
    { name: "Vineyard", principle: "Productive greenery on terraced landscapes", icon: "leaf", distance: "middle" },
    { name: "Beehive", principle: "Interconnected cells forming one social community", icon: "hive", distance: "far" },
    { name: "Ferrari", principle: "Precision, elegance and tuned performance", icon: "car", distance: "far" },
    { name: "Italian Hill Town", principle: "Vertical neighbourhoods around shared piazzas", icon: "hill", distance: "near" },
    { name: "Mechanical Watch", principle: "Interdependent parts working in quiet harmony", icon: "gear", distance: "far" },
  ],
  alternates: [
    { name: "Venetian Canal", principle: "Movement routes doubling as social front doors", icon: "water", distance: "middle" },
    { name: "Espresso Bar", principle: "Brief daily rituals that build familiarity", icon: "market", distance: "middle" },
    { name: "Sartoria", principle: "Bespoke layers fitted to each individual", icon: "loom", distance: "far" },
    { name: "Murano Glass", principle: "Light shaped by craft and colour", icon: "light", distance: "far" },
    { name: "Roman Aqueduct", principle: "Infrastructure that is also a landmark", icon: "bridge", distance: "near" },
    { name: "String Quartet", principle: "Four voices listening, one shared tempo", icon: "music", distance: "far" },
  ],
  siteReading: null,
};

type Base = Omit<ConceptOption, "id"> & { micro: string; meso: string; macro: string; dna: string[]; emergent: string };

const CONCEPTS: Base[] = [
  {
    name: "Terraced Vineyard Residences",
    idea: "Stepped terraces give every home a productive garden.",
    how: "Setbacks form private planted terraces; shared harvest decks every five floors turn greenery into a social calendar.",
    tags: ["Vineyard", "Italian Hill Town"],
    logic: "conventional",
    mechanism: "blend",
    micro: "Each home opens onto its own planted terrace, tended like a vine row.",
    meso: "Harvest decks every five floors gather neighbours around shared growing.",
    macro: "A stepped, green silhouette reads as a terraced hillside on the skyline.",
    dna: ["Italian luxury", "Productive greenery", "Terraced living"],
    emergent: "Greenery becomes a shared seasonal ritual, not just landscaping.",
  },
  {
    name: "Vertical Opera",
    idea: "Daily life staged as a vertical performance.",
    how: "Balconies become theatre boxes around a sky foyer; amenity floors are bookable stages for residents and guests.",
    tags: ["Opera House", "Beehive"],
    logic: "hybrid",
    mechanism: "both",
    micro: "Private balconies become theatre boxes overlooking a shared stage.",
    meso: "Sky gardens act as social performance stages between residential tiers.",
    macro: "The tower reads as a vertical sequence of theatrical spaces and foyers.",
    dna: ["Italian luxury", "Theatrical spatial experience", "Vertical social spaces"],
    emergent: "Neighbours become audience and performers, so community has a stage.",
  },
  {
    name: "The Clockwork Palazzo",
    idea: "Spaces and screens move together like a watch movement.",
    how: "Pivoting façade louvres and reconfigurable shared rooms interlock daily, so neighbours' spaces mesh like gears.",
    tags: ["Mechanical Watch", "Ferrari"],
    logic: "unconventional",
    mechanism: "analogy",
    micro: "Residents tune light and privacy with precise, pivoting screens.",
    meso: "Shared rooms rotate between uses through the day, like meshing gears.",
    macro: "A finely engineered palazzo whose façade visibly changes with the hours.",
    dna: ["Italian luxury", "Precision engineering", "Adaptive façade"],
    emergent: "One building behaves like many, matched to the rhythm of the day.",
  },
];

function conceptsFor(names: string[], humanIdeas: string[]) {
  return CONCEPTS.map((c, i) => {
    const known = c.tags.filter((t) => names.includes(t));
    // The hybrid card adopts ingredients the canned concepts don't cover (e.g. the architect's own).
    const extra = i === 1 ? names.filter((n) => !CONCEPTS.some((x) => x.tags.includes(n))).slice(0, 2) : [];
    const tags = [...known, ...extra].slice(0, 4);
    const how = i === 1 && humanIdeas[0] ? `${c.how.replace(/\.$/, "")}, guided by your idea “${humanIdeas[0]}”.` : c.how;
    return { ...c, how, tags: tags.length ? tags : c.tags };
  });
}

const POWER_NOTES: Record<Exclude<PowerUpKey, "twist">, { dna: string; transformation: string; mech: DevelopmentOut["mechanismsApplied"][number] }> = {
  fuse: {
    dna: "Living stage",
    transformation: "Fused directions: terraces become planted stages for seasonal events",
    mech: { mechanism: "Creative Blending", how: "Performance and productive greenery fused into seasonal garden stages." },
  },
  borrow: {
    dna: "Borrowed principle",
    transformation: "Borrowed principle reorganises circulation around a daily ritual",
    mech: { mechanism: "Analogical Thinking", how: "A working principle from another domain reorganises circulation." },
  },
  wild: {
    dna: "Night garden theatre",
    transformation: "Go wild: the roof opens as an evening garden theatre lit by the terraces",
    mech: { mechanism: "Analogical Thinking", how: "A distant analogy turns the roof into a nightly garden theatre." },
  },
  break: {
    dna: "No typical floor",
    transformation: "Broke the repetitive typical floor: every fifth level shifts to create a stage",
    mech: { mechanism: "Creative Challenge", how: "Challenged the stacked typical floor, the most conventional feature." },
  },
};

function developDemo(t: DevelopTask): DevelopmentOut {
  const picked = t.selected.length ? t.selected : [];
  const baseConcept: Base = CONCEPTS.find((c) => c.name === picked[0]?.name) ?? CONCEPTS[1];
  const fromBase: ConceptForModel | null = t.base;
  const pu = t.powerUps;
  let name = fromBase?.name ?? baseConcept.name;
  if (pu.includes("fuse") && picked.length > 1) {
    name = picked.some((p) => p.name === "Vertical Opera") && picked.some((p) => p.name.includes("Vineyard")) ? "The Living Opera" : `${picked[0].name.split(" ").at(-1)} × ${picked[1].name.split(" ").at(-1)}`;
  } else if (pu.includes("wild")) name = name.startsWith("The ") ? `${name} After Dark` : `The ${name} After Dark`;
  else if (pu.includes("break") && !fromBase) name = `${name}, Unstacked`;

  const dna = [...(fromBase?.dna ?? baseConcept.dna)];
  const transformations: string[] = [];
  const mechanismsApplied: DevelopmentOut["mechanismsApplied"] = [];
  for (const p of pu) {
    if (p === "twist") continue;
    const n = POWER_NOTES[p];
    dna.push(p === "borrow" && t.borrowDomain ? `${t.borrowDomain} logic` : n.dna);
    transformations.push(p === "borrow" && t.borrowDomain ? `Borrowed from ${t.borrowDomain}: its working principle reorganises circulation` : n.transformation);
    mechanismsApplied.push(n.mech);
  }
  if (pu.length === 0 || mechanismsApplied.length === 0) {
    mechanismsApplied.push(
      baseConcept.mechanism === "analogy"
        ? { mechanism: "Analogical Thinking", how: `Transferred the principle of ${baseConcept.tags[0]} into the building's organisation.` }
        : { mechanism: "Creative Blending", how: `Blended ${baseConcept.tags.join(" and ")} into one spatial system.` },
    );
  }
  if (t.twist) transformations.push(`Your twist: ${t.twist}`);
  if (t.ownDirection) transformations.push(`Your direction: ${t.ownDirection}`);
  if (!transformations.length) transformations.push("Scaled the central principle from balcony to skyline");

  const micro = fromBase?.micro ?? baseConcept.micro;
  const meso = pu.includes("fuse")
    ? "Shared sky gardens become planted performance stages for seasonal events."
    : t.twist
      ? `${(fromBase?.meso ?? baseConcept.meso).replace(/\.$/, "")}, shaped by your twist.`
      : (fromBase?.meso ?? baseConcept.meso);
  const macro = pu.includes("wild")
    ? "A terraced tower crowned by an open-air night garden theatre."
    : pu.includes("break")
      ? "Shifting stage floors break the stack into a legible vertical sequence."
      : (fromBase?.macro ?? baseConcept.macro);

  return {
    botLine: pu.includes("fuse") ? "Two ideas walk into a building…" : "Now it shapes the whole building, not just the façade.",
    name,
    proposition: pu.includes("fuse")
      ? "A vertical garden opera where neighbours tend, gather and perform across every tier."
      : `${baseConcept.idea.replace(/\.$/, "")} — shaping homes, shared floors and skyline alike.`,
    dna: Array.from(new Set(dna)).slice(0, 6),
    micro,
    meso,
    macro,
    mechanismsApplied: mechanismsApplied.slice(0, 3),
    transformations: transformations.slice(0, 3),
    emergentValue: pu.includes("fuse")
      ? "Greenery and performance together create a seasonal social life neither offers alone."
      : baseConcept.emergent,
  };
}

function evaluationDemo(concept: ConceptForModel, bonus: { wild: boolean; refined: boolean }): EvaluationOut {
  const o = Math.min(5, 3 + (bonus.wild ? 1 : 0) + (concept.dna.length > 4 ? 1 : 0));
  return {
    botLine: "Brilliant idea. Let's make sure gravity agrees.",
    scores: {
      originality: { score: o, note: "Performance logic, not a themed façade" },
      interestingness: { score: 4, note: "A memorable daily and seasonal sequence" },
      usefulness: { score: 4, note: "Shared floors serve residents' social needs" },
      integrativeDepth: { score: bonus.refined ? 5 : 4, note: "Principle shapes unit, floor and skyline" },
      feasibility: { score: bonus.refined ? 4 : bonus.wild ? 2 : 3, note: "Cantilevered terraces need structural study" },
    },
    strongestFeature: "One principle organises homes, shared floors and the skyline.",
    challenge: bonus.refined
      ? "Can the shared stages stay lively on weekdays, not only at events?"
      : "Projecting garden terraces are distinctive but structurally complex. Can a repeatable system keep the theatrical effect?",
    refinements: bonus.refined
      ? [
          { title: "Everyday stage programme", description: "Book stages for co-working, fitness and children's play between events." },
          { title: "Acoustic buffer floors", description: "Planted buffer zones protect homes from performance noise." },
          { title: "Community curator role", description: "A residents' committee programmes seasons, harvests and shows." },
        ]
      : [
          { title: "Repeatable terrace module", description: "One precast terrace unit, rotated to vary the theatrical rhythm." },
          { title: "Climate-tuned stage screens", description: "Operable screens shade stages and keep them usable in rain." },
          { title: "Seasonal harvest programme", description: "Tie each stage to a planting season and community event." },
        ],
    novelty: {
      score: o,
      reasoning: "Vertical greenery is familiar; organising a tower as a garden theatre is less so.",
      precedents: [
        { name: "Bosco Verticale", location: "Milan", resemblance: "Dense planted balconies on a residential tower", difference: "Greenery here is a social stage, not mainly ecological cladding", sourceUrl: null, sourceTitle: null, confidence: "uncertain" },
        { name: "The Interlace", location: "Singapore", resemblance: "Stacked blocks framing shared sky gardens", difference: "Shared floors here are programmed performance stages", sourceUrl: null, sourceTitle: null, confidence: "uncertain" },
      ],
      fit: {
        verdict: "partnership",
        explanation: "A typical practice can lead the design with structural and landscape specialists.",
        capabilityGaps: "Terrace structures, planting maintenance, acoustic separation",
        assumptions: "No information about the practice was provided.",
      },
      technicalQuestions: ["Cantilever depth and repeatable structure", "Irrigation and soil loads on terraces", "Acoustic separation between stages and homes"],
    },
    package: {
      designRationale: `${concept.name} organises an Italian-inspired luxury condominium as a vertical garden theatre. Private terraces, shared stages and the skyline follow one principle, giving residents everyday privacy and a seasonal social life.`,
      developmentSteps: [
        { title: "Site & feasibility study", description: "Test massing, setbacks and terrace loads on the site." },
        { title: "Concept design", description: "Develop the stage sequence and terrace module." },
        { title: "Design development", description: "Coordinate structure, landscape, acoustics and services." },
        { title: "Authority approvals", description: "Planning, fire and accessibility submissions." },
        { title: "Tender & construction", description: "Procure and build with landscape establishment." },
      ],
      designSpecification: `${concept.name}: a stepped residential tower of planted terraces and projecting theatre-box balconies, with double-height shared garden stages every five floors and a crowning roof garden; warm travertine, bronze screens and dense tropical planting; set among mid-rise neighbours with a tree-lined street frontage (surroundings indicative).`,
      imagePrompts: {
        conceptSheet: `Landscape 16:9 concept sheet of ${concept.name}: left, whole-building massing in its street context; right, a sectional perspective of terraces and shared stages.`,
        day: `Realistic daytime perspective of ${concept.name} in tropical daylight among indicative mid-rise neighbours.`,
        night: "Change only the lighting of the day render to night with warm interior and terrace lighting.",
        rain: "Change only the weather of the day render to heavy tropical rain.",
      },
    },
  };
}

export const demoProvider: StudioProvider = {
  mode: "demo",

  async spark(t) {
    await pause(500);
    return {
      ...SPARK,
      siteReading: t.images.length
        ? {
            observed: [`${t.images.length} site reference image(s) received — Demo Mode does not analyse them`],
            inferred: ["Street frontage assumed on the longest boundary (indicative)"],
            unknown: ["Exact neighbouring heights", "North orientation"],
            orientation: "unknown (demo)",
            boundary: "Indicative rectangular plot (demo)",
            roads: "One primary street frontage (demo)",
            neighbouringMassing: "Mid-rise residential neighbours (indicative, demo)",
            openSpaceAndLandscape: "Street trees and a small park (indicative, demo)",
            imageContextSummary: "Indicative mid-rise residential street with trees (demo).",
          }
        : null,
    };
  },

  async concepts(t) {
    await pause(600);
    const names = t.ingredients.map((i) => i.name);
    const human = t.ingredients.filter((i) => i.origin === "human").map((i) => i.name);
    return {
      botLine: "Three different logics. Pick, combine or overrule me.",
      concepts: conceptsFor(names, human).map(({ name, idea, how, tags, logic, mechanism }) => ({ name, idea, how, tags, logic, mechanism })),
    };
  },

  async develop(t) {
    await pause(700);
    return developDemo(t);
  },

  async evaluate(t) {
    await pause(700);
    return { out: evaluationDemo(t.concept, { wild: t.concept.dna.some((d) => /night|wild/i.test(d)), refined: false }), retrieved: [], searched: false };
  },

  async refine(t) {
    await pause(700);
    const c = t.concept;
    const development: DevelopmentOut = {
      botLine: "Tightened the bolts, kept the magic.",
      name: c.name,
      proposition: c.proposition,
      dna: Array.from(new Set([...c.dna, t.refinement.origin === "human" ? "Your refinement" : "Repeatable structure"])).slice(0, 6),
      micro: c.micro,
      meso: c.meso,
      macro: `${c.macro.replace(/\.$/, "")}, built from one repeatable terrace module.`,
      mechanismsApplied: [{ mechanism: "Creative Challenge", how: `Refined the key weakness: ${t.refinement.text}`.slice(0, 120) }],
      transformations: [`Refinement: ${t.refinement.text}`],
      emergentValue: c.emergentValue,
    };
    const ev = evaluationDemo({ ...c, ...development }, { wild: false, refined: true });
    const { novelty: _n, ...evaluation } = ev;
    void _n;
    return { development, evaluation };
  },

  async image(req) {
    await pause(600);
    return { bytes: new TextEncoder().encode(demoIllustration(req.kind, req.conceptName)), contentType: "image/svg+xml" };
  },
};

/* --------------------- Pre-made demo illustrations (SVG) --------------------- */

function esc(s: string) {
  return s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Stepped terraced tower with theatre-box balconies, drawn procedurally. */
function tower(x: number, ground: number, s: number, palette: { wall: string; line: string; green: string; glass: string; lit?: string }) {
  let g = "";
  const floors = 18;
  for (let f = 0; f < floors; f++) {
    const step = Math.floor(f / 5);
    const w = (260 - step * 34) * s;
    const fx = x + (step * 17 * s);
    const y = ground - (f + 1) * 30 * s;
    const stage = f % 5 === 4;
    g += `<rect x="${fx}" y="${y}" width="${w}" height="${30 * s}" fill="${stage ? palette.green : palette.wall}" stroke="${palette.line}" stroke-width="${1.2 * s}"/>`;
    if (!stage) {
      for (let k = 0; k < 5; k++) {
        const wx = fx + 12 * s + k * (w - 24 * s) / 5;
        g += `<rect x="${wx}" y="${y + 7 * s}" width="${(w - 24 * s) / 5 - 8 * s}" height="${16 * s}" fill="${palette.lit && (f * 7 + k * 3) % 4 === 0 ? palette.lit : palette.glass}" stroke="${palette.line}" stroke-width="${0.6 * s}"/>`;
      }
      // theatre-box balcony
      g += `<path d="M${fx + w} ${y + 26 * s} q ${18 * s} 0 ${18 * s} -${12 * s}" fill="none" stroke="${palette.line}" stroke-width="${1.2 * s}"/>`;
      g += `<circle cx="${fx + w + 10 * s}" cy="${y + 20 * s}" r="${4 * s}" fill="${palette.green}"/>`;
    } else {
      for (let k = 0; k < 7; k++) g += `<circle cx="${fx + 18 * s + k * (w - 36 * s) / 6}" cy="${y + 10 * s}" r="${7 * s}" fill="${palette.green}" stroke="${palette.line}" stroke-width="${0.5 * s}"/>`;
    }
  }
  return g;
}

function neighbours(ground: number, palette: { wall: string; line: string }) {
  return [
    [60, 260, 150],
    [1060, 300, 170],
    [1270, 220, 190],
    [230, 180, 120],
  ]
    .map(([x, h, w]) => `<rect x="${x}" y="${ground - h}" width="${w}" height="${h}" fill="${palette.wall}" stroke="${palette.line}" stroke-width="1"/>`)
    .join("");
}

function trees(ground: number, color: string, line: string) {
  return Array.from({ length: 12 }, (_, i) => {
    const x = 40 + i * 125;
    return `<line x1="${x}" y1="${ground}" x2="${x}" y2="${ground - 30}" stroke="${line}"/><circle cx="${x}" cy="${ground - 42}" r="22" fill="${color}" stroke="${line}" stroke-width="0.8"/>`;
  }).join("");
}

function demoIllustration(kind: string, name: string) {
  const W = 1536;
  const H = 1024;
  const ground = 880;
  const banner = `<rect x="0" y="0" width="${W}" height="64" fill="#e2402a"/><text x="32" y="42" font-family="monospace" font-size="26" fill="#fff">DEMO MODE · pre-made illustration, not AI-generated · ${esc(kind.replace("_", " ").toUpperCase())}</text>`;
  const caption = (c: string) => `<text x="32" y="${H - 28}" font-family="monospace" font-size="22" fill="${c}">${esc(name)} · surroundings indicative</text>`;

  if (kind === "concept_sheet") {
    const line = { wall: "#ffffff", line: "#1c1d24", green: "#e9e9e9", glass: "#f4f4f4" };
    let section = "";
    for (let f = 0; f < 15; f++) {
      const y = 860 - f * 44;
      const stage = f % 5 === 4;
      section += `<rect x="1010" y="${y - 44}" width="300" height="44" fill="${stage ? "#ececec" : "#fff"}" stroke="#1c1d24"/>`;
      section += `<path d="M1310 ${y - 6} q 40 0 40 -26" fill="none" stroke="#1c1d24" stroke-width="1.5"/>`;
      if (stage) section += `<text x="1030" y="${y - 16}" font-family="monospace" font-size="14" fill="#555">shared garden stage</text>`;
    }
    section += `<path d="M960 860 L1400 860" stroke="#1c1d24" stroke-width="2"/><text x="1010" y="118" font-family="monospace" font-size="18" fill="#1c1d24">SECTION · the creative principle</text><text x="1010" y="142" font-family="monospace" font-size="14" fill="#555">balconies as theatre boxes facing shared stages</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fff"/>
<g stroke="#000" stroke-opacity=".05">${Array.from({ length: 48 }, (_, i) => `<line x1="${i * 32}" y1="0" x2="${i * 32}" y2="${H}"/>`).join("")}</g>
${neighbours(ground, { wall: "#fafafa", line: "#9a9a9a" })}${tree_line(ground)}${tower(470, ground, 1, line)}
<line x1="0" y1="${ground}" x2="900" y2="${ground}" stroke="#1c1d24" stroke-width="2"/><text x="40" y="180" font-family="monospace" font-size="18" fill="#1c1d24">WHOLE BUILDING · massing in context</text>
<line x1="930" y1="140" x2="930" y2="940" stroke="#1c1d24" stroke-dasharray="6 6"/>${section}${banner}${caption("#1c1d24")}</svg>`;
  }

  const sky = { day: "#cfe3f5", night: "#0c1233", rain: "#6c7886" }[kind] ?? "#cfe3f5";
  const pal =
    kind === "night"
      ? { wall: "#2a2f45", line: "#0b0d18", green: "#1f4a32", glass: "#1b2340", lit: "#f6d27a" }
      : kind === "rain"
        ? { wall: "#b9b2a4", line: "#4b4b52", green: "#4f6b4a", glass: "#7d8796" }
        : { wall: "#e7dcc5", line: "#5b5040", green: "#6f9b57", glass: "#9cc1dd" };
  const rain =
    kind === "rain"
      ? Array.from({ length: 160 }, (_, i) => `<line x1="${(i * 97) % W}" y1="${(i * 61) % H}" x2="${((i * 97) % W) - 12}" y2="${((i * 61) % H) + 36}" stroke="#e8eef4" stroke-opacity=".7" stroke-width="1.5"/>`).join("")
      : "";
  const stars = kind === "night" ? Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 233) % W}" cy="${80 + ((i * 97) % 380)}" r="1.4" fill="#fff" fill-opacity=".7"/>`).join("") : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${sky}"/>${stars}
${neighbours(ground, { wall: kind === "night" ? "#1d2238" : kind === "rain" ? "#8f95a0" : "#d9d4c8", line: pal.line })}
${tower(600, ground, 1.05, pal)}
<rect x="0" y="${ground}" width="${W}" height="${H - ground}" fill="${kind === "night" ? "#151a2e" : kind === "rain" ? "#55606c" : "#b9b6ad"}"/>
${trees(ground, pal.green, pal.line)}${rain}${banner}${caption(kind === "day" ? "#1c1d24" : "#f4f1e7")}</svg>`;
}

function tree_line(ground: number) {
  return Array.from({ length: 8 }, (_, i) => `<circle cx="${60 + i * 110}" cy="${ground - 24}" r="18" fill="none" stroke="#1c1d24" stroke-width="1"/>`).join("");
}
