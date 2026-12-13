/** BOT mascot, wordmark and isometric illustrations — drawn from the report's identity. */

export function BotMascot({ className = "", mood = "idle" }: { className?: string; mood?: "idle" | "thinking" }) {
  return (
    <svg viewBox="0 0 120 150" className={className} aria-hidden="true">
      <g stroke="#1c1d24" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        {/* antenna */}
        <line x1="60" y1="20" x2="60" y2="32" />
        <path d="M60 4 L68 12 L60 20 L52 12 Z" fill="#f1cf54" />
        {/* head */}
        <rect x="24" y="32" width="72" height="40" rx="12" fill="#fff" />
        <circle cx="48" cy="52" r="11" fill="#fff" />
        <circle cx="48" cy="52" r="7" fill="#293fd5" className={mood === "thinking" ? "origin-center animate-pulse" : ""} />
        <circle cx="50" cy="50" r="2" fill="#fff" stroke="none" />
        <line x1="70" y1="52" x2="82" y2="52" />
        {/* body */}
        <rect x="32" y="78" width="56" height="40" rx="8" fill="#293fd5" />
        <rect x="40" y="86" width="22" height="18" rx="3" fill="#cbd1f7" />
        <path d="M51 90 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7 z" fill="#fff" strokeWidth="2" />
        <circle cx="76" cy="90" r="4" fill="#f1cf54" />
        <line x1="68" y1="100" x2="82" y2="100" stroke="#fff" />
        <line x1="68" y1="107" x2="80" y2="107" stroke="#fff" />
        {/* tripod */}
        <line x1="60" y1="118" x2="60" y2="130" />
        <line x1="60" y1="130" x2="40" y2="146" />
        <line x1="60" y1="130" x2="80" y2="146" />
        <line x1="60" y1="130" x2="60" y2="146" />
      </g>
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <BotMascot className={compact ? "h-8 w-7" : "h-10 w-8"} />
      <span className="leading-none">
        <span className="display block text-[1.35rem] text-cobalt">BOT</span>
        <span className="display block text-[0.8rem] tracking-[0.06em] text-ink">the Builder</span>
      </span>
    </span>
  );
}

/** Isometric skyline: sketch houses → white towers → cobalt city, linked by the red route. */
export function IsoCity({ className = "" }: { className?: string }) {
  const tower = (x: number, y: number, h: number, w: number, fill: string, side: string, top: string, key: string) => {
    const d = w * 0.5;
    return (
      <g key={key} stroke="#1c1d24" strokeWidth="1.2" strokeLinejoin="round">
        <path d={`M${x} ${y} l${w} ${d} v${-h} l${-w} ${-d} z`} fill={fill} />
        <path d={`M${x + w} ${y + d} l${w} ${-d} v${-h} l${-w} ${d} z`} fill={side} />
        <path d={`M${x} ${y - h} l${w} ${d} l${w} ${-d} l${-w} ${-d} z`} fill={top} />
        {Array.from({ length: Math.floor(h / 14) }, (_, i) => (
          <line key={i} x1={x + 3} y1={y - 8 - i * 14 + 2} x2={x + w - 3} y2={y - 8 - i * 14 + d - 1} strokeWidth="0.6" opacity="0.5" />
        ))}
      </g>
    );
  };
  return (
    <svg viewBox="0 0 520 300" className={className} aria-hidden="true">
      <g opacity="0.9">
        {tower(40, 250, 26, 22, "#fbfaf6", "#ece8de", "#fff", "h1")}
        {tower(86, 262, 22, 22, "#fbfaf6", "#ece8de", "#fff", "h2")}
        {tower(150, 236, 70, 26, "#fff", "#ece8de", "#fff", "w1")}
        {tower(200, 252, 96, 26, "#fff", "#e2e3f2", "#fff", "w2")}
        {tower(250, 230, 120, 28, "#cbd1f7", "#a0a3d3", "#edf0fd", "b0")}
        {tower(310, 214, 170, 30, "#293fd5", "#17258f", "#f1cf54", "b1")}
        {tower(372, 232, 140, 30, "#293fd5", "#17258f", "#cbd1f7", "b2")}
        {tower(430, 210, 196, 28, "#293fd5", "#17258f", "#f1cf54", "b3")}
      </g>
      <path
        d="M10 288 L70 276 L120 284 L190 262 L260 270 L330 246 L410 252 L500 222"
        fill="none"
        stroke="#e2402a"
        strokeWidth="2.5"
        strokeDasharray="400"
        className="animate-draw"
      />
      {[
        [70, 276],
        [190, 262],
        [330, 246],
        [500, 222],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="6" fill="#fbfaf6" stroke="#e2402a" strokeWidth="2.5" />
      ))}
    </svg>
  );
}
