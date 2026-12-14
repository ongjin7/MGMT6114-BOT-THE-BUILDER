// Live AI brief audit: runs two deliberately different briefs through the SAME Live pipeline
// against the local fake OpenAI in mirror mode (FAKE_MIRROR=1), then checks what the app
// actually sent to the model at every step, and that nothing from one project (or the
// Demo library) leaks into the other. No real API is called.
//
//   FAKE_MIRROR=1 node scripts/fake-openai.mjs
//   BASE_URL=http://localhost:3200 OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 node scripts/brief-audit.mjs [report.json]
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://localhost:3200";
const OWNER = process.env.OWNER_CODE || "";
const FAKE = process.env.FAKE_OPENAI_URL || "http://127.0.0.1:4010";
const OUT = process.argv[2];
let cookies = {};
let passed = 0;
const ok = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  passed++;
  console.log(`  ✓ ${msg}`);
};
async function call(path, { method = "GET", body, form } = {}) {
  const headers = { cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ") };
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(BASE + path, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined), redirect: "manual" });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [kv] = c.split(";");
    const i = kv.indexOf("=");
    if (kv.slice(i + 1)) cookies[kv.slice(0, i)] = kv.slice(i + 1);
  }
  const type = res.headers.get("content-type") || "";
  return { status: res.status, json: type.includes("json") ? await res.json() : null };
}
const fake = async (p) => (await fetch(FAKE + p)).json();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

const A = {
  buildingType: "Luxury residential condominium",
  location: "Singapore",
  userRequirements: "Families, professionals and international residents",
  components: "Residential units, shared gardens, social spaces and retail",
  designPriorities: "Distinctive identity, Community, Greenery",
  functionalLevel: 5,
  aestheticLevel: 5,
};
const B = {
  buildingType: "Educational institution",
  location: "Singapore",
  userRequirements: "Primary and secondary school students, teachers and visitors",
  components: "Classrooms, laboratories, libraries, collaborative learning spaces, sports facilities and outdoor learning areas",
  designPriorities: "Sustainability, Wellbeing, Natural ventilation, Community",
  functionalLevel: 3,
  aestheticLevel: 4,
  mandatoryConstraints: "Universal accessibility to every learning space",
  designQuestion: "How can a school breathe naturally in the tropics?",
};
// Words that would only appear in B's requests if Italian-condo or Demo content leaked in.
const LEAK = /italian|condominium|luxury|238859|opera house|vineyard|rain tree|clubhouse|living opera|travertine/i;

async function run(label, brief, refs) {
  console.log(`\n${label}: ${brief.buildingType} (Function ${brief.functionalLevel}, Aesthetic ${brief.aestheticLevel})`);
  await fake("/__reset");
  let r = await call("/api/projects", { method: "POST", body: { brief } });
  let p = r.json.project;
  ok(r.status === 201 && p.projectMode === "live", "Live build created from this brief");
  for (const [i, t] of refs.entries()) {
    const fd = new FormData();
    fd.set("kind", `ref_${i + 1}`);
    fd.set("refType", t);
    fd.set("file", new Blob([PNG], { type: "image/png" }), `${t}.png`);
    p = (await call(`/api/projects/${p.id}/uploads`, { method: "POST", form: fd })).json.project;
  }
  const studio = async (b) => {
    const res = await call("/api/studio", { method: "POST", body: { projectId: p.id, revision: p.revision, ...b } });
    if (res.status !== 200) throw new Error(`${b.action} → ${res.status} ${JSON.stringify(res.json)}`);
    p = res.json.project;
    return res;
  };
  await studio({ action: "spark" });
  const sp = p.data.v2.spark;
  // Two shown inspirations + one contextual Surprise Me wildcard (sent as BOT's, as the client does).
  const ingredients = [sp.inspirations[0], sp.inspirations[2], { ...sp.wildcards[0], id: "wild-x" }];
  await studio({ action: "concepts", ingredients });
  const set = p.data.v2.conceptSets.at(-1);
  await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "set", id: set.id } });
  p = (await call(`/api/projects/${p.id}`)).json.project;
  await studio({ action: "develop", conceptIds: [set.concepts[0].id, set.concepts[2].id], powerUps: ["fuse", "break"], twist: `${label} twist: open the ground floor to the street` });
  const d1 = p.data.v2.developments.at(-1);
  await call("/api/sketch", { method: "POST", body: { projectId: p.id, target: "dev", id: d1.id } });
  p = (await call(`/api/projects/${p.id}`)).json.project;
  await studio({ action: "develop", conceptIds: [], baseDevelopmentId: d1.id, powerUps: ["wild"] });
  const d2 = p.data.v2.developments.at(-1);
  await studio({ action: "evaluate" });
  const ev = p.data.v2.evaluations.at(-1);
  await studio({ action: "refine", refinementId: ev.refinements[0].id });
  const d3 = p.data.v2.developments.at(-1);
  r = await call("/api/concept", { method: "POST", body: { projectId: p.id, revision: p.revision, developmentId: d3.id } });
  p = r.json.project;
  await call("/api/images", { method: "POST", body: { projectId: p.id, kind: "concept_sheet", conceptVersion: p.data.concept.conceptVersion } });
  p = (await call(`/api/projects/${p.id}`)).json.project;
  const log = await fake("/__requests");
  return { p, log, sp, set, d1, d2, d3, ev, ingredients };
}

function checkRun(label, brief, x, refs) {
  const text = x.log.filter((e) => e.path === "/v1/responses");
  const byKind = Object.fromEntries(text.map((e) => [e.schema, e]));
  const st = (k) => JSON.parse(byKind[k].state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, ""));
  const imgs = x.log.filter((e) => e.path.startsWith("/v1/images"));
  ok(JSON.stringify(text.map((e) => e.schema)) === JSON.stringify(["spark", "concepts", "develop", "develop", "evaluate", "refine"]), `text calls: ${text.map((e) => e.schema).join(", ")}`);

  // 1–2. The brief reaches every call, with the right values.
  for (const e of text) {
    const s = JSON.parse(e.state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, "")).brief;
    const c = s.confirmed_requirements;
    if (!(c.building_type === brief.buildingType && c.designing_for === brief.userRequirements && c.key_spaces_and_requirements === brief.components)) throw new Error(`FAIL: ${e.schema} missing required brief fields`);
    if (!(s.creative_preferences.function.score === brief.functionalLevel && s.creative_preferences.aesthetic_ambition.score === brief.aestheticLevel)) throw new Error(`FAIL: ${e.schema} slider values wrong`);
    if (s.creative_preferences.design_priorities !== brief.designPriorities) throw new Error(`FAIL: ${e.schema} priorities wrong`);
    if (c.known_parameters.location !== brief.location) throw new Error(`FAIL: ${e.schema} location missing`);
  }
  ok(true, "every text call carries this brief's building type, users, key spaces, priorities, location and both slider scores");
  const b0 = st("spark").brief;
  ok(["site_area_m2", "gross_floor_area_m2", "number_of_storeys", "height_limit"].every((k) => b0.unknown_parameters.includes(k)) && Object.keys(b0.confirmed_requirements.known_parameters).join() === "location", "fields left blank are sent as unknown, not invented");
  ok(brief.designQuestion ? (b0.creative_preferences.central_design_question || "").startsWith(brief.designQuestion) : !b0.creative_preferences.central_design_question, brief.designQuestion ? "the central design question reaches the model" : "no design question sent when none was given");
  ok(b0.confirmed_requirements.non_negotiable_requirements.startsWith(brief.mandatoryConstraints ?? "none stated"), "non-negotiable requirements passed (or 'none stated')");
  ok(b0.site_context === "not provided" && b0.creative_preferences.architectural_preferences.startsWith("none"), "missing site context / preferences marked as open, not filled with example text");
  ok(text[0].imageCount === refs.length && text.slice(1).every((e) => e.imageCount === 0), `SPARK receives ${refs.length} uploaded reference image(s) as real image input`);
  ok(/far/.test(text[0].task) && /near/.test(text[0].task) && /middle/.test(text[0].task) && /clich/.test(text[0].task), "SPARK is asked for near/middle/far sources and warned off stock examples");

  // 3. Inspirations come from this brief.
  const names = [...x.sp.inspirations, ...x.sp.alternates, ...x.sp.wildcards].map((i) => i.name);
  ok(names.length === 24 && new Set(names).size === 24, "SPARK pool: 6 shown + 12 Shuffle + 6 Surprise Me, all distinct");
  ok(new Set(x.sp.inspirations.map((i) => i.distance)).size === 3, "shown inspirations span near, middle and far");
  ok(x.set.ingredients.find((i) => i.id === "wild-x")?.origin === "ai", "a contextual Surprise Me card stays credited to BOT, not to the architect");

  // 4–5. Concepts use the Blender + brief.
  const cst = st("concepts");
  ok(JSON.stringify(cst.blender.map((i) => i.name)) === JSON.stringify(x.ingredients.map((i) => i.name)), "REMIX receives exactly the ingredients in the Blender");
  ok(/rule 14|Function and Aesthetic Ambition/.test(cst.preference_check) && /14\. Function and Aesthetic Ambition/.test(byKind.concepts.instructions), "REMIX is told to answer this brief's Function / Aesthetic levels");
  ok(new Set(x.set.concepts.map((c) => c.logic)).size === 3, "three concepts with different logics");

  // 6. Sketches get the concept + brief.
  // One full-size sketch per concept (no cropped three-panel sheet): each prompt carries its own concept.
  const singles = x.set.concepts.map((c) => imgs.find((e) => (e.prompt || "").includes(c.visual.centralIdea)));
  const sheet = { prompt: singles.map((e) => e?.prompt ?? "").join("\n") };
  ok(singles.every((e) => e && e.prompt.includes(brief.buildingType) && e.prompt.includes(brief.userRequirements) && /SERIES/.test(e.prompt)), "three sketch prompts, each = its concept's visual brief + this brief's type and users (same series style)");
  ok(x.set.concepts.every((c, i) => c.tags.every((t) => singles[i].prompt.includes(t))), "…and each names the inspirations its concept translates");
  ok(refs.length ? /read from the architect's site references/.test(sheet.prompt) && sheet.prompt.includes(`site reference for ${brief.buildingType}`) : !/read from the architect's site references/.test(sheet.prompt), refs.length ? "…and the site reading from the uploaded map (footprint, roads, neighbours)" : "…and no site reading when no map was uploaded");
  ok(/17\. Existing buildings/.test(byKind.spark.instructions) && /18\. Site references are the primary evidence/.test(byKind.spark.instructions), "every call carries the existing-building (reuse / rebuild / hybrid) and site-evidence rules");
  const edit = imgs.find((e) => e.path.endsWith("edits") && (e.prompt || "").includes(x.d1.visual.centralIdea));
  ok(!!edit && edit.imageParts >= 1 && edit.prompt.includes(x.d1.transformation.visibleDifferences[0]), "transformation sketch edits the selected concepts' sketches and asks for this remix's visible change");

  // 7. Power-ups act on the actual selection and history.
  const dev1 = JSON.parse(text[2].state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, ""));
  ok(JSON.stringify(dev1.selected_concepts.map((c) => c.name)) === JSON.stringify([x.set.concepts[0].name, x.set.concepts[2].name]) && /FUSE IT/.test(text[2].task) && /BREAK IT/.test(text[2].task) && /MY TWIST/.test(text[2].task), "remix 1 receives the two selected concepts and Fuse + Break + Twist");
  ok(dev1.architect_inputs.twist === `${label} twist: open the ground floor to the street`, "the architect's twist is passed verbatim");
  const dev2 = JSON.parse(text[3].state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, ""));
  ok(dev2.current_concept?.name === x.d1.name && dev2.design_history.length === 1 && dev2.design_history[0].moves.includes("fuse") && /GO WILD/.test(text[3].task), "remix 2 works on the current version and sees its history (Go wild on top of Fuse + Break)");

  // 8. BUILD reviews the current version.
  ok(st("evaluate").concept.name === x.d2.name && x.ev.challenge.includes(x.d2.name), "BUILD reviews the current version (its name, scale-up and features)");
  ok(st("refine").concept.name === x.d2.name && x.d3.refinedFrom.developmentId === x.d2.id, "refinement applies to that same version");

  // 9. Final package and image stay on this design.
  const sheetFinal = imgs.find((e) => (e.prompt || "").includes(`${x.d2.name}: ${brief.buildingType} spec`) || (e.prompt || "").includes(x.d3.name));
  ok(x.p.data.concept.pkg.conceptName === x.d3.name && !!sheetFinal, "confirmed concept and final concept-sheet prompt describe the approved version");
  return { names, concepts: x.set.concepts.map((c) => `${c.name} (${c.logic})`), final: x.d3.name };
}

console.log(`Live AI brief audit against ${BASE} (fake OpenAI in mirror mode)`);
const gate = (await call("/api/status")).json ?? {};
await call("/api/auth/login", { method: "POST", body: gate.codeRequired ? { code: process.env.ACCESS_CODE } : {} });
ok((await call("/api/auth/live", { method: "POST", body: { code: OWNER } })).status === 200, "owner unlocked Live AI");
const ra = await run("Test A", A, []);
const resA = checkRun("Test A", A, ra, []);
const rb = await run("Test B", B, ["site_plan", "aerial"]);
const resB = checkRun("Test B", B, rb, ["site_plan", "aerial"]);

console.log("\nComparing A and B");
ok(resA.names.every((n) => !resB.names.includes(n)), "no inspiration is shared between the two projects");
ok(resA.concepts.every((n) => !resB.concepts.includes(n)), "no concept is shared between the two projects");
const bText = rb.log.map((e) => [e.state, e.task, e.prompt].join(" ")).join(" ");
// recent_ingredients is a deliberate "don't repeat" list from the owner's other LIVE projects; check it separately.
const withoutRecent = (t) => (t || "").replace(/"recent_ingredients":\[[^\]]*\]/, "");
const recentB = JSON.parse(rb.log[0].state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, "")).recent_ingredients;
ok(!recentB.some((n) => /opera house|vineyard|beehive|mechanical watch|octopus|italian hill town/i.test(n)), `the "avoid repeating" list holds only names from earlier Live projects (${recentB.length} names), never the Demo library`);
const bStateOnly = rb.log.map((e) => [withoutRecent(e.state), e.prompt].join(" ")).join(" ");
ok(!LEAK.test(bStateOnly), "no Italian-condo or Demo-library content in any of the school project's model inputs or image prompts");
ok(!LEAK.test(JSON.stringify(rb.p.data)), "no Italian-condo or Demo-library content stored in the school project");
ok(/Educational institution/.test(bText) && !/Educational institution/.test(ra.log.map((e) => e.state).join(" ")), "each project's requests carry only its own building type");
const fA = JSON.parse(ra.log[0].state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, "")).brief.creative_preferences;
const fB = JSON.parse(rb.log[0].state.replace(/^<studio_state>\n?/, "").replace(/\n?<\/studio_state>$/, "")).brief.creative_preferences;
ok(fA.function.level === "Space-optimised" && fA.aesthetic_ambition.level === "Experimental" && fB.function.level === "Balanced" && fB.aesthetic_ambition.level === "Bold", "A is sent as Space-optimised / Experimental, B as Balanced / Bold, each with its full meaning");

if (OUT) fs.writeFileSync(OUT, JSON.stringify({ A: resA, B: resB }, null, 2));
console.log(`\nAll ${passed} audit checks passed.`);
