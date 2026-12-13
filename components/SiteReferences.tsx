"use client";
import { useRef, useState } from "react";
import { compressImage } from "@/lib/client/image";
import { REF_TYPES } from "@/lib/brief-guide";

export type SiteRef = {
  id: string;
  blob: Blob;
  width: number;
  height: number;
  previewUrl: string;
  name: string;
  refType: string;
};

export const MAX_REFS = 8;

/** One drop area for site plans, maps, aerials and photos — any number up to eight, each optionally typed. */
export function SiteReferences({ value, onChange }: { value: SiteRef[]; onChange: (v: SiteRef[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const replaceId = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function take(files: File[]) {
    if (!files.length) return;
    setError(null);
    setBusy(true);
    const swap = replaceId.current;
    replaceId.current = null;
    try {
      const room = swap ? 1 : MAX_REFS - value.length;
      if (room <= 0) throw new Error(`Up to ${MAX_REFS} references.`);
      const picked = files.slice(0, room);
      const out: SiteRef[] = [];
      for (const f of picked) {
        const c = await compressImage(f);
        out.push({ ...c, name: f.name, refType: "", id: crypto.randomUUID() });
      }
      if (swap) onChange(value.map((r) => (r.id === swap ? { ...out[0], refType: r.refType } : r)));
      else onChange([...value, ...out]);
      if (files.length > picked.length) setError(`Only the first ${picked.length} added — up to ${MAX_REFS} references.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const full = value.length >= MAX_REFS;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[0.95rem] font-semibold text-ink">Site references</span>
        <span className="text-sm text-ink-2">JPEG, PNG or WebP · up to {MAX_REFS}</span>
      </div>
      <p className="mt-1 text-sm text-ink-2">Upload site plans, location maps, aerial images or photographs.</p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          take(Array.from(e.dataTransfer.files));
        }}
        className={`mt-3 rounded-2xl border-2 border-dashed p-3 transition ${drag ? "border-cobalt bg-cobalt-50" : "border-ink/15 bg-white/70"}`}
      >
        {value.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {value.map((r) => (
              <li key={r.id} className="overflow-hidden rounded-xl bg-white ring-1 ring-ink/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.previewUrl} alt={r.name} className="aspect-[4/3] w-full bg-paper object-cover" />
                <div className="space-y-2 p-2.5">
                  <p className="truncate text-xs text-ink-2" title={r.name}>
                    {r.name}
                  </p>
                  <select
                    value={r.refType}
                    onChange={(e) => onChange(value.map((x) => (x.id === r.id ? { ...x, refType: e.target.value } : x)))}
                    aria-label={`Type of ${r.name}`}
                    className="w-full cursor-pointer rounded-lg bg-paper px-2 py-1.5 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-cobalt"
                  >
                    <option value="">Type (optional)</option>
                    {REF_TYPES.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex justify-between text-sm">
                    <button
                      type="button"
                      onClick={() => {
                        replaceId.current = r.id;
                        input.current?.click();
                      }}
                      className="font-medium text-cobalt hover:underline"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange(value.filter((x) => x.id !== r.id))}
                      className="font-medium text-ink-2 hover:text-route"
                      aria-label={`Remove ${r.name}`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {!full && (
          <button
            type="button"
            onClick={() => {
              replaceId.current = null;
              input.current?.click();
            }}
            disabled={busy}
            className={`flex w-full items-center justify-center gap-4 rounded-xl text-ink-2 transition hover:text-cobalt ${value.length ? "mt-3 py-4" : "py-9"}`}
          >
            <svg viewBox="0 0 48 40" className="h-10 w-12 shrink-0" aria-hidden>
              <path d="M4 28 L20 20 L36 28 L20 36 Z" fill="#2f45ff" fillOpacity=".08" stroke="currentColor" strokeWidth="1.4" />
              <path d="M12 24 L12 14 L20 10 L28 14 L28 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M38 4 V18 M33 9 L38 4 L43 9" fill="none" stroke="#2f45ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-left">
              <span className="block text-[0.95rem] font-semibold text-ink">
                {busy ? "Preparing images…" : value.length ? "Add more references" : "Drop images here or browse"}
              </span>
              <span className="block text-sm">You can add several at once.</span>
            </span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Add site references"
        onChange={(e) => {
          take(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {error && <p className="mt-2 text-sm text-route">{error}</p>}
    </div>
  );
}
