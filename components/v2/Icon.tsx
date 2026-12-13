import type { IconKey } from "@/lib/v2/types";

/** Line icons drawn in the studio's blueprint style (24×24, stroke = currentColor). */
const P: Record<IconKey, React.ReactNode> = {
  theatre: (<><path d="M3 20V6l9-3 9 3v14" /><path d="M3 9c3 3 6 3 9 0 3 3 6 3 9 0" /><path d="M8 20v-5h8v5" /></>),
  leaf: (<><path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15z" /><path d="M5 19 14 10" /></>),
  hive: (<><path d="M8 3h8l4 7-4 7H8l-4-7z" /><path d="M12 7v6M9 10h6" /></>),
  car: (<><path d="M3 15l2-5h10l4 5v3H3z" /><circle cx="7" cy="18" r="2" /><circle cx="16" cy="18" r="2" /><path d="M7 10l2-3h4" /></>),
  hill: (<><path d="M2 20l7-9 4 5 3-3 6 7z" /><path d="M8 13h2v2H8zM13 15h2" /></>),
  gear: (<><circle cx="12" cy="12" r="3.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>),
  wave: (<><path d="M2 9c3-3 5-3 8 0s5 3 8 0 3-1 4 0" /><path d="M2 15c3-3 5-3 8 0s5 3 8 0 3-1 4 0" /></>),
  tree: (<><path d="M12 22v-7" /><path d="M5 15h14L12 3z" /><path d="M7 11h10" /></>),
  music: (<><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>),
  ship: (<><path d="M3 15h18l-3 5H6z" /><path d="M6 15V9h12v6M9 9V5h6v4" /></>),
  game: (<><rect x="3" y="7" width="18" height="11" rx="4" /><path d="M7 12h4M9 10v4" /><circle cx="16" cy="11" r="1" /><circle cx="18" cy="14" r="1" /></>),
  ice: (<><path d="M2 12h20" /><path d="M8 12l4-7 4 7" /><path d="M5 12l3 9h8l3-9" strokeDasharray="2 2" /></>),
  octopus: (<><path d="M6 11a6 6 0 0 1 12 0v3H6z" /><path d="M7 14c-1 3-3 4-4 4M10 14c0 4-1 6-2 7M14 14c0 4 1 6 2 7M17 14c1 3 3 4 4 4" /><circle cx="10" cy="10" r=".5" /><circle cx="14" cy="10" r=".5" /></>),
  bridge: (<><path d="M2 17h20" /><path d="M5 17V7M19 17V7" /><path d="M5 7c3 6 11 6 14 0" /><path d="M9 11v6M12 12v5M15 11v6" /></>),
  book: (<><path d="M4 5c3-1 5-1 8 1 3-2 5-2 8-1v14c-3-1-5-1-8 1-3-2-5-2-8-1z" /><path d="M12 6v14" /></>),
  market: (<><path d="M3 9l2-5h14l2 5" /><path d="M3 9c0 2 4 2 4 0 0 2 5 2 5 0 0 2 5 2 5 0 0 2 4 2 4 0" /><path d="M5 11v9h14v-9" /></>),
  bird: (<><path d="M2 12c4-1 6-4 10-4s5 3 10 1c-3 4-6 6-11 6-3 0-6-1-9-3z" /><path d="M12 8l-2-4" /></>),
  light: (<><path d="M9 21h6M10 18h4" /><path d="M12 3a6 6 0 0 1 3 11v4H9v-4A6 6 0 0 1 12 3z" /></>),
  water: (<><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" /></>),
  mountain: (<><path d="M2 20l7-12 4 6 3-4 6 10z" /><path d="M7 11l2 2 2-2" /></>),
  city: (<><path d="M3 21V10h5v11M8 21V4h7v17M15 21v-8h6v8" /><path d="M10 8h3M10 12h3M10 16h3" /></>),
  spark: (<><path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3" /></>),
  loom: (<><path d="M4 4v16M20 4v16M4 8h16M4 12h16M4 16h16" /><path d="M8 4v16M12 4v16M16 4v16" strokeOpacity=".4" /></>),
  shell: (<><path d="M4 18c0-8 4-14 8-14s8 6 8 14z" /><path d="M12 4v14M8 7l2 11M16 7l-2 11" /></>),
  cloud: (<><path d="M7 18h11a4 4 0 0 0 0-8 6 6 0 0 0-11-1 4.5 4.5 0 0 0 0 9z" /></>),
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>),
  lungs: (<><path d="M12 3v9" /><path d="M12 9c-2 0-3 1-4 3-2 3-3 7-3 8 2 0 6 0 6-3z" /><path d="M12 9c2 0 3 1 4 3 2 3 3 7 3 8-2 0-6 0-6-3z" /></>),
  puzzle: (<><path d="M4 4h6a2 2 0 1 1 4 0h6v6a2 2 0 1 0 0 4v6h-6a2 2 0 1 0-4 0H4v-6a2 2 0 1 1 0-4z" /></>),
  compass: (<><circle cx="12" cy="12" r="9" /><path d="M15 9l-2 5-4 1 2-5z" /></>),
  seed: (<><path d="M12 20c-5 0-7-5-7-9 4 0 7 3 7 9z" /><path d="M12 20c5 0 7-5 7-9-4 0-7 3-7 9z" /><path d="M12 20V7" /><circle cx="12" cy="5" r="2" /></>),
};

export function Icon({ name, className = "h-7 w-7" }: { name: IconKey; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name] ?? P.spark}
    </svg>
  );
}
