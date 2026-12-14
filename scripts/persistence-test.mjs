// Database failure AFTER a paid image/sketch was generated — no paid calls (local fake OpenAI, local store).
//   node scripts/fake-openai.mjs   (normal mode)
//   BASE_URL=http://localhost:3200 OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 node scripts/persistence-test.mjs
// Uses the local store's test hook .data/faults.json {"failWrites": n} (the local store is refused on Vercel).
import fs from "node:fs";
import path from "node:path";

const B = process.env.BASE_URL, F = process.env.FAKE_OPENAI_URL, CODE = process.env.OWNER_CODE;
const DATA = path.join(process.cwd(), ".data");
let cookie = "";
const call = async (p, { method = "GET", body } = {}) => {
  const r = await fetch(B + p, { method, headers: { "content-type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.getSetCookie?.() ?? [];
  if (sc.length) {
    const jar = Object.fromEntries(cookie.split("; ").filter(Boolean).map((kv) => [kv.slice(0, kv.indexOf("=")), kv.slice(kv.indexOf("=") + 1)]));
    for (const c of sc) { const kv = c.split(";")[0]; jar[kv.slice(0, kv.indexOf("="))] = kv.slice(kv.indexOf("=") + 1); }
    cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
  }
  return { status: r.status, json: await r.json().catch(() => null) };
};
const fake = async (p) => (await fetch(F + p)).json();
const gens = async () => (await fake("/__requests")).filter((e) => e.path.startsWith("/v1/images")).length;
const outage = (n) => fs.writeFileSync(path.join(DATA, "faults.json"), JSON.stringify({ failWrites: n }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = (id) => JSON.parse(fs.readFileSync(path.join(DATA, "projects", `${id}.json`), "utf8"));
const receipt = (id, name) => JSON.parse(fs.readFileSync(path.join(DATA, "assets", "projects", id, name), "utf8"));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? "  ✓" : "  ✗ FAIL", m); };

await call("/api/auth/login", { method: "POST", body: {} });
await call("/api/auth/live", { method: "POST", body: { code: CODE } });
await fake("/__fail?target=none"); await fake("/__delay?ms=0"); outage(0);
const brief = { buildingType: "Residential condominium", userRequirements: "Families", components: "Homes, gardens", functionalLevel: 3, aestheticLevel: 3 };
const get = async (id) => (await call(`/api/projects/${id}`)).json?.project;
const step = async (id, b) => { const p = await get(id); return call("/api/studio", { method: "POST", body: { projectId: id, revision: p.revision, ...b } }); };
const withConcepts = async () => {
  const id = (await call("/api/projects", { method: "POST", body: { brief, mode: "live" } })).json.project.id;
  let p = (await step(id, { action: "spark" })).json.project;
  p = (await step(id, { action: "concepts", ingredients: p.data.v2.spark.inspirations.slice(0, 2) })).json.project;
  return p;
};
const approved = async () => {
  let p = await withConcepts();
  p = (await step(p.id, { action: "develop", conceptIds: [p.data.v2.conceptSets.at(-1).concepts[0].id], powerUps: [] })).json.project;
  p = (await step(p.id, { action: "evaluate" })).json.project;
  return (await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, developmentId: p.data.v2.activeDevelopmentId } })).json.project;
};
/** Start a generation, and break the database once it is under way (after the lock is taken). */
const duringGeneration = async (start, failWrites) => {
  await fake("/__delay?ms=5000");
  const req = start();
  await sleep(2000);
  outage(failWrites);
  const r = await req;
  await fake("/__delay?ms=0");
  return r;
};
const sheet = (p) => call("/api/images", { method: "POST", body: { projectId: p.id, kind: "concept_sheet", conceptVersion: p.data.concept.conceptVersion } });

console.log("\n1. Brief database hiccup after the sheet is generated (save retried in the request)");
let P = await approved();
await fake("/__reset");
let r = await duringGeneration(() => sheet(P), 2);
let p = r.json?.project;
ok(r.status === 200 && !!p?.data.images.concept_sheet, "two failed saves, then the retry succeeds — the request completes normally");
ok(!!p?.data.images.concept_sheet?.generationId && (await gens()) === 1, "one paid generation, saved with its generation id");

console.log("\n2. Database down after the sheet is generated — recovered on the next read");
P = await approved();
await fake("/__reset");
r = await duringGeneration(() => sheet(P), 1000);
ok(r.status === 503 && r.json?.code === "saved_for_later", `the request says the image is stored and will be attached ("${r.json?.error}")`);
ok((await gens()) === 1, "exactly one paid generation");
let d = raw(P.id);
const rc = receipt(P.id, "recovery-image-concept_sheet.json");
ok(!d.data.images.concept_sheet && d.data.pendingImages.concept_sheet === rc.lockedAt, "the project still marks the sheet in progress — the pointer to the stored image");
ok(fs.existsSync(path.join(DATA, "assets", ...rc.record.key.split("/"))) && rc.projectId === P.id && rc.record.conceptVersion === P.data.concept.conceptVersion, "the image file and its receipt (project, concept version, generation id) are in storage");
r = await call(`/api/projects/${P.id}`);
ok(r.status === 200 && !r.json.project.data.images.concept_sheet, "while the database is still down, reading the project works and nothing is lost");
outage(0);
p = await get(P.id);
ok(p.data.images.concept_sheet?.generationId === rc.generationId && p.data.images.concept_sheet.key === rc.record.key, "database back: the next read attaches the SAME image (same generation id and file)");
ok(!Object.keys(p.data.pendingImages).length, "…and clears the in-progress mark");
ok((p.data.aiUsage ?? []).filter((u) => u.kind === "image" && u.stage === "concept_sheet").length === 1, "…and records its cost exactly once");
r = await sheet(p);
ok(r.json?.cached === true && (await gens()) === 1, "asking again returns the recovered image — no second charge");
await get(P.id);
ok((raw(P.id).data.aiUsage ?? []).filter((u) => u.stage === "concept_sheet").length === 1, "reading again does not double-count the cost");

console.log("\n3. Recovered by a repeat request instead of a page read");
P = await approved();
await fake("/__reset");
r = await duringGeneration(() => sheet(P), 1000);
ok(r.status === 503, "database down after generation → 503 saved_for_later");
outage(0);
r = await sheet(P);
ok(r.status === 200 && r.json.cached === true && !!r.json.project.data.images.concept_sheet && (await gens()) === 1, "a repeat request attaches the stored image instead of generating another");

console.log("\n4. Database down after three sketches are drawn");
p = await withConcepts();
const set = p.data.v2.conceptSets.at(-1);
await fake("/__reset");
r = await duringGeneration(() => call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "set", id: set.id } }), 1000);
ok(r.status === 503 && r.json?.code === "saved_for_later", "sketches drawn, save failed → 503 saved_for_later");
ok((await gens()) === 3, "three paid drawings");
outage(0);
p = await get(p.id);
ok(set.concepts.every((c) => p.data.v2.sketches?.[c.id]?.status === "ready" && p.data.v2.sketches[c.id].generationId) && !Object.keys(p.data.v2.sketchPending ?? {}).length, "database back: all three sketches attached with their generation ids, no lock left");
ok((p.data.aiUsage ?? []).filter((u) => u.kind === "image").length === 3, "…their cost recorded once");
r = await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "set", id: set.id } });
ok(r.json?.cached === true && (await gens()) === 3, "asking again: cached, no redraw");

console.log("\n5. A failure BEFORE anything was generated still releases the lock (normal error)");
P = await approved();
await fake("/__fail?target=images");
r = await sheet(P);
await fake("/__fail?target=none");
p = await get(P.id);
ok(r.status === 502 && !Object.keys(p.data.pendingImages).length, "image service error → 502, lock released (retry allowed)");

outage(0);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
