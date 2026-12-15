// A visitor clicks through a guided demo journey in a real browser — no paid calls (local fake OpenAI).
// The journey is captured from a local Live run with the hard parts of a real one: an own-idea ingredient,
// "My twist" with the architect's words, and a BUILD refinement.
//   node scripts/fake-openai.mjs
//   BASE_URL=http://localhost:3200 OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 node scripts/journey-ui-test.mjs
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const B = process.env.BASE_URL, F = process.env.FAKE_OPENAI_URL, CODE = process.env.OWNER_CODE;
const SHOTS = process.env.SHOTS || "";
const SLOT = process.env.SLOT || "C";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? "  ✓" : "  ✗ FAIL", m); };
const session = () => {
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
  return { call, cookie: () => cookie };
};
const fake = async (p) => (F ? (await fetch(F + p)).json() : []);
// PROD_JOURNEY="<card title>" walks an existing published journey on BASE_URL instead (no setup, no fake API, no cleanup).
const PROD = process.env.PROD_JOURNEY || "";

let finalName = process.env.PROD_FINAL || "";
const JOURNEY_TITLE = PROD || "TEST JOURNEY — Mixed-Use";
const owner = session();
const get = async (s, id) => (await s.call(`/api/projects/${id}`)).json.project;
if (!PROD) {
// ---- owner: a Live run with an own idea, a twist and a refinement → captured and published as journey SLOT
await owner.call("/api/auth/login", { method: "POST", body: {} });
await owner.call("/api/auth/live", { method: "POST", body: { code: CODE } });
await fake("/__delay?ms=0"); await fake("/__fail?target=none");
const brief = { buildingType: "Mixed-use development", location: "Jurong East", siteDescription: "Within Chinese Garden compounds, near Jurong Lake.", userRequirements: "Young professionals, travellers, office employees", components: "Retail, serviced apartments, hotel, offices", designPriorities: "Distinctive identity, Views, Greenery, Community", functionalLevel: 3, aestheticLevel: 5 };
const step = async (s, id, b) => { const p = await get(s, id); const r = await s.call("/api/studio", { method: "POST", body: { projectId: id, revision: p.revision, ...b } }); if (r.status !== 200) throw new Error(`${b.action}: ${JSON.stringify(r.json)}`); return r.json.project; };
const id = (await owner.call("/api/projects", { method: "POST", body: { brief, mode: "live" } })).json.project.id;
let p = await step(owner, id, { action: "spark" });
const own = { id: "own-heritage", name: "heritage accents on buildings", principle: "", icon: "spark", distance: "middle", origin: "human" };
p = await step(owner, id, { action: "concepts", ingredients: [...p.data.v2.spark.inspirations.slice(0, 2), own] });
const set = p.data.v2.conceptSets.at(-1);
await owner.call("/api/sketch", { method: "POST", body: { projectId: id, target: "set", id: set.id } });
p = await step(owner, id, { action: "develop", conceptIds: [set.concepts[0].id], powerUps: ["wild", "twist"], twist: "add an internal water feature" });
await owner.call("/api/sketch", { method: "POST", body: { projectId: id, target: "dev", id: p.data.v2.activeDevelopmentId } });
p = await step(owner, id, { action: "evaluate" });
const ev = p.data.v2.evaluations.at(-1);
p = await step(owner, id, { action: "refine", refinementId: ev.refinements[0].id });
await owner.call("/api/sketch", { method: "POST", body: { projectId: id, target: "dev", id: p.data.v2.activeDevelopmentId } });
p = await get(owner, id);
p = (await owner.call("/api/concept", { method: "POST", body: { projectId: id, revision: p.revision, developmentId: p.data.v2.activeDevelopmentId } })).json.project;
for (const k of ["concept_sheet", "day", "night", "rain"]) await owner.call("/api/images", { method: "POST", body: { projectId: id, kind: k, conceptVersion: p.data.concept.conceptVersion } });
finalName = p.data.concept.pkg.conceptName;
const cap = await owner.call("/api/demo-journeys", { method: "POST", body: { projectId: id, slot: SLOT } });
await owner.call("/api/demo-journeys", { method: "PATCH", body: { slot: SLOT, publish: true, name: "TEST JOURNEY — Mixed-Use" } });
console.log(`\nSetup: captured "${finalName}" as journey ${SLOT} (${cap.status}), published`);
}

// ---- visitor (no Live AI) in a real browser
const visitor = session();
await visitor.call("/api/auth/login", { method: "POST", body: {} });
await fake("/__reset");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bot-journey-"));
const chrome = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=9371", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
for (let i = 0; i < 40; i++) { await sleep(500); try { await (await fetch("http://127.0.0.1:9371/json/version")).json(); break; } catch {} }
const t = (await (await fetch("http://127.0.0.1:9371/json")).json()).find((x) => x.type === "page");
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
// Page problems seen during the walk: uncaught exceptions, console errors, failed or erroring requests.
const problems = [];
const reqUrl = new Map();
let n = 0; const w8 = new Map(); ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && w8.has(d.id)) { w8.get(d.id)(d); w8.delete(d.id); return; }
  const p = d.params ?? {};
  if (d.method === "Runtime.exceptionThrown") problems.push(`exception: ${p.exceptionDetails?.exception?.description?.split("\n")[0] ?? p.exceptionDetails?.text}`);
  if (d.method === "Runtime.consoleAPICalled" && p.type === "error") problems.push(`console.error: ${(p.args ?? []).map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 200)}`);
  if (d.method === "Network.requestWillBeSent") reqUrl.set(p.requestId, p.request?.url);
  if (d.method === "Network.responseReceived" && p.response?.status >= 400) problems.push(`HTTP ${p.response.status}: ${p.response.url.replace(B, "")}`);
  if (d.method === "Network.loadingFailed" && !p.canceled) problems.push(`request failed (${p.errorText}): ${(reqUrl.get(p.requestId) ?? "").replace(B, "")}`);
};
const cdp = (method, params = {}) => new Promise((res) => { const i = ++n; w8.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev2 = async (e) => (await cdp("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true })).result?.result?.value;
const text = () => ev2("document.body.innerText");
const waitFor = async (pred, ms = 30_000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev2(pred).catch(() => false)) return true; await sleep(400); } return false; };
const waitText = (re, ms) => waitFor(`${re}.test(document.body.innerText)`, ms);
const click = (re) => ev2(`(() => { const b = [...document.querySelectorAll('main button, main a, [role=status] button')].filter((x) => !x.disabled && ${re}.test(x.innerText.trim())); const v = b.find((x) => x.offsetParent !== null) ?? b[0]; if (v) v.click(); return !!v; })()`);
const shot = async (name) => { if (!SHOTS) return; const s = await cdp("Page.captureScreenshot", { format: "jpeg", quality: 70 }); fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, name), Buffer.from(s.result.data, "base64")); };
await cdp("Network.enable"); await cdp("Page.enable");
for (const kv of visitor.cookie().split("; ").filter(Boolean)) { const i = kv.indexOf("="); await cdp("Network.setCookie", { name: kv.slice(0, i), value: kv.slice(i + 1), url: B }); }
const [VW, VH] = (process.env.VIEWPORT || "1440x950").split("x").map(Number);
await cdp("Emulation.setDeviceMetricsOverride", { width: VW, height: VH, deviceScaleFactor: 1, mobile: VW < 768 });
await cdp("Runtime.enable"); await cdp("Network.enable");
const T0 = Date.now(); const lap = (label) => console.log(`    ⏱ ${label}: ${((Date.now() - T0) / 1000).toFixed(1)} s`);

console.log("\n1. My Studio → Demo Mode → the journey card");
await cdp("Page.navigate", { url: B + "/" });
await waitText(/What shall we build today/, 20_000);
await sleep(2500); // the journey list loads with the page
await shot("0-studio.jpg");
ok(await click("/^Start creating/i"), "Start creating");
await sleep(600);
ok(await click("/^Demo Mode/i"), "Demo Mode");
const titleRe = `/${JOURNEY_TITLE.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}/i`;
ok(await waitFor(`${titleRe}.test(document.body.innerText)`, 10_000), `the journey "${JOURNEY_TITLE}" is offered`);
await sleep(1500);
await shot("0b-choose.jpg");
ok(await click(titleRe), "journey card clicked");

console.log("\n2. Project Setup shows the journey's brief");
ok(await waitFor(`location.pathname === "/setup" && location.search.includes("journey=")`, 15_000), "opens Project Setup for this journey");
ok(await waitText(/Demo journey/i, 10_000) && /This is the brief from the original Live AI run/.test(await text()), "banner explains it's the original run's brief");
ok(await waitFor(`[...document.querySelectorAll('input,textarea,select')].filter((x) => x.value).length >= 4`, 10_000), "brief filled in");
ok(await ev2(`(() => { const f = document.querySelector('fieldset'); return !!f && f.disabled; })()`), "fields are read-only");
ok(!/Load a sample brief|Clear all|Switch to Live/.test(await text()), "no sample/clear/mode switch on a journey");
await ev2("scrollTo(0, 0)"); await sleep(400); await shot("1-setup.jpg");
ok(await click("/Let's spark something/i"), "Let's spark something");

console.log("\n3. SPARK: the run's ingredients, including the architect's own idea");
ok(await waitFor(`location.pathname === "/studio"`, 15_000) && await waitText(/Step 1 of 4/i, 20_000), "studio opens on step 1");
lap("studio open (SPARK)");
ok(await click("/^Use these ingredients/i") || /Blend them to see/.test(await text()), "Use these ingredients");
ok(await waitText(/Blend them to see/i, 5000), "all of the run's ingredients are in the Blender (own ideas included)");
{
  const jl = (await visitor.call("/api/demo-journeys")).json;
  const jj = (jl.all ?? jl.journeys).find((x) => new RegExp(JOURNEY_TITLE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(x.name));
  const cards = jj?.path.ingredientCards ?? [];
  const human = cards.filter((c) => c.origin === "human").length;
  const yours = await ev2(`[...document.querySelectorAll('main span')].filter((e) => e.innerText.trim().toLowerCase() === "yours").length`);
  ok(cards.length > 0 && yours === human, `only the architect's own ideas are marked Yours (${yours} of ${cards.length}; run had ${human})`);
}
if (!PROD) ok(await waitText(/heritage accents on buildings/i, 5000) && await waitText(/3 in the mix/i, 5000), "the own idea is in the Blender with the BOT ingredients (3 in the mix)");
await ev2("scrollTo(0, 0)"); await sleep(400); await shot("2-spark.jpg");
ok(await click("/^Blend my ideas/i"), "Blend my ideas");
ok(await waitText(/Explore the possibilities/i, 30_000) && !/isn.t in the demo|Something went wrong/i.test(await text()), "REMIX opens — no 'not in the demo' error");
lap("REMIX concepts shown");

console.log("\n4. REMIX: follow the journey, with the run's own twist");
await waitFor(`!/Sketching each concept/.test(document.body.innerText)`, 30_000);
await waitFor(`(() => { const im = [...document.querySelectorAll('main img')].filter((i) => i.offsetParent !== null); return im.length >= 3 && im.every((i) => i.complete && i.naturalWidth > 0); })()`, 20_000);
await shot("2b-concepts.jpg");
ok(await click("/^Follow the journey/i"), "Follow the journey");
await sleep(500);
if (process.env.PROD_TWIST !== "none") ok(await ev2(`[...document.querySelectorAll('input,textarea')].some((x) => x.value === ${JSON.stringify(process.env.PROD_TWIST || "add an internal water feature")})`), "the twist is filled in with the architect's words");
ok(await waitText(/Step 2 of 4/i, 5000) && await click("/^Remix my design/i"), "Remix my design");
ok(await waitText(/Continue to Build|Step 3 of 4/i, 40_000), "the transformation reveal");
lap("transformation reveal shown");
{
  const t0 = Date.now();
  const allIn = await waitFor(`(() => { const im = [...document.querySelectorAll('main img')].filter((i) => i.offsetParent !== null); return im.length >= 2 && im.every((i) => i.complete && i.naturalWidth > 0); })()`, 20_000);
  if (!allIn) console.log("    imgs:", JSON.stringify(await ev2(`[...document.querySelectorAll('main img')].map((i) => ({ src: i.currentSrc.split('/').pop(), done: i.complete, w: i.naturalWidth, top: i.getBoundingClientRect().top | 0 }))`)));
  ok(allIn, `REMIX before/after sketches load (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
await ev2("scrollTo(0, 0)"); await sleep(400); await shot("3-remix.jpg");

console.log("\n5. BUILD: review, the run's refinement, then bring it to life");
await waitFor(`!/Drawing the new version/.test(document.body.innerText)`, 30_000);
ok(await click("/^Continue to Build/i"), "Continue to Build");
const hasRef = process.env.PROD_REFINE !== "none";
if (hasRef) {
ok(await waitText(/Apply this refinement/i, 30_000), "step 4 asks to apply the run's refinement");
await ev2("scrollTo(0, 0)"); await sleep(400); await shot("4-build.jpg");
ok(await ev2(`![...document.querySelectorAll('main button')].some((b) => /^\\s*Bring it to life/i.test(b.innerText))`), "before the refinement, no 'Bring it to life' (the demo images belong to the refined version)");
ok(await ev2(`[...document.querySelectorAll('main button')].some((b) => /^Apply (?!this refinement|refinement)/i.test(b.innerText.trim()))`), "the approve card offers to apply the run's refinement instead");
ok(await click("/^Apply this refinement/i"), "Apply this refinement");
}
ok(await waitText(new RegExp(finalName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), 30_000) && await waitText(/Bring it to life/i, 30_000), `the refined version "${finalName}" is ready to bring to life`);
if (hasRef) {
  const tR = Date.now();
  const drawn = await waitFor(`!/BOT is sketching/i.test(document.querySelector('main')?.innerText ?? "") && [...document.querySelectorAll('main section img')].some((i) => i.offsetParent !== null && i.complete && i.naturalWidth > 0)`, 30_000);
  ok(drawn, `the refined version's sketch appears (${((Date.now() - tR) / 1000).toFixed(1)} s after it's ready)`);
}
await waitFor(`!/Drawing the new version/.test(document.body.innerText)`, 30_000);
await ev2("scrollTo(0, 0)"); await sleep(400); await shot("4b-before-bring.jpg");
ok(await click("/^Bring it to life/i"), "Bring it to life");
const tBring = Date.now();
await sleep(4000);
await shot("4c-after-bring.jpg");
const opened = await waitFor(`location.pathname === "/concept" && !/Bringing your idea to life|Preparing your architectural showcase/.test(document.body.innerText)`, 40_000);
if (!opened) {
  const pid = await ev2(`new URLSearchParams(location.search).get("id")`);
  const pp = (await visitor.call(`/api/projects/${pid}`)).json?.project;
  console.log("    url:", await ev2("location.pathname + location.search"));
  console.log("    project:", JSON.stringify({ concept: pp?.data.concept?.pkg.conceptName, version: pp?.data.concept?.conceptVersion, images: Object.keys(pp?.data.images ?? {}), pending: pp?.data.pendingImages, journey: pp?.data.v2?.demoJourney }));
  const im = await visitor.call("/api/images", { method: "POST", body: { projectId: pid, kind: "concept_sheet", conceptVersion: pp?.data.concept?.conceptVersion } });
  console.log("    direct image request:", im.status, im.json?.error ?? "ok", im.json?.code ?? "");
}
ok(opened, "gallery opens (within 40 s)");
console.log(`    ⏱ Bring it to life → gallery: ${((Date.now() - tBring) / 1000).toFixed(1)} s`);
// Day / night / rain arrive in the background after the gallery opens.
const gid = await ev2(`new URLSearchParams(location.search).get("id")`);
let g = await get(visitor, gid);
for (let i = 0; i < 30 && !["concept_sheet", "day", "night", "rain"].every((k) => g?.data.images[k]); i++) { await sleep(2000); g = await get(visitor, gid); }
await sleep(2500);
const imgs = await ev2(`[...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth > 0).length`);
ok(["concept_sheet", "day", "night", "rain"].every((k) => g.data.images[k]) && imgs >= 4, `concept sheet + day/night/rain all there (${imgs} images loaded)`);
ok(g.data.concept.pkg.conceptName === finalName, `the gallery shows the run's final design (${finalName})`);
ok(/aren.t saved to Your Projects/.test(await text()), "Demo gallery: not saved to Your Projects");
await ev2("scrollTo(0, 0)"); await sleep(400); await shot("5-gallery.jpg");
console.log(`    ⏱ all four images in: ${((Date.now() - tBring) / 1000).toFixed(1)} s after Bring it to life`);
// Click each view tile: the main panel must switch to that image and show it.
for (const view of ["Day", "Night", "Rain", "Concept sheet"]) {
  const clicked = await ev2(`(() => { const b = [...document.querySelectorAll('[role=tab]')].find((x) => x.offsetParent !== null && x.innerText.trim().toLowerCase().startsWith(${JSON.stringify(view.toLowerCase())})); if (b) b.click(); return !!b; })()`);
  const panelImg = `[...document.querySelectorAll('[role=tabpanel]')].find((p) => p.offsetParent !== null)?.querySelector('img')`;
  const shown = clicked && (await waitFor(`(() => { const p = ${panelImg}; return !!p && p.complete && p.naturalWidth > 0 && /${view === "Concept sheet" ? "concept_sheet" : view.toLowerCase()}-/.test(p.currentSrc); })()`, 20_000));
  if (!shown) console.log("    tile debug:", JSON.stringify(await ev2(`(() => { const p = ${panelImg}; return { clicked: ${clicked}, tabs: [...document.querySelectorAll('[role=tab]')].filter((x) => x.offsetParent !== null).map((x) => x.innerText.split("\\n")[0] + (x.getAttribute("aria-selected") === "true" ? "*" : "")), src: p?.currentSrc?.split("/").pop(), done: p?.complete, w: p?.naturalWidth }; })()`)));
  ok(shown, `gallery: ${view} tile opens its image`);
  if (view === "Night") { await ev2("scrollTo(0, 0)"); await sleep(300); await shot("5b-gallery-night.jpg"); }
}
{
  // Clicking the main image opens a full-screen viewer in the same tab, which closes back to the gallery.
  const opened = await ev2(`(() => { const p = [...document.querySelectorAll('[role=tabpanel]')].find((x) => x.offsetParent !== null); const b = p?.querySelector('button[aria-label$="view full size"]'); if (b) b.click(); return !!b; })()`);
  const shown = opened && (await waitFor(`(() => { const d = document.querySelector('[role=dialog][aria-modal=true]'); const i = d?.querySelector('img'); return !!i && i.complete && i.naturalWidth > 0; })()`, 15_000));
  await shot("5c-gallery-fullsize.jpg");
  await ev2(`[...document.querySelectorAll('[role=dialog] button')].find((b) => /Close/.test(b.innerText))?.click()`);
  await sleep(400);
  const closed = await ev2(`!document.querySelector('[role=dialog][aria-modal=true]') && location.pathname === "/concept"`);
  ok(shown && closed, "gallery image opens full size in the page and Close returns to the gallery");
}
ok(problems.length === 0, `no page errors, console errors or failed requests${problems.length ? ":\n      " + [...new Set(problems)].slice(0, 12).join("\n      ") : ""}`);
ok((g.data.aiUsage ?? []).length === 0 && (await fake("/__requests")).length === 0, "the whole visitor journey made ZERO AI calls");
if (PROD) await visitor.call(`/api/projects/${gid}`, { method: "DELETE" });

if (!PROD) await owner.call(`/api/demo-journeys?slot=${SLOT}`, { method: "DELETE" });
console.log(`\n${pass} passed, ${fail} failed`);
ws.close(); chrome.kill();
process.exit(fail ? 1 : 0);
