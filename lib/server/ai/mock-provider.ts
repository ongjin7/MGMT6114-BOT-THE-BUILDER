import "server-only";
import type { BotReply, ConceptPackage, SiteAnalysis, StageId } from "@/lib/schemas";
import type { AIProvider } from "./types";
import type { ModelMessage } from "./prompt";

/**
 * DEMO MODE PROVIDER — deterministic sample output used when OPENAI_API_KEY is
 * not configured. Every reply/image is flagged mock=true and labelled "Demo" in
 * the UI. It is NOT real AI output and is never used as a fallback for a failed
 * live request (see ./index.ts: the provider is chosen by mode, not by outcome).
 */

type Turn = { action: string; selected_options: { id: string; title: string }[]; own_input: string | null };

function readContext(messages: ModelMessage[]) {
  const first = messages[0]?.content ?? "";
  const m = first.match(/<project_brief>\n([\s\S]*?)\n<\/project_brief>/);
  const brief = m ? (JSON.parse(m[1]) as Record<string, string | number>) : {};
  const turns: Turn[] = messages
    .filter((x) => x.role === "user" && x.content.startsWith("<architect_turn>"))
    .map((x) => JSON.parse(x.content.replace(/<\/?architect_turn>/g, "").trim()) as Turn);
  const note = [...messages].reverse().find((x) => x.role === "developer")?.content ?? "";
  const allowed = [...note.matchAll(/Stage (\d)/g)].map((x) => Number(x[1]) as StageId);
  const ideas = turns.map((t) => t.own_input).filter((x): x is string => !!x);
  const picks = turns.flatMap((t) => (t.selected_options ?? []).map((o) => o.title));
  return { brief, turns, allowed, ideas, picks, last: turns.at(-1) };
}

const B = (brief: Record<string, string | number>, k: string, d = "") => String(brief[k] ?? d);

function summary(ctx: ReturnType<typeof readContext>, title: string | null): BotReply["conceptSummary"] {
  return {
    title,
    summary: title
      ? `[DEMO] ${title}: a ${B(ctx.brief, "building_type", "building")} at ${B(ctx.brief, "address_or_postal_code")} shaped by ${ctx.ideas.length ? `your idea “${ctx.ideas.at(-1)}”` : "the selected direction"}.`
      : "[DEMO] No concept yet — gathering inspiration.",
    keyPoints: [
      ...ctx.picks.slice(-3).map((p) => `Selected: ${p}`),
      ...ctx.ideas.slice(-2).map((i) => `Your idea: ${i}`),
    ].slice(0, 6),
  };
}

export const mockProvider: AIProvider = {
  mock: true,

  async analyseSite(_brief, images): Promise<SiteAnalysis> {
    return {
      observed: [`[DEMO] ${images.length} reference image(s) received — not analysed in Demo Mode`],
      inferred: ["[DEMO] Street frontage assumed on the longest boundary (indicative)"],
      unknown: ["Exact neighbouring heights", "North orientation"],
      orientation: "unknown (demo sample)",
      boundary: "Indicative rectangular plot (demo sample)",
      roads: "One primary street frontage (demo sample)",
      neighbouringMassing: "Mid-rise blocks of approximate massing (indicative, demo sample)",
      openSpaceAndLandscape: "Street trees and a small open space (indicative, demo sample)",
      imageContextSummary: "[DEMO] Indicative mid-rise urban block with a tree-lined street.",
    };
  },

  async ideate(messages) {
    await new Promise((r) => setTimeout(r, 450));
    const ctx = readContext(messages);
    const wantsSuggestions =
      ctx.turns.length === 1 &&
      !ctx.last?.own_input &&
      !!ctx.last?.selected_options?.some((o) => o.id === "B") &&
      ctx.allowed.includes(1);
    const stage = (wantsSuggestions ? 1 : (ctx.allowed.at(-1) ?? 1)) as StageId;
    const type = B(ctx.brief, "building_type", "building");
    const seed = ctx.ideas.at(-1);
    const name = seed ? `The ${seed.split(/\s+/).slice(0, 3).join(" ")} Project` : "The Layered Commons";
    let reply: BotReply;

    switch (stage) {
      case 1:
        reply =
          wantsSuggestions
            ? {
                stage: 1,
                message: "[DEMO] Here are four contrasting inspirations to borrow principles from or blend.",
                question: "Which inspiration should seed the concept?",
                options: [
                  { id: "A", title: "Coral reef ecosystems", description: "Many species share one porous, layered structure that filters light and water." },
                  { id: "B", title: "Night markets", description: "Temporary stalls turn a street into a shared room every evening." },
                  { id: "C", title: "Haute couture tailoring", description: "Layered fabrics fitted precisely to a moving body." },
                  { id: "D", title: "Library + playground", description: "Blend quiet focus with active play into one experience." },
                ],
                selectionMode: "multiple",
                allowCustomInput: true,
                conceptSummary: summary(ctx, null),
                evaluation: null,
                confirmationReady: false,
              }
            : {
                stage: 1,
                message: `[DEMO] Welcome. We'll develop one whole-building concept for your ${type}.`,
                question: "How would you like to start our creative exploration?",
                options: [
                  { id: "A", title: "Introduce my own inspiration", description: "Share a short phrase or idea and BOT builds on it." },
                  { id: "B", title: "Explore suggested inspirations", description: "BOT offers four contrasting directions to choose from." },
                ],
                selectionMode: "single",
                allowCustomInput: true,
                conceptSummary: summary(ctx, null),
                evaluation: null,
                confirmationReady: false,
              };
        break;
      case 2:
        reply = {
          stage: 2,
          message: `[DEMO] Building on ${seed ? `“${seed}”` : ctx.picks.at(-1) ?? "your inspiration"}, three different creative logics:`,
          question: "Which concept direction should we develop?",
          options: [
            { id: "A", title: "Stacked Courtyards", description: "A familiar courtyard typology stacked so every level gets a shared garden room." },
            { id: "B", title: "The Porous Reef", description: "Transfer reef porosity: a perforated mass that breathes, filters light and hosts shared life." },
            { id: "C", title: "Street-in-the-Sky", description: "Blend market street and residence: a public spiral route climbs the whole building." },
            { id: "D", title: "Combine directions", description: "Merge two concepts above into one." },
          ],
          selectionMode: "multiple",
          allowCustomInput: true,
          conceptSummary: summary(ctx, name),
          evaluation: null,
          confirmationReady: false,
        };
        break;
      case 3:
        reply = {
          stage: 3,
          message: "[DEMO] The circulation core and the unit layout are still conventional.",
          question: "How should we challenge the concept?",
          options: [
            { id: "A", title: "I have my own creative challenge", description: "Describe it in a few words." },
            { id: "B", title: "Show three unexpected transformations", description: "BOT proposes three surprising moves." },
            { id: "C", title: "Challenge its most conventional feature", description: "Rethink the central core." },
            { id: "D", title: "Keep the current direction", description: "Develop it further as it is." },
          ],
          selectionMode: "single",
          allowCustomInput: true,
          conceptSummary: summary(ctx, name),
          evaluation: null,
          confirmationReady: false,
        };
        break;
      case 4:
        reply = {
          stage: 4,
          message: "[DEMO] Scaling the principle from micro (unit threshold) to meso (shared decks) to macro (the whole silhouette).",
          question: "Which development strategy should shape the whole building?",
          options: [
            { id: "A", title: "Threshold-led", description: "Every unit opens onto a shared porous edge that aggregates into the facade." },
            { id: "B", title: "Route-led", description: "One continuous public route organises zones and the massing." },
            { id: "C", title: "Climate-led", description: "Porosity is tuned to wind and shade, shaping the building form." },
            { id: "D", title: "Combine strategies", description: "Blend two strategies." },
          ],
          selectionMode: "multiple",
          allowCustomInput: true,
          conceptSummary: summary(ctx, name),
          evaluation: null,
          confirmationReady: false,
        };
        break;
      case 5:
        reply = {
          stage: 5,
          message: "[DEMO] Preliminary evaluation of the current concept.",
          question: "Which refinement, if any, should we apply?",
          options: [
            { id: "A", title: "Deepen the porosity gradient", description: "Make openness vary with privacy needs floor by floor." },
            { id: "B", title: "Give the route a destination", description: "End the climb in a shared roof garden." },
            { id: "C", title: "Let residents reconfigure edges", description: "Adaptable screens let the facade change with use." },
          ],
          selectionMode: "multiple",
          allowCustomInput: true,
          conceptSummary: summary(ctx, name),
          evaluation: {
            originality: "[DEMO] Moderately high.",
            interestingness: "[DEMO] Strong experiential sequence.",
            usefulness: "[DEMO] Shared spaces serve the stated users.",
            integrativeDepth: "[DEMO] The principle shapes plan, section and facade.",
            preliminaryFeasibility: "[DEMO] Plausible; structure and fire separation remain open questions.",
            strongestFeature: "[DEMO] A single principle organises the whole building.",
            unresolvedWeakness: "[DEMO] Privacy at the porous edge.",
            noveltyScore: 3,
            noveltyReasoning: "[DEMO] Familiar sky-garden precedents exist, but the porosity logic differs.",
            precedents: [
              { name: "[DEMO] Example precedent", location: null, resemblance: "Shared sky gardens.", difference: "Porosity drives the whole form.", sourceUrl: null, sourceTitle: null, confidence: "uncertain" },
            ],
            fitWithPractice: {
              verdict: "partnership",
              explanation: "[DEMO] Deliverable with a facade/environmental engineering partner.",
              assumptions: "[DEMO] No information about the practice was provided.",
            },
          },
          confirmationReady: false,
        };
        break;
      default:
        reply = {
          stage: 6,
          message: `[DEMO] Summary: ${name}. Its central idea shapes the whole ${type}; your decisions (${[...ctx.picks.slice(-3), ...ctx.ideas.slice(-2)].join("; ") || "selections recorded"}) shaped it.`,
          question: "Would you like to confirm this concept?",
          options: [
            { id: "A", title: "Confirm and produce the final concept package", description: "Generate the package and visuals." },
            { id: "B", title: "Make another refinement", description: "Return to refinement." },
            { id: "C", title: "Revisit an earlier creative decision", description: "Reopen an earlier stage." },
          ],
          selectionMode: "single",
          allowCustomInput: false,
          conceptSummary: summary(ctx, name),
          evaluation: null,
          confirmationReady: true,
        };
    }
    return { reply, retrieved: [], retrieval: "mock" };
  },

  async conceptPackage(messages): Promise<ConceptPackage> {
    await new Promise((r) => setTimeout(r, 500));
    const ctx = readContext(messages);
    const last = [...messages].reverse().find((m) => m.role === "assistant");
    const title = last ? (JSON.parse(last.content) as BotReply).conceptSummary.title : null;
    const name = title ?? "The Layered Commons";
    const type = B(ctx.brief, "building_type", "building");
    return {
      conceptName: name,
      designRationale: `[DEMO] ${name} lets one creative principle organise the whole ${type}, from each unit threshold to the silhouette.`,
      creativeDevelopment: {
        mechanisms: "[DEMO] Analogical Thinking and Creative Blending (sample text).",
        sourcePrinciples: "[DEMO] Porosity and shared routes.",
        transformation: "[DEMO] The principle becomes the building's organising section.",
        architectSelections: ctx.picks.join("; ") || "None recorded",
        architectContributions: ctx.ideas.join("; ") || "None recorded",
        botContributions: "[DEMO] Option sets, evaluation and scale-up strategies.",
        wholeBuilding: "[DEMO] Plan, section and facade follow the same logic.",
        unresolvedIssue: "[DEMO] Privacy along the shared edge.",
      },
      noveltyAndFit: {
        noveltyScore: 3,
        noveltyReasoning: "[DEMO] Indicative only.",
        fitWithPracticeRoute: "[DEMO] Partnership with an environmental engineer.",
      },
      developmentSteps: [
        { title: "Site & feasibility study", description: "[DEMO] Confirm constraints and capacity." },
        { title: "Design development", description: "[DEMO] Test the principle in plan and section." },
        { title: "Authority approvals", description: "[DEMO] Planning and building submissions." },
        { title: "Tender & construction", description: "[DEMO] Procurement and delivery." },
      ],
      designSpecification: `[DEMO] ${B(ctx.brief, "number_of_storeys")}-storey ${type}.`,
      imagePrompts: { conceptSheet: "[DEMO] concept sheet", day: "[DEMO] day", night: "[DEMO] night", rain: "[DEMO] rain" },
    };
  },

  async image(req) {
    await new Promise((r) => setTimeout(r, 700));
    return { bytes: new TextEncoder().encode(mockSvg(req.kind, req.conceptName, req.references.length)), contentType: "image/svg+xml" };
  },
};

function esc(s: string) {
  return s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function mockSvg(kind: string, name: string, refs: number) {
  const sky = { concept_sheet: "#ffffff", day: "#cfe3f5", night: "#0e1433", rain: "#6f7b8a" }[kind] ?? "#fff";
  const ink = kind === "night" ? "#f1cf54" : "#1c1d24";
  const blocks = [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const h = 140 + ((i * 53) % 160);
      const x = 380 + i * 120;
      return `<rect x="${x}" y="${820 - h}" width="96" height="${h}" fill="${kind === "concept_sheet" ? "#f4f4f4" : kind === "night" ? "#1b2560" : "#e9e4d6"}" stroke="${ink}" stroke-width="2"/>`;
    })
    .join("");
  const rain =
    kind === "rain"
      ? Array.from({ length: 70 }, (_, i) => `<line x1="${(i * 97) % 1536}" y1="${(i * 61) % 900}" x2="${((i * 97) % 1536) - 14}" y2="${((i * 61) % 900) + 40}" stroke="#dfe6ee" stroke-width="2"/>`).join("")
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024" viewBox="0 0 1536 1024">
<rect width="1536" height="1024" fill="${sky}"/>
<g stroke="${ink}" stroke-opacity=".08">${Array.from({ length: 24 }, (_, i) => `<line x1="${i * 64}" y1="0" x2="${i * 64}" y2="1024"/>`).join("")}</g>
<rect x="560" y="300" width="420" height="520" fill="${kind === "night" ? "#293fd5" : "#cbd1f7"}" stroke="${ink}" stroke-width="3"/>
${blocks}
<line x1="0" y1="820" x2="1536" y2="820" stroke="${ink}" stroke-width="3"/>
${rain}
<rect x="0" y="0" width="1536" height="96" fill="#e2402a"/>
<text x="48" y="62" font-family="monospace" font-size="36" fill="#fff">DEMO MODE — placeholder image, not generated by AI · ${esc(kind.toUpperCase())}</text>
<text x="48" y="980" font-family="monospace" font-size="30" fill="${ink}">${esc(name)} · ${refs} reference image(s) passed</text>
</svg>`;
}
