// End-to-end check of demo journeys: capture a confirmed Live build (owner), then
// replay it in a Demo build — supported path returns the captured content and
// sketches; anything else is refused honestly. No AI calls are made by Demo.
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

// 1. find a confirmed Live build with sketches (the live smoke test leaves one)
const list = (await call("/api/projects")).json.projects;
let source = null;
for (const s of list) {
  const p = (await call(`/api/projects/${s.id}`)).json?.project;
  if (p?.projectMode === "live" && p.data.concept && Object.keys(p.data.v2?.sketches ?? {}).length) {
    source = p;
    break;
  }
}
ok(!!source, "found a confirmed Live build with sketches to capture");

// 2. capture (owner only)
let r = await call("/api/demo-journeys", { method: "POST", body: { projectId: source.id, slot: "B" } });
ok(r.status === 200 && r.json.images > 0, `captured as demo journey B (${r.json.images} images copied)`);
const j = r.json.journeys.find((x) => x.slot === "B");
ok(!!j && j.ingredients.length > 0, `journey B lists its ingredients: ${j.ingredients.join(" + ")}`);

// 3. lock Live → new builds are Demo
await call("/api/auth/live", { method: "DELETE" });
r = await call("/api/projects", { method: "POST", body: { brief: source.data.brief } });
let p = r.json.project;
ok(p.projectMode === "demo", "new build is a Demo build");
if (FAKE) await fetch(`${FAKE}/__reset`);
const st = (body) => call("/api/studio", { method: "POST", body: { projectId: p.id, revision: p.revision, ...body } });

r = await st({ action: "spark" });
p = r.json.project;
const deck = p.data.v2.spark.inspirations.map((i) => i.name.toLowerCase());
ok(j.ingredients.filter((n) => !/^a building/.test(n)).some((n) => deck.includes(n.toLowerCase())), "Demo SPARK deck offers the captured journey's ingredients");

// unsupported combination → honest refusal
r = await st({ action: "concepts", ingredients: [{ id: "x", name: "Lighthouse", principle: "", icon: "light", distance: "far", origin: "library" }] });
ok(r.status === 422 && /isn't in the demo/.test(r.json.error), `unsupported combination refused: “${r.json.error}”`);
p = (await call(`/api/projects/${p.id}`)).json.project;

// supported combination → the captured concepts
const sourceSet = source.data.v2.conceptSets.find((s) => s.id === source.data.v2.developments.find((d) => d.id === source.data.v2.activeDevelopmentId).inputs.conceptSetId);
const ings = sourceSet.ingredients.map((i) => ({ ...i }));
r = await st({ action: "concepts", ingredients: ings });
p = r.json.project;
const set = p.data.v2.conceptSets.at(-1);
ok(r.status === 200 && JSON.stringify(set.concepts.map((c) => c.name)) === JSON.stringify(sourceSet.concepts.map((c) => c.name)), "supported combination replays the captured three concepts");

r = await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "set", id: set.id } });
p = r.json.project;
ok(set.concepts.every((c) => p.data.v2.sketches[c.id]?.status === "ready" && p.data.v2.sketches[c.id].source === "demo"), "the captured concept sketches are copied into the Demo build");

// a move that wasn't captured → refused with the supported move named
r = await st({ action: "develop", conceptIds: [set.concepts[2].id], powerUps: ["wild"] });
ok(r.status === 422 && /In this demo journey you can develop/.test(r.json.error), `uncaptured move refused: “${r.json.error.slice(0, 110)}…”`);
p = (await call(`/api/projects/${p.id}`)).json.project;

// the captured move → the captured version + sketch
const sd = source.data.v2.developments.find((d) => !d.refinedFrom && !d.inputs.baseDevelopmentId);
const names = sourceSet.concepts.filter((c) => sd.inputs.conceptIds.includes(c.id)).map((c) => c.name);
r = await st({ action: "develop", conceptIds: set.concepts.filter((c) => names.includes(c.name)).map((c) => c.id), powerUps: sd.inputs.powerUps, twist: sd.inputs.twist });
p = r.json.project;
const dev = p.data.v2.developments.at(-1);
ok(r.status === 200 && dev.name === sd.name && dev.change === sd.change, "captured move replays the same version, word for word");
r = await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "dev", id: dev.id } });
p = r.json.project;
ok(p.data.v2.sketches[dev.id]?.status === "ready", "its transformation sketch is replayed too");

if (FAKE) {
  const log = await (await fetch(`${FAKE}/__requests`)).json();
  ok(log.length === 0, "Demo replay made ZERO OpenAI requests");
}
console.log(`\nAll ${passed} journey checks passed.`);
