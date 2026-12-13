import { BotMascot } from "./brand";

export function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <BotMascot className="h-12 w-10" mood="thinking" />
        <span className="eyebrow text-ink-3">Loading…</span>
      </div>
    </div>
  );
}
