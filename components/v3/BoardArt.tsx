/**
 * BOT the Builder — creative direction board art library.
 * Material swatches, spatial-principle plates, human-experience and
 * environment vignettes, and illustrated power-up tools. All drawn in-house
 * as SVG (no third-party images, no AI images), deterministic, and reused by
 * Demo and Live Mode alike.
 */
import type { DiagramForm, DiagramMod } from "@/lib/diagrams";
import type { EnvironmentKey, ExperienceKey, MaterialKey } from "@/lib/v2/board";
import type { PowerUpKey } from "@/lib/v2/types";

const K = "#1c1d24";
const rng = (seed: string) => {
  let s = 0;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  s = s || 7;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};

/* =============================== MATERIALS =============================== */

export const MATERIAL_BASE: Record<MaterialKey, string> = {
  timber: "#c9925a", terracotta: "#c8694a", travertine: "#e6dcc6", terrazzo: "#efe8dc", concrete: "#b9b6ae", brick: "#a9553f",
  glass: "#bcd6df", planting: "#6f9b57", water: "#5aa0b4", copper: "#b8743f", "metal-mesh": "#9aa1a8", rattan: "#d8b27a",
  stone: "#a49d90", bamboo: "#c7b26a",
};

export function MaterialSwatch({ k, className = "" }: { k: MaterialKey; className?: string }) {
  const r = rng(k);
  const base = MATERIAL_BASE[k];
  const kids: React.ReactNode[] = [];
  const add = (n: React.ReactNode) => kids.push(n);
  switch (k) {
    case "timber":
      for (let i = 0; i < 14; i++) {
        const y = i * 7.5 + r() * 3;
        add(<path key={i} d={`M0 ${y} C 30 ${y + r() * 6 - 3}, 60 ${y + r() * 6 - 3}, 100 ${y + r() * 4 - 2}`} stroke="#8a5a2f" strokeOpacity={0.25 + r() * 0.3} strokeWidth={0.6 + r()} fill="none" />);
      }
      add(<ellipse key="k" cx="64" cy="58" rx="6" ry="3" fill="none" stroke="#7a4c25" strokeOpacity=".5" />);
      break;
    case "terracotta":
      for (let y = 0; y < 100; y += 16) for (let x = (y / 16) % 2 ? -12 : 0; x < 100; x += 24) add(<rect key={`${x}-${y}`} x={x + 1} y={y + 1} width="22" height="14" rx="1.5" fill={r() > 0.5 ? "#d47a56" : "#b95c3f"} opacity=".9" />);
      break;
    case "travertine":
      for (let i = 0; i < 9; i++) add(<path key={i} d={`M0 ${i * 12 + r() * 4} Q50 ${i * 12 + r() * 8 - 4} 100 ${i * 12 + r() * 4}`} stroke="#b9a681" strokeOpacity={0.3 + r() * 0.3} strokeWidth={0.8 + r() * 1.5} fill="none" />);
      for (let i = 0; i < 30; i++) add(<ellipse key={`p${i}`} cx={r() * 100} cy={r() * 100} rx={0.8 + r() * 2} ry={0.4 + r()} fill="#a99470" opacity=".5" />);
      break;
    case "terrazzo":
      for (let i = 0; i < 46; i++) {
        const c = ["#d9785b", "#3c4f9a", "#e5c35a", "#7d9a6d", "#2a2b33", "#ffffff"][Math.floor(r() * 6)];
        const x = r() * 100, y = r() * 100, s = 2 + r() * 5;
        add(<path key={i} d={`M${x} ${y}l${s} ${r() * s}l${-r() * s} ${s}l${-s} ${-r() * s}z`} fill={c} opacity=".85" />);
      }
      break;
    case "concrete":
      for (let i = 0; i < 4; i++) add(<path key={`b${i}`} d={`M0 ${25 * i + 25}H100`} stroke="#8f8c85" strokeOpacity=".35" />);
      for (let i = 0; i < 70; i++) add(<circle key={i} cx={r() * 100} cy={r() * 100} r={0.4 + r() * 1.1} fill={r() > 0.5 ? "#8f8c85" : "#d6d3cc"} opacity=".7" />);
      for (let i = 0; i < 6; i++) add(<circle key={`t${i}`} cx={12 + (i % 3) * 38} cy={i < 3 ? 12 : 62} r="1.6" fill="#6f6c66" />);
      break;
    case "brick":
      for (let y = 0; y < 100; y += 11) for (let x = (y / 11) % 2 ? -11 : 0; x < 100; x += 22) add(<rect key={`${x}-${y}`} x={x + 0.8} y={y + 0.8} width="20.4" height="9.4" fill={["#a9553f", "#b8644b", "#94483a", "#bf7155"][Math.floor(r() * 4)]} />);
      break;
    case "glass":
      add(<rect key="g" width="100" height="100" fill="url(#mg-glass)" />);
      for (let i = 0; i < 3; i++) add(<path key={i} d={`M${20 + i * 30} 0 L${i * 30 - 10} 100`} stroke="#ffffff" strokeOpacity=".55" strokeWidth={3 + i * 2} />);
      add(<path key="m" d="M50 0V100M0 50H100" stroke="#5f7f8a" strokeWidth="2" />);
      break;
    case "planting":
      for (let i = 0; i < 40; i++) {
        const x = r() * 100, y = r() * 100, a = r() * 360, s = 5 + r() * 7;
        add(<ellipse key={i} cx={x} cy={y} rx={s} ry={s * 0.42} transform={`rotate(${a} ${x} ${y})`} fill={["#5f8b48", "#7fae62", "#4a7438", "#9cc27a"][Math.floor(r() * 4)]} opacity=".9" />);
      }
      break;
    case "water":
      for (let i = 0; i < 12; i++) add(<path key={i} d={`M-5 ${i * 9 + 4} q12 -5 25 0 t25 0 t25 0 t25 0 t25 0`} stroke="#d9eef3" strokeOpacity={0.35 + r() * 0.4} strokeWidth="1.4" fill="none" />);
      add(<ellipse key="c" cx="66" cy="38" rx="14" ry="5" fill="none" stroke="#e9f6f9" strokeOpacity=".7" />);
      break;
    case "copper":
      add(<rect key="g" width="100" height="100" fill="url(#mg-copper)" />);
      for (let i = 0; i < 18; i++) add(<circle key={i} cx={r() * 100} cy={r() * 100} r={2 + r() * 9} fill="#5f9d8a" opacity={0.15 + r() * 0.25} />);
      for (let x = 0; x < 100; x += 20) add(<path key={`s${x}`} d={`M${x} 0V100`} stroke="#7c4a22" strokeOpacity=".35" strokeWidth="1.5" />);
      break;
    case "metal-mesh":
      for (let i = -100; i < 200; i += 9) {
        add(<path key={`a${i}`} d={`M${i} 0 L${i + 100} 100`} stroke="#6e757d" strokeWidth="1.3" />);
        add(<path key={`b${i}`} d={`M${i} 100 L${i + 100} 0`} stroke="#c8ccd1" strokeWidth="1" />);
      }
      break;
    case "rattan":
      for (let y = 0; y < 100; y += 10) for (let x = 0; x < 100; x += 10) {
        const h = ((x + y) / 10) % 2 === 0;
        add(<rect key={`${x}-${y}`} x={x + 1} y={y + 1} width="8" height="8" rx="3" fill={h ? "#e2c08e" : "#c49a5f"} />);
        add(<path key={`l${x}-${y}`} d={h ? `M${x + 2} ${y + 5}h6` : `M${x + 5} ${y + 2}v6`} stroke="#9c7440" strokeWidth=".8" />);
      }
      break;
    case "stone":
      for (let i = 0; i < 9; i++) {
        const x = (i % 3) * 34 + r() * 4, y = Math.floor(i / 3) * 34 + r() * 4;
        add(<path key={i} d={`M${x + 2} ${y + 4} L${x + 28 + r() * 4} ${y + 2} L${x + 31} ${y + 26 + r() * 4} L${x + 4} ${y + 31} Z`} fill={["#b3ab9d", "#9c9486", "#c2bbae"][Math.floor(r() * 3)]} stroke="#7d766b" strokeWidth=".8" />);
      }
      break;
    case "bamboo":
      for (let x = 2; x < 100; x += 14) {
        add(<rect key={x} x={x} y="0" width="11" height="100" rx="4" fill={r() > 0.5 ? "#d4c07a" : "#bfa95d"} />);
        for (let y = 10 + r() * 10; y < 100; y += 26) add(<path key={`${x}-${y}`} d={`M${x} ${y}h11`} stroke="#8c7a38" strokeWidth="1.4" />);
      }
      break;
  }
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id="mg-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d6e9ef" /><stop offset=".55" stopColor="#9fc2cd" /><stop offset="1" stopColor="#6f97a5" /></linearGradient>
        <linearGradient id="mg-copper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d79a62" /><stop offset=".5" stopColor="#b8743f" /><stop offset="1" stopColor="#8d5327" /></linearGradient>
      </defs>
      <rect width="100" height="100" fill={base} />
      {kids}
    </svg>
  );
}

/* =========================== SPATIAL PRINCIPLES =========================== */
// Plan-like competition-board diagrams — patterns of space, not buildings.

export function PrincipleArt({ form, mods = [], accent, colour, ink = K, className = "" }: { form: DiagramForm; mods?: DiagramMod[]; accent?: DiagramForm | null; colour: string; ink?: string; className?: string }) {
  const r = rng(form);
  const un = mods.includes("unstacked");
  const g: React.ReactNode[] = [];
  const add = (n: React.ReactNode) => g.push(n);
  const fill = colour;
  switch (form) {
    case "stacked-stages":
      // amphitheatre rows in plan: audience arcs around a stage
      for (let i = 0; i < 6; i++) {
        const rad = 18 + i * 11;
        const off = un ? (i % 2 ? 7 : -7) : 0;
        add(<path key={i} d={`M${50 - rad + off} 78 A${rad} ${rad} 0 0 1 ${50 + rad + off} 78`} fill="none" stroke={i % 2 ? fill : ink} strokeWidth={i % 2 ? 6 : 1.6} strokeLinecap="round" opacity={i % 2 ? 0.75 : 1} />);
      }
      add(<rect key="st" x="38" y="78" width="24" height="10" rx="2" fill={ink} />);
      add(<circle key="sp" cx="50" cy="70" r="3" fill="#f1cf54" />);
      break;
    case "stepped-terraces":
      for (let i = 0; i < 7; i++) {
        const rx = 44 - i * 5.5, ry = 34 - i * 4.4;
        add(<ellipse key={i} cx={50 + i * 1.5} cy={52 - i * 1.2} rx={rx} ry={ry} fill={i % 2 ? fill : "#fbfaf6"} fillOpacity={i % 2 ? 0.55 : 0.9} stroke={ink} strokeWidth="1.1" />);
      }
      for (let i = 0; i < 16; i++) add(<circle key={`t${i}`} cx={14 + r() * 72} cy={22 + r() * 58} r="1.8" fill="#4a7438" />);
      break;
    case "cellular-cluster": {
      const pts: [number, number][] = [];
      for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) pts.push([14 + x * 14.5 + (y % 2 ? 7 : 0), 16 + y * 13]);
      pts.forEach(([x, y], i) => {
        const dx = un && i % 3 === 0 ? 4 : 0;
        if (r() < 0.12) return;
        add(<path key={i} d={`M${x - 7 + dx} ${y}l3.5-6h7l3.5 6-3.5 6h-7z`} fill={i % 5 === 0 ? fill : "#fbfaf6"} fillOpacity={i % 5 === 0 ? 0.85 : 1} stroke={ink} strokeWidth="1" />);
      });
      add(<circle key="h" cx="50" cy="52" r="9" fill="#f1cf54" stroke={ink} />);
      break;
    }
    case "rotating-modules":
      for (let i = 0; i < 9; i++) {
        const a = (un ? -30 : -18) + i * 9;
        add(<rect key={i} x="47" y="8" width="6" height="42" rx="3" fill={i % 3 === 1 ? fill : "#fbfaf6"} stroke={ink} strokeWidth="1.1" transform={`rotate(${a} 50 50)`} />);
      }
      add(<circle key="c" cx="50" cy="50" r="5" fill={ink} />);
      add(<path key="arc" d="M18 72 A36 36 0 0 0 82 72" fill="none" stroke={fill} strokeWidth="2" strokeDasharray="3 4" />);
      break;
    case "branching-arms": {
      const branch = (x: number, y: number, a: number, len: number, d: number, k: string) => {
        if (d === 0) return;
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        add(<path key={k} d={`M${x} ${y} Q${(x + x2) / 2 + Math.sin(a) * 4} ${(y + y2) / 2 - Math.cos(a) * 4} ${x2} ${y2}`} stroke={d > 2 ? ink : fill} strokeWidth={d * 1.4} strokeLinecap="round" fill="none" />);
        if (d === 1) add(<circle key={`${k}o`} cx={x2} cy={y2} r="3.2" fill={fill} stroke={ink} strokeWidth=".8" />);
        branch(x2, y2, a - 0.45, len * 0.68, d - 1, `${k}a`);
        branch(x2, y2, a + 0.45, len * 0.68, d - 1, `${k}b`);
      };
      const roots = un ? [[38, 58], [62, 50]] : [[50, 54]];
      roots.forEach(([x, y], j) => [0, 1, 2, 3].forEach((n) => branch(x, y, (n / 4) * Math.PI * 2 + j * 0.4 + 0.3, 15, 3, `r${j}${n}`)));
      roots.forEach(([x, y], j) => add(<circle key={`c${j}`} cx={x} cy={y} r="5" fill="#f1cf54" stroke={ink} />));
      break;
    }
    case "vertical-village":
      add(<path key="lane" d="M6 70 C 26 60, 30 36, 50 40 S 78 22, 94 18" fill="none" stroke={ink} strokeWidth="5" strokeOpacity=".12" strokeLinecap="round" />);
      add(<path key="lane2" d="M6 70 C 26 60, 30 36, 50 40 S 78 22, 94 18" fill="none" stroke={ink} strokeWidth="1" strokeDasharray="2 3" />);
      [[24, 58], [52, 40], [78, 26]].forEach(([x, y], i) => add(<circle key={`p${i}`} cx={x} cy={y} r="8" fill={fill} fillOpacity=".7" stroke={ink} />));
      for (let i = 0; i < 22; i++) {
        const x = 8 + r() * 84, y = 10 + r() * 76;
        add(<rect key={i} x={x} y={y} width={6 + r() * 6} height={5 + r() * 5} fill="#fbfaf6" stroke={ink} strokeWidth=".9" transform={`rotate(${r() * 30 - 15} ${x} ${y})`} />);
      }
      break;
    case "perforated-volume":
      add(<rect key="b" x="12" y="12" width="76" height="76" rx="4" fill="#fbfaf6" stroke={ink} strokeWidth="1.2" />);
      for (let i = 0; i < (un ? 5 : 7); i++) {
        const x = 22 + r() * 50, y = 22 + r() * 50, rr = 5 + r() * 8;
        add(<circle key={i} cx={x} cy={y} r={rr} fill={fill} fillOpacity=".55" stroke={ink} strokeWidth="1" />);
        add(<circle key={`l${i}`} cx={x - 2} cy={y + 1} r="2" fill="#4a7438" />);
      }
      for (let i = 0; i < 3; i++) add(<path key={`w${i}`} d={`M2 ${30 + i * 18} q12 -6 24 0 t24 0 t24 0 t24 0`} fill="none" stroke="#293fd5" strokeOpacity=".5" strokeDasharray="3 3" />);
      break;
    case "woven-bands":
      for (let i = 0; i < 6; i++) {
        const y = 14 + i * 13;
        add(<path key={`h${i}`} d={`M6 ${y} C 30 ${y + (un && i % 2 ? 8 : 0)}, 70 ${y - (un && i % 2 ? 8 : 0)}, 94 ${y}`} stroke={i % 2 ? fill : ink} strokeWidth={i % 2 ? 7 : 2} fill="none" strokeLinecap="round" opacity={i % 2 ? 0.8 : 1} />);
      }
      for (let i = 0; i < 6; i++) {
        const x = 14 + i * 14;
        add(<path key={`v${i}`} d={`M${x} 6 V94`} stroke="#fbfaf6" strokeWidth="4" />);
        add(<path key={`v2${i}`} d={`M${x} 6 V94`} stroke={ink} strokeWidth="1" strokeDasharray="7 6" strokeDashoffset={i % 2 ? 6 : 0} />);
      }
      break;
    case "sky-bridges": {
      const nodes: [number, number][] = un ? [[18, 28], [50, 18], [82, 32], [30, 72], [70, 74]] : [[20, 30], [80, 30], [30, 74], [72, 72]];
      nodes.forEach(([x, y], i) => nodes.slice(i + 1).forEach(([x2, y2], j) => add(<path key={`${i}-${j}`} d={`M${x} ${y} L${x2} ${y2}`} stroke={(i + j) % 2 ? fill : ink} strokeWidth={(i + j) % 2 ? 4 : 1.3} strokeLinecap="round" opacity={(i + j) % 2 ? 0.7 : 1} />)));
      nodes.forEach(([x, y], i) => add(<rect key={`n${i}`} x={x - 7} y={y - 7} width="14" height="14" rx="3" fill="#fbfaf6" stroke={ink} strokeWidth="1.3" />));
      break;
    }
  }
  // a second principle fused in (Creative Blending) — a translucent overlay
  if (accent && accent !== form)
    add(
      <g key="accent" opacity=".38">
        <PrincipleArtInner form={accent} colour={colour} />
      </g>,
    );
  if (mods.includes("wild")) add(<path key="wild" d="M84 6l2.6 6.6 7 .6-5.4 4.4 1.8 6.8-6-3.8-6 3.8 1.8-6.8-5.4-4.4 7-.6z" fill="#f1cf54" stroke={ink} strokeWidth="1" />);
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      {g}
    </svg>
  );
}

/** A simplified version used only as a fusion overlay. */
function PrincipleArtInner({ form, colour }: { form: DiagramForm; colour: string }) {
  switch (form) {
    case "stepped-terraces":
    case "perforated-volume":
      return <>{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={20 + (i % 3) * 30} cy={30 + Math.floor(i / 3) * 40} r="9" fill={colour} />)}</>;
    case "stacked-stages":
      return <>{[0, 1, 2].map((i) => <path key={i} d={`M${20 - i * 6} 90 A${30 + i * 12} ${30 + i * 12} 0 0 1 ${80 + i * 6} 90`} fill="none" stroke={colour} strokeWidth="5" />)}</>;
    case "woven-bands":
      return <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M0 ${20 + i * 20}H100`} stroke={colour} strokeWidth="6" />)}</>;
    case "sky-bridges":
      return <path d="M10 20L90 80M90 20L10 80" stroke={colour} strokeWidth="6" />;
    case "branching-arms":
      return <path d="M50 50L15 15M50 50L85 15M50 50L15 85M50 50L85 85" stroke={colour} strokeWidth="6" strokeLinecap="round" />;
    case "rotating-modules":
      return <>{[0, 1, 2, 3, 4].map((i) => <rect key={i} x="46" y="10" width="8" height="40" fill={colour} transform={`rotate(${i * 36} 50 50)`} />)}</>;
    case "vertical-village":
      return <>{[[25, 70], [50, 45], [75, 25]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="11" fill={colour} />)}</>;
    case "cellular-cluster":
      return <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M${20 + i * 18} 50l6-10h12l6 10-6 10h-12z`} fill={colour} />)}</>;
  }
}

/* ============================ HUMAN EXPERIENCES ============================ */

const person = (x: number, y: number, c: string, s = 1) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="0" cy="-15" r="3.6" fill={c} />
    <path d="M-4.5 -10 h9 l1.5 11 h-12z" fill={c} />
  </g>
);

export function ExperienceArt({ k, colour, className = "" }: { k: ExperienceKey; colour: string; className?: string }) {
  const s = { stroke: K, strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const art: Record<ExperienceKey, React.ReactNode> = {
    gathering: (
      <>
        <ellipse cx="50" cy="62" rx="34" ry="12" fill={colour} opacity=".35" />
        {[[22, 60], [36, 52], [52, 50], [68, 54], [80, 62], [44, 70], [62, 70]].map(([x, y], i) => <g key={i}>{person(x, y, i % 3 ? K : colour, 1.05)}</g>)}
      </>
    ),
    retreat: (
      <>
        <path d="M18 74h64" {...s} />
        <path d="M30 74V50c0-6 4-10 10-10h20c6 0 10 4 10 10v24" {...s} fill={colour} fillOpacity=".55" stroke={K} />
        {person(50, 66, K, 1.1)}
        <rect x="44" y="44" width="12" height="9" rx="1" fill="#fbfaf6" stroke={K} />
        <path d="M80 30c-6 4-6 12 0 16" stroke={colour} strokeWidth="2" fill="none" />
        <circle cx="74" cy="24" r="6" fill="#f1cf54" />
      </>
    ),
    play: (
      <>
        <path d="M10 78h80" {...s} />
        <path d="M26 78 L44 40 H64 L74 78" {...s} fill={colour} fillOpacity=".3" />
        <circle cx="70" cy="32" r="8" fill="#f1cf54" stroke={K} />
        <path d="M64 30c4 2 8 2 12 0" stroke={K} />
        {person(34, 76, K, 0.9)}
        {person(56, 76, colour, 0.9)}
      </>
    ),
    performance: (
      <>
        <path d="M30 14 L18 70 H82 L70 14" fill="#f1cf54" opacity=".35" />
        <rect x="20" y="64" width="60" height="8" fill={colour} stroke={K} />
        {person(50, 62, K, 1.3)}
        {[22, 36, 50, 64, 78].map((x) => <circle key={x} cx={x} cy="86" r="4" fill={K} opacity=".75" />)}
      </>
    ),
    harvest: (
      <>
        <path d="M24 56h52l-6 24H30z" {...s} fill={colour} fillOpacity=".6" />
        <path d="M32 56c0-10 8-16 18-16s18 6 18 16" {...s} />
        {[[36, 52], [46, 48], [56, 50], [64, 53]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill={i % 2 ? "#d9785b" : "#7fae62"} stroke={K} strokeWidth=".9" />)}
        <path d="M20 30c6-8 14-8 18 0M62 26c6-8 14-8 18 0" stroke="#4a7438" strokeWidth="2" fill="none" />
      </>
    ),
    wellness: (
      <>
        <rect x="12" y="56" width="76" height="22" rx="11" fill={colour} fillOpacity=".45" stroke={K} strokeWidth="1.2" />
        <path d="M20 66q8-4 16 0t16 0t16 0t16 0" stroke="#fbfaf6" strokeWidth="2" fill="none" />
        <circle cx="50" cy="28" r="4" fill={K} />
        <path d="M50 32v12M38 38l12 6 12-6M44 54l6-10 6 10" {...s} />
      </>
    ),
    wander: (
      <>
        <path d="M10 84 C 30 70, 20 50, 44 44 S 70 30, 90 14" fill="none" stroke={colour} strokeWidth="10" strokeLinecap="round" opacity=".5" />
        <path d="M10 84 C 30 70, 20 50, 44 44 S 70 30, 90 14" fill="none" stroke={K} strokeDasharray="2 5" />
        {person(44, 44, K, 1.05)}
        <circle cx="76" cy="64" r="9" fill="#7fae62" stroke={K} /><circle cx="22" cy="30" r="7" fill="#7fae62" stroke={K} />
      </>
    ),
    making: (
      <>
        <rect x="14" y="58" width="72" height="8" fill={colour} stroke={K} />
        <path d="M20 66v16M80 66v16" {...s} />
        <path d="M30 58 l8-16 4 2-8 16" {...s} fill="#fbfaf6" />
        <circle cx="60" cy="50" r="8" fill="#f1cf54" stroke={K} />
        <path d="M60 42v-6M60 64v-6M52 50h-6M74 50h-6" {...s} />
        {person(46, 56, K, 0.9)}
      </>
    ),
    dining: (
      <>
        <rect x="16" y="50" width="68" height="6" rx="3" fill={colour} stroke={K} />
        {[30, 50, 70].map((x) => <g key={x}><ellipse cx={x} cy="48" rx="6" ry="2" fill="#fbfaf6" stroke={K} /><path d={`M${x} 34v-8`} stroke="#f1cf54" strokeWidth="3" strokeLinecap="round" /></g>)}
        {person(22, 80, K)}{person(40, 80, colour)}{person(60, 80, K)}{person(78, 80, colour)}
      </>
    ),
    viewing: (
      <>
        <path d="M6 70 Q 30 50 50 58 T 94 46 V90 H6z" fill={colour} opacity=".45" />
        <circle cx="76" cy="24" r="9" fill="#f1cf54" />
        <path d="M16 70h40" stroke={K} strokeWidth="2" />
        {person(34, 68, K, 1.2)}
        <path d="M37 50l10-4" stroke={K} strokeWidth="2" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      {art[k]}
    </svg>
  );
}

/* ============================== ENVIRONMENT ============================== */

export function EnvironmentArt({ k, colour, className = "" }: { k: EnvironmentKey; colour: string; className?: string }) {
  const art: Record<EnvironmentKey, React.ReactNode> = {
    shade: (
      <>
        <circle cx="76" cy="20" r="10" fill="#f1cf54" />
        <path d="M14 40 Q50 20 86 40z" fill={colour} stroke={K} strokeWidth="1.2" />
        <path d="M50 40v40" stroke={K} strokeWidth="1.6" />
        <ellipse cx="50" cy="82" rx="30" ry="5" fill={K} opacity=".18" />
        {[0, 1, 2, 3].map((i) => <path key={i} d={`M${66 + i * 4} 28l-10 10`} stroke="#f1cf54" strokeWidth="1.5" />)}
      </>
    ),
    breeze: <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M8 ${26 + i * 15} C 30 ${16 + i * 15}, 52 ${36 + i * 15}, 74 ${26 + i * 15} q10 -4 6 -10`} fill="none" stroke={i % 2 ? colour : K} strokeWidth={i % 2 ? 4 : 1.6} strokeLinecap="round" />)}</>,
    rain: (
      <>
        <path d="M22 40a12 12 0 0 1 4-22 16 16 0 0 1 30-2 12 12 0 0 1 6 24z" fill="#fbfaf6" stroke={K} strokeWidth="1.2" />
        {[26, 38, 50, 62].map((x, i) => <path key={x} d={`M${x} 46l-3 ${10 + (i % 2) * 6}`} stroke={colour} strokeWidth="2.4" strokeLinecap="round" />)}
        <path d="M18 74h64v10H18z" fill={colour} fillOpacity=".5" stroke={K} />
        <path d="M24 78q6-3 12 0t12 0t12 0t12 0" stroke="#fbfaf6" fill="none" />
      </>
    ),
    daylight: (
      <>
        {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${18 + i * 14} 10 L${8 + i * 18} 90 L${18 + i * 18} 90 L${26 + i * 14} 10z`} fill="#f1cf54" opacity={0.18 + (i % 2) * 0.12} />)}
        {[0, 1, 2, 3, 4, 5].map((i) => <rect key={`s${i}`} x={10 + i * 14} y="10" width="6" height="16" fill={colour} stroke={K} strokeWidth=".8" />)}
      </>
    ),
    cooling: (
      <>
        <rect x="16" y="58" width="68" height="18" rx="4" fill={colour} fillOpacity=".55" stroke={K} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <circle key={i} cx={24 + i * 9} cy={44 - (i % 3) * 8} r={1.6 + (i % 2)} fill={colour} />)}
        <path d="M70 18v20M64 24l6-6 6 6" stroke={K} strokeWidth="1.4" fill="none" />
      </>
    ),
    greenery: (
      <>
        <path d="M50 92 C 50 60, 30 50, 22 30 M50 70 C 56 50, 74 44, 80 24 M50 80 C 44 66, 38 60, 34 52" stroke="#4a7438" strokeWidth="2" fill="none" />
        {[[22, 30], [80, 24], [34, 52], [64, 48], [30, 40], [72, 36]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="9" ry="5" transform={`rotate(${i * 40} ${x} ${y})`} fill={i % 2 ? colour : "#7fae62"} stroke={K} strokeWidth=".8" />)}
      </>
    ),
    "night-glow": (
      <>
        <rect width="100" height="100" fill="#141a3a" />
        {[[14, 16], [32, 10], [70, 14], [88, 24], [52, 20]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1" fill="#fff" />)}
        <circle cx="50" cy="56" r="26" fill="#f6d27a" opacity=".22" />
        <path d="M42 46h16l-2 22H44z" fill="#f6d27a" stroke={colour} strokeWidth="1.4" />
        <path d="M50 46v-8" stroke="#f6d27a" strokeWidth="1.4" />
      </>
    ),
    "sun-path": (
      <>
        <path d="M10 80 A40 40 0 0 1 90 80" fill="none" stroke={K} strokeDasharray="2 4" />
        {[0.15, 0.5, 0.85].map((t, i) => {
          const a = Math.PI * (1 - t);
          return <circle key={i} cx={50 + Math.cos(a) * 40} cy={80 - Math.sin(a) * 40} r={i === 1 ? 9 : 6} fill="#f1cf54" stroke={K} strokeWidth=".8" />;
        })}
        <path d="M10 80h80" stroke={K} strokeWidth="1.6" />
        <path d="M40 80V64h20v16" fill={colour} stroke={K} strokeWidth="1.1" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      {art[k]}
    </svg>
  );
}

/* ============================== POWER-UP TOOLS ============================== */

export function ToolArt({ k, className = "h-10 w-10" }: { k: PowerUpKey | "undo"; className?: string }) {
  const s = { stroke: K, strokeWidth: 1.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const art: Record<PowerUpKey | "undo", React.ReactNode> = {
    fuse: (
      <>
        <circle cx="24" cy="32" r="13" fill="#6476ea" fillOpacity=".85" {...s} />
        <circle cx="40" cy="32" r="13" fill="#ec7a5c" fillOpacity=".75" {...s} />
        <path d="M32 21.5a13 13 0 0 1 0 21 13 13 0 0 1 0-21z" fill="#f1cf54" {...s} />
      </>
    ),
    borrow: (
      <>
        <path d="M14 22v14a12 12 0 0 0 24 0V22h-7v14a5 5 0 0 1-10 0V22z" fill="#ec7a5c" {...s} />
        <path d="M14 22h7v6h-7zM31 22h7v6h-7z" fill="#e8ebfc" {...s} />
        <path d="M46 18l8-4M48 28h9M46 38l8 4" stroke="#293fd5" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    wild: (
      <>
        <rect x="14" y="14" width="30" height="30" rx="6" fill="#f1cf54" transform="rotate(-12 29 29)" {...s} />
        <circle cx="24" cy="24" r="2.4" fill={K} /><circle cx="34" cy="34" r="2.4" fill={K} /><circle cx="24" cy="36" r="2.4" fill={K} /><circle cx="35" cy="23" r="2.4" fill={K} />
        <path d="M50 10l2 5 5 .5-4 3.5 1.4 5-4.4-3-4.4 3 1.4-5-4-3.5 5-.5z" fill="#e2402a" {...s} strokeWidth={1.1} />
        <circle cx="52" cy="46" r="2" fill="#293fd5" />
      </>
    ),
    break: (
      <>
        <rect x="10" y="34" width="44" height="18" rx="2" fill="#e7eafc" {...s} />
        <path d="M31 34l-4 7 5 3-3 8" fill="none" stroke="#e2402a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36 10l14 14-5 5-14-14z" fill="#9aa1a8" {...s} />
        <path d="M40 22L22 40" stroke="#c9925a" strokeWidth="4" strokeLinecap="round" />
        <path d="M40 22L22 40" stroke={K} strokeWidth="1" />
      </>
    ),
    twist: (
      <>
        <path d="M10 46c8-14 14 4 22-8s10-16 18-10" fill="none" stroke="#e2402a" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M40 8l10 10-20 20-12 3 3-12z" fill="#f1cf54" {...s} />
        <path d="M36 12l10 10" {...s} />
        <path d="M18 41l3-12 9 9z" fill="#fbfaf6" {...s} />
      </>
    ),
    undo: (
      <>
        <path d="M18 24h20a12 12 0 0 1 0 24H26" fill="none" stroke="#293fd5" strokeWidth="3" strokeLinecap="round" />
        <path d="M24 14l-10 10 10 10" fill="none" stroke={K} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      {art[k]}
    </svg>
  );
}
