"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { IsoCity, BotMascot } from "@/components/brand";
import { Button, ErrorNote, ModeBadge, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";

type Status = { aiMode: "demo" | "live"; codeRequired: boolean };

export function LoginView() {
  const [status, setStatus] = useState<Status | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const next = useSearchParams().get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  useEffect(() => {
    api
      .status()
      .then(setStatus)
      .catch(() => setStatus({ aiMode: "demo", codeRequired: false }));
  }, []);

  async function enter(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.login(status?.codeRequired ? code : undefined);
      router.replace(safeNext);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not re-enter the studio. Please retry.");
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="blueprint-dark relative order-last flex flex-col justify-between overflow-hidden bg-cobalt p-8 text-white lg:order-first lg:p-14">
        <span className="eyebrow text-cobalt-100">Architectural co-creation studio</span>
        <div>
          <h1 className="display text-[clamp(5rem,13vw,10rem)] text-white">BOT</h1>
          <p className="display -mt-2 text-[clamp(2.4rem,6vw,4.6rem)] text-signal">the Builder</p>
          <p className="mt-6 font-display text-[clamp(1.6rem,3vw,2.6rem)] font-extrabold uppercase tracking-wide text-white">
            Borrow. Blend. <span className="text-signal">Build.</span>
          </p>
          <p className="editorial mt-2 max-w-md text-xl text-cobalt-50">Make creativity feel like play.</p>
        </div>
        <IsoCity className="pointer-events-none mt-8 w-full max-w-2xl opacity-95" />
      </section>

      <section className="flex min-h-[90vh] items-center justify-center bg-paper p-8 lg:min-h-0">
        <form onSubmit={enter} className="w-full max-w-sm animate-rise">
          <div className="mb-8 flex items-end justify-between">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-signal font-display text-4xl font-bold ring-2 ring-ink">
              JO
            </span>
            <ModeBadge mode={status?.aiMode ?? null} />
          </div>

          <div className="eyebrow text-cobalt">My Studio</div>
          <h2 className="display mt-2 text-[3.4rem]">
            Welcome back, <span className="text-cobalt">Jin</span>
          </h2>
          <p className="editorial mt-3 text-xl text-ink-2">Your saved builds are waiting where you left them.</p>

          {status?.codeRequired && (
            <>
              <label htmlFor="code" className="eyebrow mt-8 block text-ink-2">
                Studio access code
              </label>
              <input
                id="code"
                type="password"
                autoComplete="current-password"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-2 w-full border-b-2 border-ink bg-transparent py-2 font-mono text-lg outline-none focus:border-cobalt"
                required
                autoFocus
              />
            </>
          )}

          {error && <ErrorNote message={error} className="mt-5" />}

          <Button type="submit" loading={busy} disabled={!status} className="mt-8 w-full !py-4 !text-sm">
            {status ? "Click here to re-enter your studio →" : <Spinner />}
          </Button>

          <div className="mt-6 flex items-start gap-3 border-t border-ink/10 pt-4">
            <BotMascot className="h-10 w-8 shrink-0" />
            <p className="text-xs leading-relaxed text-ink-3">
              Single-account studio for Jin — not a multi-user sign-in.
              {status?.aiMode === "demo" && " Demo Mode: BOT replies and images are labelled samples until the server has an OpenAI API key."}
            </p>
          </div>
        </form>
      </section>
    </div>
  );
}
