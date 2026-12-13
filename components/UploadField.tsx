"use client";
import { useRef, useState } from "react";
import { compressImage } from "@/lib/client/image";

export type PreparedUpload = { blob: Blob; width: number; height: number; previewUrl: string; name: string };

export function UploadField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: PreparedUpload | null;
  onChange: (v: PreparedUpload | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function take(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const out = await compressImage(file);
      onChange({ ...out, name: file.name });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="eyebrow text-ink-2">{label}</span>
        <span className="eyebrow text-ink-3">Optional</span>
      </div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          take(e.dataTransfer.files[0]);
        }}
        className={`mt-2 overflow-hidden rounded-2xl border border-dashed transition ${drag ? "border-cobalt bg-cobalt-50" : "border-ink/20 bg-white/60"}`}
        data-active={drag}
      >
        {value ? (
          <figure className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value.previewUrl} alt={`${label} preview`} className="max-h-64 w-full bg-white object-contain" />
            <figcaption className="flex items-center justify-between gap-2 border-t border-ink/10 bg-white px-3 py-2">
              <span className="truncate font-mono text-xs text-ink-2">
                {value.name} · {value.width}×{value.height}px · {(value.blob.size / 1024).toFixed(0)} KB
              </span>
              <span className="flex gap-3">
                <button type="button" onClick={() => input.current?.click()} className="eyebrow text-cobalt hover:underline">
                  Replace
                </button>
                <button type="button" onClick={() => onChange(null)} className="eyebrow text-route hover:underline">
                  Remove
                </button>
              </span>
            </figcaption>
          </figure>
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex h-32 w-full flex-col items-center justify-center gap-1.5 text-ink-2 hover:text-cobalt"
          >
            {busy ? (
              <span className="eyebrow">Preparing image…</span>
            ) : (
              <>
                <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden>
                  <path d="M6 30 L20 23 L34 30 L20 37 Z" fill="none" stroke="currentColor" />
                  <path d="M20 4 V22 M13 11 L20 4 L27 11" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
                <span className="text-sm font-medium">Drop an image or browse</span>
                <span className="eyebrow text-ink-3">{hint}</span>
              </>
            )}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={label}
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {error && <p className="mt-2 text-sm text-route">{error}</p>}
    </div>
  );
}
