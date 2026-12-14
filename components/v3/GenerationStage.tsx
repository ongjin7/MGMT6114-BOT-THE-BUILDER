"use client";
/**
 * The "BOT at work" stage shown while something is being generated.
 * Steps map to REAL request boundaries (text call → sketch → image → download);
 * no percentages or invented progress. Local SVG/CSS only.
 */
import { useEffect, useState, type ReactNode } from "react";

/**
 * One real operation (or milestone) of a generation. `variants` are alternative descriptions of the SAME
 * running operation, shown in turn while it is active — never as separate completed steps.
 */
export type StageStep = { label: string; state: "done" | "active" | "pending"; variants?: string[] };

const K = "#1c1d24";
const COBALT = "#293fd5";
const YEL = "#f1cf54";

const CYCLE = 8.4; // seconds for one full drawing, then it starts a fresh sheet

/**
 * BOT at a drafting board, drawing an isometric building: each volume's linework is
 * pencilled in stroke by stroke, then its faces are washed in, bottom to top (loops).
 */
export function BotAtWork({ className = "", annotation = "Let's build!" }: { className?: string; annotation?: string }) {
  const block = (x: number, y: number, w: number, h: number, i: number, accent = false) => {
    const d = w * 0.5;
    const faces = [
      { d: `M${x} ${y} v${h} l${w} ${d} v${-h}z`, fill: accent ? "#6476ea" : "#f1ede3" },
      { d: `M${x + w} ${y + d} v${h} l${w} ${-d} v${-h}z`, fill: accent ? COBALT : "url(#gs-hatch)" },
      { d: `M${x} ${y} l${w} ${-d} l${w} ${d} l${-w} ${d}z`, fill: accent ? "#a9b4f5" : "#ffffff" },
    ];
    const t0 = 0.5 + i * 0.95; // each volume starts after the previous one is drawn
    return (
      <g key={i}>
        {faces.map((f, k) => (
          <path key={`f${k}`} d={f.d} fill={f.fill} stroke="none" style={{ animation: `gs-wash ${CYCLE}s ease-out ${t0 + 0.55}s infinite both` }} />
        ))}
        {faces.map((f, k) => (
          <path
            key={`l${k}`}
            d={f.d}
            fill="none"
            stroke={K}
            strokeWidth="1.6"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray="1"
            style={{ animation: `gs-pencil ${CYCLE}s ease-in-out ${t0 + k * 0.15}s infinite both` }}
          />
        ))}
      </g>
    );
  };
  return (
    <svg viewBox="0 0 520 380" className={className} aria-hidden>
      <defs>
        <pattern id="gs-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="5" height="5" fill="#e4dfd3" />
          <path d="M0 0V5" stroke={K} strokeWidth=".7" opacity=".45" />
        </pattern>
        <pattern id="gs-grid" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M14 0H0V14" fill="none" stroke="#e6e1d4" strokeWidth="1" />
        </pattern>
      </defs>
      {/* drafting board */}
      <g transform="rotate(-4 340 200)">
        <rect x="210" y="40" width="270" height="290" rx="6" fill="#fbfaf6" stroke={K} strokeWidth="1.5" />
        <rect x="210" y="40" width="270" height="290" rx="6" fill="url(#gs-grid)" opacity=".8" />
        <rect x="222" y="30" width="50" height="18" fill={YEL} opacity=".55" transform="rotate(-8 247 39)" />
        {/* construction lines, sketched in a loop */}
        <path d="M232 292 L460 292 M250 300 L330 252 M430 300 L360 252" stroke={COBALT} strokeWidth=".8" strokeDasharray="3 4" opacity=".5" fill="none" />
        <path d="M244 296 L452 296" stroke={K} strokeWidth="1.2" fill="none" pathLength={1} strokeDasharray="1" style={{ animation: `gs-pencil ${CYCLE}s ease-in-out 0s infinite both` }} />
        {/* the building, assembling */}
        {block(268, 250, 56, 34, 0)}
        {block(324, 222, 56, 34, 1)}
        {block(296, 206, 44, 30, 2)}
        {block(306, 168, 34, 36, 3)}
        {block(356, 196, 40, 28, 4, true)}
        {block(316, 132, 26, 34, 5)}
        {[[284, 240], [300, 232], [340, 212], [372, 186], [318, 196]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4.5" fill="#86ad6e" stroke={K} strokeWidth=".8" style={{ animation: `gs-wash ${CYCLE}s ease-out ${6.4 + i * 0.12}s infinite both` }} />
        ))}
        <text x="380" y="92" transform="rotate(-5 380 92)" style={{ font: "24px var(--font-caveat), cursive" }} fill="#e2402a">{annotation}</text>
      </g>

      {/* BOT */}
      <g className="animate-[bob_2.4s_ease-in-out_infinite]" style={{ transformOrigin: "120px 300px" }}>
        <path d="M168 268 C 196 258, 214 232, 236 214" stroke={COBALT} strokeWidth="12" strokeLinecap="round" fill="none" />
        <path d="M168 268 C 196 258, 214 232, 236 214" stroke={K} strokeWidth="2" fill="none" />
        <g className="animate-[scribble2_0.9s_ease-in-out_infinite]">
          <rect x="232" y="180" width="8" height="30" rx="1" fill={YEL} stroke={K} strokeWidth="1.6" transform="rotate(-35 236 210)" />
          <path d="M232 210 L236 219 L240 210z" fill="#efe9dc" stroke={K} strokeWidth="1.4" transform="rotate(-35 236 210)" />
        </g>
        <path d="M74 270 C 50 254, 42 228, 52 206" stroke={COBALT} strokeWidth="12" strokeLinecap="round" fill="none" />
        <path d="M74 270 C 50 254, 42 228, 52 206" stroke={K} strokeWidth="2" fill="none" />
        <circle cx="54" cy="200" r="9" fill={YEL} stroke={K} strokeWidth="2" />
        {/* antenna */}
        <path d="M120 150 V128" stroke={K} strokeWidth="3" strokeLinecap="round" />
        <path d="M120 106 l11 11 l-11 11 l-11 -11z" fill={YEL} stroke={K} strokeWidth="3" strokeLinejoin="round" className="animate-pulse" />
        {/* head */}
        <rect x="60" y="150" width="120" height="72" rx="22" fill="#ffffff" stroke={K} strokeWidth="3" />
        <g className="animate-[blink_4s_ease-in-out_infinite]" style={{ transformOrigin: "98px 186px" }}>
          <circle cx="98" cy="186" r="19" fill="#ffffff" stroke={K} strokeWidth="3" />
          <circle cx="104" cy="183" r="11" fill={COBALT} className="animate-[look_3.2s_ease-in-out_infinite]" />
          <circle cx="108" cy="179" r="3.4" fill="#ffffff" />
        </g>
        <path d="M134 182 q9 -9 18 0" stroke={K} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M108 206 q16 11 34 0" stroke={K} strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="160" cy="198" r="5" fill={YEL} opacity=".8" />
        {/* body */}
        <rect x="72" y="230" width="96" height="70" rx="12" fill={COBALT} stroke={K} strokeWidth="3" />
        <rect x="84" y="242" width="36" height="30" rx="4" fill="#cbd1f7" stroke={K} strokeWidth="2.4" />
        <path d="M102 248 l9 5 v10 l-9 5 l-9 -5 v-10z" fill="#ffffff" stroke={K} strokeWidth="2" />
        <circle cx="148" cy="250" r="6" fill={YEL} stroke={K} strokeWidth="2.4" className="animate-pulse" />
        <path d="M136 268 H158 M136 279 H152" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
        <path d="M120 300 V318 M120 318 L92 346 M120 318 L148 346 M120 318 V346" stroke={K} strokeWidth="3" strokeLinecap="round" />
      </g>
      <ellipse cx="120" cy="350" rx="66" ry="7" fill={K} opacity=".08" />
    </svg>
  );
}

export function GenerationStage({
  title,
  steps,
  note,
  error,
  actions,
  annotation,
  expectMs = 60_000,
  slowText,
  slowActions,
}: {
  title: string;
  steps: StageStep[];
  note?: string;
  error?: string | null;
  actions?: ReactNode;
  /** Handwritten note on BOT's drawing board — one per stage. */
  annotation?: string;
  /** When the active step should normally be done; after that an honest "still working" note appears. */
  expectMs?: number;
  slowText?: string;
  /** Recovery actions offered once the active step runs long (never shown sooner). */
  slowActions?: ReactNode;
}) {
  // An honest "still working" note when a step runs long — no fake progress.
  const activeStep = steps.find((st) => st.state === "active");
  const active = activeStep?.label ?? "";
  const [slow, setSlow] = useState<string | null>(null);
  useEffect(() => {
    if (error) return;
    const t = setTimeout(() => setSlow(active), expectMs);
    return () => clearTimeout(t);
  }, [active, error, expectMs]);
  const isSlow = !error && slow === active && !!active;
  // Rotate descriptions of the running operation (all true of it), gently.
  const variants = activeStep?.variants?.length ? [activeStep.label, ...activeStep.variants] : null;
  const [vi, setVi] = useState(0);
  useEffect(() => {
    if (!variants || error) return;
    const t = setInterval(() => setVi((n) => n + 1), 5200);
    return () => clearInterval(t);
  }, [variants?.length, error]); // eslint-disable-line react-hooks/exhaustive-deps
  // The browser lost its connection: say so instead of looking frozen. Work already sent keeps running on the server.
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return (
    <section className="mx-auto mt-4 grid min-h-[62vh] max-w-6xl items-center gap-8 md:grid-cols-[1.35fr_1fr]" role="status" aria-live="polite">
      <BotAtWork className="mx-auto w-full max-w-[680px]" annotation={annotation} />
      <div>
        <h2 className="font-display text-[clamp(2.2rem,4.4vw,3.6rem)] font-extrabold leading-[0.95] tracking-[-0.01em]">{error ? "Something interrupted BOT." : title}</h2>
        <ol className="mt-6 space-y-3">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-[1.15rem]">
              <span
                aria-hidden
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${
                  s.state === "done" ? "bg-cobalt text-white" : s.state === "active" ? (error ? "bg-route text-white" : "bg-signal text-ink") : "ring-2 ring-ink/15"
                }`}
              >
                {s.state === "done" ? "✓" : s.state === "active" ? (error ? "!" : <span className="h-2.5 w-2.5 animate-ping rounded-full bg-ink" />) : null}
              </span>
              <span className={s.state === "pending" ? "text-ink-3" : s.state === "active" ? "font-semibold text-ink" : "text-ink-2"}>
                {s.state === "active" && variants ? (
                  <span key={vi} className="animate-rise inline-block">{variants[vi % variants.length]}</span>
                ) : (
                  s.label
                )}
              </span>
              <span className="sr-only">{s.state === "done" ? "(done)" : s.state === "active" ? (error ? "(failed)" : "(in progress)") : "(next)"}</span>
            </li>
          ))}
        </ol>
        {error ? (
          <p className="mt-5 max-w-md text-[0.98rem] text-ink-2">{error}</p>
        ) : offline ? (
          <p className="mt-5 max-w-md rounded-xl bg-[#fde7e2] px-4 py-3 text-[0.98rem] text-ink">You&apos;re offline. Anything BOT already started keeps going on the server — this page will catch up when your connection returns.</p>
        ) : isSlow ? (
          <p className="mt-5 max-w-md text-[0.98rem] text-ink-2">{slowText ?? "Taking a little longer than expected. BOT is still working — if it can't finish, you'll see what happened and how to continue. Your earlier work is saved."}</p>
        ) : note ? (
          <p className="mt-5 text-sm text-ink-2">{note}</p>
        ) : null}
        {(actions || (isSlow && slowActions)) && <div className="mt-6 flex flex-wrap gap-3">{actions}{isSlow && slowActions}</div>}
      </div>
    </section>
  );
}
