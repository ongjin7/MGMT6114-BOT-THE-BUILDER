// LOCAL TEST FIXTURE — a fake OpenAI HTTP API for exercising Live AI Mode code
// paths without a real key. It is never deployed and never used by the app on
// its own: the app only reaches it if you start the dev server with
//   OPENAI_API_KEY=sk-fake-local-test  OPENAI_BASE_URL=http://127.0.0.1:4010/v1
// (the official SDK reads OPENAI_BASE_URL). Real model quality is NOT tested.
//
// Endpoints: POST /v1/responses, /v1/images/generations, /v1/images/edits
// Test hooks: GET /__requests (recorded request summaries), GET /__reset, GET /__fail?target=responses|images|none
import http from "node:http";

const PORT = Number(process.env.FAKE_OPENAI_PORT || 4010);
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const log = [];
let fail = "none";

const read = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
const send = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

const VIS = (i) => ({ format: ["axonometric", "section", "relationship-diagram"][i % 3], centralIdea: `FAKE-VISUAL-${i}`, mustShow: ["fake element a", "fake element b"], relationships: ["fake relationship"], highlight: "fake highlight", avoid: ["fake misreading"] });
const ING = (n) => ({ name: `Fake Source ${n}`, principle: `Fake transferable principle number ${n}`, icon: "spark", distance: n % 3 === 0 ? "far" : n % 2 ? "near" : "middle" });
const DEV = (extra = "") => ({
  botLine: "[FAKE-API] developed",
  name: `Fake Living Opera${extra}`,
  proposition: "[FAKE-API] proposition",
  principle: "Fake principle",
  change: "[FAKE-API] what changed",
  transformation: { retained: ["fake kept"], transformed: ["fake changed"], introduced: ["fake new"], visibleDifferences: ["FAKE-VISIBLE-DIFF"] },
  materialChange: !extra,
  visual: VIS(9),
  diagram: { form: "stacked-stages", accent: "stepped-terraces", mods: extra ? ["refined"] : [] },
  board: { materials: ["travertine", "planting"], experience: "performance", environment: extra ? "shade" : "night-glow" },
  dna: ["Fake trait A", "Fake trait B", "Fake trait C"],
  micro: "[FAKE-API] micro",
  meso: "[FAKE-API] meso",
  macro: "[FAKE-API] macro",
  mechanismsApplied: [{ mechanism: "Creative Blending", how: "[FAKE-API] fused" }],
  transformations: ["[FAKE-API] transformation"],
  emergentValue: "[FAKE-API] emergent",
});
const SCORES = { originality: { score: 4, note: "f" }, interestingness: { score: 4, note: "f" }, usefulness: { score: 4, note: "f" }, integrativeDepth: { score: 4, note: "f" }, feasibility: { score: 3, note: "f" } };
const PKG = {
  designRationale: "[FAKE-API] rationale",
  developmentSteps: [1, 2, 3, 4].map((i) => ({ title: `Step ${i}`, description: "f" })),
  designSpecification: "FAKE-SPEC",
  imagePrompts: { conceptSheet: "FAKE sheet", day: "FAKE day", night: "FAKE night", rain: "FAKE rain" },
};
const EVAL = {
  botLine: "[FAKE-API] evaluated",
  scores: SCORES,
  strongestFeature: "f",
  challenge: "[FAKE-API] challenge?",
  refinements: [1, 2, 3].map((i) => ({ title: `Fake refinement ${i}`, description: "f" })),
  novelty: {
    score: 4,
    reasoning: "f",
    precedents: [
      { name: "Retrieved precedent", location: "X", resemblance: "r", difference: "d", sourceUrl: "https://example.org/precedent-a", sourceTitle: "Example A", confidence: "checked" },
      { name: "Invented-source precedent", location: null, resemblance: "r", difference: "d", sourceUrl: "https://invented.example/not-retrieved", sourceTitle: "Invented", confidence: "checked" },
    ],
    fit: { verdict: "partnership", explanation: "f", capabilityGaps: "f", assumptions: "f" },
    technicalQuestions: ["f"],
  },
  package: PKG,
};
const SITE = {
  observed: ["[FAKE-API] road along south edge"], inferred: ["f"], unknown: ["heights"], orientation: "north up",
  boundary: "f", roads: "f", neighbouringMassing: "f", openSpaceAndLandscape: "f", imageContextSummary: "f",
};

async function responses(req, res, raw) {
  const body = JSON.parse(raw.toString());
  const format = body.text?.format?.name;
  const input = body.input || [];
  const user = input.find((m) => m.role === "user");
  const hasImage = Array.isArray(user?.content) && user.content.some((c) => c.type === "input_image" && String(c.image_url).startsWith("data:image/"));
  const stateText = Array.isArray(user?.content) ? user.content.map((c) => c.text || "").join("") : String(user?.content || "");
  log.push({
    path: "/v1/responses",
    model: body.model,
    reasoning: body.reasoning?.effort ?? null,
    schema: format,
    strict: body.text?.format?.strict === true,
    architectInstructions: typeof body.instructions === "string" && body.instructions.startsWith("# BOT the Builder — ARCHITECT Master Prompt"),
    v2Contract: typeof body.instructions === "string" && body.instructions.includes("BORROW. BLEND. BUILD."),
    structuredState: stateText.startsWith("<studio_state>"),
    hasLenses: /exploration_lenses[^\]]*"[a-z]/.test(stateText),
    clicheGuard: /creativity clich/.test(JSON.stringify(body)),
    briefLayers: /confirmed_requirements/.test(stateText) && /creative_preferences/.test(stateText) && /unknown_parameters/.test(stateText),
    sliderMeaning: /Space-optimised|Efficiency-led|Balanced|Flexible|Form-led/.test(stateText) && /Experimental|Bold|Expressive|Restrained|Understated/.test(stateText),
    imageCount: input.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).filter((c) => c.type === "input_image").length,
    stateChars: stateText.length,
    tools: (body.tools || []).map((t) => t.type),
    hasInputImage: hasImage,
    messages: input.length,
    authorized: req.headers.authorization === "Bearer sk-fake-local-test",
  });
  if (fail === "responses") return send(res, 500, { error: { message: "fake upstream failure", type: "server_error" } });

  const output = [];
  let obj;
  if (format === "spark") obj = { botLine: "[FAKE-API] spark", inspirations: [1, 2, 3, 4, 5, 6].map(ING), alternates: [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map(ING), wildcards: [19, 20, 21, 22, 23, 24].map(ING), siteReading: hasImage ? SITE : null };
  else if (format === "concepts")
    obj = {
      botLine: "[FAKE-API] concepts",
      concepts: ["conventional", "hybrid", "unconventional"].map((logic, i) => ({ name: `Fake Concept ${i + 1}`, idea: "f", how: "f", principle: `Fake principle ${i + 1}`, visual: VIS(i), tags: ["Fake Source 1"], logic, mechanism: i === 0 ? "blend" : i === 1 ? "both" : "analogy", diagram: { form: ["stepped-terraces", "stacked-stages", "branching-arms"][i], accent: i === 1 ? "stepped-terraces" : null, mods: [] }, board: { materials: [["terracotta", "planting"], ["travertine", "timber", "planting"], ["glass", "metal-mesh"]][i], experience: ["harvest", "performance", "viewing"][i], environment: ["sun-path", "night-glow", "breeze"][i] } })),
    };
  else if (format === "develop") obj = DEV();
  else if (format === "evaluate") {
    obj = EVAL;
    if ((body.tools || []).some((t) => t.type === "web_search")) {
      output.push({ type: "web_search_call", id: "ws_1", status: "completed", action: { type: "search", query: "precedents", sources: [{ type: "url", url: "https://example.org/precedent-a" }] } });
    }
  } else if (format === "refine") {
    const rest = { ...EVAL };
    delete rest.novelty;
    obj = { development: DEV(" (refined)"), evaluation: rest };
  } else obj = {};
  output.push({ type: "message", id: "msg_1", status: "completed", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(obj), annotations: [] }] });
  send(res, 200, { id: "resp_fake", object: "response", created_at: Math.floor(Date.now() / 1000), status: "completed", model: body.model, output, usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } });
}

let sharpMod = null;
async function fakePng(size) {
  const [w, h] = String(size || "1024x1024").split("x").map(Number);
  sharpMod ??= (await import("sharp")).default;
  const third = Math.floor(w / 3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#fbfaf6"/><rect x="0" width="${third}" height="${h}" fill="#c9d3f7"/><rect x="${third}" width="${third}" height="${h}" fill="#f6d1c6"/><rect x="${third * 2}" width="${w - third * 2}" height="${h}" fill="#d6e6cc"/></svg>`;
  return (await sharpMod(Buffer.from(svg)).png().toBuffer()).toString("base64");
}

async function images(req, res, raw, kind) {
  let entry = { path: `/v1/images/${kind}`, authorized: req.headers.authorization === "Bearer sk-fake-local-test" };
  if (kind === "generations") {
    const body = JSON.parse(raw.toString());
    entry = { ...entry, model: body.model, size: body.size, quality: body.quality, promptHasSpec: String(body.prompt).includes("FAKE-SPEC"), promptHasVisual: String(body.prompt).includes("FAKE-VISUAL"), threePanels: String(body.prompt).includes("THREE equal-width vertical panels") };
  } else {
    const text = raw.toString("latin1");
    entry = {
      ...entry,
      imageParts: (text.match(/name="image(\[\])?"/g) || []).length,
      promptHasSpec: text.includes("FAKE-SPEC"),
      promptPreservesDay: text.includes("daytime render and is the edit reference"),
      promptHasVisibleDiff: text.includes("FAKE-VISIBLE-DIFF"),
      size: (text.match(/name="size"\r?\n\r?\n([0-9x]+)/) || [])[1],
    };
  }
  log.push(entry);
  if (fail === "images") return send(res, 500, { error: { message: "fake image failure", type: "server_error" } });
  send(res, 200, { created: Math.floor(Date.now() / 1000), data: [{ b64_json: entry.size ? await fakePng(entry.size) : PNG }] });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (req.method === "GET" && url.pathname === "/__requests") return send(res, 200, log);
    if (req.method === "GET" && url.pathname === "/__reset") {
      log.length = 0;
      return send(res, 200, { ok: true });
    }
    if (req.method === "GET" && url.pathname === "/__fail") {
      fail = url.searchParams.get("target") || "none";
      return send(res, 200, { fail });
    }
    const raw = await read(req);
    if (req.method === "POST" && url.pathname === "/v1/responses") return responses(req, res, raw);
    if (req.method === "POST" && url.pathname === "/v1/images/generations") return images(req, res, raw, "generations");
    if (req.method === "POST" && url.pathname === "/v1/images/edits") return images(req, res, raw, "edits");
    send(res, 404, { error: { message: `fake: no route ${req.method} ${url.pathname}` } });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`[fake-openai] listening on http://127.0.0.1:${PORT}/v1 (TEST FIXTURE)`));
