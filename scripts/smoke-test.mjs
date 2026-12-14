// End-to-end API smoke test of the V2 "Borrow. Blend. Build." journey.
// Usage:
//   Demo:  BASE_URL=http://localhost:3100 EXPECT_MODE=demo [FAKE_OPENAI_URL=...] node scripts/smoke-test.mjs
//   Live:  BASE_URL=... EXPECT_MODE=live OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 node scripts/smoke-test.mjs
// Live runs must point the server at scripts/fake-openai.mjs — never at the real API.
const BASE = process.env.BASE_URL || "http://localhost:3000";
const CODE = process.env.ACCESS_CODE || "";
const OWNER = process.env.OWNER_CODE || "";
const EXPECT = process.env.EXPECT_MODE || "demo";
const FAKE = process.env.FAKE_OPENAI_URL || "";
let cookies = {};
let passed = 0;
const ok = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  passed++;
  console.log(`  ✓ ${msg}`);
};

async function call(path, { method = "GET", body, auth = true, form } = {}) {
  const headers = {};
  if (auth) headers.cookie = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(BASE + path, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined), redirect: "manual" });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [kv] = c.split(";");
    const i = kv.indexOf("=");
    const k = kv.slice(0, i);
    const v = kv.slice(i + 1);
    if (v) cookies[k] = v;
    else delete cookies[k];
  }
  const type = res.headers.get("content-type") || "";
  return { status: res.status, json: type.includes("json") ? await res.json() : null, res };
}
const fake = async (p) => (FAKE ? (await fetch(FAKE + p)).json() : null);
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

console.log(`Smoke test (${EXPECT}) against ${BASE}`);
if (FAKE) await fake("/__reset");

console.log("Access & mode");
ok((await call("/", { auth: false })).status === 307, "signed-out page visit redirects to /login");
ok((await call("/api/projects", { auth: false })).status === 401, "signed-out API call returns 401");
const gate = (await call("/api/status", { auth: false })).json;
await call("/api/auth/login", { method: "POST", body: gate.codeRequired ? { code: CODE } : {}, auth: false });
ok(!!cookies.bot_session, "signed in (HttpOnly session)");
let session = (await call("/api/session")).json;
ok(session.aiMode === "demo", "Demo Mode is the default for every new session");
if (EXPECT === "live") {
  const tinyBrief = { buildingType: "Community library", userRequirements: "Students", components: "Reading rooms" };
  const before = (await call("/api/projects")).json.projects.length;
  const blocked = await call("/api/projects", { method: "POST", body: { brief: tinyBrief, mode: "live" } });
  ok(blocked.status === 403 && blocked.json.code === "live_locked", "choosing Live without the access code is refused — no project created");
  ok((await call("/api/projects")).json.projects.length === before, "…and nothing was added");
  const wrong = await call("/api/auth/live", { method: "POST", body: { code: "wrong-owner-code" } });
  ok(wrong.status === 401 && /isn't right/.test(wrong.json.error), "a wrong access code gets a friendly error and does not unlock");
  ok(!cookies.bot_live, "…and sets no unlock cookie");
  const unlock = await call("/api/auth/live", { method: "POST", body: { code: OWNER } });
  const setCookie = unlock.res.headers.getSetCookie?.().find((c) => c.startsWith("bot_live=")) ?? "";
  ok(unlock.status === 200 && /HttpOnly/i.test(setCookie) && /Max-Age=86400/i.test(setCookie), "the shared access code unlocks Live AI with a signed HttpOnly cookie for 24 hours");
  session = (await call("/api/session")).json;
  ok(session.aiMode === "live", "session now reports Live AI Mode");
  const demoWhileLive = await call("/api/projects", { method: "POST", body: { brief: tinyBrief, mode: "demo" } });
  ok(demoWhileLive.status === 201 && demoWhileLive.json.project.projectMode === "demo", "Demo can still be chosen while Live is unlocked (mode is per build)");
}

console.log("Project setup");
const brief = {
  buildingType: "Luxury residential condominium", location: "Singapore 238859", siteDescription: "Corner plot with a mature rain tree",
  storeys: 20, grossFloorArea: 38000, surroundings: "Mid-rise neighbours, a road and a park", userRequirements: "Families and professionals",
  components: "Residences, clubhouse, sky gardens", designPriorities: "Identity, community, greenery", functionalLevel: 4, aestheticLevel: 5,
  mandatoryConstraints: "Fire egress and accessibility",
};
let p = (await call("/api/projects", { method: "POST", body: { brief, mode: EXPECT } })).json.project;
ok(p.projectMode === EXPECT, `new build is fixed to ${EXPECT === "live" ? "Live AI" : "Demo"} mode`);
const fd = new FormData();
fd.set("kind", "site_plan");
fd.set("file", new Blob([PNG], { type: "image/png" }), "plan.png");
p = (await call(`/api/projects/${p.id}/uploads`, { method: "POST", form: fd })).json.project;
ok(!!p.data.uploads.site_plan, "site plan uploaded privately");
const fd2 = new FormData();
fd2.set("kind", "ref_1");
fd2.set("refType", "aerial");
fd2.set("file", new Blob([PNG], { type: "image/png" }), "aerial.png");
p = (await call(`/api/projects/${p.id}/uploads`, { method: "POST", form: fd2 })).json.project;
ok(p.data.uploads.ref_1?.refType === "aerial", "a second site reference is stored with its optional type");
{
  const mini = await call("/api/projects", { method: "POST", body: { brief: { buildingType: "Community library", userRequirements: "Students", components: "Reading rooms" } } });
  ok(mini.status === 201 && mini.json.project.data.brief.functionalLevel === 3 && mini.json.project.data.brief.aestheticLevel === 3, "a three-field brief is enough; sliders default to 3/5");
  const bad = await call("/api/projects", { method: "POST", body: { brief: { buildingType: "Community library", userRequirements: "Students" } } });
  ok(bad.status === 400, "a brief without key spaces is refused");
}

const studio = async (b) => call("/api/studio", { method: "POST", body: { projectId: p.id, revision: p.revision, ...b } });
const calls = () => p.data.v2.aiCalls.length;

console.log("01 SPARK");
let r = await studio({ action: "spark" });
p = r.json.project;
ok(r.status === 200 && p.data.v2.spark.inspirations.length === 6 && p.data.v2.spark.alternates.length === (EXPECT === "live" ? 12 : 6), "6 inspirations + shuffle alternates in one call (Live: 12, Demo: 6)");
ok(calls() === 1, "AI call 1: spark");
ok(!!p.data.siteAnalysis, "site reading recorded with the spark call (no separate vision call)");
r = await studio({ action: "spark" });
p = r.json.project;
ok(r.json.cached && calls() === 1, "re-opening SPARK reuses cached inspirations (no call)");
const [s1, s2] = p.data.v2.spark.inspirations;
const ingredients = [
  { ...s1 },
  { ...s2 },
  { id: "own-1", name: "a building that breathes", principle: "", icon: "seed", distance: "middle", origin: "human" },
  { id: "wild-1", name: "Octopus", principle: "Distributed intelligence; every arm thinks for itself", icon: "octopus", distance: "far", origin: "library" },
  { id: "forged", name: "Totally Real Suggestion", principle: "x", icon: "spark", distance: "near", origin: "ai" },
];

console.log("02 REMIX");
r = await studio({ action: "concepts", ingredients });
p = r.json.project;
const set = p.data.v2.conceptSets.at(-1);
ok(r.status === 200 && set.concepts.length === 3, "three concept directions");
ok(new Set(set.concepts.map((c) => c.logic)).size === 3, "conventional, hybrid and unconventional logics");
ok(calls() === 2, "AI call 2: concepts");
if (EXPECT === "live") ok(p.data.v2.spark.alternates.length === 12 && p.data.v2.spark.wildcards.length === 6, "live SPARK returns a 24-ingredient contextual pool in ONE call (6 shown, 12 for Shuffle, 6 for Surprise Me)");
ok(set.ingredients.find((i) => i.name === "Totally Real Suggestion").origin === "human", "forged 'AI' origin re-labelled as human — origins can't be spoofed");
r = await studio({ action: "concepts", ingredients: [...ingredients].reverse() });
p = r.json.project;
ok(r.json.cached && calls() === 2, "same ingredients (any order) reuse concepts (no call)");
ok(set.concepts.every((c) => c.principle && c.visual?.centralIdea && c.visual.mustShow.length >= 2), "each concept carries its creative principle and a visual brief");
const sketch = (target, id, redraw = false) => call("/api/sketch", { method: "POST", body: { projectId: p.id, target, id, redraw } });
r = await sketch("set", set.id);
p = r.json.project;
if (EXPECT === "live") {
  ok(r.status === 200 && set.concepts.every((c) => p.data.v2.sketches[c.id]?.status === "ready" && p.data.v2.sketches[c.id].source === "single" && p.data.v2.sketches[c.id].asset.width === 1536 && p.data.v2.sketches[c.id].asset.height === 1024), "live: each concept drawn as its own full-size 1536×1024 sketch (no cropped sheet)");
  ok(new Set(set.concepts.map((c) => p.data.v2.sketches[c.id].asset.key)).size === 3, "three separate images stored against their concept IDs");
  const img = await call(`/api/assets/${p.id}/${encodeURIComponent(p.data.v2.sketches[set.concepts[0].id].asset.key.split("/")[2])}`, { raw: true });
  ok(img.status === 200, "a panel sketch is served through the authorised asset route");
} else {
  ok(r.status === 200 && set.concepts.every((c) => p.data.v2.sketches[c.id]?.status === "failed" && /Demo preview/.test(p.data.v2.sketches[c.id].error)), "demo without captured journeys: honest 'demo preview', no image");
}
r = await sketch("set", set.id);
p = r.json.project;
ok(r.json.cached === true, "sketches are cached: asking again draws nothing (failed ones only on explicit retry)");
ok((await studio({ action: "develop", conceptIds: [set.concepts[0].id], powerUps: ["fuse"] })).status === 400, "Fuse it with one concept is refused before any call");
r = await studio({ action: "develop", conceptIds: [set.concepts[0].id, set.concepts[1].id], powerUps: ["fuse", "break"], twist: "float it on water" });
p = r.json.project;
const d1 = p.data.v2.developments.at(-1);
ok(r.status === 200 && d1.micro && d1.meso && d1.macro, "remix + micro/meso/macro scale-up in one step");
ok(d1.inputs.powerUps.includes("twist"), "MY TWIST recorded as a power-up");
ok(calls() === 3, "AI call 3: develop");
ok(d1.transformation?.visibleDifferences?.length >= 1 && typeof d1.materialChange === "boolean", "a remix records retained / transformed / introduced and what to look for");
r = await sketch("dev", d1.id);
p = r.json.project;
if (EXPECT === "live") ok(p.data.v2.sketches[d1.id]?.status === "ready" && p.data.v2.sketches[d1.id].source === "edit", "live: transformation sketch edited from the previous sketches");
r = await studio({ action: "edit_scale", developmentId: d1.id, macro: "A hillside of stages" });
p = r.json.project;
ok(calls() === 3 && p.data.v2.developments.at(-1).scaleEdits.macro === "A hillside of stages", "editing the scale-up needs no AI call");

console.log("03 BUILD");
r = await studio({ action: "evaluate" });
p = r.json.project;
const ev = p.data.v2.evaluations.at(-1);
ok(r.status === 200 && ev.scores.originality.score >= 1 && ev.refinements.length === 3, "review: scores, challenge and three refinements");
ok(!!ev.package.imagePrompts.conceptSheet, "final package prepared in the same call");
ok(calls() === 4, "AI call 4: evaluate — default journey = 4 text calls");
ok(ev.novelty.precedents.every((x) => x.status !== "verified" || x.sourceUrl), "precedent status is honest");
if (EXPECT === "live") {
  ok(ev.novelty.retrieval === "web_search" && ev.novelty.precedents[0].status === "verified", "live: retrieved precedent verified");
  ok(ev.novelty.precedents[1].sourceUrl === null && ev.novelty.precedents[1].status !== "verified", "live: model-invented URL dropped");
} else ok(ev.novelty.retrieval === "demo", "demo: no retrieval claimed");
ok(!!d1.diagram && !!d1.change, "each concept version carries its own diagram spec and a plain-English change");
ok(!!d1.board && d1.board.materials.length >= 2 && !!d1.board.experience && !!d1.board.environment, "each concept version carries its own creative direction board (materials, experience, environment)");
r = await studio({ action: "refine", refinementId: ev.refinements[0].id });
p = r.json.project;
const d2 = p.data.v2.developments.at(-1);
ok(r.status === 200 && d2.refinedFrom?.developmentId === d1.id, "refinement creates a new version (extra call on request)");
ok(calls() === 5, "refine = 1 extra call");
if (EXPECT === "live") {
  r = await sketch("dev", d2.id);
  p = r.json.project;
  ok(p.data.v2.sketches[d2.id]?.source === "inherited", "a refinement without architectural change reuses the sketch (no image call)");
}
ok(p.data.v2.evaluations.at(-1).novelty.reusedFrom === d1.id, "novelty research reused, not repeated");
r = await studio({ action: "restore", round: "build", developmentId: d1.id });
p = r.json.project;
ok(calls() === 5 && p.data.v2.activeDevelopmentId === d1.id, "rewinding to version 1 makes no AI call");
r = await studio({ action: "evaluate" });
p = r.json.project;
ok(r.json.cached && calls() === 5, "its review is reused from cache");
ok((await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, developmentId: d2.id } })).status === 409, "confirming a version that is no longer current is refused");

console.log("Confirm & reveal");
r = await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, developmentId: d1.id } });
p = r.json.project;
ok(r.status === 200 && !!p.data.concept.v2, "HARD HATS ON (in BUILD): explicit approval confirms with no AI text call");
ok(JSON.stringify(p.data.concept.v2.diagram) === JSON.stringify(d1.diagram) && p.data.concept.pkg.conceptName === d1.name, "confirmed package uses the restored version's name and diagram");
ok(p.data.concept.v2.story.at(-1).kind === "final" && p.data.concept.v2.story[0].kind === "ingredients", "gallery story recorded from what actually happened");
ok(calls() === 5, "confirmation reused the BUILD review");
const ideas = p.data.concept.v2.contributions.humanIdeas.map((h) => h.text).join(" | ");
ok(ideas.includes("a building that breathes") && ideas.includes("float it on water") && ideas.includes("A hillside of stages"), "human ideas credited verbatim");
ok(!ideas.includes(s1.name), "selecting BOT's ingredient is a decision, not an original idea");
ok(p.data.concept.v2.journey.length >= 3, `journey: ${p.data.concept.v2.journey.join(" → ")}`);
const v = p.data.concept.conceptVersion;
const img = (kind) => call("/api/images", { method: "POST", body: { projectId: p.id, kind, conceptVersion: v } });
if (EXPECT === "live") {
  ok((await img("concept_sheet")).status === 200, "concept sheet generated (the only automatic image)");
  {
    const u = (await call(`/api/projects/${p.id}`)).json.project.data.aiUsage ?? [];
    const text = u.filter((x) => x.kind === "text");
    const images = u.filter((x) => x.kind === "image");
    ok(text.length >= 5 && text.every((x) => x.ok && x.inputTokens != null && x.outputTokens != null && typeof x.estUsd === "number" && x.model), `per-project usage: ${text.length} text calls with provider-reported tokens and a cost estimate`);
    ok(images.filter((x) => x.stage === "sketch-single" && x.size === "1536x1024").length >= 3 && !images.some((x) => x.stage === "sketch-sheet") && images.some((x) => x.stage === "concept_sheet" && x.quality && x.size) && images.every((x) => typeof x.estUsd === "number"), `…and ${images.length} image calls with size, quality and estimate`);
  }
  p = (await call(`/api/projects/${p.id}`)).json.project;
  ok(!p.data.images.day && !p.data.images.night, "day/night/rain not generated automatically");
  r = await img("night");
  ok(r.status === 409 && /day/i.test(r.json.error), "night explains it needs the day render first");
  ok((await img("day")).status === 200 && (await img("night")).status === 200, "day then night on request");
  r = await img("night");
  ok(r.json.cached === true, "requesting an existing image returns the cached one");
} else {
  // Demo without captured journeys: no stand-in drawings — an honest "not captured" answer, nothing stored.
  r = await img("concept_sheet");
  ok(r.status === 422 && r.json.code === "demo_preview", "demo: no captured sheet → honest 'demo preview', no placeholder image");
  p = (await call(`/api/projects/${p.id}`)).json.project;
  ok(!p.data.images.concept_sheet && !Object.keys(p.data.pendingImages).length, "demo: nothing stored, nothing left pending");
}

console.log("Save & reopen");
p = (await call(`/api/projects/${p.id}`)).json.project;
r = await call(`/api/projects/${p.id}`, { method: "PATCH", body: { action: "save", revision: p.revision, name: "The Living Opera" } });
if (EXPECT === "demo") {
  // Your Projects is for Live AI work only: a Demo build is never saved or listed.
  ok(r.status === 403 && r.json.code === "demo_not_saved", "demo: saving is refused — Demo builds never go to Your Projects");
  ok(!(await call("/api/projects")).json.projects.some((x) => x.id === p.id), "demo: not listed in Your Projects");
  ok(p.unsavedChanges === false, "demo: no 'unsaved changes' warnings");
} else {
  ok(r.status === 200 && r.json.project.status === "saved", "saved — no AI call");
  p = r.json.project;
  ok((await call("/api/projects")).json.projects.some((x) => x.id === p.id && x.coverUrl), "listed in Your Projects, with a cover");
}
const reopened = (await call(`/api/projects/${p.id}`)).json.project;
ok(reopened.data.v2.aiCalls.length === 5 && reopened.data.images.concept_sheet?.key === p.data.images.concept_sheet?.key, "reopened without regenerating anything");
ok(reopened.data.concept.v2.developmentId && reopened.data.v2.developments.length >= 2 && reopened.data.v2.conceptSets.length >= 1 && reopened.data.concept.v2.dna.length > 0 && reopened.data.v2.evaluations.length >= 1, "saved build keeps the whole journey: versions, concepts, DNA, reviews");

console.log("Security");
const saved = { ...cookies };
cookies = {};
ok((await call(`/api/projects/${p.id}`)).status === 401, "project requires a session");
cookies = saved;
ok((await call(`/api/projects/00000000-0000-4000-8000-000000000000`)).status === 404, "unknown project → 404");
ok((await call(`/api/assets/${p.id}/..%2F..%2Fusage.json`)).status === 404, "path traversal blocked");
r = await call(`/api/projects/${p.id}`, { method: "PATCH", body: { action: "restart", revision: p.revision } });
ok(r.status === 201 && !!r.json.project.data.v2 && !r.json.project.data.v2.spark && !!r.json.project.data.uploads.site_plan, "new build from the same brief keeps site images, starts fresh");

if (EXPECT === "live") {
  console.log("Live gating & failures");
  await call("/api/auth/live", { method: "DELETE" });
  const demoNow = (await call("/api/projects", { method: "POST", body: { brief } })).json.project;
  ok(demoNow.projectMode === "demo", "after returning to Demo Mode, new builds are Demo");
  const browse = await call("/api/studio", { method: "POST", body: { projectId: p.id, revision: p.revision, action: "restore", round: "build", developmentId: d1.id } });
  ok(browse.status === 200, "browsing a Live build without Live AI is allowed (no cost)");
  const p2 = browse.json.project;
  const blocked = await call("/api/studio", { method: "POST", body: { projectId: p2.id, revision: p2.revision, action: "refine", ownSolution: "use a lighter frame" } });
  ok(blocked.status === 403, "continuing a Live build with AI needs the owner unlock — no silent demo fallback");
  await call("/api/auth/live", { method: "POST", body: { code: OWNER } });
  await fake("/__fail?target=responses");
  const failed = await call("/api/studio", { method: "POST", body: { projectId: p2.id, revision: p2.revision, action: "refine", ownSolution: "use a lighter frame" } });
  await fake("/__fail?target=none");
  ok(failed.status >= 500 && /Live AI request failed/.test(failed.json.error), `live failure shown as an error: “${failed.json.error}”`);
  const after = (await call(`/api/projects/${p2.id}`)).json.project;
  ok(after.data.v2.developments.length === p2.data.v2.developments.length && !after.data.pendingRequest, "failed call changed nothing and released the lock");
}

if (FAKE) {
  console.log("What reached the (fake) OpenAI API");
  const log = await fake("/__requests");
  const resp = log.filter((x) => x.path === "/v1/responses");
  if (EXPECT === "demo") {
    ok(log.length === 0, "Demo Mode made ZERO OpenAI requests — even with a key configured on the server");
  } else {
    const kinds = resp.map((x) => x.schema);
    ok(JSON.stringify(kinds.slice(0, 5)) === JSON.stringify(["spark", "concepts", "develop", "evaluate", "refine"]), `text calls in order: ${kinds.join(", ")}`);
    ok(resp.every((x) => x.authorized && x.architectInstructions && x.v2Contract && x.strict && x.structuredState), "every call: server key, ARCHITECT prompt + V2 contract, strict schema, structured state");
    ok(resp.every((x) => x.messages === 2), "no growing chat history — each call sends one task + one structured state");
    ok(resp[0].hasInputImage && resp.slice(1).every((x) => !x.hasInputImage), "site image sent once (spark), not on every call");
    ok(resp.every((x) => x.briefLayers && x.sliderMeaning), "every call gets the brief as confirmed / preferences / unknown, with the slider meanings");
    ok(resp[0].imageCount === 2, "SPARK reads every site reference (2 uploaded)");
    ok(resp[0].hasLenses && resp[0].clicheGuard, "SPARK gets random exploration lenses and the anti-cliché, illustrative-examples rule");
    ok(resp.find((x) => x.schema === "evaluate").tools.includes("web_search") && resp.filter((x) => x.schema !== "evaluate").every((x) => !x.tools.length), "web search only for the BUILD review");
    const light = resp.filter((x) => ["spark"].includes(x.schema)).map((x) => x.model);
    const main = resp.filter((x) => ["concepts", "develop", "evaluate", "refine"].includes(x.schema)).map((x) => x.model);
    ok(light.every((m) => m === light[0]) && main.every((m) => m === main[0]) && light[0] !== main[0], `Recommended tier: ${light[0]} for spark, ${main[0]} for concepts/develop/evaluate/refine`);
    const images = log.filter((x) => x.path.startsWith("/v1/images"));
    ok(images.length === 7, `7 images in total (${images.map((x) => x.path.split("/").at(-1)).join(", ")}): 3 concept sketches, 1 transformation, concept sheet, day, night`);
    const singles = images.filter((x) => x.path.endsWith("generations") && x.size === "1536x1024" && x.promptHasVisual && !x.threePanels);
    ok(singles.length === 3, "exploration: three separate 1536x1024 requests, each built from its own concept's visual brief (no three-panel sheet)");
    ok(images.some((x) => x.promptHasVisibleDiff && x.imageParts >= 1), "transformation: an edit of the previous sketches that names what must visibly change");
    ok(images.some((x) => x.promptPreservesDay), "night sent as an edit of the day render");
  }
}

console.log(`\nAll ${passed} checks passed.`);
