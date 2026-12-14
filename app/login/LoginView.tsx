"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BotMascot } from "@/components/brand";
import { Button, ErrorNote, Spinner } from "@/components/ui";
import { StudioHero } from "@/components/v3/StudioHero";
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
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="blueprint-dark relative order-last flex flex-col overflow-hidden bg-cobalt px-6 py-10 text-white sm:px-10 lg:order-first lg:min-h-screen lg:justify-center lg:px-14 lg:py-12">
        <div>
          <span className="eyebrow block text-cobalt-100">Architectural co-creation studio</span>
          <h1 className="display mt-5 text-[clamp(4.2rem,9.5vw,8.25rem)] text-white">BOT</h1>
          <p className="display -mt-2 text-[clamp(2.2rem,5.4vw,4.2rem)] text-signal">the Builder</p>
          <p className="mt-5 font-display text-[clamp(1.4rem,2.6vw,2.3rem)] font-extrabold uppercase tracking-wide text-white">
            Borrow. Blend. <span className="text-signal">Build.</span>
          </p>
          <p className="editorial mt-2 max-w-md text-[1.15rem] text-cobalt-50 sm:text-xl">Where architectural creativity meets play.</p>
        </div>
        {/* BOT at the drafting table — the studio's own illustration, pinned like a sketch sheet on the blueprint */}
        <div className="mt-8 w-full max-w-[31rem] -rotate-1 lg:max-w-[max(20rem,min(31rem,calc((100vh-29rem)*1.23)))] rounded-[26px] bg-paper p-3 shadow-[0_30px_60px_-30px_rgba(0,0,0,.55)] ring-1 ring-white/20 sm:p-4 lg:mt-9">
          <StudioHero />
        </div>
      </section>

      <section className="flex items-center justify-center bg-paper px-6 py-14 sm:px-10 lg:min-h-screen lg:py-10">
        <form onSubmit={enter} className="w-full max-w-[25.6rem] animate-rise">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-signal font-display text-3xl font-bold ring-2 ring-ink">
              JO
            </span>
            <span className="eyebrow text-cobalt">My Studio</span>
          </div>

          <h2 className="display mt-5 text-[clamp(2.7rem,7vw,3.4rem)] leading-[0.92] lg:whitespace-nowrap">
            Welcome back, <span className="text-cobalt">Jin</span>
          </h2>
          <p className="editorial mt-4 text-[1.2rem] leading-snug text-ink-2 sm:text-xl">Your saved builds are waiting where you left them.</p>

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

          <Button type="submit" loading={busy} disabled={!status} className="mt-8 min-h-[3.25rem] w-full !px-7 !py-3.5 !text-[0.95rem] tracking-[0.08em] sm:w-auto">
            {status ? "Enter my studio →" : <Spinner />}
          </Button>
          <p className="mt-4 max-w-[22rem] text-balance text-[0.95rem] leading-snug text-ink-2">Explore free demonstrations or unlock Live&nbsp;AI with an access&nbsp;code.</p>

          <div className="mt-8 flex items-center gap-3 border-t border-ink/10 pt-5">
            <BotMascot className="h-10 w-8 shrink-0" />
            <p className="text-[0.85rem] leading-relaxed text-ink-2">Shared classroom studio. Projects saved here may be visible to other users.</p>
          </div>
        </form>
      </section>
    </div>
  );
}
