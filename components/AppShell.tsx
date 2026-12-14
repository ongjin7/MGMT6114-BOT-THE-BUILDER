"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client/api";
import { Wordmark } from "./brand";
import { ModeSwitch } from "./ModeSwitch";

type SessionInfo = Awaited<ReturnType<typeof api.session>>;

const NAV = [
  { href: "/", label: "My Studio", n: "01" },
  { href: "/setup", label: "Project Setup", n: "02" },
  { href: "/studio", label: "Creative Studio", n: "03" },
  { href: "/concept", label: "Concept Gallery", n: "04" },
];

export function AppShell({
  children,
  projectId,
  onNavigate,
  buildMode,
}: {
  children: ReactNode;
  projectId?: string;
  /** Kept for callers; every page now shares one width (.page-wrap). */
  wide?: boolean;
  /** Return false to cancel navigation (e.g. unsaved work). */
  onNavigate?: (href: string) => boolean;
  /** The open build's own mode: a Demo build says Demo Mode even when Live AI is unlocked for new builds. */
  buildMode?: string;
}) {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.session().then(setSession).catch(() => {});
  }, []);
  useEffect(() => {
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const hrefFor = (href: string) =>
    (href === "/studio" || href === "/concept") && projectId ? `${href}?id=${projectId}` : href;
  // Project Setup is entered through My Studio → Start creating (where Demo or Live is chosen); the tab only
  // marks the step while you are on it. Creative Studio and Gallery need an open project.
  const enabled = (href: string) => href === "/" || (href === "/setup" ? pathname === "/setup" : !!projectId);
  const why = (href: string) => (href === "/setup" ? "Start a new build from My Studio → Start creating" : "Open a project first");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-ink/5 bg-paper/85 backdrop-blur-md">
        <div className="page-wrap flex h-16 items-center gap-6">
          <Link href="/" aria-label="BOT the Builder — My Studio" onClick={(e) => onNavigate && !onNavigate("/") && e.preventDefault()}>
            <Wordmark compact />
          </Link>
          <nav aria-label="Workflow" className="hidden flex-1 items-center gap-1 lg:flex">
            {NAV.map((n) => {
              const active = pathname === n.href;
              const on = enabled(n.href);
              return on ? (
                <Link
                  key={n.href}
                  href={hrefFor(n.href)}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => onNavigate && !onNavigate(n.href) && e.preventDefault()}
                  className={`group flex items-center gap-2 rounded-[3px] px-3 py-2 transition ${active ? "bg-ink text-paper" : "text-ink-2 hover:bg-cobalt-50 hover:text-cobalt"}`}
                >
                  <span className={`eyebrow ${active ? "text-signal" : "text-ink-3 group-hover:text-cobalt"}`}>{n.n}</span>
                  <span className="text-sm font-medium">{n.label}</span>
                </Link>
              ) : (
                <span key={n.href} className="flex cursor-not-allowed items-center gap-2 px-3 py-2 text-ink-3/60" title={why(n.href)}>
                  <span className="eyebrow">{n.n}</span>
                  <span className="text-sm">{n.label}</span>
                </span>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-3" ref={menuRef}>
            <Link
              href="/guide"
              onClick={(e) => onNavigate && !onNavigate("/guide") && e.preventDefault()}
              aria-current={pathname === "/guide" ? "page" : undefined}
              aria-label="User Guide"
              className="group inline-flex min-h-11 items-center rounded-full focus-visible:outline-signal"
            >
              <span
                className={`inline-flex h-[24.5px] items-center gap-1.5 rounded-full pl-[3px] pr-[3px] text-[0.8rem] font-semibold leading-none transition sm:pr-3 ${
                  pathname === "/guide" ? "bg-ink text-paper" : "bg-white text-ink ring-1 ring-ink/15 group-hover:text-cobalt group-hover:ring-cobalt"
                }`}
              >
                <span
                  aria-hidden
                  className={`flex h-[18.5px] w-[18.5px] items-center justify-center rounded-full font-display text-[0.72rem] font-extrabold leading-none transition ${
                    pathname === "/guide" ? "bg-signal text-ink" : "bg-cobalt-50 text-cobalt group-hover:bg-cobalt group-hover:text-paper"
                  }`}
                >
                  ?
                </span>
                <span className="hidden sm:inline">User Guide</span>
              </span>
            </Link>
            <ModeSwitch mode={session?.aiMode ?? null} unlockable={!!session?.liveUnlockable} buildDemo={buildMode === "demo" && session?.aiMode === "live"} />
            <button
              onClick={() => setMenu((m) => !m)}
              aria-haspopup="menu"
              aria-expanded={menu}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-signal font-display text-lg font-bold text-ink ring-2 ring-ink transition hover:ring-cobalt"
            >
              {session?.user.initials ?? "··"}
            </button>
            {menu && (
              <div role="menu" className="absolute right-5 top-14 w-64 animate-rise border border-ink/15 bg-sheet p-2 shadow-[var(--shadow-lift)]">
                <div className="border-b border-ink/10 px-3 py-2">
                  <div className="font-display text-xl font-bold uppercase">{session?.user.displayName}</div>
                  <div className="eyebrow mt-1 text-ink-3">Protected single-account access</div>
                </div>
                <Link
                  role="menuitem"
                  href="/guide"
                  onClick={(e) => {
                    if (onNavigate && !onNavigate("/guide")) return e.preventDefault();
                    setMenu(false);
                  }}
                  className="mt-1 block w-full rounded-[3px] px-3 py-2 text-left text-sm hover:bg-cobalt-50 hover:text-cobalt"
                >
                  User Guide
                </Link>
                <button
                  role="menuitem"
                  onClick={async () => {
                    if (onNavigate && !onNavigate("/login")) return;
                    await api.logout().catch(() => {});
                    router.push("/login");
                  }}
                  className="mt-1 w-full rounded-[3px] px-3 py-2 text-left text-sm hover:bg-cobalt-50 hover:text-cobalt"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <nav aria-label="Workflow (mobile)" className="flex gap-1 overflow-x-auto border-b border-ink/10 bg-paper px-3 py-1.5 lg:hidden">
        {NAV.map((n) =>
          enabled(n.href) ? (
            <Link
              key={n.href}
              href={hrefFor(n.href)}
              aria-current={pathname === n.href ? "page" : undefined}
              onClick={(e) => onNavigate && !onNavigate(n.href) && e.preventDefault()}
              className={`eyebrow flex min-h-11 shrink-0 items-center rounded-[2px] px-2.5 ${pathname === n.href ? "bg-ink text-paper" : "text-ink-2"}`}
            >
              {n.n} {n.label}
            </Link>
          ) : (
            <span key={n.href} title={why(n.href)} className="eyebrow flex min-h-11 shrink-0 items-center px-2.5 text-ink-3/60">
              {n.n} {n.label}
            </span>
          ),
        )}
      </nav>
      <main className="flex-1">{children}</main>
    </div>
  );
}
