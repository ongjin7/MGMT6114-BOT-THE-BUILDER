// LOCAL TEST FIXTURE — a fake OpenAI HTTP API for exercising Live AI Mode code
// paths without a real key. It is never deployed and never used by the app on
// its own: the app only reaches it if you start the dev server with
//   OPENAI_API_KEY=sk-fake-local-test  OPENAI_BASE_URL=http://127.0.0.1:4010/v1
// (the official SDK reads OPENAI_BASE_URL). Real model quality is NOT tested.
//
// Endpoints: POST /v1/responses, /v1/images/generations, /v1/images/edits
// Test hooks: GET /__requests (recorded request summaries), GET /__fail?target=responses|images|none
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

function textOf(content) {
  if (typeof content === "string") return content;
  return (content || []).map((c) => c.text || "").join("\n");
}

function botReply(stage, lastTurn) {
  const opts = (n) =>
    "ABCDE".slice(0, n).split("").map((id) => ({ id, title: `Fake option ${id} (stage ${stage})`, description: `Fake description ${id}.` }));
  const own = lastTurn?.own_input;
  return {
    stage,
    message: `[FAKE-API] Stage ${stage} reply${own ? ` building on “${own}”` : ""}.`,
    question: stage === 1 ? "How would you like to start our creative exploration?" : `[FAKE-API] Stage ${stage} question?`,
    options: stage === 6 ? opts(3) : stage === 1 ? opts(2) : opts(4),
    selectionMode: "multiple",
    allowCustomInput: stage !== 6,
    conceptSummary: { title: stage > 1 ? "Fake Lung Library" : null, summary: `[FAKE-API] concept at stage ${stage}${own ? `; seed: ${own}` : ""}`, keyPoints: own ? [`Your idea: ${own}`] : [] },
    evaluation:
      stage === 5
        ? {
            originality: "f", interestingness: "f", usefulness: "f", integrativeDepth: "f", preliminaryFeasibility: "f",
            strongestFeature: "f", unresolvedWeakness: "f", noveltyScore: 4, noveltyReasoning: "f",
            precedents: [
              { name: "Retrieved precedent", location: "X", resemblance: "r", difference: "d", sourceUrl: "https://example.org/precedent-a", sourceTitle: "Example A", confidence: "checked" },
              { name: "Invented-source precedent", location: null, resemblance: "r", difference: "d", sourceUrl: "https://invented.example/not-retrieved", sourceTitle: "Invented", confidence: "checked" },
              { name: "Unsourced precedent", location: null, resemblance: "r", difference: "d", sourceUrl: null, sourceTitle: null, confidence: "uncertain" },
            ],
            fitWithPractice: { verdict: "partnership", explanation: "f", assumptions: "f" },
          }
        : null,
    confirmationReady: stage === 6,
  };
}

const PACKAGE = {
  conceptName: "Fake Lung Library",
  designRationale: "[FAKE-API] rationale",
  creativeDevelopment: { mechanisms: "f", sourcePrinciples: "f", transformation: "f", architectSelections: "f", architectContributions: "f", botContributions: "f", wholeBuilding: "f", unresolvedIssue: "f" },
  noveltyAndFit: { noveltyScore: 4, noveltyReasoning: "f", fitWithPracticeRoute: "f" },
  developmentSteps: [{ title: "A", description: "a" }, { title: "B", description: "b" }, { title: "C", description: "c" }],
  designSpecification: "FAKE-SPEC",
  imagePrompts: { conceptSheet: "FAKE sheet", day: "FAKE day", night: "FAKE night", rain: "FAKE rain" },
};
const SITE = {
  observed: ["[FAKE-API] road along south edge"], inferred: ["f"], unknown: ["heights"], orientation: "north up",
  boundary: "f", roads: "f", neighbouringMassing: "f", openSpaceAndLandscape: "f", imageContextSummary: "f",
};

async function responses(req, res, raw) {
  const body = JSON.parse(raw.toString());
  const format = body.text?.format?.name;
  const input = body.input || [];
  const hasImage = input.some((m) => Array.isArray(m.content) && m.content.some((c) => c.type === "input_image" && String(c.image_url).startsWith("data:image/")));
  const dev = [...input].reverse().find((m) => m.role === "developer");
  const allowed = dev ? [...textOf(dev.content).matchAll(/Stage (\d)/g)].map((m) => Number(m[1])) : [];
  const turns = input.filter((m) => m.role === "user" && textOf(m.content).startsWith("<architect_turn>"));
  const lastTurn = turns.length ? JSON.parse(textOf(turns.at(-1).content).replace(/<\/?architect_turn>/g, "")) : null;
  log.push({
    path: "/v1/responses",
    model: body.model,
    schema: format,
    strict: body.text?.format?.strict === true,
    architectInstructions: typeof body.instructions === "string" && body.instructions.startsWith("# BOT the Builder — ARCHITECT Master Prompt"),
    briefInUserData: textOf(input[0]?.content).includes("<project_brief>") || hasImage,
    tools: (body.tools || []).map((t) => t.type),
    hasInputImage: hasImage,
    messages: input.length,
    authorized: req.headers.authorization === "Bearer sk-fake-local-test",
  });
  if (fail === "responses") return send(res, 500, { error: { message: "fake upstream failure", type: "server_error" } });

  let obj;
  const output = [];
  if (format === "site_analysis") obj = SITE;
  else if (format === "concept_package") obj = PACKAGE;
  else {
    const stage = allowed.length ? Math.max(...allowed) : 1;
    obj = botReply(stage, lastTurn);
    if ((body.tools || []).some((t) => t.type === "web_search") && stage === 5) {
      output.push({ type: "web_search_call", id: "ws_1", status: "completed", action: { type: "search", query: "precedents", sources: [{ type: "url", url: "https://example.org/precedent-a" }] } });
    }
  }
  output.push({ type: "message", id: "msg_1", status: "completed", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(obj), annotations: [] }] });
  send(res, 200, { id: "resp_fake", object: "response", created_at: Math.floor(Date.now() / 1000), status: "completed", model: body.model, output, usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } });
}

async function images(req, res, raw, kind) {
  let entry = { path: `/v1/images/${kind}`, authorized: req.headers.authorization === "Bearer sk-fake-local-test" };
  if (kind === "generations") {
    const body = JSON.parse(raw.toString());
    entry = { ...entry, model: body.model, size: body.size, promptHasSpec: String(body.prompt).includes("FAKE-SPEC") };
  } else {
    const text = raw.toString("latin1");
    entry = {
      ...entry,
      imageParts: (text.match(/name="image(\[\])?"/g) || []).length,
      promptHasSpec: text.includes("FAKE-SPEC"),
      promptPreservesDay: text.includes("daytime render and is the edit reference"),
    };
  }
  log.push(entry);
  if (fail === "images") return send(res, 500, { error: { message: "fake image failure", type: "server_error" } });
  send(res, 200, { created: Math.floor(Date.now() / 1000), data: [{ b64_json: PNG }] });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (req.method === "GET" && url.pathname === "/__requests") return send(res, 200, log);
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
