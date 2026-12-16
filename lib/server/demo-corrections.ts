import "server-only";
import type { DataCorrection, ProjectData } from "@/lib/project-types";
import { confirmedPackage, contributions } from "@/lib/v2/logic";
import type { V2ConfirmedExtras } from "@/lib/v2/logic";

/**
 * Reviewed, factual corrections to the two Live test builds (14 Dec 2026).
 * Data-only: no AI call, no image change. Each text fix replaces one exact AI-written
 * string, and the original is kept in `data.corrections`, so nothing is lost and the
 * fix can be audited. Running a set twice changes nothing.
 */
export type CorrectionSet = {
  slot: "A" | "B" | "C" | "D";
  /** The source Live projects this set may be applied to. */
  projectIds: string[];
  by: string;
  operator?: { by: string; note: string };
  replacements: { original: string; corrected: string; reason: string }[];
  siteNote?: { development: string; note: string; summary?: string };
};

const REVIEWER = "Claude (review against the architect's site map, 14 Dec 2026)";
const OPERATOR = {
  by: "Claude (automated test operator)",
  note: "In this build the ingredients, concept selection, power-up and keep/confirm decisions were made by Claude during an automated Live AI test — not by the architect. The brief, requirements, priorities, preferences and site map were supplied by the architect.",
};
const LKCSB_MAP = "LKCSB site map (north up): Stamford Road runs along the south edge, Queen Street along the west edge and Victoria Street along the east edge; the AI reading had Queen Street on the east and Bras Basah Road on the north edge.";

export const CORRECTION_SETS: CorrectionSet[] = [
  {
    slot: "A",
    projectIds: ["5df89e0a-a906-45db-bc5c-abe1fde0b726"],
    by: REVIEWER,
    operator: OPERATOR,
    replacements: [
      {
        original: "Bras Basah Road runs along the north edge; Stamford Road along the south edge; Queen Street on the east; Victoria Street nearby to the northeast; internal campus links and Fort Canning Link are shown to the west and south-west.",
        corrected: "Stamford Road runs along the south edge, Queen Street along the west edge and Victoria Street along the east edge. Bras Basah Road lies further north, beyond the Cathedral of the Good Shepherd; Fort Canning Link continues to the south-west.",
        reason: LKCSB_MAP,
      },
      {
        original: "Stamford Road and Bras Basah Road are major adjacent frontages (approx.).",
        corrected: "Stamford Road (south), Queen Street (west) and Victoria Street (east) are the adjacent street frontages; Bras Basah Road is nearby to the north but is not a frontage (approx.).",
        reason: LKCSB_MAP,
      },
      {
        original: "Highlighted proposed site footprint sits south of Bras Basah Road and west of Stamford Road.",
        corrected: "Highlighted proposed site footprint sits on the north side of Stamford Road, between Queen Street (west) and Victoria Street (east).",
        reason: "The site cannot be 'west of Stamford Road' when Stamford Road is its southern edge.",
      },
      {
        original: "SMU Administration Building lies to the northeast across Queen Street.",
        corrected: "SMU Administration Building lies further north, beyond Bras Basah Road.",
        reason: LKCSB_MAP,
      },
      {
        original: "SMRT Building lies to the east / southeast across Stamford Road.",
        corrected: "SMRT Building lies to the east, across Victoria Street.",
        reason: LKCSB_MAP,
      },
      {
        original: "National Museum of Singapore lies to the west / southwest across Stamford Road and nearby roads/links are shown at the campus edge.",
        corrected: "National Museum of Singapore lies to the west / south-west, beyond Queen Street and the SMU School of Accountancy, along the western section of Stamford Road.",
        reason: LKCSB_MAP,
      },
      {
        original: "North is up on the provided map. The site is oriented between Bras Basah Road to the north and Stamford Road to the south, with Queen Street to the east and campus routes to the west / southwest.",
        corrected: "North is up on the provided map. The site faces Stamford Road to the south, Queen Street to the west and Victoria Street to the east; the Cathedral of the Good Shepherd lies immediately to the north, with Bras Basah Road beyond it.",
        reason: LKCSB_MAP,
      },
      {
        original: "public retail edges face Bras Basah and Stamford Roads",
        corrected: "public retail edges face Stamford Road, Queen Street and Victoria Street",
        reason: "Bras Basah Road is not a frontage of the site (see the corrected site reading).",
      },
    ],
    siteNote: {
      development: "Verandah Cloister",
      summary:
        "A conceptual residential transformation of the Lee Kong Chian School of Business on Stamford Road, between Queen Street and Victoria Street. The site footprint is approximate; the existing structure, boundaries and planning controls remain unverified.",
      note: "Site note: the highlighted footprint on the architect's map is a diagrammatic tracing, not a surveyed parcel or approved redevelopment boundary. Exact dimensions, setbacks, building height, structural grid and planning controls are unknown, and whether the existing building can be retained for residential use needs structural investigation. The site reading's compass directions were corrected after review (Queen Street to the west, Victoria Street to the east, Stamford Road to the south, the Cathedral of the Good Shepherd to the north).",
    },
  },
  {
    slot: "B",
    projectIds: ["b8f9996e-a6c7-4629-b6dc-0901a4de3038"],
    by: REVIEWER,
    operator: OPERATOR,
    replacements: [
      {
        original: "Public-to-private bands step upward from arrival to sea-facing rooms.",
        corrected: "Public-to-private bands step upward from arrival to the most private, best-oriented rooms.",
        reason: "The study area is inland within Resorts World Sentosa; sea-facing rooms are not supported by the site map.",
      },
      {
        original: "angled sea-facing guest wings",
        corrected: "angled guest wings oriented for privacy and garden or resort views (any sea view would be distant and is unverified)",
        reason: "The site map shows the study area surrounded by attractions; the only water is beyond Adventure Cove to the north-west.",
      },
      {
        original: "guest wings overlook quieter inner courts and sea views",
        corrected: "guest wings overlook quieter inner courts and the surrounding resort landscape",
        reason: "Unobstructed sea views are not supported by the site map.",
      },
      {
        original: "Sea-facing rooms, pools, restaurants, lounges and wellness spaces",
        corrected: "Best-oriented rooms, pools, restaurants, lounges and wellness spaces",
        reason: "The brief asked for sea-facing accommodation, but the inland site does not support direct sea frontage.",
      },
    ],
    siteNote: {
      development: "Cipher Promenade",
      summary:
        "The proposed hotel is a conceptual redevelopment of the inland Singapore Oceanarium site. Surrounding context is indicative; exact site boundaries and planning constraints remain unverified.",
      note: "Site note: the study area is inland within Resorts World Sentosa, between Adventure Cove, the Marine Mammal Habitat, the Research & Learning Centre, WEAVE, the Convention Centre and Resorts World Station. The concept sheet was revised on 14 Dec 2026 to remove a rocky shoreline that is not on the site (the original sheet is kept in the project record). Any sea views would be distant, over neighbouring attractions, and are unverified. The Day, Night and Rain views show the resort-campus setting.",
    },
  },
];

const SKIP_KEYS = new Set(["corrections", "aiUsage", "brief"]);

/** Replace exact AI-written strings everywhere in the project (not the brief, usage or log). */
function replaceAll(node: unknown, original: string, corrected: string): { node: unknown; count: number } {
  if (typeof node === "string") return node === original ? { node: corrected, count: 1 } : { node, count: 0 };
  if (Array.isArray(node)) {
    let count = 0;
    const out = node.map((x) => {
      const r = replaceAll(x, original, corrected);
      count += r.count;
      return r.node;
    });
    return { node: out, count };
  }
  if (node && typeof node === "object") {
    let count = 0;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (SKIP_KEYS.has(k)) {
        out[k] = v;
        continue;
      }
      const r = replaceAll(v, original, corrected);
      count += r.count;
      out[k] = r.node;
    }
    return { node: out, count };
  }
  return { node, count: 0 };
}

export type CorrectionResult = { data: ProjectData; applied: DataCorrection[]; notFound: string[]; operatorSet: boolean; siteNoteSet: boolean };

/** Applies one correction set to a project's data. Idempotent. */
export function applyCorrectionSet(input: ProjectData, set: CorrectionSet): CorrectionResult {
  let data = structuredClone(input);
  const at = new Date().toISOString();
  const log = [...(data.corrections ?? [])];
  const applied: DataCorrection[] = [];
  const notFound: string[] = [];

  for (const r of set.replacements) {
    if (log.some((c) => c.original === r.original && c.corrected === r.corrected)) continue; // already applied
    const res = replaceAll(data, r.original, r.corrected);
    if (!res.count) {
      notFound.push(r.original.slice(0, 80));
      continue;
    }
    data = res.node as ProjectData;
    const entry: DataCorrection = { at, by: set.by, reason: r.reason, original: r.original, corrected: r.corrected, occurrences: res.count };
    log.push(entry);
    applied.push(entry);
  }

  const v2 = data.v2;
  let siteNoteSet = false;
  let operatorSet = false;
  if (v2) {
    if (set.siteNote) {
      for (const d of v2.developments) {
        if (d.name !== set.siteNote.development) continue;
        if (d.siteNote !== set.siteNote.note) {
          d.siteNote = set.siteNote.note;
          siteNoteSet = true;
        }
        if (set.siteNote.summary && d.siteSummary !== set.siteNote.summary) {
          d.siteSummary = set.siteNote.summary;
          siteNoteSet = true;
        }
      }
    }
    if (set.operator) {
      operatorSet = !v2.operator;
      v2.operator = set.operator;
      // Selections logged as the architect's were the operator's.
      v2.journey = v2.journey.map((e) => (e.actor === "human" ? { ...e, actor: "operator" as const } : e));
    }
    // Keep the confirmed package in step: attribution, site note (other fields untouched).
    const c = data.concept as (NonNullable<ProjectData["concept"]> & { v2?: V2ConfirmedExtras }) | null;
    const devId = c?.v2?.developmentId;
    if (c?.v2 && devId && v2.developments.some((d) => d.id === devId)) {
      const built = confirmedPackage(v2, devId);
      c.v2 = {
        ...c.v2,
        contributions: contributions(v2, devId),
        ...(built.extras.siteNote ? { siteNote: built.extras.siteNote } : {}),
        ...(built.extras.siteSummary ? { siteSummary: built.extras.siteSummary } : {}),
        ...(built.extras.operator ? { operator: built.extras.operator } : {}),
      };
      c.pkg = { ...c.pkg, creativeDevelopment: { ...c.pkg.creativeDevelopment, architectSelections: built.pkg.creativeDevelopment.architectSelections } };
      if (set.operator) c.decisions = [];
    }
  }
  data.corrections = log;
  return { data, applied, notFound, operatorSet, siteNoteSet };
}

export const correctionSetFor = (slot: string) => CORRECTION_SETS.find((s) => s.slot === slot) ?? null;
