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
  const draw = (len: number, delay: number) => ({ strokeDasharray: len, strokeDashoffset: len, animation: `sketch 1.6s ease-out ${delay}s forwards` });
  return (
    <div className="relative mx-auto aspect-[640/520] w-full max-w-[640px] select-none" aria-hidden>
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

          {/* the building being sketched: tiers, terraces, a sky bridge */}
          <path d="M282 392 H550" {...line} style={draw(280, 0.2)} />
          <path d="M318 392 V300 H404 V392" {...line} style={draw(380, 0.5)} />
          <path d="M330 300 V232 H418 V300" {...line} style={draw(330, 0.9)} />
          <path d="M344 232 V170 H430 V232" {...line} style={draw(310, 1.3)} />
          <path d="M360 170 V118 H442 V170" {...line} style={draw(270, 1.7)} />
          <path d="M404 340 H470 V392" {...line} style={draw(130, 2.0)} />
          <path d="M470 330 V250 H520 V392" {...line} style={draw(260, 2.2)} />
          <path d="M418 270 H470" stroke={COBALT} strokeWidth="5" strokeLinecap="round" style={draw(60, 2.6)} />
          <path d="M318 392 Q361 352 404 392" {...line} strokeWidth="1.6" style={draw(110, 2.4)} />
          {/* terrace planting */}
          {[[326, 296], [342, 296], [394, 296], [338, 228], [356, 228], [412, 228], [352, 166], [372, 166], [430, 166], [478, 246], [508, 246]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="6" fill="#86ad6e" stroke={K} strokeWidth="1" style={{ opacity: 0, animation: `pop .4s ease-out ${2.8 + i * 0.06}s forwards` }} />
          ))}
          {/* windows */}
          {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={330 + c * 18} y={312 + r * 24} width="9" height="12" fill="none" stroke={K} strokeWidth="1" opacity=".55" />))}
          {/* people */}
          {[296, 304, 532].map((x, i) => (
            <g key={x} transform={`translate(${x} 392)`} opacity=".85">
              <circle cy="-15" r="3.4" fill={i === 2 ? COBALT : K} />
              <path d="M0 -11 V-3 M0 -3 L-3 3 M0 -3 L3 3 M-4 -8 H4" stroke={i === 2 ? COBALT : K} strokeWidth="1.6" strokeLinecap="round" />
            </g>
          ))}
          {/* dimension + annotation */}
          <path d="M548 118 V392" stroke="#e2402a" strokeWidth="1" strokeDasharray="3 4" opacity=".6" />
          <path d="M542 118 H554 M542 392 H554" stroke="#e2402a" strokeWidth="1" opacity=".6" />
          <text x="452" y="104" transform="rotate(-4 452 104)" style={{ font: "26px var(--font-caveat), cursive" }} fill="#e2402a">what if…?</text>
          <path d="M470 110 q-10 20 -24 30" stroke="#e2402a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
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
