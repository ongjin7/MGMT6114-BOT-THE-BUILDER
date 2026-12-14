// Loading screens in a real browser, with faults injected — no paid calls (local fake OpenAI).
//   FAKE_MIRROR unset:  node scripts/fake-openai.mjs
//   BASE_URL=http://localhost:3200 OWNER_CODE=... FAKE_OPENAI_URL=http://127.0.0.1:4010 CHROME=... SHOTS=dir node scripts/loading-ui-test.mjs
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const B = process.env.BASE_URL, F = process.env.FAKE_OPENAI_URL, CODE = process.env.OWNER_CODE;
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const SHOTS = process.env.SHOTS || "";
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
const imgCalls = async () => (await fake("/__requests")).filter((e) => e.path.startsWith("/v1/images")).length;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? "  ✓" : "  ✗ FAIL", m); };

// ---- browser
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bot-load-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9351", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
for (let i = 0; i < 40; i++) { await sleep(500); try { await (await fetch("http://127.0.0.1:9351/json/version")).json(); break; } catch {} }
const t = (await (await fetch("http://127.0.0.1:9351/json")).json()).find((x) => x.type === "page");
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0; const waiting = new Map(); let failStudio = 0;
const cdp = (method, params = {}) => new Promise((res) => { const i = ++n; waiting.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); }
  // Lost reply: the server completes the request, the browser never sees the answer.
  if (d.method === "Fetch.requestPaused") {
    if (failStudio > 0 && d.params.request.method === "POST") { failStudio--; cdp("Fetch.failRequest", { requestId: d.params.requestId, errorReason: "ConnectionReset" }); }
    else cdp("Fetch.continueRequest", { requestId: d.params.requestId });
  }
};
const evaluate = async (expr) => (await cdp("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const text = () => evaluate("document.body.innerText");
const waitText = async (re, ms = 30_000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await text().catch(() => ""); if (re.test(s ?? "")) return true; await sleep(400); } return false; };
const waitNoText = async (re, ms = 30_000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await text().catch(() => ""); if (!re.test(s ?? "")) return true; await sleep(400); } return false; };
const go = async (url) => { await cdp("Page.navigate", { url: B + url }); await sleep(1500); };
const shot = async (name) => {
  if (!SHOTS) return;
  const s = await cdp("Page.captureScreenshot", { format: "jpeg", quality: 75 });
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(path.join(SHOTS, name), Buffer.from(s.result.data, "base64"));
};
const click = (re) => evaluate(`(() => { const b = [...document.querySelectorAll('button,a')].find((x) => ${re}.test(x.innerText)); if (b) b.click(); return !!b; })()`);
await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Network.enable");
await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 950, deviceScaleFactor: 1, mobile: false });

// ---- session
await call("/api/auth/login", { method: "POST", body: {} });
await call("/api/auth/live", { method: "POST", body: { code: CODE } });
for (const kv of cookie.split("; ").filter(Boolean)) { const i = kv.indexOf("="); await cdp("Network.setCookie", { name: kv.slice(0, i), value: kv.slice(i + 1), url: B }); }
await fake("/__fail?target=none"); await fake("/__delay?ms=0"); await fake("/__reset");
const brief = { buildingType: "Residential condominium", userRequirements: "Families", components: "Homes, gardens", functionalLevel: 3, aestheticLevel: 3 };
const newProject = async (mode = "live") => (await call("/api/projects", { method: "POST", body: { brief, mode } })).json.project;
const get = async (id) => (await call(`/api/projects/${id}`)).json.project;
const step = async (id, b) => { const p = await get(id); return call("/api/studio", { method: "POST", body: { projectId: id, revision: p.revision, ...b } }); };
const approve = async (id) => {
  let p = (await step(id, { action: "spark" })).json.project;
  p = (await step(id, { action: "concepts", ingredients: p.data.v2.spark.inspirations.slice(0, 2) })).json.project;
  const set = p.data.v2.conceptSets.at(-1);
  p = (await step(id, { action: "develop", conceptIds: [set.concepts[0].id], powerUps: [] })).json.project;
  p = (await step(id, { action: "evaluate" })).json.project;
  return (await call("/api/concept", { method: "POST", body: { projectId: id, revision: p.revision, developmentId: p.data.v2.activeDevelopmentId } })).json.project;
};

console.log("\n1. Normal + slow text generation (SPARK)");
const P1 = await newProject();
await fake("/__delay?ms=7000");
await go(`/studio?id=${P1.id}`);
ok(await waitText(/Finding unexpected inspiration\./, 6000), "SPARK stage: 'Finding unexpected inspiration.'");
ok(await evaluate(`[...document.querySelectorAll('svg text')].some((t) => t.textContent === "Let's explore!")`), "…with the 'Let's explore!' sketch note");
ok(/Exploring your architectural brief|Discovering unexpected connections|Preparing your creative ingredients/.test(await text()), "…and a status line describing the one running request");
await shot("spark-stage-desktop.jpg");
ok(await waitText(/THE INGREDIENTS/i, 30_000), "slow reply (7 s) still completes; ingredients appear by themselves");
await fake("/__delay?ms=0");

console.log("\n2. Lost reply — the server finished, the browser never heard (REMIX blend)");
await cdp("Fetch.enable", { patterns: [{ urlPattern: "*/api/studio*", requestStage: "Response" }] });
failStudio = 1;
await fake("/__reset");
await evaluate(`(() => { const b = [...document.querySelectorAll('button[aria-label*="Click to add"]')]; b[0].click(); setTimeout(() => b[1].click(), 300); })()`);
await sleep(1500);
ok(await click("/Blend my ideas/i"), "blend clicked");
const blended = await waitText(/Explore the possibilities/i, 30_000);
ok(blended && !/Network error|Something went wrong/i.test(await text()), "the saved result is used — no error, REMIX opens");
ok((await fake("/__requests")).filter((e) => e.schema === "concepts").length === 1, "…and the paid concepts call ran exactly once (no retry)");
await cdp("Fetch.disable");
await waitNoText(/Sketching each concept/, 40_000);

console.log("\n3. Refresh during a running request + offline");
await fake("/__delay?ms=12000");
await fake("/__reset");
let p = await get(P1.id);
const set = p.data.v2.conceptSets.at(-1);
const dev = call("/api/studio", { method: "POST", body: { projectId: P1.id, revision: p.revision, action: "develop", conceptIds: [set.concepts[0].id], powerUps: ["wild"] } });
await sleep(800);
await go(`/studio?id=${P1.id}`);
ok(await waitText(/Finishing your last step|BOT is still working on the server/, 8000), "after refresh: 'Finishing your last step' (the server is still working)");
ok(!/Network error|Something went wrong/i.test(await text()), "…no error and no clickable controls for the busy step");
await cdp("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
ok(await waitText(/You.re offline/, 4000), "offline: the stage says so instead of looking frozen");
await shot("offline-desktop.jpg");
await cdp("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await dev;
ok(await waitNoText(/Finishing your last step|BOT is still working on the server/, 30_000), "back online: the page catches up by itself when the server finishes");
ok((await fake("/__requests")).filter((e) => e.schema === "develop").length === 1, "…exactly one paid develop call");

console.log("\n4. Refresh while the server is drawing a sketch");
ok(await waitText(/Drawing the new version|Sketching your transformed design/, 8000), "the page starts drawing the new version");
await sleep(1500);
await go(`/studio?id=${P1.id}`);
ok(await waitText(/Drawing the new version|Sketching your transformed design/, 6000), "after refresh: still shown as drawing (server-side work)");
ok(await waitNoText(/Drawing the new version|Sketching your transformed design/, 45_000), "…and it clears by itself when the sketch is saved (polling, no reload)");
p = await get(P1.id);
ok(!!p.data.v2.sketches?.[p.data.v2.activeDevelopmentId]?.asset && (await imgCalls()) === 1, "one sketch saved, one paid image — the refresh did not redraw it");
await fake("/__delay?ms=0");

console.log("\n5. Concept sheet already drawing when the gallery opens (refresh/reopen during BUILD)");
const P2 = await newProject();
const a2 = await approve(P2.id);
await fake("/__delay?ms=12000");
await fake("/__reset");
const sheet = call("/api/images", { method: "POST", body: { projectId: P2.id, kind: "concept_sheet", conceptVersion: a2.data.concept.conceptVersion } });
await sleep(800);
await go(`/concept?id=${P2.id}&reveal=1`);
ok(await waitText(/Bringing your idea to life\./, 6000), "BUILD stage: 'Bringing your idea to life.'");
ok(await evaluate(`[...document.querySelectorAll('svg text')].some((t) => t.textContent === "Let's build!")`), "…with the 'Let's build!' sketch note");
ok(/Developing your architecture|Drawing your architectural concept sheet/.test(await text()) && !/Something interrupted/.test(await text()), "…step 2 active, not an error, while the server draws");
await shot("build-stage-desktop.jpg");
await sheet;
ok(await waitNoText(/Bringing your idea to life\./, 30_000), "the gallery opens when the sheet is saved");
p = await get(P2.id);
ok(!!p.data.images.concept_sheet && (await imgCalls()) === 1, "exactly one paid sheet — opening the page did not start a second");
await fake("/__delay?ms=0");

console.log("\n6. Image failure at the reveal — partial success kept, recovery offered");
const P3 = await newProject();
const a3 = await approve(P3.id);
await fake("/__fail?target=images");
await go(`/concept?id=${P3.id}&reveal=1`);
ok(await waitText(/Something interrupted BOT\./, 20_000), "failure → 'Something interrupted BOT.' (not an endless spinner)");
ok(/Try again/.test(await text()) && /Open the gallery/.test(await text()), "…with Try again and Open the gallery");
p = await get(P3.id);
ok(!!p.data.concept && p.data.concept.conceptVersion === a3.data.concept.conceptVersion && !Object.keys(p.data.pendingImages).length, "the approved concept is intact and nothing is left locked");
await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(600);
await shot("error-stage-mobile.jpg");
await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 950, deviceScaleFactor: 1, mobile: false });
await fake("/__fail?target=none");
await fake("/__reset");
await click("/^Try again$/");
ok(await waitNoText(/Something interrupted BOT\.|Bringing your idea to life\./, 30_000), "Try again draws only the sheet and opens the gallery");
ok((await imgCalls()) === 1 && (await fake("/__requests")).filter((e) => e.path === "/v1/responses").length === 0, "…one image call, and no text step re-run");

console.log("\n6b. Database down after the sheet is generated — the gallery waits, then opens with that same image");
const P4 = await newProject();
await approve(P4.id);
await fake("/__delay?ms=5000");
await fake("/__reset");
await go(`/concept?id=${P4.id}&reveal=1`);
await sleep(2000);
fs.writeFileSync(path.join(process.cwd(), ".data", "faults.json"), JSON.stringify({ failWrites: 1000 }));
await sleep(20_000); // generation finishes, every save attempt fails (~15 s of retries)
ok(/Bringing your idea to life\./.test(await text()) && !/Something interrupted BOT/.test(await text()), "during the outage: still 'Bringing your idea to life', not a failure");
fs.writeFileSync(path.join(process.cwd(), ".data", "faults.json"), JSON.stringify({ failWrites: 0 }));
ok(await waitNoText(/Bringing your idea to life\./, 30_000), "database back: the gallery opens by itself");
p = await get(P4.id);
ok(!!p.data.images.concept_sheet?.generationId && (await imgCalls()) === 1, "with the recovered sheet — one paid generation, none repeated");
await fake("/__delay?ms=0");

console.log("\n7. Demo Mode: BUILD → gallery → Back (zero AI calls, no frozen screen)");
await call("/api/auth/live", { method: "DELETE" });
await cdp("Network.clearBrowserCookies");
for (const kv of cookie.split("; ").filter(Boolean)) { const i = kv.indexOf("="); await cdp("Network.setCookie", { name: kv.slice(0, i), value: kv.slice(i + 1), url: B }); }
await fake("/__reset");
const D = await newProject("demo");
let dp = (await step(D.id, { action: "spark" })).json.project;
dp = (await step(D.id, { action: "concepts", ingredients: dp.data.v2.spark.inspirations.slice(0, 2) })).json.project;
dp = (await step(D.id, { action: "develop", conceptIds: [dp.data.v2.conceptSets.at(-1).concepts[0].id], powerUps: [] })).json.project;
dp = (await step(D.id, { action: "evaluate" })).json.project;
await go(`/studio?id=${D.id}`);
await waitText(/Bring it to life/i, 15_000);
await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await evaluate(`(() => { window.__seen = ""; new MutationObserver(() => { const h = [...document.querySelectorAll("h2")].map((x) => x.textContent).join("|"); if (h.includes("Bringing your idea to life.")) window.__seen = "yes"; else if (h && !window.__seen) window.__seen = h.slice(0, 120); }).observe(document.body, { childList: true, subtree: true, characterData: true }); })()`);
const t0 = Date.now();
ok(await click("/^\\s*Bring it to life/i"), "Bring it to life clicked");
await sleep(300);
await shot("build-stage-mobile.jpg");
const opened = async () => { const t1 = Date.now(); while (Date.now() - t1 < 30_000) { if ((await evaluate("location.pathname")) === "/concept" && !/Bringing your idea to life\.|Preparing your architectural showcase\./.test(await text())) return true; await sleep(300); } return false; };
const seenOk = await opened();
ok(seenOk && (await evaluate("window.__seen")) === "yes", "Demo BUILD stage shown (briefly — content is cached)");
ok(seenOk, `gallery open in ${((Date.now() - t0) / 1000).toFixed(1)} s — no artificial wait`);
await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 950, deviceScaleFactor: 1, mobile: false });
await evaluate("history.back()");
await sleep(2500);
ok(!/Bringing your idea to life\./.test(await text()), "Back to the studio: no stale 'Bringing your idea to life' screen");
ok((await fake("/__requests")).length === 0, "Demo Mode made ZERO OpenAI requests");

console.log(`\n${pass} passed, ${fail} failed`);
ws.close(); chrome.kill();
process.exit(fail ? 1 : 0);
