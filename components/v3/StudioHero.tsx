"use client";
/**
 * My Studio hero: BOT at the drafting table, sketching a building while
 * creative ingredients and architectural volumes float around it.
 * One cohesive SVG composition + a few HTML ingredient tokens; local only.
 */
import { Illustration } from "./Illustration";
import type { IconKey } from "@/lib/v2/types";

const K = "#1c1d24";
const COBALT = "#293fd5";
const YEL = "#f1cf54";
const PAPER = "#fbfaf6";

const TOKENS: { icon: IconKey; x: string; y: string; d: string; s: string }[] = [
  { icon: "theatre", x: "6%", y: "8%", d: "0s", s: "h-14 w-14" },
  { icon: "octopus", x: "84%", y: "4%", d: "1.2s", s: "h-12 w-12" },
  { icon: "leaf", x: "90%", y: "58%", d: "0.6s", s: "h-11 w-11" },
  { icon: "gear", x: "36%", y: "-2%", d: "1.8s", s: "h-11 w-11" },
];

export function StudioHero() {
  const line = { stroke: K, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <div className="relative mx-auto aspect-[640/520] w-full max-w-[min(640px,calc((100svh-21rem)*1.23))] min-w-[18rem] select-none" aria-hidden>
      <svg viewBox="0 0 640 520" className="absolute inset-0 h-full w-full">
        <defs>
          <pattern id="sh-grid" width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M14 0H0V14" fill="none" stroke="#e6e1d4" strokeWidth="1" />
          </pattern>
          <radialGradient id="sh-glow" cx="0.5" cy="0.45" r="0.6">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#edf0fd" />
            <stop offset="1" stopColor="#f4f1e7" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* atmosphere */}
        <circle cx="390" cy="250" r="250" fill="url(#sh-glow)" />
        <circle cx="560" cy="86" r="26" fill={YEL} opacity=".9" />

        {/* the drafting sheet */}
        <g transform="rotate(-5 410 250)">
          <rect x="250" y="58" width="330" height="380" rx="6" fill={PAPER} stroke={K} strokeWidth="1.5" />
          <rect x="250" y="58" width="330" height="380" rx="6" fill="url(#sh-grid)" opacity=".8" />
          <rect x="262" y="48" width="58" height="20" fill={YEL} opacity=".55" transform="rotate(-8 291 58)" />
          <rect x="512" y="46" width="58" height="20" fill={YEL} opacity=".55" transform="rotate(7 541 56)" />

          <IsoSketch />
        </g>

        {/* floating volumes BOT is experimenting with */}
        <g className="animate-[float_5s_ease-in-out_infinite]" style={{ transformOrigin: "190px 150px" }}>
          <path d="M150 150 l40 -22 l40 22 l-40 22z" fill="#ffffff" stroke={K} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M150 150 v34 l40 22 v-34z" fill="#efe9dc" stroke={K} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M230 150 v34 l-40 22 v-34z" fill="#d9d2c2" stroke={K} strokeWidth="1.8" strokeLinejoin="round" />
        </g>
        <g className="animate-[float_6s_ease-in-out_infinite]" style={{ animationDelay: "-2s" }}>
          <ellipse cx="96" cy="250" rx="24" ry="9" fill="#6476ea" stroke={K} strokeWidth="1.8" />
          <path d="M72 250 v46 a24 9 0 0 0 48 0 v-46" fill={COBALT} stroke={K} strokeWidth="1.8" />
          <ellipse cx="96" cy="250" rx="24" ry="9" fill="#8a98f0" stroke={K} strokeWidth="1.8" />
        </g>
        <g className="animate-[float_4.5s_ease-in-out_infinite]" style={{ animationDelay: "-1s" }}>
          <path d="M196 40 a30 30 0 0 1 60 0 v18 h-14 v-18 a16 16 0 0 0 -32 0 v18 h-14z" fill={YEL} stroke={K} strokeWidth="1.8" strokeLinejoin="round" />
        </g>
        <path d="M132 214 q36 -40 92 -24" stroke={COBALT} strokeWidth="1.4" strokeDasharray="3 5" fill="none" opacity=".6" />

        {/* BOT, sketching */}
        <g className="animate-[bob_3.6s_ease-in-out_infinite]" style={{ transformOrigin: "150px 400px" }}>
          {/* drawing arm with pencil reaching to the sheet */}
          <path d="M214 372 C 250 360, 270 330, 296 312" stroke={COBALT} strokeWidth="12" strokeLinecap="round" fill="none" />
          <path d="M214 372 C 250 360, 270 330, 296 312" stroke={K} strokeWidth="2" fill="none" />
          <g transform="translate(296 312) rotate(-35)" className="animate-[scribble_1.4s_ease-in-out_infinite]">
            <rect x="-4" y="-30" width="8" height="30" rx="1" fill={YEL} stroke={K} strokeWidth="1.6" />
            <path d="M-4 0 L0 9 L4 0z" fill="#efe9dc" stroke={K} strokeWidth="1.4" strokeLinejoin="round" />
          </g>
          {/* other arm holding a block up */}
          <path d="M106 372 C 76 352, 64 318, 74 292" stroke={COBALT} strokeWidth="12" strokeLinecap="round" fill="none" />
          <path d="M106 372 C 76 352, 64 318, 74 292" stroke={K} strokeWidth="2" fill="none" />
          <path d="M58 286 l16 -9 l16 9 l-16 9z" fill="#ffffff" stroke={K} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M58 286 v12 l16 9 v-12z M90 286 v12 l-16 9" fill="#efe9dc" stroke={K} strokeWidth="1.6" strokeLinejoin="round" />

          {/* antenna */}
          <path d="M160 262 V242" {...line} strokeWidth="3" />
          <path d="M160 220 l11 11 l-11 11 l-11 -11z" fill={YEL} stroke={K} strokeWidth="3" strokeLinejoin="round" className="animate-pulse" />
          {/* head */}
          <rect x="104" y="262" width="112" height="66" rx="20" fill="#ffffff" stroke={K} strokeWidth="3" />
          <g className="animate-[blink_5s_ease-in-out_infinite]" style={{ transformOrigin: "140px 295px" }}>
            <circle cx="140" cy="295" r="17" fill="#ffffff" stroke={K} strokeWidth="3" />
            <circle cx="143" cy="293" r="10" fill={COBALT} />
            <circle cx="147" cy="289" r="3.2" fill="#ffffff" />
          </g>
          <path d="M174 291 q8 -8 16 0" {...line} strokeWidth="3" />
          <path d="M150 314 q14 10 30 0" {...line} strokeWidth="3" />
          <circle cx="196" cy="306" r="5" fill={YEL} opacity=".8" />
          {/* body */}
          <rect x="116" y="336" width="88" height="66" rx="12" fill={COBALT} stroke={K} strokeWidth="3" />
          <rect x="128" y="348" width="34" height="28" rx="4" fill="#cbd1f7" stroke={K} strokeWidth="2.4" />
          <path d="M145 354 l9 5 v10 l-9 5 l-9 -5 v-10z" fill="#ffffff" stroke={K} strokeWidth="2" />
          <circle cx="186" cy="356" r="6" fill={YEL} stroke={K} strokeWidth="2.4" />
          <path d="M174 372 H194 M174 383 H190" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
          {/* tripod */}
          <path d="M160 402 V420 M160 420 L130 448 M160 420 L190 448 M160 420 V448" {...line} strokeWidth="3" />
        </g>
        <ellipse cx="160" cy="452" rx="70" ry="8" fill={K} opacity=".08" />
      </svg>

      {/* creative ingredients drifting around the studio */}
      {TOKENS.map((t) => (
        <span
          key={t.icon}
          className="absolute flex items-center justify-center rounded-full bg-white p-2 shadow-[0_12px_26px_-14px_rgba(23,37,143,.6)] ring-1 ring-ink/5 animate-[float_6s_ease-in-out_infinite]"
          style={{ left: t.x, top: t.y, animationDelay: t.d }}
        >
          <Illustration icon={t.icon} className={t.s} />
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------
 * The concept sketch on the drafting sheet: an isometric study with layered massing,
 * hatched shade, construction lines, selective planting and handwritten notes.
 * Lines draw themselves once (pathLength=1), then stay.
 * ---------------------------------------------------------------------------------------- */
const S = 1.2;
const ZS = 0.82;
const OX = 398;
const OY = 250;
const iso = (x: number, y: number, z: number): [number, number] => [OX + (x - y) * 0.866 * S, OY + (x + y) * 0.5 * S - z * ZS * S];
const pts = (...p: [number, number, number][]) => p.map((q) => iso(...q).map((n) => n.toFixed(1)).join(" ")).join(" L");

type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; accent?: boolean; plant?: boolean };

function IsoSketch() {
  const ink = { stroke: K, strokeWidth: 1.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  let n = 0;
  const draw = (extra = 0) => {
    const d = 0.25 + (n++) * 0.12 + extra;
    // outline draws first, then the face fills in
    return { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1, style: { fillOpacity: 0, animation: `sketch 1.1s ease-out ${d}s forwards, fillin .6s ease-out ${d + 0.7}s forwards` } };
  };
  // terraced tower A, podium, tower B — back to front
  const towerA: Box[] = [
    { x0: 24, x1: 78, y0: 14, y1: 64, z0: 34, z1: 78, plant: true },
    { x0: 28, x1: 72, y0: 18, y1: 58, z0: 78, z1: 118, plant: true },
    { x0: 32, x1: 66, y0: 22, y1: 52, z0: 118, z1: 152, plant: true },
    { x0: 36, x1: 60, y0: 26, y1: 46, z0: 152, z1: 176 },
  ];
  const towerB: Box[] = [
    { x0: 104, x1: 146, y0: 30, y1: 74, z0: 34, z1: 92, plant: true },
    { x0: 108, x1: 142, y0: 34, y1: 70, z0: 92, z1: 128 },
  ];
  const podium: Box = { x0: 8, x1: 160, y0: 6, y1: 96, z0: 0, z1: 34, plant: true };
  const bridge: Box = { x0: 72, x1: 108, y0: 36, y1: 46, z0: 96, z1: 104, accent: true };

  const box = (b: Box, k: string) => {
    const top = pts([b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]);
    const right = pts([b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x1, b.y0, b.z1]);
    const left = pts([b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]);
    return (
      <g key={k}>
        <path d={`M${left}Z`} fill={b.accent ? "#6476ea" : "#f1ede3"} {...ink} {...draw()} />
        <path d={`M${right}Z`} fill={b.accent ? COBALT : "url(#sh-hatch)"} {...ink} {...draw()} />
        <path d={`M${top}Z`} fill={b.accent ? "#a9b4f5" : "#ffffff"} {...ink} {...draw()} />
        {/* floor lines on the lit face */}
        {!b.accent &&
          Array.from({ length: Math.floor((b.z1 - b.z0) / 11) - 1 }, (_, i) => b.z0 + (i + 1) * 11).map((z) => (
            <path key={z} d={`M${pts([b.x0 + 2, b.y1, z], [b.x1 - 2, b.y1, z])}`} stroke={K} strokeWidth=".6" opacity=".45" fill="none" />
          ))}
      </g>
    );
  };
  const plants = (b: Box, k: string) =>
    b.plant
      ? Array.from({ length: Math.max(3, Math.round((b.x1 - b.x0) / 12)) }, (_, i) => {
          const [x, y] = iso(b.x0 + 4 + i * ((b.x1 - b.x0 - 8) / Math.max(2, Math.round((b.x1 - b.x0) / 12) - 1)), b.y1 - 3, b.z1);
          return <circle key={`${k}${i}`} cx={x} cy={y - 3} r={3.4 + (i % 2)} fill="#86ad6e" stroke={K} strokeWidth=".8" style={{ opacity: 0, animation: `pop .35s ease-out ${2.6 + i * 0.05}s forwards` }} />;
        })
      : null;
  const tree = (x: number, y: number, r: number, k: string) => {
    const [cx, cy] = iso(x, y, 0);
    return (
      <g key={k} style={{ opacity: 0, animation: `pop .5s ease-out ${2.9}s forwards` }}>
        <path d={`M${cx} ${cy} V${cy - r * 1.4}`} stroke={K} strokeWidth="1.2" />
        <circle cx={cx} cy={cy - r * 2} r={r} fill="#86ad6e" fillOpacity=".55" stroke={K} strokeWidth="1" strokeDasharray="3 2" />
      </g>
    );
  };
  // construction lines along the isometric axes
  const guides = [
    [iso(-14, 6, 0), iso(178, 6, 0)],
    [iso(8, -12, 0), iso(8, 114, 0)],
    [iso(160, -8, 0), iso(160, 112, 0)],
    [iso(-12, 96, 0), iso(178, 96, 0)],
    [iso(24, 14, 34), iso(24, 14, 196)],
    [iso(146, 30, 34), iso(146, 30, 150)],
  ];
  const [bx, by] = iso(90, 41, 104);
  const [gx, gy] = iso(60, 50, 152);
  return (
    <g>
      <defs>
        <pattern id="sh-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="5" height="5" fill="#e4dfd3" />
          <path d="M0 0V5" stroke="#1c1d24" strokeWidth=".7" opacity=".45" />
        </pattern>
      </defs>
      {guides.map(([a, b], i) => (
        <path key={i} d={`M${a[0]} ${a[1]} L${b[0]} ${b[1]}`} stroke={COBALT} strokeWidth=".7" strokeDasharray="2 4" opacity=".45" fill="none" />
      ))}
      {/* ground plane */}
      <path d={`M${pts([-6, -2, 0], [170, -2, 0], [170, 106, 0], [-6, 106, 0])}Z`} fill="#efe9dc" fillOpacity=".5" stroke={K} strokeWidth=".8" strokeDasharray="4 4" opacity=".6" />
      {box(podium, "p")}
      {plants(podium, "pp")}
      {towerA.map((b, i) => box(b, `a${i}`))}
      {towerA.map((b, i) => plants(b, `ap${i}`))}
      {/* yellow wash under the idea being explored */}
      <ellipse cx={bx} cy={by + 6} rx="46" ry="18" fill={YEL} style={{ opacity: 0, animation: "fadehalf .6s ease-out 3.1s forwards" }} />
      {box(bridge, "br")}
      {towerB.map((b, i) => box(b, `b${i}`))}
      {towerB.map((b, i) => plants(b, `bp${i}`))}
      {tree(166, 16, 8, "t1")}
      {tree(166, 56, 6, "t2")}
      {tree(-2, 100, 7, "t3")}
      {tree(70, 102, 8, "t4")}
      {/* handwritten notes */}
      <g style={{ opacity: 0, animation: "pop .5s ease-out 3.3s forwards" }} fill="#e2402a">
        <text x={bx + 46} y={by + 34} transform={`rotate(-4 ${bx + 46} ${by + 34})`} style={{ font: "21px var(--font-caveat), cursive" }}>shared sky bridge</text>
        <path d={`M${bx + 50} ${by + 22} q-14 -6 -26 -14`} stroke="#e2402a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <text x={gx - 140} y={gy - 34} transform={`rotate(-5 ${gx - 140} ${gy - 34})`} style={{ font: "21px var(--font-caveat), cursive" }}>terraced gardens</text>
        <path d={`M${gx - 62} ${gy - 38} q24 4 46 20`} stroke="#e2402a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <text x="458" y="104" transform="rotate(-4 458 104)" style={{ font: "26px var(--font-caveat), cursive" }}>what if…?</text>
      </g>
      {/* north arrow */}
      <g transform="translate(540 392)" opacity=".7">
        <circle r="11" fill="none" stroke={K} strokeWidth="1" />
        <path d="M0 -9 L4 4 L0 1 L-4 4Z" fill={K} />
      </g>
    </g>
  );
}
