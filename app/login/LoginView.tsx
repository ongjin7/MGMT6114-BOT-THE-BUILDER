"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { IsoCity, BotMascot } from "@/components/brand";
import { Button, ErrorNote, ModeBadge } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";

export function LoginView() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"demo" | "live" | null>(null);
  useEffect(() => {
    api.status().then((s) => setMode(s.aiMode)).catch(() => {});
  }, []);
  const router = useRouter();
  const next = useSearchParams().get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.login(code);
      router.replace(safeNext);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in.");
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="blueprint-dark relative flex flex-col justify-between overflow-hidden bg-cobalt p-8 text-white lg:p-14">
        <span className="eyebrow text-cobalt-100">Architectural co-creation studio</span>
        <div>
          <h1 className="display text-[clamp(5rem,13vw,10rem)] text-white">BOT</h1>
          <p className="display -mt-2 text-[clamp(2.4rem,6vw,4.6rem)] text-signal">the Builder</p>
          <p className="editorial mt-6 max-w-md text-2xl text-cobalt-50">
            Borrow, blend and build — one original concept, shaped by your decisions.
          </p>
        </div>
        <IsoCity className="pointer-events-none mt-8 w-full max-w-2xl opacity-95" />
      </section>
      <section className="flex items-center justify-center bg-paper p-8">
        <form onSubmit={submit} className="w-full max-w-sm animate-rise">
          <div className="mb-6 flex items-end justify-between">
            <BotMascot className="h-20 w-16" />
            <ModeBadge mode={mode} />
          </div>
          <div className="eyebrow text-cobalt">Sign in</div>
          <h2 className="display mt-2 text-5xl">Welcome back</h2>
          <p className="mt-3 text-sm text-ink-2">
            This is a <strong>protected single-account demo</strong> for JO. Enter the studio access code configured on the
            server. It is not a multi-user account system.
          </p>
          <label htmlFor="code" className="eyebrow mt-8 block text-ink-2">
            Access code
          </label>
          <input
            id="code"
            type="password"
            autoComplete="current-password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="mt-2 w-full border-b-2 border-ink bg-transparent py-2 font-mono text-lg outline-none focus:border-cobalt"
            required
          />
          {error && <ErrorNote message={error} className="mt-4" />}
          <Button type="submit" loading={busy} className="mt-8 w-full">
            Enter My Studio →
          </Button>
          {mode === "demo" && (
            <p className="mt-4 text-xs text-ink-3">
              Demo Mode: BOT replies and images are labelled samples. Live AI Mode activates automatically when the
              server has an OpenAI API key.
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
