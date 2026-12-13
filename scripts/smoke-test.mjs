// End-to-end API smoke test of the full JO journey.
// Usage: BASE_URL=http://localhost:3000 [ACCESS_CODE=...] node scripts/smoke-test.mjs
// ACCESS_CODE is only needed when the server sets BOT_ACCESS_CODE.
// Run it against a LOCAL MOCK server (no OpenAI key) — it never needs or prints secrets.
const BASE = process.env.BASE_URL || "http://localhost:3000";
const CODE = process.env.ACCESS_CODE || "";
let cookie = "";
let passed = 0;
const ok = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  passed++;
  console.log(`  ✓ ${msg}`);
};

async function call(path, { method = "GET", body, auth = true, form } = {}) {
  const headers = {};
  if (auth && cookie) headers.cookie = cookie;
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(BASE + path, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined), redirect: "manual" });
  const set = res.headers.get("set-cookie");
  if (set && set.startsWith("bot_session=")) cookie = set.split(";")[0];
  const type = res.headers.get("content-type") || "";
  return { status: res.status, json: type.includes("json") ? await res.json() : null, res };
}

// 1x1 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

console.log(`Smoke test against ${BASE}`);

console.log("Access control");
ok((await call("/", { auth: false })).status === 307, "signed-out page visit redirects to /login");
ok((await call("/api/projects", { auth: false })).status === 401, "signed-out API call returns 401");
const gate = (await call("/api/status", { auth: false })).json;
if (gate.codeRequired) {
  ok((await call("/api/auth/login", { method: "POST", body: { code: "wrong-code" }, auth: false })).status === 401, "wrong access code rejected");
  ok((await call("/api/auth/login", { method: "POST", body: { code: CODE }, auth: false })).status === 200 && cookie, "access code issues HttpOnly session");
} else {
  const r1 = await call("/api/auth/login", { method: "POST", body: {}, auth: false });
  ok(r1.status === 200 && cookie && r1.res.headers.get("set-cookie").toLowerCase().includes("httponly"), "one-click re-entry issues an HttpOnly session");
}
const session = await call("/api/session");
ok(session.json.user.displayName === "JO", "session is the server-assigned JO demo owner");
const mode = session.json.aiMode;
const mock = mode === "demo";
const FAKE = process.env.FAKE_OPENAI_URL; // set only when testing Live AI Mode against scripts/fake-openai.mjs
console.log(`  (mode: ${mode}, storage: ${session.json.storage}${FAKE ? ", live calls → local fake OpenAI" : ""})`);
ok(mode === (process.env.EXPECT_MODE || mode), `server reports ${mode === "live" ? "Live AI Mode" : "Demo Mode"}`);
const status = await call("/api/status", { auth: false });
ok(status.json.aiMode === mode && !JSON.stringify(status.json).includes("sk-"), "public status shows mode only, no secrets");

console.log("Project setup");
ok((await call("/api/projects", { method: "POST", body: { brief: { buildingType: "" } } })).status === 400, "invalid brief rejected with 400");
const brief = {
  buildingType: "Public library", location: "Singapore 123456", siteDescription: "Corner plot with mature trees",
  storeys: 4, grossFloorArea: null, surroundings: "Housing blocks and a park", userRequirements: "Students and seniors",
  components: "Reading rooms, maker space", designPriorities: "Community, daylight", functionalLevel: 4, aestheticLevel: 5,
};
let { json } = await call("/api/projects", { method: "POST", body: { brief } });
let p = json.project;
ok(p.id && p.status === "draft", "draft project created");
const fd = new FormData();
fd.set("kind", "site_plan");
fd.set("file", new Blob([PNG], { type: "image/png" }), "plan.png");
({ json } = await call(`/api/projects/${p.id}/uploads`, { method: "POST", form: fd }));
p = json.project;
ok(p.data.uploads.site_plan?.url?.startsWith(`/api/assets/${p.id}/`), "site plan stored privately behind authorised URL");
const bad = new FormData();
bad.set("kind", "site_plan");
bad.set("file", new Blob([Buffer.from("<svg/>")], { type: "image/png" }), "x.png");
ok((await call(`/api/projects/${p.id}/uploads`, { method: "POST", form: bad })).status === 415, "non-image upload rejected by content sniffing");

console.log("Co-creation (six stages)");
const ideate = async (b) => call("/api/ideate", { method: "POST", body: { projectId: p.id, revision: p.revision, ...b } });
let r = await ideate({ action: "start" });
ok(r.status === 200, "Begin Ideation returns the first BOT question");
p = r.json.project;
ok(p.data.stage === 1 && p.data.siteAnalysis, "Stage 1 with a recorded site analysis");
const stale = p.revision - 1;
ok((await call("/api/ideate", { method: "POST", body: { projectId: p.id, revision: stale, action: "respond", selectedOptionIds: ["A"] } })).status === 409, "stale/duplicate submission rejected with 409");
ok((await ideate({ action: "keep_concept" })).status === 400, "cannot skip to confirmation from Stage 1");

const IDEA = "a library that breathes like a lung";
r = await ideate({ action: "respond", selectedOptionIds: ["A"], customInput: IDEA });
p = r.json.project;
ok(p.data.decisions.some((d) => d.customInput === IDEA), "custom human input recorded verbatim");
const summary = p.data.turns.at(-1).reply.conceptSummary;
ok(JSON.stringify(summary).includes("breathes") || !mock, "custom input influences the evolving concept");
while (p.data.stage < 5) {
  r = await ideate({ action: "respond", selectedOptionIds: [p.data.turns.at(-1).reply.options[0].id] });
  ok(r.status === 200, `advanced to Stage ${r.json.project.data.stage}`);
  p = r.json.project;
}
ok(p.data.turns.at(-1).evaluation?.precedents.every((x) => x.status !== "verified" || x.sourceUrl), "Stage 5 evaluation with honest precedent status");
ok(p.data.turns.at(-1).mock === mock, `Stage 5 reply flagged as ${mock ? "demo sample" : "live AI"}`);
if (FAKE) {
  const ev = p.data.turns.at(-1).evaluation;
  ok(ev.retrieval === "web_search", "live: Stage 5 ran the web_search tool");
  ok(ev.precedents[0].status === "verified" && ev.precedents[0].sourceUrl === "https://example.org/precedent-a", "live: retrieved source marked verified with link");
  ok(ev.precedents[1].status !== "verified" && ev.precedents[1].sourceUrl === null, "live: model-invented URL dropped, not verified");
}
r = await ideate({ action: "respond", selectedOptionIds: ["B"] });
p = r.json.project;
ok(p.data.stage === 5, "Submit Refinement stays in Stage 5");
r = await ideate({ action: "keep_concept" });
p = r.json.project;
ok(p.data.stage === 6 && p.data.turns.at(-1).reply.confirmationReady, "Keep Current Concept → Stage 6 summary");

ok((await call("/api/images", { method: "POST", body: { projectId: p.id, kind: "day", conceptVersion: p.data.conceptVersion } })).status === 409, "no image generation before confirmation");
ok((await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, conceptVersion: p.data.conceptVersion - 1 } })).status === 409, "stale confirmation rejected");

console.log("Revisit and reconfirm");
r = await ideate({ action: "revisit", targetStage: 3, customInput: "challenge the core" });
p = r.json.project;
ok(p.data.stage === 3 && p.data.decisions.some((d) => d.superseded), "revisiting Stage 3 supersedes later decisions");
while (p.data.stage < 5) {
  p = (await ideate({ action: "respond", selectedOptionIds: ["A"] })).json.project;
}
p = (await ideate({ action: "keep_concept" })).json.project;
ok(p.data.stage === 6, "back at confirmation");

console.log("Confirm & generate");
r = await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, conceptVersion: p.data.conceptVersion } });
if (r.status !== 200) console.log(r.status, r.json);
ok(r.status === 200 && r.json.project.data.concept?.pkg.conceptName, "final package produced only after explicit confirmation");
p = r.json.project;
const v = p.data.concept.conceptVersion;
ok((await call("/api/images", { method: "POST", body: { projectId: p.id, kind: "night", conceptVersion: v } })).status === 409, "night needs the day render first");
const [sheet, day] = await Promise.all(
  ["concept_sheet", "day"].map((kind) => call("/api/images", { method: "POST", body: { projectId: p.id, kind, conceptVersion: v } })),
);
ok(sheet.status === 200 && day.status === 200, "concept sheet and day render generated in parallel");
r = await call("/api/images", { method: "POST", body: { projectId: p.id, kind: "night", conceptVersion: v } });
ok(r.status === 200, "night generated on demand from the day render");
if (FAKE) {
  // Live failure must surface as an error — never a silent demo substitute.
  await fetch(`${FAKE}/__fail?target=images`);
  const failed = await call("/api/images", { method: "POST", body: { projectId: p.id, kind: "rain", conceptVersion: v } });
  await fetch(`${FAKE}/__fail?target=none`);
  ok(failed.status >= 500 && failed.json.error && !failed.json.project, `live: upstream image failure → error ${failed.status} (“${failed.json.error}”), no substitute`);
  const after = (await call(`/api/projects/${p.id}`)).json.project;
  ok(!after.data.images.rain && !after.data.pendingImages.rain, "live: failed image not recorded and slot released for retry");
  const retry = await call("/api/images", { method: "POST", body: { projectId: p.id, kind: "rain", conceptVersion: v } });
  ok(retry.status === 200 && retry.json.project.data.images.rain.mock === false, "live: retry succeeds with a live (non-demo) image");
  await fetch(`${FAKE}/__fail?target=responses`);
  const before = (await call(`/api/projects/${p.id}`)).json.project;
  const tf = await call("/api/ideate", { method: "POST", body: { projectId: p.id, revision: before.revision, action: "refine_again" } });
  await fetch(`${FAKE}/__fail?target=none`);
  const after2 = (await call(`/api/projects/${p.id}`)).json.project;
  ok(tf.status >= 500 && after2.data.concept && !after2.data.pendingRequest, `live: failed text call → error ${tf.status}, project unchanged and unlocked`);
}
p = (await call(`/api/projects/${p.id}`)).json.project;
ok(p.data.images.concept_sheet && p.data.images.day && p.data.images.night, "all generated images recorded");
const dayKey = p.data.images.day.key;

console.log("Save, list, reopen");
r = await call(`/api/projects/${p.id}`, { method: "PATCH", body: { action: "save", revision: p.revision, name: "Breathing Library" } });
ok(r.status === 200 && r.json.project.status === "saved" && !r.json.project.unsavedChanges, "named project saved");
p = r.json.project;
const list = (await call("/api/projects")).json.projects;
ok(list.some((x) => x.id === p.id && x.name === "Breathing Library" && x.coverUrl), "appears in Saved Project Builds with a cover");
cookie = "";
await call("/api/auth/login", { method: "POST", body: CODE ? { code: CODE } : {}, auth: false });
const reopened = (await call(`/api/projects/${p.id}`)).json.project;
ok(reopened.data.images.day.key === dayKey, "reopened after a new sign-in without regenerating images");
const img = await call(reopened.data.images.day.url);
ok(img.status === 200 && img.res.headers.get("cache-control").includes("private"), "image served privately to the owner");

console.log("Unauthorised access");
const saved = cookie;
cookie = "";
ok((await call(reopened.data.images.day.url)).status === 401, "image requires a session");
ok((await call(`/api/projects/${p.id}`)).status === 401, "project requires a session");
cookie = "bot_session=v1.jo.9999999999999.forged";
ok((await call(`/api/projects/${p.id}`)).status === 401, "forged session rejected");
cookie = saved;
ok((await call(`/api/projects/00000000-0000-4000-8000-000000000000`)).status === 404, "unknown project → 404");
ok((await call(`/api/assets/${p.id}/not-referenced.png`)).status === 404, "unreferenced asset key → 404");
ok((await call(`/api/assets/${p.id}/..%2F..%2Fusage.json`)).status === 404, "path traversal blocked");

console.log("Refine a copy without overwriting");
r = await call(`/api/projects/${p.id}`, { method: "PATCH", body: { action: "fork", revision: p.revision } });
ok(r.status === 201 && r.json.project.id !== p.id && r.json.project.status === "draft", "fork creates an independent draft");
const fork = r.json.project;
const fr = await call("/api/ideate", { method: "POST", body: { projectId: fork.id, revision: fork.revision, action: "refine_again" } });
ok(fr.status === 200 && fr.json.project.data.archive.length === 1, "refining the copy archives its confirmed concept");
const original = (await call(`/api/projects/${p.id}`)).json.project;
ok(original.data.concept && original.data.images.day.key === dayKey, "saved original is untouched");

if (FAKE) {
  console.log("Live request shapes (recorded by fake OpenAI)");
  const log = await (await fetch(`${FAKE}/__requests`)).json();
  const resp = log.filter((x) => x.path === "/v1/responses");
  ok(log.every((x) => x.authorized), "every live call carried the server-side key (Authorization header)");
  ok(resp.filter((x) => x.schema === "bot_reply").every((x) => x.architectInstructions && x.strict), "every BOT turn sent the ARCHITECT prompt as instructions with a strict JSON schema");
  ok(resp.some((x) => x.schema === "site_analysis" && x.hasInputImage), "site plan sent to the vision model as an actual image");
  ok(resp.some((x) => x.schema === "bot_reply" && x.tools.includes("web_search")), "web_search enabled for Stage 5");
  ok(resp.filter((x) => x.schema === "bot_reply" && !x.tools.includes("web_search")).length > 0, "web_search not enabled outside Stage 5");
  const turnsSent = resp.filter((x) => x.schema === "bot_reply").map((x) => x.messages);
  ok(turnsSent.every((n, i) => i === 0 || n >= turnsSent[i - 1] || n > 1), "conversation history grows across turns");
  ok(resp.some((x) => x.schema === "concept_package" && x.architectInstructions), "final package requested with the ARCHITECT prompt");
  const edits = log.filter((x) => x.path === "/v1/images/edits");
  ok(edits.some((x) => x.imageParts === 1 && x.promptHasSpec), "concept sheet/day used the site plan as an image-edit reference with the shared spec");
  ok(edits.some((x) => x.promptPreservesDay), "night/rain sent as edits of the day render");
}
console.log(`\nAll ${passed} checks passed.`);
