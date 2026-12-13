// End-to-end check of demo journeys: capture a confirmed Live build (owner), then
// replay it as a visitor would — from "Try a demo" to the final images — and unpublish it.
// Demo replay must make ZERO AI calls.
// Usage: BASE_URL=http://localhost:3200 OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 node scripts/journey-test.mjs
const BASE = process.env.BASE_URL ?? "http://localhost:3200";
const FAKE = process.env.FAKE_OPENAI_URL;
const cookies = {};
let passed = 0;
const ok = (c, m) => {
  if (!c) throw new Error(`FAIL: ${m}`);
  passed++;
  console.log(`  ✓ ${m}`);
};
async function call(path, { method = "GET", body } = {}) {
  const headers = { cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ") };
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [kv] = c.split(";");
    const i = kv.indexOf("=");
    if (kv.slice(i + 1)) cookies[kv.slice(0, i)] = kv.slice(i + 1);
    else delete cookies[kv.slice(0, i)];
  }
  const type = res.headers.get("content-type") || "";
  return { status: res.status, json: type.includes("json") ? await res.json() : null };
}

await call("/api/auth/login", { method: "POST", body: {} });
await call("/api/auth/live", { method: "POST", body: { code: process.env.OWNER_CODE } });

console.log("Capture (owner)");
const list = (await call("/api/projects")).json.projects;
let source = null;
for (const s of list) {
  const p = (await call(`/api/projects/${s.id}`)).json?.project;
  if (p?.projectMode === "live" && p.data.concept && p.data.images.concept_sheet && Object.keys(p.data.v2?.sketches ?? {}).length) {
    source = p;
    break;
  }
}
ok(!!source, "found a finished Live build (confirmed, concept sheet, sketches)");
let r = await call("/api/demo-journeys", { method: "POST", body: { projectId: source.id, slot: "B" } });
ok(r.status === 200 && r.json.images > 0, `captured as journey B (${r.json.images} images copied to server storage)`);
ok(!r.json.journeys.some((x) => x.slot === "B") && r.json.all.find((x) => x.slot === "B")?.published === false, "a capture starts as a DRAFT: hidden from Demo Mode, visible to reviewers");
await call("/api/auth/live", { method: "DELETE" });
ok((await call("/api/projects", { method: "POST", body: { brief: null, journey: "B" } })).status === 404, "a visitor without the access code cannot open the draft");
ok(!(await call("/api/demo-journeys")).json.all, "…nor list drafts");
await call("/api/auth/live", { method: "POST", body: { code: process.env.OWNER_CODE } });
r = await call("/api/demo-journeys", { method: "PATCH", body: { slot: "B", name: "Test journey B", publish: true } });
const j = r.json.journeys.find((x) => x.slot === "B");
ok(r.status === 200 && !!j && j.published && j.name === "Test journey B", "renamed and published (no AI call)");
ok(!!j && j.concept === source.data.concept.pkg.conceptName && j.views.includes("concept_sheet"), `journey B lists “${j.concept}” with views: ${j.views.join(", ")}`);
const cover = await fetch(BASE + j.cover, { headers: { cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ") } });
ok(cover.status === 200, "its cover image is served to signed-in visitors (journey picker)");

console.log("Replay as a visitor (Live locked → Demo)");
await call("/api/auth/live", { method: "DELETE" });
if (FAKE) await fetch(`${FAKE}/__reset`);
r = await call("/api/projects", { method: "POST", body: { brief: null, journey: "B" } });
let p = r.json.project;
ok(r.status === 201 && p.projectMode === "demo" && p.data.v2.demoJourney === "B", "Try a demo → journey B creates a Demo build tied to that journey");
ok(JSON.stringify(p.data.brief) === JSON.stringify(source.data.brief), "the Demo build uses the journey's own brief (not the example)");
const st = async (body) => {
  const res = await call("/api/studio", { method: "POST", body: { projectId: p.id, revision: p.revision, ...body } });
  if (res.json?.project) p = res.json.project;
  return res;
};

r = await st({ action: "spark" });
ok(JSON.stringify(p.data.v2.spark.inspirations.map((i) => i.name)) === JSON.stringify(source.data.v2.spark.inspirations.map((i) => i.name)), "SPARK replays the exact captured deck");
ok(p.data.v2.spark.alternates.length === source.data.v2.spark.alternates.length && (p.data.v2.spark.wildcards ?? []).length === (source.data.v2.spark.wildcards ?? []).length, "…including its Shuffle decks and Surprise Me wildcards");

r = await st({ action: "concepts", ingredients: [{ id: "x", name: "Lighthouse", principle: "", icon: "light", distance: "far", origin: "library" }] });
ok(r.status === 422 && /isn't in the demo/.test(r.json.error), `uncaptured combination refused honestly: “${r.json.error.slice(0, 90)}…”`);
p = (await call(`/api/projects/${p.id}`)).json.project;

const sd = source.data.v2.developments.find((d) => d.id === source.data.v2.activeDevelopmentId);
const sourceSet = source.data.v2.conceptSets.find((s) => s.id === sd.inputs.conceptSetId);
r = await st({ action: "concepts", ingredients: sourceSet.ingredients });
const set = p.data.v2.conceptSets.at(-1);
ok(r.status === 200 && JSON.stringify(set.concepts.map((c) => c.name)) === JSON.stringify(sourceSet.concepts.map((c) => c.name)), "the captured three concepts replay");
r = await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "set", id: set.id } });
p = r.json.project;
ok(set.concepts.every((c) => p.data.v2.sketches[c.id]?.status === "ready"), "…with their captured sketches");

const names = sourceSet.concepts.filter((c) => sd.inputs.conceptIds.includes(c.id)).map((c) => c.name);
r = await st({ action: "develop", conceptIds: set.concepts.filter((c) => names.includes(c.name)).map((c) => c.id), powerUps: sd.inputs.powerUps, twist: sd.inputs.powerUps.includes("twist") ? "a different twist typed by a visitor" : "" });
const dev = p.data.v2.developments.at(-1);
ok(r.status === 200 && dev.name === sd.name && dev.change === sd.change, `the captured move replays (${sd.inputs.powerUps.join(" + ") || "develop as is"} → “${sd.name}”)`);
ok(dev.inputs.twist === sd.inputs.twist, "the original human twist is kept on the replayed version (contribution records stay true)");
r = await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "dev", id: dev.id } });
p = r.json.project;
ok(p.data.v2.sketches[dev.id]?.status === "ready", "…and its transformation sketch");

r = await st({ action: "evaluate" });
const sev = source.data.v2.evaluations.find((e) => e.developmentId === sd.id);
const ev = p.data.v2.evaluations.at(-1);
ok(r.status === 200 && ev.challenge === sev.challenge && JSON.stringify(ev.scores) === JSON.stringify(sev.scores), "BUILD review replays word for word");

r = await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, developmentId: dev.id } });
p = r.json.project;
ok(r.status === 200 && p.data.concept?.pkg.conceptName === source.data.concept.pkg.conceptName, "Bring it to life confirms the same design");
for (const kind of ["concept_sheet", ...["day", "night", "rain"].filter((k) => source.data.images[k])]) {
  r = await call("/api/images", { method: "POST", body: { projectId: p.id, kind, conceptVersion: p.data.concept.conceptVersion } });
  p = r.json.project ?? p;
  ok(r.status === 200 && p.data.images[kind], `${kind.replace("_", " ")}: the captured image is replayed`);
}

if (FAKE) {
  const log = await (await fetch(`${FAKE}/__requests`)).json();
  ok(log.length === 0, "the whole replay made ZERO OpenAI requests");
}

console.log("Unpublish (owner)");
await call("/api/auth/live", { method: "POST", body: { code: process.env.OWNER_CODE } });
r = await call("/api/demo-journeys?slot=B", { method: "DELETE" });
ok(r.status === 200 && !r.json.journeys.some((x) => x.slot === "B"), "journey B unpublished");
r = await call("/api/projects", { method: "POST", body: { brief: null, journey: "B" } });
ok(r.status === 404, "an unpublished journey can no longer be started");
ok((await call(`/api/projects/${source.id}`)).status === 200, "the original Live project is untouched");

console.log(`\nAll ${passed} journey checks passed.`);
