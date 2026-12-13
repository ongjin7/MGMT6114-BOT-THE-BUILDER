/**
 * Bespoke two-tone ingredient illustrations for SPARK.
 * Each inspiration gets its own drawing (ink linework + one domain colour + a
 * light tint), grouped into five domains so the board reads at a glance.
 * Pure SVG: no images, no AI calls.
 */
import type { IconKey } from "@/lib/v2/types";

export type Domain = "culture" | "living" | "landscape" | "mechanism" | "city";

export const DOMAIN: Record<Domain, { name: string; tint: string; accent: string; deep: string }> = {
  culture: { name: "Culture & performance", tint: "#fdebe4", accent: "#ec7a5c", deep: "#b4432a" },
  living: { name: "Living systems", tint: "#e8f1e1", accent: "#86ad6e", deep: "#4c7a3d" },
  landscape: { name: "Landscape & climate", tint: "#e0eff0", accent: "#56a7ab", deep: "#2b6d72" },
  mechanism: { name: "Machines & engineering", tint: "#e7eafc", accent: "#6476ea", deep: "#293fd5" },
  city: { name: "Cities & places", tint: "#fbefd2", accent: "#e3b146", deep: "#94700f" },
};

export const DOMAIN_OF: Record<IconKey, Domain> = {
  theatre: "culture", music: "culture", book: "culture", game: "culture", light: "culture",
  hive: "living", octopus: "living", bird: "living", shell: "living", lungs: "living", seed: "living",
  leaf: "landscape", tree: "landscape", mountain: "landscape", wave: "landscape", water: "landscape",
  ice: "landscape", cloud: "landscape", sun: "landscape",
  gear: "mechanism", car: "mechanism", ship: "mechanism", bridge: "mechanism", compass: "mechanism",
  puzzle: "mechanism", loom: "mechanism", spark: "mechanism",
  city: "city", market: "city", hill: "city",
};

type P = { a: string; t: string; d: string };
const K = "#1c1d24";
const line = { fill: "none", stroke: K, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const ink = (w = 1.6) => ({ stroke: K, strokeWidth: w, strokeLinejoin: "round" as const, strokeLinecap: "round" as const });

const ART: Record<IconKey, (p: P) => React.ReactNode> = {
  theatre: ({ a, t, d }) => (
    <>
      <path d="M10 54V20Q32 6 54 20v34" fill={t} {...ink()} />
      <path d="M10 20q6 10 2 34h-2zM54 20q-6 10-2 34h2z" fill={a} {...ink(1.3)} />
      <path d="M10 20q11 9 22 0 11 9 22 0" fill="none" stroke={d} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16 46h32v8H16z" fill={a} opacity=".35" />
      <path d="M14 46h36" {...line} />
      <circle cx="26" cy="38" r="3" fill={K} /><path d="M26 41v5M23 43h6" {...line} strokeWidth={1.3} />
      <circle cx="38" cy="38" r="3" fill={d} /><path d="M38 41v5M35 43h6" {...line} strokeWidth={1.3} />
    </>
  ),
  music: ({ a, t, d }) => (
    <>
      <path d="M8 20h48M8 27h48M8 34h48M8 41h48" stroke={d} strokeOpacity=".35" strokeWidth="1" />
      <ellipse cx="22" cy="45" rx="6" ry="4.5" transform="rotate(-20 22 45)" fill={a} {...ink()} />
      <ellipse cx="42" cy="40" rx="6" ry="4.5" transform="rotate(-20 42 40)" fill={a} {...ink()} />
      <path d="M27.5 43V16l20-5v27" {...line} strokeWidth={1.8} />
      <path d="M27.5 16l20-5v6l-20 5z" fill={K} />
      <circle cx="14" cy="14" r="5" fill={t} stroke={d} strokeWidth="1.2" />
    </>
  ),
  book: ({ a, t, d }) => (
    <>
      <path d="M32 18C24 12 14 12 6 14v34c8-2 18-2 26 4 8-6 18-6 26-4V14c-8-2-18-2-26 4z" fill={t} {...ink()} />
      <path d="M32 18v34" {...line} />
      <path d="M11 22c6-1 11 0 16 2M11 28c6-1 11 0 16 2M11 34c6-1 11 0 16 2" stroke={d} strokeWidth="1.2" strokeLinecap="round" opacity=".6" />
      <path d="M37 24c6-2 11-2 16-1v14c-5-1-10-1-16 1z" fill={a} {...ink(1.2)} />
      <path d="M44 12v12l3-2 3 2V12" fill={d} />
    </>
  ),
  game: ({ a, t, d }) => (
    <>
      <path d="M18 22h28c7 0 11 6 12 14 1 9-2 14-7 14-4 0-6-4-9-7H22c-3 3-5 7-9 7-5 0-8-5-7-14 1-8 5-14 12-14z" fill={a} {...ink()} />
      <path d="M17 30v10M12 35h10" stroke={K} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="44" cy="31" r="2.6" fill={t} stroke={K} /><circle cx="50" cy="36" r="2.6" fill={d} stroke={K} />
      <circle cx="38" cy="36" r="2.6" fill={t} stroke={K} /><circle cx="44" cy="41" r="2.6" fill={t} stroke={K} />
      <path d="M28 22v-6h8v6" {...line} />
    </>
  ),
  light: ({ a, t, d }) => (
    <>
      <circle cx="32" cy="27" r="20" fill={t} />
      <path d="M22 30a12 12 0 1 1 20 0c-3 4-4 7-4 11H26c0-4-1-7-4-11z" fill={a} {...ink()} />
      <path d="M27 41h10M27 46h10M29 51h6" {...line} />
      <path d="M28 30l4-5 4 5" stroke={d} strokeWidth="1.5" fill="none" />
      <path d="M32 3v5M12 12l4 3M52 12l-4 3M6 28h5M53 28h5" {...line} stroke={d} />
    </>
  ),
  hive: ({ a, t, d }) => {
    const hex = (x: number, y: number, f: string) => (
      <path key={`${x}${y}`} d={`M${x - 8} ${y}l4-7h8l4 7-4 7h-8z`} fill={f} {...ink(1.3)} />
    );
    return (
      <>
        {hex(22, 24, a)}{hex(34, 31, t)}{hex(22, 38, t)}{hex(34, 45, a)}{hex(46, 24, t)}{hex(46, 38, a)}
        <ellipse cx="50" cy="12" rx="5" ry="3.5" fill={d} stroke={K} />
        <path d="M48 9q-3-5 1-6M52 9q3-5-1-6" {...line} strokeWidth={1.1} />
        <path d="M49 10v4M51 10v4" stroke={K} strokeWidth="1" />
      </>
    );
  },
  octopus: ({ a, t, d }) => (
    <>
      <path d="M32 8c10 0 16 7 16 16 0 6-3 10-6 12H22c-3-2-6-6-6-12 0-9 6-16 16-16z" fill={a} {...ink()} />
      {[-15, -9, -3, 3, 9, 15].map((o, i) => (
        <path key={i} d={`M${32 + o * 0.6} 35c${o * 0.2} 6 ${o * 0.9} 9 ${o * 0.9 + (o > 0 ? 3 : -3)} 15s${o > 0 ? 4 : -4} 3 ${o > 0 ? 5 : -5} -1`} fill="none" stroke={K} strokeWidth="2.2" strokeLinecap="round" />
      ))}
      <circle cx="27" cy="23" r="3.4" fill={t} stroke={K} /><circle cx="37" cy="23" r="3.4" fill={t} stroke={K} />
      <circle cx="27.6" cy="23.6" r="1.4" fill={K} /><circle cx="37.6" cy="23.6" r="1.4" fill={K} />
      <circle cx="26" cy="13" r="2" fill={d} opacity=".5" /><circle cx="39" cy="15" r="1.4" fill={d} opacity=".5" />
    </>
  ),
  bird: ({ a, t, d }) => (
    <>
      <path d="M6 50c14 2 30-2 44-12" stroke={d} strokeWidth="1.4" fill="none" strokeLinecap="round" opacity=".5" />
      <path d="M14 34c6-12 18-16 28-12l8-4-2 8c2 10-6 18-18 18-8 0-13-4-16-10z" fill={a} {...ink()} />
      <path d="M22 32c6 2 12 1 18-6-6 12-14 14-22 12" fill={t} {...ink(1.2)} />
      <circle cx="44" cy="23" r="1.6" fill={K} />
      <path d="M50 18l7 1-6 3" fill={d} {...ink(1.1)} />
      <path d="M24 44l-2 6M30 44l1 6" {...line} />
    </>
  ),
  shell: ({ a, t, d }) => (
    <>
      <path d="M32 54C16 54 6 44 6 31 6 18 16 9 29 9c11 0 19 8 19 18 0 9-7 15-15 15-7 0-12-5-12-11 0-6 4-9 9-9 4 0 7 3 7 6" fill={t} {...ink()} />
      <path d="M48 27c0 9-7 15-15 15-7 0-12-5-12-11" fill="none" stroke={a} strokeWidth="5" strokeLinecap="round" opacity=".7" />
      <path d="M29 9l-1 12M14 16l9 9M8 30l13 1M13 45l10-7M29 54l3-12" stroke={d} strokeWidth="1.1" opacity=".6" />
      <path d="M32 54h24" {...line} />
    </>
  ),
  lungs: ({ a, t, d }) => (
    <>
      <path d="M32 8v18M32 26l-6 6M32 26l6 6" {...line} strokeWidth={2} />
      <path d="M26 22c-8-4-16 4-18 16-2 10 2 16 8 16 8 0 10-8 10-16z" fill={a} {...ink()} />
      <path d="M38 22c8-4 16 4 18 16 2 10-2 16-8 16-8 0-10-8-10-16z" fill={t} {...ink()} />
      <path d="M17 34l5 4M15 42l6 1M47 34l-5 4M49 42l-6 1" stroke={d} strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
  seed: ({ a, t, d }) => (
    <>
      <path d="M8 50h48" {...line} />
      <path d="M8 50q24 8 48 0v6H8z" fill={t} />
      <ellipse cx="32" cy="46" rx="9" ry="6" fill={a} {...ink()} />
      <path d="M32 40C32 28 30 22 26 16M32 34c3-8 10-12 16-12" {...line} />
      <path d="M26 16c-8 0-12-5-12-10 7 0 12 3 12 10z" fill={d} {...ink(1.2)} />
      <path d="M48 22c0-7 4-11 10-11 0 7-4 11-10 11z" fill={a} {...ink(1.2)} />
    </>
  ),
  leaf: ({ a, t, d }) => (
    <>
      <path d="M12 52C10 30 24 12 54 10c0 28-16 44-42 42z" fill={a} {...ink()} />
      <path d="M12 52L46 18" {...line} />
      <path d="M22 42l-2-10M28 36l-1-12M34 30l1-10M24 40l12 1M30 34l12 1M36 28l10 0" stroke={t} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M8 56l6-6" {...line} stroke={d} strokeWidth={2.4} />
    </>
  ),
  tree: ({ a, t, d }) => (
    <>
      <path d="M30 56V36l-6-6M34 56V34l7-7" {...line} strokeWidth={2} />
      <circle cx="22" cy="26" r="12" fill={a} {...ink()} />
      <circle cx="40" cy="22" r="13" fill={t} {...ink()} />
      <circle cx="32" cy="14" r="10" fill={a} {...ink()} />
      <circle cx="38" cy="18" r="2" fill={d} /><circle cx="22" cy="24" r="1.6" fill={d} />
      <path d="M16 56h32" {...line} />
    </>
  ),
  mountain: ({ a, t, d }) => (
    <>
      <path d="M4 52L24 18l10 16 8-10 18 28z" fill={a} {...ink()} />
      <path d="M24 18l-6 10 4-2 3 3 4-3z" fill={t} {...ink(1.1)} />
      <path d="M42 24l-4 6 3-1 3 2 2-2z" fill={t} {...ink(1.1)} />
      <circle cx="50" cy="12" r="5" fill={d} opacity=".85" />
      <path d="M4 52h56" {...line} />
    </>
  ),
  wave: ({ a, t, d }) => (
    <>
      <path d="M4 50c6 0 8-4 8-12C12 22 24 10 38 10c10 0 18 6 18 14-6-6-16-4-16 6 0 6 4 10 10 10H60v12z" fill={a} {...ink()} />
      <path d="M38 10c-8 4-12 12-10 22" stroke={t} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M44 24c3-3 8-3 11 0" stroke={d} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <circle cx="52" cy="14" r="1.4" fill={d} /><circle cx="58" cy="19" r="1" fill={d} />
    </>
  ),
  water: ({ a, t, d }) => (
    <>
      <ellipse cx="32" cy="52" rx="24" ry="5" fill={t} stroke={d} strokeWidth="1.2" />
      <ellipse cx="32" cy="52" rx="13" ry="2.6" fill="none" stroke={d} strokeWidth="1.2" />
      <path d="M32 6c8 12 14 20 14 28a14 14 0 0 1-28 0c0-8 6-16 14-28z" fill={a} {...ink()} />
      <path d="M25 32c0 5 3 8 7 9" stroke={t} strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </>
  ),
  ice: ({ a, t, d }) => (
    <>
      <path d="M4 30h56v28H4z" fill={t} opacity=".8" />
      <path d="M18 30l8-18 6 6 5-9 9 21z" fill="#ffffff" {...ink()} />
      <path d="M12 30l-2 12 10 12h20l10-10-4-14z" fill={a} {...ink(1.3)} opacity=".95" />
      <path d="M4 30h56" stroke={d} strokeWidth="1.6" strokeDasharray="4 3" />
      <path d="M26 12l2 8M37 9l-1 9" stroke={d} strokeWidth="1" opacity=".6" />
    </>
  ),
  cloud: ({ a, t, d }) => (
    <>
      <path d="M16 38a10 10 0 0 1 2-20 14 14 0 0 1 26-2 10 10 0 0 1 4 22z" fill={t} {...ink()} />
      <path d="M22 30a8 8 0 0 1 14-4" stroke={a} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M22 44l-3 7M32 44l-3 9M42 44l-3 7" stroke={d} strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  sun: ({ a, t, d }) => (
    <>
      <circle cx="32" cy="32" r="22" fill={t} />
      <circle cx="32" cy="32" r="12" fill={a} {...ink()} />
      {Array.from({ length: 8 }, (_, i) => {
        const r = (i * Math.PI) / 4;
        return <path key={i} d={`M${32 + Math.cos(r) * 17} ${32 + Math.sin(r) * 17}L${32 + Math.cos(r) * 25} ${32 + Math.sin(r) * 25}`} stroke={i % 2 ? d : K} strokeWidth="2" strokeLinecap="round" />;
      })}
    </>
  ),
  gear: ({ a, t, d }) => {
    const g = (cx: number, cy: number, r: number, n: number, f: string) => {
      let s = "";
      for (let i = 0; i < n * 2; i++) {
        const ang = (i / (n * 2)) * Math.PI * 2;
        const rr = i % 2 ? r : r + r * 0.22;
        s += `${i ? "L" : "M"}${(cx + rr * Math.cos(ang)).toFixed(1)} ${(cy + rr * Math.sin(ang)).toFixed(1)}`;
      }
      return (
        <g key={`${cx}`}>
          <path d={`${s}Z`} fill={f} {...ink(1.4)} />
          <circle cx={cx} cy={cy} r={r * 0.32} fill="#fff" stroke={K} strokeWidth="1.3" />
        </g>
      );
    };
    return (
      <>
        <circle cx="32" cy="32" r="27" fill={t} />
        {g(25, 27, 13, 10, a)}{g(43, 40, 9, 8, d)}{g(22, 47, 5.5, 6, "#ffffff")}
      </>
    );
  },
  car: ({ a, t, d }) => (
    <>
      <path d="M4 40c0-5 3-7 8-8l10-8c4-3 8-4 14-4h6c6 0 10 4 14 10 4 1 6 4 6 8v4H4z" fill={a} {...ink()} />
      <path d="M22 30l6-5c2-1 5-2 8-2h4c3 0 5 2 8 7z" fill={t} {...ink(1.2)} />
      <circle cx="18" cy="44" r="6" fill={K} /><circle cx="18" cy="44" r="2.4" fill={t} />
      <circle cx="48" cy="44" r="6" fill={K} /><circle cx="48" cy="44" r="2.4" fill={t} />
      <path d="M6 36h8M56 36h4" stroke={d} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  ship: ({ a, t, d }) => (
    <>
      <path d="M2 50q8 4 15 0 8 4 15 0 8 4 15 0 8 4 15 0" stroke={d} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M6 38h52l-7 10H13z" fill={a} {...ink()} />
      <path d="M14 38V30h34v8M18 30v-6h22v6" fill={t} {...ink(1.3)} />
      <path d="M22 24v-8h6v8M32 24v-8h6v8" fill={d} {...ink(1.2)} />
      {[18, 24, 30, 36, 42].map((x) => <circle key={x} cx={x} cy="34" r="1.3" fill={K} />)}
    </>
  ),
  bridge: ({ a, t, d }) => (
    <>
      <path d="M2 44h60v4H2z" fill={a} {...ink(1.3)} />
      <path d="M16 54V12M48 54V12" stroke={K} strokeWidth="3" strokeLinecap="round" />
      <path d="M2 30Q16 12 16 12Q32 38 48 12Q48 12 62 30" fill="none" stroke={d} strokeWidth="2" />
      {[22, 27, 32, 37, 42].map((x) => <path key={x} d={`M${x} ${30 - Math.abs(32 - x) * 0.9}V44`} stroke={K} strokeWidth="1" />)}
      <path d="M2 54q15-6 30 0t30 0" fill={t} />
    </>
  ),
  compass: ({ a, t, d }) => (
    <>
      <circle cx="32" cy="32" r="24" fill={t} {...ink()} />
      <circle cx="32" cy="32" r="19" fill="none" stroke={d} strokeWidth="1" strokeDasharray="1 3" />
      <path d="M32 12l5 20-5 3-5-3z" fill={a} {...ink(1.2)} />
      <path d="M32 52l-5-20 5-3 5 3z" fill="#fff" {...ink(1.2)} />
      <circle cx="32" cy="32" r="2.4" fill={K} />
      <path d="M32 4v4M32 56v4M4 32h4M56 32h4" {...line} />
    </>
  ),
  puzzle: ({ a, t, d }) => (
    <>
      <path d="M8 10h16a5 5 0 1 1 8 0h8v14a5 5 0 1 0 0 8v8H30a5 5 0 1 0-8 0H8z" fill={a} {...ink()} />
      <path d="M36 36h20v20H40v-6a5 5 0 1 0-4 0z" fill={t} {...ink()} transform="translate(2 -2)" />
      <path d="M44 14l6-4 4 6" stroke={d} strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </>
  ),
  loom: ({ a, t, d }) => (
    <>
      <rect x="8" y="8" width="48" height="48" rx="4" fill={t} />
      {[14, 24, 34, 44].map((x, i) => <rect key={x} x={x} y="8" width="6" height="48" fill={i % 2 ? a : "#fff"} stroke={K} strokeWidth="1" />)}
      {[14, 26, 38].map((y, i) => (
        <path key={y} d={`M8 ${y + 3}h48`} stroke={i % 2 ? K : d} strokeWidth="6" strokeDasharray="10 10" strokeDashoffset={i % 2 ? 10 : 0} />
      ))}
      <rect x="8" y="8" width="48" height="48" rx="4" fill="none" {...ink()} />
    </>
  ),
  spark: ({ a, t, d }) => (
    <>
      <circle cx="32" cy="32" r="24" fill={t} />
      <path d="M36 4L16 36h14l-4 24 22-34H34z" fill={a} {...ink()} />
      <path d="M8 14l4 3M56 46l-4-3M54 12l-3 4" stroke={d} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  city: ({ a, t, d }) => (
    <>
      <circle cx="46" cy="16" r="8" fill={t} />
      <path d="M6 56V30h10v26M16 56V18h12v38M28 56V36h8v20M36 56V24h12v32M48 56V34h10v22" fill={t} {...ink(1.3)} />
      <path d="M16 18h12v38H16zM36 24h12v32H36z" fill={a} {...ink(1.3)} />
      {[22, 28, 34, 40, 46].map((y) => <path key={y} d={`M19 ${y}h2M23 ${y}h2M39 ${y + 2}h2M43 ${y + 2}h2`} stroke={K} strokeWidth="1.4" />)}
      <path d="M22 18v-6" stroke={d} strokeWidth="2" />
      <path d="M4 56h56" {...line} />
    </>
  ),
  market: ({ a, t, d }) => (
    <>
      <path d="M8 22l6-12h36l6 12z" fill={t} {...ink()} />
      <path d="M8 22h48v4a6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0z" fill={a} {...ink()} />
      <path d="M20 22l2-12M32 22V10M44 22l-2-12" stroke={K} strokeWidth="1.1" />
      <path d="M12 30v24M52 30v24M8 54h48" {...line} />
      <circle cx="22" cy="44" r="4" fill={d} stroke={K} /><circle cx="31" cy="45" r="4" fill={a} stroke={K} /><circle cx="40" cy="44" r="4" fill={t} stroke={K} />
      <path d="M16 48h32" {...line} />
    </>
  ),
  hill: ({ a, t, d }) => (
    <>
      <path d="M2 58c6-14 16-30 30-30s24 16 30 30z" fill={a} {...ink()} />
      {[
        [10, 46, 9, 8], [19, 40, 8, 9], [44, 40, 8, 9], [52, 46, 9, 8],
        [26, 33, 7, 10], [38, 33, 7, 10],
      ].map(([x, y, w, h], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={h} fill={i % 2 ? "#fff" : t} {...ink(1.1)} />
          <path d={`M${x - 1} ${y}l${w / 2 + 1} -4 ${w / 2 + 1} 4`} fill={d} {...ink(1)} />
          <rect x={x + w / 2 - 1.2} y={y + h - 4} width="2.4" height="4" fill={K} />
        </g>
      ))}
      <rect x="30" y="14" width="5" height="16" fill="#fff" {...ink(1.1)} />
      <path d="M29 14l3.5-5 3.5 5" fill={d} {...ink(1)} />
      <circle cx="32.5" cy="19" r="1.2" fill={K} />
      <circle cx="52" cy="12" r="4" fill={d} opacity=".55" />
    </>
  ),
};

export function Illustration({ icon, palette, className = "h-14 w-14" }: { icon: IconKey; palette?: Domain | "human"; className?: string }) {
  const dom = palette === "human" ? null : DOMAIN[palette ?? DOMAIN_OF[icon] ?? "mechanism"];
  const p: P = dom ? { a: dom.accent, t: dom.tint, d: dom.deep } : { a: "#f1cf54", t: "#fdf6dc", d: "#c79a14" };
  const draw = ART[icon] ?? ART.spark;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      {draw(p)}
    </svg>
  );
}
