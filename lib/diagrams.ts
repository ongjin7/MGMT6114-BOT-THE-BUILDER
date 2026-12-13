/**
 * BOT the Builder V3 — schematic architectural diagram system.
 *
 * One pure function turns a small structured spec into an isometric SVG
 * massing diagram. The same spec drives REMIX cards, the transformation
 * reveal, the BUILD drawing board and (in Demo Mode) the gallery images, so a
 * concept looks the same everywhere. These are SCHEMATIC diagrams of a
 * creative principle — never presented as exact architectural drawings.
 * Pure string output: safe on server and client, no image API calls.
 */

export const DIAGRAM_FORMS = [
  "stacked-stages", // stacked volumes with projecting boxes and sky stages
  "stepped-terraces", // stepped planted terraces
  "cellular-cluster", // interlocking modular cells
  "rotating-modules", // offset / pivoting floor plates
  "branching-arms", // central core with reaching arms
  "vertical-village", // small houses stacked around a courtyard
  "perforated-volume", // porous block with voids and planting
  "woven-bands", // interlaced horizontal bands
  "sky-bridges", // towers linked by bridges
] as const;
export type DiagramForm = (typeof DIAGRAM_FORMS)[number];

export const DIAGRAM_MODS = ["unstacked", "wild", "refined", "borrowed", "twisted"] as const;
export type DiagramMod = (typeof DIAGRAM_MODS)[number];

export type DiagramSpec = { form: DiagramForm; accent: DiagramForm | null; mods: DiagramMod[] };

export const FORM_LABEL: Record<DiagramForm, string> = {
  "stacked-stages": "Stacked stages",
  "stepped-terraces": "Stepped terraces",
  "cellular-cluster": "Cellular cluster",
  "rotating-modules": "Pivoting modules",
  "branching-arms": "Branching arms",
  "vertical-village": "Vertical village",
  "perforated-volume": "Porous volume",
  "woven-bands": "Woven bands",
  "sky-bridges": "Sky bridges",
};

type Palette = { top: string; left: string; right: string; line: string; accent: string; green: string; void: string; sky: string | null; ground: string; glow?: string };
const PALETTES: Record<"line" | "studio" | "day" | "night" | "rain", Palette> = {
  line: { top: "#ffffff", left: "#f1f1f1", right: "#e2e2e2", line: "#1c1d24", accent: "#e8e8e8", green: "#d9d9d9", void: "#bdbdbd", sky: null, ground: "#1c1d24" },
  studio: { top: "#fbfaf6", left: "#ece8de", right: "#d9d4c6", line: "#1c1d24", accent: "#f1cf54", green: "#8fb07d", void: "#293fd5", sky: null, ground: "#1c1d24" },
  day: { top: "#f4eee2", left: "#e2d7c2", right: "#c8bba2", line: "#4b4236", accent: "#e8c45a", green: "#6f9b57", void: "#7fa6c6", sky: "#cfe3f5", ground: "#b9b6ad" },
  night: { top: "#3a4160", left: "#2a304a", right: "#1e2338", line: "#0b0d18", accent: "#f6d27a", green: "#2f5a3c", void: "#f6d27a", sky: "#0c1233", ground: "#151a2e", glow: "#f6d27a" },
  rain: { top: "#c9c4b8", left: "#b2ab9c", right: "#9a9384", line: "#3d3d44", accent: "#c7a64c", green: "#4f6b4a", void: "#6f7d8d", sky: "#7a8592", ground: "#56606b" },
};

/* ------------------------------ iso primitives ------------------------------ */

type Box = { x: number; y: number; z: number; w: number; d: number; h: number; kind?: "base" | "accent" | "green" | "void" | "glass" };
type Extra = { sort: number; svg: (p: Palette, P: (x: number, y: number, z: number) => [number, number]) => string };

const C30 = 0.866;
const S30 = 0.5;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/* ------------------------------- form builders ------------------------------- */

function build(form: DiagramForm, r: () => number): { boxes: Box[]; extras: Extra[] } {
  const boxes: Box[] = [];
  const extras: Extra[] = [];
  const dot = (x: number, y: number, z: number, rad = 5) =>
    extras.push({ sort: x + y + z + 1, svg: (p, P) => { const [a, b] = P(x, y, z); return `<circle cx="${a.toFixed(1)}" cy="${(b - rad * 0.6).toFixed(1)}" r="${rad}" fill="${p.green}" stroke="${p.line}" stroke-width=".8"/>`; } });

  switch (form) {
    case "stacked-stages": {
      for (let i = 0; i < 9; i++) {
        const stage = i === 3 || i === 7;
        boxes.push({ x: 0, y: 0, z: i * 16, w: 70, d: 60, h: 16, kind: stage ? "accent" : "base" });
        if (!stage) boxes.push({ x: 70, y: 18 + ((i * 13) % 20), z: i * 16 + 3, w: 12, d: 14, h: 10, kind: "glass" });
      }
      break;
    }
    case "stepped-terraces": {
      for (let i = 0; i < 6; i++) {
        const inset = i * 9;
        boxes.push({ x: inset, y: inset, z: i * 22, w: 110 - inset * 2, d: 90 - inset * 2, h: 22 });
        for (let k = 0; k < 4; k++) dot(inset + 8 + k * ((110 - inset * 2 - 16) / 3), 90 - inset, i * 22 + 22, 5);
      }
      break;
    }
    case "cellular-cluster": {
      const cells: [number, number, number][] = [];
      for (let z = 0; z < 6; z++) for (let n = 0; n < 4 - Math.floor(z / 3); n++) cells.push([Math.floor(r() * 4) * 22, Math.floor(r() * 3) * 22, z * 20]);
      const seen = new Set<string>();
      for (const [x, y, z] of cells) {
        const k = `${x},${y},${z}`;
        if (seen.has(k)) continue;
        seen.add(k);
        boxes.push({ x, y, z, w: 22, d: 22, h: 20, kind: r() > 0.8 ? "accent" : "base" });
      }
      break;
    }
    case "rotating-modules": {
      for (let i = 0; i < 9; i++) {
        const off = Math.round(Math.sin(i * 0.9) * 18);
        boxes.push({ x: off, y: -off / 2, z: i * 15, w: 72, d: 56, h: 13, kind: i % 3 === 1 ? "accent" : "base" });
      }
      extras.push({ sort: 9999, svg: (p, P) => { const [a, b] = P(36, 28, 150); return `<path d="M${a - 26} ${b} a 26 10 0 1 1 52 0" fill="none" stroke="${p.line}" stroke-width="1.2" stroke-dasharray="3 3"/><path d="M${a + 26} ${b} l-6 -4 M${a + 26} ${b} l-7 3" stroke="${p.line}" stroke-width="1.2"/>`; } });
      break;
    }
    case "branching-arms": {
      boxes.push({ x: 30, y: 30, z: 0, w: 30, d: 30, h: 150 });
      const arms: [number, number, number, number, number][] = [
        [60, 34, 26, 50, 20], [-36, 34, 56, 36, 20], [34, 60, 86, 22, 44], [34, -40, 116, 22, 40], [60, 34, 136, 40, 18],
      ];
      for (const [x, y, z, w, d] of arms) boxes.push({ x, y, z, w, d, h: 14, kind: "accent" });
      break;
    }
    case "vertical-village": {
      boxes.push({ x: 0, y: 0, z: 0, w: 110, d: 90, h: 20 });
      for (let lv = 0; lv < 4; lv++) {
        for (const [x, y] of [[0, 0], [70, 0], [0, 56], [70, 56]] as const) {
          if ((lv + x + y) % 3 === 0 && lv > 0) continue;
          boxes.push({ x: x + (lv % 2) * 4, y: y + (lv % 2) * 3, z: 20 + lv * 26, w: 36, d: 30, h: 22 });
        }
      }
      dot(55, 45, 20, 9);
      break;
    }
    case "perforated-volume": {
      for (let z = 0; z < 7; z++) for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) {
        if (x > 0 && x < 3 && y > 0) continue; // hollow core reads as porosity
        const hole = (x * 7 + y * 3 + z * 5) % 6 === 0;
        boxes.push({ x: x * 24, y: y * 24, z: z * 20, w: 24, d: 24, h: 20, kind: hole ? "void" : "base" });
        if (hole) dot(x * 24 + 12, y * 24 + 24, z * 20 + 2, 4);
      }
      break;
    }
    case "woven-bands": {
      for (let i = 0; i < 8; i++) {
        const along = i % 2 === 0;
        boxes.push(along ? { x: -10, y: 20, z: i * 17, w: 110, d: 34, h: 14, kind: i % 4 === 0 ? "accent" : "base" } : { x: 28, y: -14, z: i * 17, w: 34, d: 104, h: 14, kind: "base" });
      }
      break;
    }
    case "sky-bridges": {
      boxes.push({ x: 0, y: 0, z: 0, w: 34, d: 34, h: 160 });
      boxes.push({ x: 90, y: 0, z: 0, w: 34, d: 34, h: 130 });
      boxes.push({ x: 40, y: 70, z: 0, w: 34, d: 34, h: 110 });
      for (const z of [40, 95]) boxes.push({ x: 34, y: 8, z, w: 56, d: 18, h: 10, kind: "accent" });
      boxes.push({ x: 10, y: 34, z: 70, w: 18, d: 38, h: 10, kind: "accent" });
      break;
    }
  }
  return { boxes, extras };
}

/* ---------------------------------- mods ---------------------------------- */

function applyMods(boxes: Box[], extras: Extra[], spec: DiagramSpec): void {
  if (spec.mods.includes("unstacked")) {
    // Break it: the stack splits into offset, separately legible clusters.
    for (const b of boxes) {
      const band = Math.floor(b.z / 50);
      b.x += band % 2 ? 22 : -8;
      b.y += band % 3 === 2 ? 14 : 0;
      if (b.z > 0 && b.z % 50 < 8) b.z += 4;
    }
  }
  if (spec.mods.includes("wild")) {
    // Go wild: a crown element nobody expected (schematic only).
    const top = Math.max(...boxes.map((b) => b.z + b.h));
    const cx = boxes.reduce((s, b) => s + b.x + b.w / 2, 0) / boxes.length;
    const cy = boxes.reduce((s, b) => s + b.y + b.d / 2, 0) / boxes.length;
    extras.push({
      sort: 1e6,
      svg: (p, P) => {
        const [a, b] = P(cx, cy, top + 14);
        return `<ellipse cx="${a}" cy="${b}" rx="40" ry="16" fill="none" stroke="${p.accent}" stroke-width="4"/><ellipse cx="${a}" cy="${b}" rx="40" ry="16" fill="none" stroke="${p.line}" stroke-width="1"/><path d="M${a} ${b - 34} l4 10 10 2 -8 7 2 10 -8 -5 -8 5 2 -10 -8 -7 10 -2z" fill="${p.accent}" stroke="${p.line}" stroke-width=".8"/>`;
      },
    });
  }
  if (spec.mods.includes("refined")) {
    for (const b of boxes) if (b.kind === "glass") b.kind = "base"; // calmer, repeatable modules
  }
  if (spec.mods.includes("borrowed")) {
    const top = Math.max(...boxes.map((b) => b.z + b.h));
    extras.push({ sort: 1e6 + 1, svg: (p, P) => { const [a, b] = P(-20, 70, top * 0.6); return `<circle cx="${a}" cy="${b}" r="11" fill="${p.void}" stroke="${p.line}"/><path d="M${a + 11} ${b} q 24 -10 34 4" fill="none" stroke="${p.line}" stroke-dasharray="3 3"/>`; } });
  }
  if (spec.accent && spec.accent !== spec.form) accentFor(spec.accent, boxes, extras);
}

/** Fusion: a second form's signature motif woven into the first. */
function accentFor(accent: DiagramForm, boxes: Box[], extras: Extra[]) {
  const top = Math.max(...boxes.map((b) => b.z + b.h));
  const pick = (n: number) => boxes.filter((_, i) => i % Math.max(1, Math.floor(boxes.length / n)) === 0).slice(0, n);
  switch (accent) {
    case "stepped-terraces":
    case "perforated-volume":
      for (const b of pick(7)) extras.push({ sort: b.x + b.y + b.z + b.h + 2, svg: (p, P) => { const [a, c] = P(b.x + b.w / 2, b.y + b.d, b.z + b.h); return `<circle cx="${a}" cy="${c - 3}" r="5" fill="${p.green}" stroke="${p.line}" stroke-width=".8"/>`; } });
      break;
    case "stacked-stages":
      for (const b of pick(3)) b.kind = "accent";
      break;
    case "branching-arms":
      // Fused "reaching arms": three arms reach out at different heights.
      boxes.push({ x: -44, y: 18, z: top * 0.3, w: 44, d: 16, h: 10, kind: "accent" });
      boxes.push({ x: 70, y: 70, z: top * 0.55, w: 16, d: 46, h: 10, kind: "accent" });
      boxes.push({ x: -40, y: 30, z: top * 0.8, w: 40, d: 14, h: 10, kind: "accent" });
      break;
    case "sky-bridges":
      boxes.push({ x: -40, y: 20, z: top * 0.55, w: 40, d: 16, h: 10, kind: "accent" });
      boxes.push({ x: -52, y: 6, z: 0, w: 14, d: 14, h: top * 0.6, kind: "base" });
      break;
    case "cellular-cluster":
    case "woven-bands":
      for (const b of pick(5)) b.kind = b.kind === "accent" ? "base" : "accent";
      break;
    case "vertical-village":
      for (const b of pick(4)) extras.push({ sort: b.x + b.y + b.z + b.h + 3, svg: (p, P) => { const a = P(b.x, b.y + b.d, b.z + b.h); const m = P(b.x + b.w / 2, b.y + b.d, b.z + b.h + 9); const c = P(b.x + b.w, b.y + b.d, b.z + b.h); return `<path d="M${a[0]} ${a[1]} L${m[0]} ${m[1]} L${c[0]} ${c[1]}" fill="${p.right}" stroke="${p.line}"/>`; } });
      break;
    case "rotating-modules":
      boxes.forEach((b, i) => { if (i % 3 === 0) b.x += 10; });
      break;
  }
}

/* --------------------------------- render --------------------------------- */

export type RenderOpts = {
  width?: number;
  height?: number;
  palette?: keyof typeof PALETTES;
  context?: boolean; // indicative neighbouring massing + ground
  ghost?: boolean; // faded (e.g. "before")
  title?: string;
};

export function diagramSvg(spec: DiagramSpec, opts: RenderOpts = {}): string {
  const { width = 400, height = 300, palette = "studio", context = false, ghost = false, title } = opts;
  const p = PALETTES[palette];
  // Seeded by form only: modifications never reshuffle the base massing (stable identity).
  const r = rng(hash(spec.form));
  const { boxes, extras } = build(spec.form, r);
  applyMods(boxes, extras, spec);

  const P = (x: number, y: number, z: number): [number, number] => [(x - y) * C30, (x + y) * S30 - z];
  // bounds
  const pts: [number, number][] = [];
  for (const b of boxes) for (const [x, y, z] of [[b.x, b.y, b.z], [b.x + b.w, b.y, b.z], [b.x, b.y + b.d, b.z], [b.x + b.w, b.y + b.d, b.z], [b.x, b.y, b.z + b.h], [b.x + b.w, b.y + b.d, b.z + b.h]] as const) pts.push(P(x, y, z));
  const minX = Math.min(...pts.map((q) => q[0])) - 40;
  const maxX = Math.max(...pts.map((q) => q[0])) + 40;
  const minY = Math.min(...pts.map((q) => q[1])) - 56;
  const maxY = Math.max(...pts.map((q) => q[1])) + 26;
  const vbW = maxX - minX;
  const vbH = maxY - minY;
  const scale = Math.min(width / vbW, height / vbH) * (context ? 0.8 : 0.92);
  const ox = width / 2 - ((minX + maxX) / 2) * scale;
  const oy = height * (context ? 0.56 : 0.5) - ((minY + maxY) / 2) * scale;

  const face = (kind: Box["kind"]) =>
    kind === "accent" ? [p.accent, shade(p.accent, -0.12), shade(p.accent, -0.24)] : kind === "green" ? [p.green, shade(p.green, -0.1), shade(p.green, -0.2)] : kind === "void" ? [p.void, shade(p.void, -0.15), shade(p.void, -0.3)] : kind === "glass" ? [p.top, p.void, shade(p.void, -0.15)] : [p.top, p.left, p.right];
  const poly = (q: [number, number][], fill: string) =>
    `<path d="M${q.map(([a, b]) => `${(a * scale + ox).toFixed(1)} ${(b * scale + oy).toFixed(1)}`).join(" L")}Z" fill="${fill}" stroke="${p.line}" stroke-width="${(1.1).toFixed(1)}" stroke-linejoin="round"/>`;

  type Item = { sort: number; svg: string };
  const items: Item[] = boxes.map((b) => {
    const [ft, fl, fr] = face(b.kind);
    const top = [P(b.x, b.y, b.z + b.h), P(b.x + b.w, b.y, b.z + b.h), P(b.x + b.w, b.y + b.d, b.z + b.h), P(b.x, b.y + b.d, b.z + b.h)];
    const left = [P(b.x, b.y + b.d, b.z), P(b.x + b.w, b.y + b.d, b.z), P(b.x + b.w, b.y + b.d, b.z + b.h), P(b.x, b.y + b.d, b.z + b.h)];
    const right = [P(b.x + b.w, b.y, b.z), P(b.x + b.w, b.y + b.d, b.z), P(b.x + b.w, b.y + b.d, b.z + b.h), P(b.x + b.w, b.y, b.z + b.h)];
    let windows = "";
    if (palette === "night" && b.kind !== "accent" && b.h >= 12) {
      const [wx, wy] = P(b.x + b.w * 0.5, b.y + b.d, b.z + b.h * 0.55);
      windows = `<rect x="${(wx * scale + ox - 3).toFixed(1)}" y="${(wy * scale + oy - 2).toFixed(1)}" width="6" height="4" fill="${p.glow}" opacity=".9"/>`;
    }
    return { sort: b.x + b.y + b.z, svg: poly(left, fl) + poly(right, fr) + poly(top, ft) + windows };
  });
  const scaled = (x: number, y: number, z: number): [number, number] => {
    const [a, b] = P(x, y, z);
    return [+(a * scale + ox).toFixed(1), +(b * scale + oy).toFixed(1)];
  };
  for (const e of extras) items.push({ sort: e.sort, svg: e.svg(p, scaled) });
  items.sort((a, b) => a.sort - b.sort);

  const [gx, gy] = [width / 2, oy + (maxY - 26) * scale];
  const ground = context
    ? `<rect x="0" y="${gy}" width="${width}" height="${height - gy}" fill="${palette === "line" || palette === "studio" ? "none" : p.ground}"/><line x1="0" y1="${gy}" x2="${width}" y2="${gy}" stroke="${p.line}" stroke-width="1.2"/>` +
      neighbours(width, gy, p, palette) +
      trees(width, gy, p)
    : `<ellipse cx="${gx}" cy="${gy + 4}" rx="${Math.min(width * 0.36, 160)}" ry="12" fill="${p.line}" opacity=".07"/>`;
  const sky = p.sky ? `<rect width="${width}" height="${height}" fill="${p.sky}"/>` : "";
  const stars = palette === "night" ? Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 233) % width}" cy="${(i * 97) % (height * 0.45)}" r="1.1" fill="#fff" opacity=".6"/>`).join("") : "";
  const rain = palette === "rain" ? Array.from({ length: 90 }, (_, i) => `<line x1="${(i * 97) % width}" y1="${(i * 61) % height}" x2="${((i * 97) % width) - 6}" y2="${((i * 61) % height) + 18}" stroke="#e8eef4" stroke-opacity=".7" stroke-width="1"/>`).join("") : "";
  const t = title ? `<title>${esc(title)}</title>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">${t}${sky}${stars}${ground}<g opacity="${ghost ? 0.38 : 1}">${items.map((i) => i.svg).join("")}</g>${rain}</svg>`;
}

function neighbours(w: number, gy: number, p: Palette, palette: string) {
  const fill = palette === "line" || palette === "studio" ? "none" : shade(p.left, -0.06);
  return [
    [0.04, 0.16, 0.12],
    [0.18, 0.1, 0.09],
    [0.76, 0.2, 0.1],
    [0.88, 0.14, 0.1],
  ]
    .map(([x, h, ww]) => `<rect x="${(x * w).toFixed(0)}" y="${(gy - h * w).toFixed(0)}" width="${(ww * w).toFixed(0)}" height="${(h * w).toFixed(0)}" fill="${fill}" stroke="${p.line}" stroke-width=".8" stroke-dasharray="${palette === "line" || palette === "studio" ? "4 3" : "0"}" opacity=".6"/>`)
    .join("");
}

function trees(w: number, gy: number, p: Palette) {
  return Array.from({ length: 9 }, (_, i) => {
    const x = (i + 0.5) * (w / 9);
    if (x > w * 0.32 && x < w * 0.7) return "";
    return `<line x1="${x}" y1="${gy}" x2="${x}" y2="${gy - 10}" stroke="${p.line}" stroke-width=".8"/><circle cx="${x}" cy="${gy - 16}" r="8" fill="${p.green}" stroke="${p.line}" stroke-width=".6" opacity=".9"/>`;
  }).join("");
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + c * amt)));
  return `#${[f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function esc(s: string) {
  return s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
