// Reliability / failure-simulation suite (LOCAL ONLY: uses the .data file store and the fake OpenAI).
// Checks that every failure ends in a recoverable state — never a stuck lock or an endless "in progress" —
// that successful earlier work survives, that duplicates never cause a second paid call, and that
// errors carry a request reference for tracing.
//
//   node scripts/fake-openai.mjs
//   BASE_URL=http://localhost:3200 OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 node scripts/reliability-test.mjs
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3200";
const OWNER = process.env.OWNER_CODE || "";
const FAKE = process.env.FAKE_OPENAI_URL || "http://127.0.0.1:4010";
const DATA = path.join(process.cwd(), ".data", "projects");
let cookies = {};
let passed = 0;
const ok = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  passed++;
  console.log(`  ✓ ${msg}`);
};
async function call(p, { method = "GET", body, headers = {} } = {}) {
  const h = { cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; "), ...headers };
  if (body) h["content-type"] = "application/json";
  const res = await fetch(BASE + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [kv] = c.split(";");
    const i = kv.indexOf("=");
    if (kv.slice(i + 1)) cookies[kv.slice(0, i)] = kv.slice(i + 1);
  }
  const type = res.headers.get("content-type") || "";
  return { status: res.status, json: type.includes("json") ? await res.json() : null, headers: res.headers };
}
const fake = async (p) => (await fetch(FAKE + p)).json();
const brief = { buildingType: "Residential condominium", userRequirements: "Families", components: "Homes, gardens" };
const file = (id) => path.join(DATA, `${id}.json`);
const plant = (id, fn) => {
  const rec = JSON.parse(fs.readFileSync(file(id), "utf8"));
  fn(rec.data);
  fs.writeFileSync(file(id), JSON.stringify(rec));
};
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();

console.log(`Reliability suite against ${BASE}`);
const gate = (await call("/api/status")).json;
await call("/api/auth/login", { method: "POST", body: gate.codeRequired ? { code: process.env.ACCESS_CODE } : {} });
ok((await call("/api/auth/live", { method: "POST", body: { code: OWNER } })).status === 200, "owner unlocked Live AI (fake API)");
await fake("/__fail?target=none");
await fake("/__delay?ms=0");

let p = (await call("/api/projects", { method: "POST", body: { brief } })).json.project;
const studio = async (b, headers) => call("/api/studio", { method: "POST", body: { projectId: p.id, revision: p.revision, ...b }, headers });
const refresh = async () => (p = (await call(`/api/projects/${p.id}`)).json.project);

console.log("\nAI text failures");
await fake("/__fail?target=invalid");
let r = await studio({ action: "spark" }, { "x-request-id": "rel-invalid-1" });
ok(r.status === 502 && /could not be processed|incomplete/i.test(r.json.error), `invalid AI reply → clear 502 error ("${r.json.error}")`);
ok(r.json.ref === "rel-invalid-1" && r.headers.get("x-request-id") === "rel-invalid-1", "the error carries the browser's request reference (correlation id)");
await refresh();
ok(!p.data.pendingRequest && !p.data.v2.spark, "after the failure: no lock left behind, nothing half-written");
await fake("/__fail?target=responses");
r = await studio({ action: "spark" });
ok(r.status === 502 && !!r.json.ref, "upstream AI error → 502 with a reference");
await refresh();
ok(!p.data.pendingRequest, "lock released after an upstream error");
await fake("/__fail?target=none");
await fake("/__delay?ms=2500");
r = await studio({ action: "spark" });
await fake("/__delay?ms=0");
ok(r.status === 200 && r.json.project.data.v2.spark.inspirations.length === 6, "a delayed AI reply still completes and is saved");
p = r.json.project;

console.log("\nStuck-lock recovery");
plant(p.id, (d) => (d.pendingRequest = ago(10)));
await refresh();
ok(p.data.pendingRequest === null, "a lock left by a killed request (10 min old) is NOT shown as 'in progress'");
const sp = p.data.v2.spark;
r = await studio({ action: "concepts", ingredients: [sp.inspirations[0], sp.inspirations[1]] });
ok(r.status === 200, "…and the next step runs normally (no 'already working' block)");
p = r.json.project;
plant(p.id, (d) => (d.pendingRequest = new Date().toISOString()));
await refresh();
ok(!!p.data.pendingRequest, "a genuinely running request IS shown as in progress (the page polls until it settles)");
r = await studio({ action: "develop", conceptIds: [p.data.v2.conceptSets.at(-1).concepts[0].id], powerUps: [] });
ok(r.status === 409 && r.json.code === "busy", "a duplicate submission during a running request is refused before any AI call");
plant(p.id, (d) => (d.pendingRequest = null));
await refresh();
const set = p.data.v2.conceptSets.at(-1);
plant(p.id, (d) => (d.v2.sketchPending = { [set.concepts[0].id]: ago(10) }));
await refresh();
ok(!Object.keys(p.data.v2.sketchPending ?? {}).length, "a stale sketch lock is not shown as 'BOT is sketching…'");

await fake("/__reset");
const [s1, s2] = await Promise.all([
  call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "set", id: set.id } }),
  call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "set", id: set.id } }),
]);
const sheets = (await fake("/__requests")).filter((e) => e.path.startsWith("/v1/images")).length;
ok([s1.status, s2.status].includes(200) && sheets === 3, `two simultaneous sketch requests → exactly ${sheets} paid images (one per concept, not six)`);
await refresh();

console.log("\nDevelop → review → approve, with image failures");
r = await studio({ action: "develop", conceptIds: [set.concepts[0].id, set.concepts[1].id], powerUps: ["fuse"] });
p = r.json.project;
r = await studio({ action: "evaluate" });
p = r.json.project;
r = await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, developmentId: p.data.v2.activeDevelopmentId } });
p = r.json.project;
ok(r.status === 200 && !!p.data.concept, "concept approved");
const v = p.data.concept.conceptVersion;
await fake("/__fail?target=images");
await fake("/__reset");
r = await call("/api/images", { method: "POST", body: { projectId: p.id, kind: "concept_sheet", conceptVersion: v } });
ok(r.status === 502 && !!r.json.ref, "image service failure → clear error with a reference");
await refresh();
ok(!p.data.images.concept_sheet && !Object.keys(p.data.pendingImages).length && !!p.data.concept, "after the image failure: approved concept intact, no lock, no broken image");
await fake("/__fail?target=none");
plant(p.id, (d) => (d.pendingImages = { concept_sheet: ago(10) }));
await refresh();
ok(!Object.keys(p.data.pendingImages).length, "a stale image lock is not shown as 'Generating…' forever");
await fake("/__reset");
const [a, b] = await Promise.all([
  call("/api/images", { method: "POST", body: { projectId: p.id, kind: "concept_sheet", conceptVersion: v } }),
  call("/api/images", { method: "POST", body: { projectId: p.id, kind: "concept_sheet", conceptVersion: v } }),
]);
const gens = (await fake("/__requests")).filter((e) => e.path.startsWith("/v1/images")).length;
ok([a.status, b.status].includes(200) && gens === 1, `two simultaneous requests for the same image → exactly ${gens} paid generation`);
await refresh();
ok(!!p.data.images.concept_sheet && !Object.keys(p.data.pendingImages).length, "the image is saved and the lock cleared");
r = await call("/api/images", { method: "POST", body: { projectId: p.id, kind: "concept_sheet", conceptVersion: v } });
ok(r.json.cached === true && (await fake("/__requests")).filter((e) => e.path.startsWith("/v1/images")).length === 1, "asking again returns the saved image — no second charge");

console.log("\nMissing assets");
const key = p.data.images.concept_sheet.key;
const assetPath = path.join(process.cwd(), ".data", "assets", ...key.split("/"));
const bytes = fs.readFileSync(assetPath);
fs.unlinkSync(assetPath);
const asset = await fetch(BASE + p.data.images.concept_sheet.url, { headers: { cookie: Object.entries(cookies).map(([k, v2]) => `${k}=${v2}`).join("; ") } });
ok(asset.status === 404, "a missing image file returns 404 quickly (the gallery opens anyway; it never waits on it)");
fs.writeFileSync(assetPath, bytes);

console.log("\nRefresh and reopen");
const again = (await call(`/api/projects/${p.id}`)).json.project;
ok(again.revision === p.revision && again.data.concept.conceptVersion === v && again.data.v2.developments.length === p.data.v2.developments.length, "reloading returns the same saved state (nothing reset, nothing regenerated)");

console.log("\nSession");
const saved = { ...cookies };
cookies = {};
ok((await call(`/api/projects/${p.id}`)).status === 401, "an expired session gets 401 (the page sends you to sign in, then back)");
cookies = saved;

console.log("\nDemo journey with the Tidal Canopy brief (zero AI calls)");
await fake("/__reset");
const tidal = { buildingType: "Luxury resort hotel", location: "Singapore Oceanarium, 24 Sentosa Gateway, Sentosa Island, Singapore 098137", userRequirements: "International leisure travellers", components: "Guest rooms, pools, spa", functionalLevel: 4, aestheticLevel: 5 };
let d = (await call("/api/projects", { method: "POST", body: { brief: tidal, demo: true } })).json.project;
ok(d.projectMode === "demo" && d.data.brief.buildingType === "Luxury resort hotel", "a Demo build keeps its own brief (resort), even with Live unlocked");
const dstudio = async (bd) => {
  const res = await call("/api/studio", { method: "POST", body: { projectId: d.id, revision: d.revision, ...bd } });
  if (res.status !== 200) throw new Error(`FAIL: demo ${bd.action} → ${res.status} ${JSON.stringify(res.json)}`);
  d = res.json.project;
};
const t0 = Date.now();
await dstudio({ action: "spark" });
const dsp = d.data.v2.spark;
await dstudio({ action: "concepts", ingredients: [dsp.inspirations[0], dsp.inspirations[1]] });
const dset = d.data.v2.conceptSets.at(-1);
await dstudio({ action: "develop", conceptIds: [dset.concepts[0].id, dset.concepts[1].id], powerUps: ["fuse"] });
await dstudio({ action: "evaluate" });
r = await call("/api/concept", { method: "POST", body: { projectId: d.id, revision: d.revision, developmentId: d.data.v2.activeDevelopmentId } });
d = r.json.project;
r = await call("/api/images", { method: "POST", body: { projectId: d.id, kind: "concept_sheet", conceptVersion: d.data.concept.conceptVersion } });
ok(r.status === 422 && r.json.code === "demo_preview", "Demo gallery: no captured sheet → immediate honest answer (the gallery opens its preview board, no waiting)");
ok(Date.now() - t0 < 20_000, `whole Demo journey ran in ${((Date.now() - t0) / 1000).toFixed(1)} s — no artificial waiting`);
ok((await fake("/__requests")).length === 0, "Demo journey made ZERO OpenAI requests");
ok(!/condominium|Lee Kong Chian|Stamford/i.test(JSON.stringify(d.data.brief)) && !d.data.uploads.ref_1, "no LKCSB brief text or uploads carried into the resort project");

console.log(`\nAll ${passed} reliability checks passed.`);
