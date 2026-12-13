"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiError } from "@/lib/client/api";

/**
 * "Unlock Live AI": the shared access code is checked on the server, which sets a signed,
 * HttpOnly 24-hour cookie. The code never lives in the page or in browser storage.
 */
export function UnlockLiveModal({ open, onClose, onUnlocked }: { open: boolean; onClose: () => void; onUnlocked: () => void }) {
  // Mounted fresh on every open (field and error start empty), at the page root so no animated parent can offset it.
  return open && typeof document !== "undefined" ? createPortal(<Dialog onClose={onClose} onUnlocked={onUnlocked} />, document.body) : null;
}

function Dialog({ onClose, onUnlocked }: { onClose: () => void; onUnlocked: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-5 backdrop-blur-sm" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="unlock-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!code.trim() || busy) return;
          setBusy(true);
          setErr(null);
          try {
            await api.unlockLive(code.trim());
            setBusy(false);
            onUnlocked();
          } catch (e2) {
            setErr(e2 instanceof ApiError ? e2.message : "Couldn't check the code. Please try again.");
            setBusy(false);
          }
        }}
        className="w-full max-w-md animate-pop rounded-3xl bg-paper p-7 shadow-[0_40px_90px_-30px_rgba(20,20,40,.6)] ring-1 ring-ink/10"
      >
        <h2 id="unlock-title" className="font-display text-3xl font-extrabold uppercase tracking-tight">
          Unlock Live AI
        </h2>
        <p className="mt-2 text-[1rem] text-ink-2">Enter the access code to unlock BOT&apos;s AI-powered architectural studio.</p>
        <label htmlFor="live-code" className="mt-6 block text-[0.95rem] font-semibold text-ink">
          Access code
        </label>
        <input
          ref={input}
          id="live-code"
          type="password"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-invalid={!!err}
          aria-describedby={err ? "live-code-err" : undefined}
          className="mt-2 w-full rounded-xl bg-white px-4 py-3 text-[1rem] text-ink outline-none ring-1 ring-ink/20 focus:ring-2 focus:ring-cobalt aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-route"
        />
        {err && (
          <p id="live-code-err" role="alert" className="mt-2 text-sm font-medium text-route">
            {err}
          </p>
        )}
        <p className="mt-3 text-sm text-ink-2">Live AI uses AI-generated content; generation costs are covered by the application owner. The unlock lasts 24 hours on this browser.</p>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-full px-5 py-3 text-sm font-semibold text-ink ring-1 ring-ink/25 hover:bg-white">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!code.trim() || busy}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-mono text-sm uppercase tracking-[0.12em] text-paper transition hover:bg-cobalt disabled:bg-ink/30"
          >
            {busy ? "Checking…" : "Unlock & continue →"}
          </button>
        </div>
      </form>
    </div>
  );
}
