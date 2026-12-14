// Owner showcase regeneration (concept sheet + views) with a correction note, then sync into a journey.
// Fake OpenAI only.  BASE_URL=http://localhost:3200 OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 node scripts/regen-test.mjs
const B = process.env.BASE_URL, F = process.env.FAKE_OPENAI_URL, CODE = process.env.OWNER_CODE;
let cookie = "";
const call = async (p, { method = "GET", body } = {}) => {
  const r = await fetch(B + p, { method, headers: { "content-type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.getSetCookie?.() ?? [];
  if (sc.length) cookie = [...new Map([...cookie.split("; ").filter(Boolean), ...sc.map((c) => c.split(";")[0])].map((kv) => [kv.split("=")[0], kv])).values()].join("; ");
  return { status: r.status, json: await r.json().catch(() => null) };
};
const fake = async (p) => (await fetch(F + p)).json();
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? "  ✓" : "  ✗ FAIL", m); };
await call("/api/auth/login", { method: "POST", body: {} });
await call("/api/auth/live", { method: "POST", body: { code: CODE } });
await fake("/__delay?ms=0"); await fake("/__fail?target=none");
const get = async (id) => (await call(`/api/projects/${id}`)).json.project;
const step = async (id, b) => { const p = await get(id); return (await call("/api/studio", { method: "POST", body: { projectId: id, revision: p.revision, ...b } })).json.project; };
const id = (await call("/api/projects", { method: "POST", body: { brief: { buildingType: "Mixed-use development", userRequirements: "Everyone", components: "Retail, offices" }, mode: "live" } })).json.project.id;
let p = await step(id, { action: "spark" });
p = await step(id, { action: "concepts", ingredients: p.data.v2.spark.inspirations.slice(0, 2) });
p = await step(id, { action: "develop", conceptIds: [p.data.v2.conceptSets.at(-1).concepts[0].id], powerUps: [] });
p = await step(id, { action: "evaluate" });
p = (await call("/api/concept", { method: "POST", body: { projectId: id, revision: p.revision, developmentId: p.data.v2.activeDevelopmentId } })).json.project;
const v = p.data.concept.conceptVersion;
for (const k of ["concept_sheet", "day", "night", "rain"]) await call("/api/images", { method: "POST", body: { projectId: id, kind: k, conceptVersion: v } });
await call("/api/demo-journeys", { method: "POST", body: { projectId: id, slot: "C" } });
p = await get(id);
const before = Object.fromEntries(["concept_sheet", "day", "night", "rain"].map((k) => [k, p.data.images[k].key.split("/").pop()]));

{ const sv = await call(`/api/projects/${id}`, { method: "PATCH", body: { action: "save", revision: p.revision, name: "Regen test" } }); ok(sv.status === 200 && !sv.json.project.unsavedChanges, "saved before regenerating"); }
console.log("\nRegenerate concept sheet, then day, night, rain — high quality, with a correction");
await fake("/__reset");
const FIX = "No vehicles inside the building or on upper floors.";
for (const k of ["concept_sheet", "day", "night", "rain"]) {
  const r = await call("/api/images", { method: "POST", body: { projectId: id, kind: k, conceptVersion: v, regenerate: true, size: "2160x1440", quality: "high", replaces: before[k], fix: FIX } });
  ok(r.status === 200 && r.json.project.data.images[k].key.split("/").pop() !== before[k], `${k}: regenerated`);
}
{ const sp = await get(id); ok(sp.status === "saved" && !sp.unsavedChanges, "still saved, no 'Update saved build' (new pictures of the same design aren't an edit)"); }
const log = (await fake("/__requests")).filter((e) => e.path.startsWith("/v1/images"));
ok(log.length === 4 && log.every((e) => (e.prompt ?? "").includes(FIX)), "4 image calls, each carrying the correction");
p = await get(id);
ok(["concept_sheet", "day", "night", "rain"].every((k) => (p.data.imageHistory ?? []).some((h) => h.kind === k && h.asset.key.endsWith(before[k]))), "every previous image kept as a backup");
const again = await call("/api/images", { method: "POST", body: { projectId: id, kind: "concept_sheet", conceptVersion: v, regenerate: true, size: "2160x1440", quality: "high", replaces: before.concept_sheet, fix: FIX } });
ok(again.json?.cached === true && (await fake("/__requests")).filter((e) => e.path.startsWith("/v1/images")).length === 4, "repeating a request for an already-replaced file generates nothing");

console.log("\nSync into the journey");
const s = await call("/api/demo-journeys", { method: "PATCH", body: { slot: "C", syncImagesFrom: id } });
ok(s.status === 200 && ["concept_sheet", "day", "night", "rain"].every((k) => s.json.copied?.includes(k) || s.json.result?.copied?.includes(k) || JSON.stringify(s.json).includes(k)), `journey C takes all four new images (${JSON.stringify(s.json.copied ?? s.json.result?.copied ?? "")})`);
await call("/api/demo-journeys?slot=C", { method: "DELETE" });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
