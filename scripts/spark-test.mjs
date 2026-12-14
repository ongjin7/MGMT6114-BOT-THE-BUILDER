import fs from "node:fs";
import path from "node:path";
// SPARK ingredients: brief-driven, plain-English, explainable — and the Blender preview.
// Run against the local fake OpenAI in mirror mode (FAKE_MIRROR=1 node scripts/fake-openai.mjs):
//   BASE_URL=http://localhost:3200 OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 node scripts/spark-test.mjs
const B = process.env.BASE_URL, F = process.env.FAKE_OPENAI_URL, CODE = process.env.OWNER_CODE; const jar = {};
const call = async (path, { method = "GET", body } = {}) => { const r = await fetch(B + path, { method, headers: { "content-type": "application/json", cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") }, body: body ? JSON.stringify(body) : undefined }); for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const [k, v] = kv.split("="); jar[k] = v; } return { status: r.status, json: await r.json().catch(() => null) }; };
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? "  ✓" : "  ✗ FAIL", m); };
const fake = async (p) => (await fetch(F + p)).json();
await call("/api/auth/login", { method: "POST", body: {} });
await call("/api/auth/live", { method: "POST", body: { code: CODE } });
const briefs = {
  condo: { buildingType: "Residential condominium", location: "Stamford Road, Singapore", siteDescription: "Dense central-city campus edge", userRequirements: "Urban professionals and young families", components: "Apartments, shared gardens, sky terraces", designPriorities: "Community, Privacy, Greenery", functionalLevel: 4, aestheticLevel: 3 },
  library: { buildingType: "Public library", location: "Jurong, Singapore", siteDescription: "Suburban town centre beside a bus interchange", userRequirements: "Students, families, older residents", components: "Reading rooms, children's zone, study booths, maker space", designPriorities: "Calm, Learning, Community", functionalLevel: 2, aestheticLevel: 4 },
  resort: { buildingType: "Luxury resort hotel", location: "Sentosa, Singapore", siteDescription: "Inland site among resort attractions", userRequirements: "Leisure travellers, couples and families", components: "Guest suites, pools, spa, restaurants", designPriorities: "Wellbeing, Views, Indoor-outdoor living", functionalLevel: 3, aestheticLevel: 5 },
};
const decks = {};
for (const [k, brief] of Object.entries(briefs)) {
  console.log(`\n${k}: ${brief.buildingType}`);
  await fetch(F + "/__reset");
  let p = (await call("/api/projects", { method: "POST", body: { brief, mode: "live" } })).json.project;
  const r = await call("/api/studio", { method: "POST", body: { projectId: p.id, revision: p.revision, action: "spark" } }); p = r.json.project;
  const s = p.data.v2.spark;
  const req = (await fake("/__requests")).find((e) => e.schema === "spark");
  ok(!!req && req.model && !p.data.v2.spark.mock, `SPARK came from the model (${req?.model}), not a list`);
  ok(/NON-ARCHITECT/.test(req.task) && /WHAT IT IS/.test(req.task) && /WHAT IT WOULD LOOK LIKE/.test(req.task) && /WHAT IT ADDS/.test(req.task) && /source → principle → architectural application → outcome/.test(req.task), "prompt: what it is / what it would look like / what it adds, for a non-architect");
  ok(/Campus Courtyard' not 'Campus Cloister/.test(req.task) && /Describe the building, not the analogy/.test(req.task) && /say what improves and how/.test(req.task) && /a stronger\/clear identity/.test(req.task) && /wildcards included/.test(req.task) && /musical rhythm/.test(req.task) && /nature, music, theatre, everyday objects/.test(req.task), "prompt: approachable names, picture-able looks, specific benefits, creative sources kept");
  const st = JSON.parse(req.state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, ""));
  ok(st.brief.confirmed_requirements.building_type === brief.buildingType && st.brief.creative_preferences.design_priorities === brief.designPriorities && st.brief.creative_preferences.function.score === brief.functionalLevel && st.brief.creative_preferences.aesthetic_ambition.score === brief.aestheticLevel, "the model receives this brief: type, priorities and both sliders");
  ok(!/demo|library/i.test(JSON.stringify(st.recent_ingredients ?? [])), "no demo-library ingredients injected into the prompt");
  const all = [...s.inspirations, ...s.alternates, ...(s.wildcards ?? [])];
  ok(all.length === 24 && all.every((i) => i.means && i.adds && i.source && i.principle), "all 24 ingredients carry name, source, principle, plain-English meaning and what it adds");
  ok(["near", "middle", "far"].every((d) => s.inspirations.some((i) => i.distance === d)), "the first deck spans near, middle and far");
  ok((s.wildcards ?? []).length === 6, "six brief-specific Surprise Me wildcards");
  decks[k] = all.map((i) => i.name);
  // Blender preview
  await fetch(F + "/__reset");
  const ing = (i) => ({ id: i.id, name: i.name, principle: i.principle, icon: i.icon, distance: i.distance, origin: i.origin, means: i.means, adds: i.adds });
  let pr = await call("/api/blend-preview", { method: "POST", body: { projectId: p.id, ingredients: [ing(s.inspirations[0])] } });
  ok(pr.status === 200 && pr.json.ai === false && pr.json.preview === s.inspirations[0].adds && (await fake("/__requests")).length === 0, "one ingredient: its own 'adds' line, no AI call");
  pr = await call("/api/blend-preview", { method: "POST", body: { projectId: p.id, ingredients: [ing(s.inspirations[0]), ing(s.inspirations[3]), { id: "own-1", name: "a garden that climbs", principle: "", icon: "seed", distance: "middle", origin: "human" }] } });
  const preq = (await fake("/__requests")).filter((e) => e.schema === "preview");
  ok(pr.status === 200 && pr.json.ai === true && /^Together, these ideas could/.test(pr.json.preview), `two+ ingredients (incl. own idea): live preview — “${pr.json.preview}”`);
  ok(preq.length === 1 && preq[0].model === (await fake("/__requests")).find(() => true)?.model && preq[0].tools.length === 0 && /Creative Blending/.test(preq[0].task) && /origin 'human'/.test(preq[0].task) && /NEW architectural direction/.test(preq[0].task) && /25–45 words/.test(preq[0].task) && /never announce it/.test(preq[0].task) && /Vary the sentence shape/.test(preq[0].task) && /not their features or benefits listed side by side/.test(preq[0].task) && /harmonious blend/.test(preq[0].task), "one light-model call, no web search, blending + own-idea instructions");
  const pst = JSON.parse(preq[0].state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, ""));
  const spend = await call(`/api/projects/${p.id}`);
  ok(spend.json.project.revision === p.revision && !(spend.json.project.data.aiUsage ?? []).some((u) => u.stage === "preview"), "the preview leaves the project record untouched (same revision, no usage written to it)");
  const log = fs.readFileSync(path.join(process.cwd(), ".data", "ai-spend.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((e) => e.projectId === p.id);
  ok(log.length === 1 && log[0].operation === "blend_preview" && /mini/.test(log[0].model) && typeof log[0].estUsd === "number" && log[0].at && log[0].ok === true, `its spend is logged separately: ${JSON.stringify({ op: log[0]?.operation, model: log[0]?.model, usd: log[0]?.estUsd })}`);
  ok(pst.blender.some((b) => b.origin === "human" && b.name === "a garden that climbs") && pst.brief.confirmed_requirements.building_type === brief.buildingType, "the preview sees the brief and the architect's own idea");
}
const overlap = [["condo", "resort"], ["condo", "library"], ["resort", "library"]].map(([a, b]) => decks[a].filter((n) => decks[b].includes(n)).length);
ok(overlap.every((n) => n === 0), `the three briefs get different ingredients (overlaps: ${overlap.join(", ")})`);
// Demo builds: preview composed, zero AI
await call("/api/auth/live", { method: "DELETE" });
await fetch(F + "/__reset");
let d = (await call("/api/projects", { method: "POST", body: { brief: briefs.condo, mode: "demo" } })).json.project;
const dr = await call("/api/studio", { method: "POST", body: { projectId: d.id, revision: d.revision, action: "spark" } }); d = dr.json.project;
const di = d.data.v2.spark.inspirations;
ok(di.every((i) => i.means), "Demo deck also shows plain-English meanings");
const dp = await call("/api/blend-preview", { method: "POST", body: { projectId: d.id, ingredients: di.slice(0, 2).map((i) => ({ id: i.id, name: i.name, principle: i.principle, icon: i.icon, distance: i.distance, origin: i.origin, means: i.means, adds: i.adds })) } });
ok(dp.status === 200 && dp.json.ai === false && /^Together, .+ could shape one building\./.test(dp.json.preview) && (await fake("/__requests")).length === 0, `Demo preview composed from saved copy, zero AI calls — “${dp.json.preview}”`);
const dlog = (fs.readFileSync(path.join(process.cwd(), ".data", "ai-spend.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))).filter((e) => e.projectId === d.id);
ok(dlog.length === 0, "Demo previews log no spend (nothing was paid)");
// Guided demo journey: the preview is the captured concept proposition from the real Live run.
await fetch(F + "/__reset");
const js = (await call("/api/demo-journeys")).json?.journeys?.filter((j) => j.published) ?? [];
if (js.length) {
  let g = (await call("/api/projects", { method: "POST", body: { brief: null, journey: js[0].slot } })).json.project;
  g = (await call("/api/studio", { method: "POST", body: { projectId: g.id, revision: g.revision, action: "spark" } })).json.project;
  const chosen = g.data.v2.spark.inspirations.slice(0, 2);
  const gp = await call("/api/blend-preview", { method: "POST", body: { projectId: g.id, ingredients: chosen } });
  ok(gp.status === 200 && gp.json.ai === false && /^Together, these ideas could (point towards|shape)/.test(gp.json.preview) && (await fake("/__requests")).length === 0, `guided journey preview, zero AI — “${gp.json.preview}”`);
} else console.log("  (no published local journey — guided preview skipped)");
console.log(`\n${pass} passed, ${fail} failed`);
