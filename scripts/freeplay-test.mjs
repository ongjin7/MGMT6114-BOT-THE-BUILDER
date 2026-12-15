// Usage: node scripts/freeplay-test.mjs <BASE_URL> [FAKE_OPENAI_URL] [setup] [runs]
// Free-play Demo Mode: random, non-captured choices at every step → complete journey, zero AI calls.
const B = process.argv[2], F = process.argv[3]; const SETUP = process.argv[4] === "setup"; const jar = {};
const call = async (path, { method = "GET", body } = {}) => { const r = await fetch(B + path, { method, headers: { "content-type": "application/json", cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") }, body: body ? JSON.stringify(body) : undefined }); for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const [k, v] = kv.split("="); jar[k] = v; } return { status: r.status, json: await r.json().catch(() => null) }; };
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? "  ✓" : "  ✗ FAIL", m); };
const rnd = (xs) => xs[Math.floor(Math.random() * xs.length)];
await call("/api/auth/login", { method: "POST", body: {} });
if (SETUP) {
  // local only: publish two finished fake-Live builds as journeys A and B
  await call("/api/auth/live", { method: "POST", body: { code: "owner-local-test" } });
  const done = [];
  for (const p of (await call("/api/projects")).json.projects) { const f = (await call(`/api/projects/${p.id}`)).json.project; if (f?.projectMode === "live" && f.data.concept && f.data.images.concept_sheet && f.data.images.day && Object.keys(f.data.v2?.sketches ?? {}).length >= 4) done.push(f); if (done.length === 2) break; }
  for (const [i, f] of done.entries()) { const slot = "AB"[i]; await call("/api/demo-journeys", { method: "POST", body: { projectId: f.id, slot } }); await call("/api/demo-journeys", { method: "PATCH", body: { slot, publish: true } }); }
  await call("/api/auth/live", { method: "DELETE" });
}
if (F) await fetch(`${F}/__reset`);
const status = (await call("/api/status")).json;
ok(status.aiMode === "demo", `visitor session is Demo (${status.aiMode})`);
const runs = Number(process.argv[5] || 3);
for (let run = 1; run <= runs; run++) {
  const brief = { buildingType: rnd(["Residential condominium", "Luxury resort hotel", "Public library"]), userRequirements: "Test users", components: "Test spaces", location: "", siteDescription: "", functionalLevel: 3, aestheticLevel: 4 };
  let r = await call("/api/projects", { method: "POST", body: { brief, mode: "demo" } });
  let p = r.json?.project;
  console.log(`\nRun ${run}: ${brief.buildingType}`);
  ok(r.status === 201 && p.projectMode === "demo" && !p.data.v2.demoJourney, "Demo build from a brief (free play)");
  const st = async (body) => { const x = await call("/api/studio", { method: "POST", body: { projectId: p.id, revision: p.revision, ...body } }); if (x.json?.project) p = x.json.project; return x; };
  r = await st({ action: "spark" });
  const deck = p.data.v2.spark.inspirations;
  ok(r.status === 200 && deck.length >= 6, `SPARK deck: ${deck.map((i) => i.name).join(", ")}`);
  // random, non-captured mix: 1–3 deck items + sometimes an own idea
  const picks = [...deck].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
  const ings = picks.map((i) => ({ id: i.id, name: i.name, principle: i.principle, icon: i.icon, distance: i.distance, origin: i.origin }));
  if (Math.random() < 0.5) ings.push({ id: "own-x", name: "a garden that climbs", principle: "", icon: "seed", distance: "middle", origin: "human" });
  r = await st({ action: "concepts", ingredients: ings });
  const set = p.data.v2.conceptSets.at(-1);
  ok(r.status === 200 && set?.concepts.length === 3, `concepts for [${ings.map((i) => i.name).join(" + ")}] → ${set?.concepts.map((c) => c.name).join(", ")}`);
  r = await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "set", id: set.id } }); p = r.json.project ?? p;
  ok(set.concepts.every((c) => p.data.v2.sketches?.[c.id]?.status === "ready"), "three sketches (captured)");
  const tools = [[], ["wild"], ["break"], ["borrow"], ["fuse"]][Math.floor(Math.random() * 5)];
  const conceptIds = tools.includes("fuse") ? [set.concepts[0].id, set.concepts[2].id] : [rnd(set.concepts).id];
  r = await st({ action: "develop", conceptIds, powerUps: tools, borrowDomain: tools.includes("borrow") ? "beehives" : "" });
  const dev = p.data.v2.developments.at(-1);
  ok(r.status === 200 && !!dev, `develop (${tools.join("+") || "as it is"}) → ${dev?.name}`);
  r = await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "dev", id: dev.id } }); p = r.json.project ?? p;
  ok(p.data.v2.sketches?.[dev.id]?.status === "ready", "transformed sketch (captured)");
  r = await st({ action: "evaluate" });
  const ev = p.data.v2.evaluations.at(-1);
  ok(r.status === 200 && ev && Object.keys(ev.scores).length === 5, "BUILD review");
  if (ev.refinements.length && Math.random() < 0.7) { r = await st({ action: "refine", refinementId: rnd(ev.refinements).id }); ok(r.status === 200, `refine (${r.status})`); }
  r = await st({ action: "keep" });
  const d2 = p.data.v2.activeDevelopmentId;
  r = await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, developmentId: d2 } }); p = r.json?.project ?? p;
  ok(r.status === 200 && !!p.data.concept, `confirmed “${p.data.concept?.pkg.conceptName}”`);
  for (const kind of ["concept_sheet", "day", "night", "rain"]) { r = await call("/api/images", { method: "POST", body: { projectId: p.id, kind, conceptVersion: p.data.concept.conceptVersion } }); if (r.status !== 200) console.log(`    ${kind}: ${r.status} ${r.json?.code ?? ""} ${r.json?.error ?? ""}`); p = r.json?.project ?? p; }
  const got = ["concept_sheet", "day", "night", "rain"].filter((k) => p.data.images[k]);
  ok(got.length >= 2 && got.includes("concept_sheet"), `gallery images from the captured run: ${got.join(", ")}`);
  ok((p.data.aiUsage ?? []).length === 0 && p.data.v2.aiCalls.every((c) => c.mock), "no AI usage on this build");
}
if (F) { const reqs = await (await fetch(`${F}/__requests`)).json(); ok(reqs.length === 0, `fake OpenAI received ${reqs.length} requests during free play`); }
console.log(`\n${pass} passed, ${fail} failed`);
