"use client";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { ModeBadge } from "./ui";

/**
 * The mode badge doubles as the Live AI unlock. Demo Mode needs nothing; Live AI needs
 * the shared access code (checked on the server; a signed 24-hour cookie remembers it).
 */
export function ModeSwitch({ mode, unlockable, buildDemo = false }: { mode: "demo" | "live" | null; unlockable: boolean; buildDemo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  if (!mode) return null;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} className="inline-flex min-h-11 items-center rounded-[2px] focus-visible:outline-signal">
        <ModeBadge mode={buildDemo ? "demo" : mode} />
      </button>
      {open && (
        <div role="dialog" aria-label="AI mode" className="absolute right-0 top-10 z-40 w-80 animate-pop border-2 border-ink bg-sheet p-4 shadow-[5px_5px_0_#1c1d24]">
          {buildDemo ? (
            <>
              <div className="display text-2xl">Demo build</div>
              <p className="mt-1 text-sm text-ink-2">This build uses pre-generated demonstration content. No AI calls.</p>
              <p className="mt-2 text-sm text-ink-2">Live AI is unlocked: builds you start in Live AI Mode from My Studio use real generation.</p>
            </>
          ) : mode === "demo" ? (
            <>
              <div className="display text-2xl">Demo Mode</div>
              <p className="mt-1 text-sm text-ink-2">Pre-generated demonstration content. No AI calls.</p>
              {unlockable ? (
                <form
                  className="mt-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    setErr(null);
                    try {
                      await api.unlockLive(code);
                      window.location.reload();
                    } catch (e2) {
                      setErr(e2 instanceof ApiError ? e2.message : "Could not unlock.");
                      setBusy(false);
                    }
                  }}
                >
                  <label htmlFor="owner" className="eyebrow text-ink-2">Live AI access code</label>
                  <input id="owner" type="password" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1 w-full border-b-2 border-ink bg-transparent py-1.5 font-mono outline-none focus:border-cobalt" />
                  {err && <p className="mt-1 text-xs text-route">{err}</p>}
                  <button disabled={busy || !code} className="mt-3 w-full bg-ok py-2 font-mono text-xs uppercase tracking-wider text-white disabled:opacity-50">
                    Unlock Live AI
                  </button>
                  <p className="mt-2 text-[0.7rem] text-ink-3">Existing builds keep the mode they were made in. New builds use the new mode.</p>
                </form>
              ) : (
                <p className="mt-3 text-xs text-ink-3">Live AI isn&apos;t set up on this server yet.</p>
              )}
            </>
          ) : (
            <>
              <div className="display text-2xl text-ok">Live AI Mode</div>
              <p className="mt-1 text-sm text-ink-2">Real OpenAI generation. Each round uses about one AI call; images are made only on request.</p>
              <button
                onClick={async () => {
                  await api.lockLive().catch(() => {});
                  window.location.reload();
                }}
                className="mt-3 w-full border-2 border-ink py-2 font-mono text-xs uppercase tracking-wider hover:bg-white"
              >
                Return to Demo Mode
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
