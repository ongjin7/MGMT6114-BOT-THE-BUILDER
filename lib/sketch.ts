/**
 * BOT the Builder — hand-drawn architectural sketch system (V3.1).
 *
 * Three ways to give a "sneak peek" of a concept, all generated from the same
 * DiagramSpec (form · accent · mods) so they always agree with each other:
 *   morph   — the source inspiration visibly turns into the building (Analogical Thinking)
 *   street  — an eye-level street view with people (how it feels; also Demo renders)
 *   section — a cut through the building showing life inside (home · spaces · building)
 *   elevation — the building alone (workbench objects, story steps)
 * Pure SVG strings: deterministic (seeded), safe on server and client, no AI images.
 */
import { esc, type DiagramForm, type DiagramSpec } from "./diagrams";

export const INK = "#1c1d24";
const COBALT = "#293fd5";
const YEL = "#f1cf54";
const GREEN = "#7ea46a";
const RED = "#e2402a";
const WALL = "#efe9dc";

type Pal = { sky: string | null; ground: string; wall: string; ink: string; accent: string; green: string; note: string; glow?: string; rain?: boolean };
const PAL: Record<"paper" | "day" | "night" | "rain", Pal> = {
  paper: { sky: null, ground: "#e6e1d4", wall: WALL, ink: INK, accent: YEL, green: GREEN, note: RED },
  day: { sky: "#dfe9f2", ground: "#cfc9bb", wall: "#f3ecdd", ink: "#3b352d", accent: "#eac45a", green: "#6f9b57", note: RED },
  night: { sky: "#141a3a", ground: "#1c2036", wall: "#2d3352", ink: "#0b0d18", accent: "#f6d27a", green: "#2f5a3c", note: "#f6d27a", glow: "#f6d27a" },
  rain: { sky: "#8592a0", ground: "#5c6670", wall: "#c9c3b5", ink: "#34343a", accent: "#c7a64c", green: "#4f6b4a", note: "#f4f1e7", rain: true },
};

/* ------------------------------ hand-drawn pen ------------------------------ */

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

class Pen {
  out: string[] = [];
  p: Pal;
  private s: number;
  constructor(seed: string, p: Pal) {
    this.p = p;
    this.s = hash(seed) || 1;
  }
  r() {
    this.s = (this.s * 16807) % 2147483647;
    return this.s / 2147483647;
  }
  j(v: number, a = 1.1) {
    return (v + (this.r() - 0.5) * 2 * a).toFixed(1);
  }
  line(x1: number, y1: number, x2: number, y2: number, o: { c?: string; w?: number; dash?: string; op?: number } = {}) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    this.out.push(`<path d="M${this.j(x1)} ${this.j(y1)} Q${this.j(mx, 1.5)} ${this.j(my, 1.5)} ${this.j(x2)} ${this.j(y2)}" fill="none" stroke="${o.c ?? this.p.ink}" stroke-width="${o.w ?? 1.4}" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ""}${o.op != null ? ` opacity="${o.op}"` : ""}/>`);
  }
  rect(x: number, y: number, w: number, h: number, fill?: string, o: { op?: number; c?: string; w?: number } = {}) {
    if (fill) this.out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" opacity="${o.op ?? 0.85}"/>`);
    // At night, lit windows sit inside the building's own walls.
    if (this.p.glow && fill && w > 14 && h > 10) {
      const n = Math.max(1, Math.round((w * h) / 900));
      for (let k = 0; k < n; k++) if (this.r() < 0.7) this.out.push(`<rect x="${(x + 4 + this.r() * (w - 12)).toFixed(1)}" y="${(y + 3 + this.r() * (h - 9)).toFixed(1)}" width="5" height="4" fill="${this.p.glow}" opacity=".9"/>`);
    }
    this.line(x, y, x + w, y, o);
    this.line(x + w, y, x + w, y + h, o);
    this.line(x + w, y + h, x, y + h, o);
    this.line(x, y + h, x, y, o);
  }
  poly(pts: [number, number][], fill: string, op = 0.85) {
    this.out.push(`<path d="M${pts.map(([x, y]) => `${this.j(x, 0.8)} ${this.j(y, 0.8)}`).join(" L")}Z" fill="${fill}" opacity="${op}" stroke="${this.p.ink}" stroke-width="1.3" stroke-linejoin="round"/>`);
  }
  raw(s: string) {
    this.out.push(s);
  }
  person(x: number, y: number, s = 1, c?: string) {
    const k = c ?? this.p.ink;
    this.out.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})"><circle cx="0" cy="-17" r="3.6" fill="${k}"/><path d="M0 -13 L0 -4 M0 -4 L-3 4 M0 -4 L3 4 M-4 -10 L4 -10" stroke="${k}" stroke-width="1.6" stroke-linecap="round" fill="none"/></g>`);
  }
  tree(x: number, y: number, s = 1) {
    this.line(x, y, x, y - 18 * s, { w: 1.2 });
    this.out.push(`<circle cx="${x}" cy="${y - 28 * s}" r="${13 * s}" fill="${this.p.green}" opacity=".6"/><circle cx="${x}" cy="${y - 28 * s}" r="${13 * s}" fill="none" stroke="${this.p.ink}" stroke-width="1" stroke-dasharray="3 2"/>`);
  }
  dot(x: number, y: number, r = 4.5) {
    this.out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${this.p.green}" stroke="${this.p.ink}" stroke-width=".8" opacity=".95"/>`);
  }
  note(x: number, y: number, t: string, o: { c?: string; size?: number; rot?: number; anchor?: "start" | "middle" | "end"; max?: number } = {}) {
    const max = o.max ?? 30;
    const text = clip(t, max);
    this.out.push(`<text x="${x}" y="${y}" transform="rotate(${o.rot ?? -3} ${x} ${y})" text-anchor="${o.anchor ?? "start"}" style="font-family: var(--font-caveat), Caveat, 'Segoe Print', cursive" font-size="${o.size ?? 18}" fill="${o.c ?? this.p.note}">${esc(text)}</text>`);
  }
  label(x: number, y: number, t: string, c = COBALT, size = 10, anchor: "start" | "middle" | "end" = "start") {
    this.out.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" style="font-family: var(--font-plex-mono), 'IBM Plex Mono', monospace" font-size="${size}" letter-spacing="1.4" fill="${c}">${esc(t.toUpperCase())}</text>`);
  }
  arrow(x1: number, y1: number, x2: number, y2: number, c = RED) {
    this.line(x1, y1, x2, y2, { c, w: 1.8 });
    const a = Math.atan2(y2 - y1, x2 - x1);
    const h = (d: number) => `${(x2 - 9 * Math.cos(a + d)).toFixed(1)} ${(y2 - 9 * Math.sin(a + d)).toFixed(1)}`;
    this.out.push(`<path d="M${h(0.45)} L${x2} ${y2} L${h(-0.45)}" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  arc(cx: number, cy: number, r: number, c = RED) {
    this.out.push(`<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r * 0.7} ${cy - r * 0.7}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/><path d="M${(cx + r * 0.7).toFixed(1)} ${(cy - r * 0.7).toFixed(1)} l-7 0 M${(cx + r * 0.7).toFixed(1)} ${(cy - r * 0.7).toFixed(1)} l1 7" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`);
  }
}

/* --------------------------- building elevations --------------------------- */

export type Anchor = { x: number; y: number };
type Built = { top: number; feature: Anchor; shared: Anchor; left: number; right: number };

/**
 * Draws the building elevation for a spec inside [x0, x0+w] standing on `ground`,
 * at most `h` tall. Returns anchor points for annotations.
 */
function building(pen: Pen, spec: DiagramSpec, x0: number, ground: number, w: number, h: number, people = true): Built {
  const P = pen.p;
  const un = spec.mods.includes("unstacked");
  const wild = spec.mods.includes("wild");
  const refined = spec.mods.includes("refined");
  const cx = x0 + w / 2;
  let top = ground - h;
  let feature: Anchor = { x: cx, y: ground - h * 0.6 };
  let shared: Anchor = { x: cx, y: ground - h * 0.4 };
  const shift = (i: number) => (un ? [0, w * 0.12, -w * 0.08][Math.floor(i / 3) % 3] : 0);
  const fl = (n: number) => h / n;

  switch (spec.form) {
    case "stacked-stages": {
      const n = 9;
      const fh = fl(n);
      for (let i = 0; i < n; i++) {
        const y = ground - (i + 1) * fh;
        const stage = i === 2 || i === 6;
        const x = x0 + w * 0.18 + shift(i);
        const ww = w * 0.64;
        pen.rect(x, y, ww, fh, stage ? P.green : P.wall, { op: stage ? 0.55 : 0.9 });
        if (stage) {
          if (people) for (let k = 0; k < 5; k++) pen.person(x + 10 + k * (ww - 20) / 4, y + fh, 0.55);
          shared = { x: x + ww, y: y + fh / 2 };
        } else {
          for (let k = 0; k < 4; k++) pen.raw(`<path d="M${(x + 8 + k * ww / 4).toFixed(1)} ${(y + fh - 3).toFixed(1)} q ${(ww / 9).toFixed(1)} 8 ${(ww / 4.6).toFixed(1)} 0" fill="${P.accent}" opacity=".65" stroke="${P.ink}" stroke-width="1"/>`);
        }
        if (i === 4) feature = { x: x + ww, y: y + fh / 2 };
      }
      top = ground - n * fh;
      break;
    }
    case "stepped-terraces": {
      const n = 6;
      const fh = fl(n);
      for (let i = 0; i < n; i++) {
        const inset = i * w * 0.07;
        const y = ground - (i + 1) * fh;
        const x = x0 + w * 0.06 + inset + shift(i);
        const ww = w * 0.88 - inset * 2;
        pen.rect(x, y, ww, fh, P.wall);
        for (let k = 0; k < Math.max(3, Math.round(ww / 26)); k++) pen.dot(x + 8 + k * 24, y - 3, 5);
        if (i === 2) feature = { x: x + ww, y: y };
        if (i === 1) shared = { x: x + ww, y: y + fh / 2 };
      }
      if (people) pen.person(x0 + w * 0.5, ground - 3 * fh, 0.55);
      top = ground - n * fh;
      break;
    }
    case "cellular-cluster": {
      const cols = 5;
      const cw = (w * 0.8) / cols;
      const rows = Math.floor(h / cw);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (pen.r() < 0.22 + r * 0.06) continue;
          const x = x0 + w * 0.1 + c * cw + (r % 2 ? cw * 0.3 : 0) + shift(r);
          const y = ground - (r + 1) * cw;
          const acc = (r * 7 + c * 3) % 9 === 0;
          pen.rect(x + 2, y + 2, cw - 4, cw - 4, acc ? P.accent : P.wall, { op: acc ? 0.7 : 0.9 });
          if (acc) shared = { x: x + cw, y: y + cw / 2 };
        }
      }
      feature = { x: x0 + w * 0.85, y: ground - h * 0.55 };
      top = ground - rows * cw;
      break;
    }
    case "rotating-modules": {
      const n = 8;
      const fh = fl(n);
      for (let i = 0; i < n; i++) {
        const off = Math.sin(i * 1.1) * w * 0.06 + shift(i);
        const y = ground - (i + 1) * fh;
        const x = x0 + w * 0.17 + off;
        const ww = w * 0.66;
        const acc = i % 3 === 1;
        pen.rect(x, y + 1, ww, fh - 2, acc ? P.accent : P.wall, { op: acc ? 0.55 : 0.9 });
        const slats = refined ? 4 : 7;
        for (let k = 0; k < slats; k++) pen.line(x + 8 + k * (ww - 16) / slats, y + 4, x + 12 + k * (ww - 16) / slats + (i % 2 ? 5 : -3), y + fh - 4, { c: COBALT, w: 1 });
        if (i === 5) feature = { x: x + ww, y: y + fh / 2 };
        if (acc && i === 4) shared = { x: x + ww, y: y + fh / 2 };
      }
      pen.arc(cx, ground - h - 6, 16, P.note);
      top = ground - n * fh;
      break;
    }
    case "branching-arms": {
      const coreW = w * 0.13;
      // "unstacked": one tall core becomes two shorter, offset cores sharing the arms.
      const cores: [number, number][] = un ? [[cx - w * 0.2, 1], [cx + w * 0.12, 0.72]] : [[cx - coreW / 2, 1]];
      cores.forEach(([x, f]) => pen.rect(x, ground - h * f, coreW, h * f, P.wall));
      const arms: [number, number, number][] = un
        ? [[0.86, -1, 0], [0.62, -1, 0], [0.34, -1, 0], [0.64, 1, 1], [0.4, 1, 1]]
        : [[0.82, 1, 0], [0.64, -1, 0], [0.46, 1, 0], [0.28, -1, 0]];
      if (un) pen.rect(cores[0][0] + coreW, ground - h * 0.52, cores[1][0] - cores[0][0] - coreW, h * 0.05, P.accent, { op: 0.6 });
      arms.forEach(([f, dir, c], i) => {
        const [cxl, cf] = cores[c];
        const y = ground - h * Math.min(f, cf - 0.08);
        const len = w * (un ? 0.22 : 0.3 + (i % 2) * 0.06);
        const x = dir > 0 ? cxl + coreW : cxl - len;
        pen.rect(x, y, len, h * 0.07, P.accent, { op: 0.55 });
        if (people) pen.person(x + len / 2, y + h * 0.07, 0.5);
        if (i === 0) feature = { x: dir > 0 ? x + len : x, y };
        if (i === 1) shared = { x, y: y + h * 0.035 };
      });
      top = ground - h;
      break;
    }
    case "vertical-village": {
      const colsX = [0.08, 0.38, 0.68];
      const hw = w * 0.24;
      const hh = h * 0.18;
      for (let lv = 0; lv < 4; lv++) {
        colsX.forEach((fx, c) => {
          if ((lv + c) % 4 === 3) return;
          const x = x0 + w * fx + shift(lv) + (lv % 2 ? 6 : 0);
          const y = ground - (lv + 1) * hh;
          pen.rect(x, y, hw, hh, P.wall);
          pen.poly([[x - 2, y], [x + hw / 2, y - hh * 0.38], [x + hw + 2, y]], P.accent, 0.6);
          pen.rect(x + hw * 0.4, y + hh * 0.45, hw * 0.2, hh * 0.55);
        });
      }
      for (let lv = 1; lv < 4; lv += 2) {
        const y = ground - lv * hh;
        pen.line(x0 + w * 0.1, y, x0 + w * 0.92, y, { w: 1.8 });
        pen.dot(x0 + w * 0.55, y - 6, 7);
        if (people) pen.person(x0 + w * 0.36, y, 0.5);
        if (lv === 1) shared = { x: x0 + w * 0.92, y: y - 6 };
      }
      feature = { x: x0 + w * 0.92, y: ground - 3.4 * hh };
      top = ground - 4 * hh - hh * 0.4;
      break;
    }
    case "perforated-volume": {
      const x = x0 + w * 0.15;
      const ww = w * 0.7;
      pen.rect(x, ground - h, ww, h, P.wall);
      const holes = un ? 5 : 7;
      for (let i = 0; i < holes; i++) {
        const hx = x + 12 + pen.r() * (ww - 60);
        const hy = ground - h + 14 + (i / holes) * (h - 50);
        const rw = 26 + pen.r() * 22;
        pen.raw(`<rect x="${hx.toFixed(1)}" y="${hy.toFixed(1)}" width="${rw.toFixed(1)}" height="${(rw * 0.65).toFixed(1)}" rx="${(rw * 0.3).toFixed(1)}" fill="${P.sky ?? "#dfe9f2"}" stroke="${P.ink}" stroke-width="1.2"/>`);
        pen.dot(hx + rw * 0.3, hy + rw * 0.55, 4.5);
        if (i === 2) feature = { x: hx + rw, y: hy + rw * 0.3 };
        if (i === 4) shared = { x: hx + rw, y: hy + rw * 0.3 };
      }
      for (let k = 0; k < 3; k++) pen.line(x0 + w * 0.02, ground - h * (0.3 + k * 0.2), x0 + w * 0.12, ground - h * (0.3 + k * 0.2) + 4, { c: COBALT, w: 1.2, dash: "4 3" });
      top = ground - h;
      break;
    }
    case "woven-bands": {
      const n = 8;
      const fh = fl(n);
      for (let i = 0; i < n; i++) {
        const y = ground - (i + 1) * fh;
        const long = i % 2 === 0;
        const amp = un ? (i % 4 < 2 ? 0.04 : -0.04) * w : 0;
        if (long) pen.rect(x0 + w * 0.05 + amp, y + 2, w * 0.9, fh - 4, i % 4 === 0 ? P.accent : P.wall, { op: i % 4 === 0 ? 0.55 : 0.9 });
        else {
          pen.rect(x0 + w * 0.32 + amp, y, w * 0.36, fh, P.wall);
          pen.line(x0 + w * 0.32 + amp, y + fh / 2, x0 + w * 0.68 + amp, y + fh / 2, { c: COBALT, w: 1, dash: "3 3" });
        }
        if (i === 4) feature = { x: x0 + w * 0.95, y: y + fh / 2 };
        if (i === 3) shared = { x: x0 + w * 0.68, y: y + fh / 2 };
      }
      top = ground - n * fh;
      break;
    }
    case "sky-bridges": {
      const towers: [number, number][] = un ? [[0.06, 1], [0.42, 0.72], [0.76, 0.86]] : [[0.1, 1], [0.66, 0.8]];
      towers.forEach(([fx, fh2]) => pen.rect(x0 + w * fx, ground - h * fh2, w * 0.2, h * fh2, P.wall));
      for (let k = 0; k < towers.length - 1; k++) {
        const a = towers[k];
        const b = towers[k + 1];
        for (const f of [0.45, 0.68]) {
          const y = ground - h * Math.min(a[1], b[1]) * f;
          pen.rect(x0 + w * (a[0] + 0.2), y, w * (b[0] - a[0] - 0.2), h * 0.05, P.accent, { op: 0.6 });
          if (people) pen.person(x0 + w * ((a[0] + 0.2 + b[0]) / 2), y + h * 0.05, 0.5);
          if (k === 0 && f === 0.68) feature = { x: x0 + w * ((a[0] + 0.2 + b[0]) / 2), y };
          if (k === 0 && f === 0.45) shared = { x: x0 + w * b[0], y };
        }
      }
      top = ground - h;
      break;
    }
  }

  // Fusion accent — a second form's signature motif woven in.
  if (spec.accent && spec.accent !== spec.form) accent(pen, spec.accent, x0, ground, w, h, top);
  if (wild) {
    pen.raw(`<ellipse cx="${cx}" cy="${top - 10}" rx="${w * 0.22}" ry="9" fill="none" stroke="${P.accent}" stroke-width="4"/><ellipse cx="${cx}" cy="${top - 10}" rx="${w * 0.22}" ry="9" fill="none" stroke="${P.ink}" stroke-width="1"/>`);
    pen.raw(`<path d="M${cx} ${top - 44} l4 10 10 2 -8 7 2 10 -8 -5 -8 5 2 -10 -8 -7 10 -2z" fill="${P.accent}" stroke="${P.ink}" stroke-width=".9"/>`);
    top -= 44;
  }
  if (spec.mods.includes("borrowed")) pen.raw(`<circle cx="${x0 + 10}" cy="${ground - h * 0.7}" r="9" fill="${COBALT}" opacity=".85"/><path d="M${x0 + 19} ${ground - h * 0.7} q 16 -8 26 4" fill="none" stroke="${COBALT}" stroke-dasharray="3 3"/>`);
  return { top, feature, shared, left: x0, right: x0 + w };
}

function accent(pen: Pen, f: DiagramForm, x0: number, ground: number, w: number, h: number, top: number) {
  const P = pen.p;
  switch (f) {
    case "stepped-terraces":
    case "perforated-volume":
      for (let i = 0; i < 6; i++) pen.dot(x0 + w * (0.2 + (i % 3) * 0.3), ground - h * (0.25 + Math.floor(i / 3) * 0.4), 5.5);
      break;
    case "stacked-stages":
      pen.rect(x0 + w * 0.12, ground - h * 0.52, w * 0.76, h * 0.06, P.accent, { op: 0.6 });
      break;
    case "branching-arms":
      pen.rect(x0 + w * 0.82, ground - h * 0.62, w * 0.18, h * 0.05, P.accent, { op: 0.6 });
      pen.rect(x0, ground - h * 0.38, w * 0.18, h * 0.05, P.accent, { op: 0.6 });
      break;
    case "sky-bridges":
      pen.rect(x0 + w * 0.82, ground - h * 0.6, w * 0.14, h * 0.6, P.wall);
      pen.rect(x0 + w * 0.7, ground - h * 0.5, w * 0.14, h * 0.04, P.accent, { op: 0.6 });
      break;
    case "vertical-village":
      for (let i = 0; i < 3; i++) {
        const x = x0 + w * (0.22 + i * 0.25);
        pen.poly([[x, top], [x + 16, top - 12], [x + 32, top]], P.accent, 0.6);
      }
      break;
    case "cellular-cluster":
    case "woven-bands":
      for (let i = 0; i < 4; i++) pen.rect(x0 + w * (0.12 + i * 0.2), ground - h * (0.3 + (i % 2) * 0.3), w * 0.07, w * 0.07, P.accent, { op: 0.6 });
      break;
    case "rotating-modules":
      for (let i = 0; i < 5; i++) pen.line(x0 + w * 0.86, ground - h * (0.2 + i * 0.13), x0 + w * 0.92, ground - h * (0.24 + i * 0.13), { c: COBALT, w: 1.2 });
      break;
  }
}

/* ------------------------------ source glyphs ------------------------------ */

/** The inspiration's working principle, drawn — one glyph per form family. */
function source(pen: Pen, f: DiagramForm, cx: number, cy: number, s: number) {
  const P = pen.p;
  const gear = (x: number, y: number, r: number, t: number, fill: string, c = P.ink) => {
    let d = "";
    for (let i = 0; i < t * 2; i++) {
      const a = (i / (t * 2)) * Math.PI * 2;
      const rr = i % 2 ? r : r + r * 0.24;
      d += `${i ? "L" : "M"}${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)} `;
    }
    pen.raw(`<path d="${d}Z" fill="${fill}" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="${(r * 0.28).toFixed(1)}" fill="none" stroke="${c}" stroke-width="1.2"/>`);
  };
  switch (f) {
    case "rotating-modules":
      pen.raw(`<circle cx="${cx}" cy="${cy}" r="${s}" fill="#fbfaf6" stroke="${P.ink}" stroke-width="2"/>`);
      gear(cx - s * 0.3, cy - s * 0.3, s * 0.36, 12, "#ece8de");
      gear(cx + s * 0.32, cy + s * 0.12, s * 0.28, 10, "#edf0fd", COBALT);
      gear(cx - s * 0.22, cy + s * 0.45, s * 0.18, 8, "#fbf1c9");
      break;
    case "branching-arms":
      pen.raw(`<ellipse cx="${cx}" cy="${cy - s * 0.45}" rx="${s * 0.48}" ry="${s * 0.42}" fill="#fde7e2" stroke="${P.ink}" stroke-width="1.8"/><circle cx="${cx - s * 0.15}" cy="${cy - s * 0.48}" r="3" fill="${P.ink}"/><circle cx="${cx + s * 0.15}" cy="${cy - s * 0.48}" r="3" fill="${P.ink}"/>`);
      for (let k = 0; k < 6; k++) {
        const x = cx - s * 0.38 + k * s * 0.15;
        const d = k < 3 ? -1 : 1;
        pen.raw(`<path d="M${x.toFixed(1)} ${(cy - s * 0.08).toFixed(1)} c ${d * s * 0.1} ${s * 0.3}, ${d * s * 0.36} ${s * 0.3}, ${d * s * (0.2 + k * 0.04)} ${s * 0.75} s ${d * 6} 14, ${d * 14} 10" fill="none" stroke="${P.ink}" stroke-width="2" stroke-linecap="round"/>`);
      }
      break;
    case "stacked-stages":
      pen.raw(`<path d="M${cx - s * 0.8} ${cy + s * 0.75} L${cx - s * 0.8} ${cy - s * 0.2} Q${cx} ${cy - s * 1.05} ${cx + s * 0.8} ${cy - s * 0.2} L${cx + s * 0.8} ${cy + s * 0.75}Z" fill="#fde7e2" stroke="${P.ink}" stroke-width="1.8"/>`);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) pen.rect(cx - s * 0.66 + k * s * 0.34, cy - s * 0.14 + r * s * 0.28, s * 0.24, s * 0.18, P.accent, { op: 0.5, w: 1.1 });
      break;
    case "stepped-terraces":
      for (let r = 0; r < 4; r++) {
        const y = cy + s * 0.6 - r * s * 0.36;
        pen.line(cx - s * (0.9 - r * 0.15), y, cx + s * (0.9 - r * 0.15), y, { w: 1.6 });
        for (let k = 0; k < 5 - r; k++) pen.dot(cx - s * (0.75 - r * 0.15) + k * s * 0.36, y - 6, 5);
      }
      pen.raw(`<circle cx="${cx + s * 0.6}" cy="${cy - s * 0.7}" r="${s * 0.18}" fill="${P.accent}" stroke="${P.ink}"/>`);
      break;
    case "cellular-cluster":
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 3; k++) {
          const x = cx - s * 0.6 + k * s * 0.42 + (r % 2 ? s * 0.21 : 0);
          const y = cy - s * 0.45 + r * s * 0.38;
          const hx = s * 0.21;
          pen.poly([[x - hx, y], [x - hx / 2, y - hx * 0.87], [x + hx / 2, y - hx * 0.87], [x + hx, y], [x + hx / 2, y + hx * 0.87], [x - hx / 2, y + hx * 0.87]], (r + k) % 3 === 0 ? P.accent : "#fbf1c9", 0.8);
        }
      break;
    case "vertical-village":
      for (let k = 0; k < 4; k++) {
        const x = cx - s * 0.85 + k * s * 0.42;
        const y = cy + s * 0.6 - (k % 2 ? s * 0.5 : s * 0.15) - k * s * 0.12;
        pen.rect(x, y, s * 0.34, s * 0.32, "#fbfaf6");
        pen.poly([[x - 2, y], [x + s * 0.17, y - s * 0.16], [x + s * 0.36, y]], "#e9b9a6", 0.8);
      }
      pen.line(cx - s, cy + s * 0.65, cx + s, cy + s * 0.3, { w: 1.6 });
      break;
    case "perforated-volume":
      pen.raw(`<path d="M${cx} ${cy - s * 0.9} C ${cx - s} ${cy - s * 0.9}, ${cx - s} ${cy + s * 0.8}, ${cx} ${cy + s * 0.8} C ${cx + s} ${cy + s * 0.8}, ${cx + s} ${cy - s * 0.9}, ${cx} ${cy - s * 0.9}Z" fill="#fde7e2" stroke="${P.ink}" stroke-width="1.8"/>`);
      for (let k = 0; k < 6; k++) pen.raw(`<circle cx="${(cx - s * 0.45 + (k % 3) * s * 0.45).toFixed(1)}" cy="${(cy - s * 0.35 + Math.floor(k / 3) * s * 0.6).toFixed(1)}" r="${(s * 0.14).toFixed(1)}" fill="#fbfaf6" stroke="${P.ink}" stroke-width="1.2"/>`);
      break;
    case "woven-bands":
      for (let k = 0; k < 5; k++) pen.line(cx - s, cy - s * 0.6 + k * s * 0.3, cx + s, cy - s * 0.6 + k * s * 0.3, { w: 3, c: k % 2 ? COBALT : P.ink });
      for (let k = 0; k < 5; k++) pen.line(cx - s * 0.6 + k * s * 0.3, cy - s * 0.8, cx - s * 0.6 + k * s * 0.3, cy + s * 0.8, { w: 3, c: k % 2 ? "#d4a43a" : "#b8b2a4" });
      break;
    case "sky-bridges":
      pen.line(cx - s, cy + s * 0.6, cx + s, cy + s * 0.6, { w: 1.6 });
      for (let k = 0; k < 4; k++) pen.raw(`<path d="M${(cx - s + k * s * 0.5).toFixed(1)} ${(cy + s * 0.6).toFixed(1)} L${(cx - s + k * s * 0.5).toFixed(1)} ${(cy - s * 0.1).toFixed(1)} A ${(s * 0.25).toFixed(1)} ${(s * 0.25).toFixed(1)} 0 0 1 ${(cx - s * 0.5 + k * s * 0.5).toFixed(1)} ${(cy - s * 0.1).toFixed(1)} L${(cx - s * 0.5 + k * s * 0.5).toFixed(1)} ${(cy + s * 0.6).toFixed(1)}" fill="none" stroke="${P.ink}" stroke-width="1.5"/>`);
      pen.line(cx - s, cy - s * 0.35, cx + s, cy - s * 0.35, { w: 3, c: COBALT });
      break;
  }
}

/* --------------------------------- scenes --------------------------------- */

export type SketchKind = "morph" | "street" | "section" | "elevation";
export type SketchText = { source?: string; principle?: string; feature?: string; shared?: string; home?: string; spaces?: string; building?: string };

const wrapSvg = (w: number, h: number, body: string, bg: string | null) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ""}${body}</svg>`;

export function sketchSvg(kind: SketchKind, spec: DiagramSpec, text: SketchText = {}, palette: keyof typeof PAL = "paper", size: { w?: number; h?: number } = {}): string {
  const P = PAL[palette];
  const pen = new Pen(`${kind}:${spec.form}:${spec.accent ?? ""}:${spec.mods.join(",")}`, P);
  if (kind === "morph") {
    const W = size.w ?? 440;
    const H = size.h ?? 300;
    source(pen, spec.form, W * 0.2, H * 0.44, Math.min(W, H) * 0.2);
    if (text.source) pen.label(W * 0.2, H * 0.82, text.source, COBALT, 10, "middle");
    if (text.principle) pen.note(W * 0.2, H * 0.92, text.principle, { anchor: "middle", size: 17, max: 26, rot: -2 });
    pen.arrow(W * 0.38, H * 0.46, W * 0.5, H * 0.46);
    pen.note(W * 0.44, H * 0.4, spec.accent ? "blend" : "borrow", { anchor: "middle", size: 17, rot: -6 });
    const g = H * 0.88;
    pen.line(W * 0.5, g, W - 8, g, { w: 1.8 });
    building(pen, spec, W * 0.53, g, W * 0.43, H * 0.74, true);
    pen.tree(W - 18, g, 0.6);
    return wrapSvg(W, H, pen.out.join(""), null);
  }
  if (kind === "street") {
    const W = size.w ?? 520;
    const H = size.h ?? 360;
    const g = H * 0.83;
    let bg = "";
    if (P.sky) bg += `<rect width="${W}" height="${g}" fill="${P.sky}"/>`;
    else bg += `<path d="M0 0 H${W} V${g} H0Z" fill="#dfe9f2" opacity=".45"/>`;
    if (palette === "night") for (let i = 0; i < 40; i++) bg += `<circle cx="${(i * 233) % W}" cy="${(i * 97) % (g * 0.5)}" r="1.1" fill="#fff" opacity=".6"/>`;
    bg += `<rect y="${g}" width="${W}" height="${H - g}" fill="${P.ground}" opacity=".8"/>`;
    pen.raw(bg);
    // indicative neighbours
    pen.rect(W * 0.02, g - H * 0.28, W * 0.14, H * 0.28, P.wall, { op: 0.35 });
    pen.rect(W * 0.84, g - H * 0.34, W * 0.14, H * 0.34, P.wall, { op: 0.35 });
    const b = building(pen, spec, W * 0.22, g, W * 0.56, H * 0.72, true);
    pen.line(0, g, W, g, { w: 1.8 });
    pen.person(W * 0.12, g);
    pen.person(W * 0.15, g, 0.92);
    pen.person(W * 0.86, g, 0.95);
    pen.tree(W * 0.06, g, 1.05);
    pen.tree(W * 0.93, g, 0.95);
    if (text.feature) {
      // Put the hand note on the side with room, so it never runs off the sheet.
      const fy = Math.max(b.feature.y, 70);
      if (b.feature.x < W * 0.5) {
        pen.arrow(46, fy - 34, b.feature.x - 4, fy - 4, P.note);
        pen.note(10, fy - 42, text.feature, { anchor: "start", size: 17, max: 28, c: P.note });
      } else {
        pen.arrow(W - 46, fy - 34, b.feature.x + 4, fy - 4, P.note);
        pen.note(W - 10, fy - 42, text.feature, { anchor: "end", size: 17, max: 28, c: P.note });
      }
    }
    if (P.rain) for (let i = 0; i < 110; i++) pen.raw(`<line x1="${(i * 97) % W}" y1="${(i * 61) % H}" x2="${((i * 97) % W) - 6}" y2="${((i * 61) % H) + 18}" stroke="#eef2f6" stroke-opacity=".7" stroke-width="1"/>`);
    return wrapSvg(W, H, pen.out.join(""), null);
  }
  if (kind === "section") {
    // The building's own form, with life inside and notes for home · spaces · building.
    const W = size.w ?? 440;
    const H = size.h ?? 300;
    const g = H * 0.88;
    pen.line(W * 0.04, g, W * 0.62, g, { w: 1.8 });
    const b = building(pen, spec, W * 0.04, g, W * 0.52, H * 0.74, true);
    pen.person(W * 0.08, g, 0.7);
    const tag = (ax: number, ay: number, ty: number, t: string, lab: string) => {
      const tx = W * 0.64;
      pen.line(Math.min(ax + 4, tx - 10), ay, tx - 6, ty, { c: P.note, w: 1.1, dash: "3 3" });
      pen.label(tx, ty - 4, lab, COBALT, 9);
      pen.note(tx, ty + 13, t, { size: 15, max: 24, rot: -1 });
    };
    tag(b.right - b.right * 0.02, g - H * 0.08, g - H * 0.06, text.home ?? "your own front door", "the home");
    tag(b.shared.x, b.shared.y, H * 0.48, text.spaces ?? "shared rooms", "the spaces");
    tag(b.feature.x, Math.max(b.top + 10, b.feature.y - 30), H * 0.16, text.building ?? "one principle, top to bottom", "the building");
    pen.label(W * 0.04, 14, "section · life inside", P.ink, 9);
    return wrapSvg(W, H, pen.out.join(""), null);
  }
  // elevation only
  const W = size.w ?? 260;
  const H = size.h ?? 260;
  const g = H * 0.92;
  pen.line(W * 0.05, g, W * 0.95, g, { w: 1.6 });
  building(pen, spec, W * 0.1, g, W * 0.8, H * 0.78, false);
  return wrapSvg(W, H, pen.out.join(""), null);
}

/** Short, human hand-note labels derived from the concept's own text. */
export function shortNote(s: string | undefined, max = 28) {
  return s ? clip(s.replace(/\.$/, ""), max) : undefined;
}

/** Shorten at a word boundary so hand notes never end mid-word. */
function clip(t: string, max: number) {
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.5 ? cut.slice(0, sp) : cut).replace(/[\s,;:—-]+$/, "")}…`;
}
