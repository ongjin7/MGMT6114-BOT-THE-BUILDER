"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A full-screen image viewer inside the page (no new tab). Closes with the Close button, Escape, or a click
 * outside the image; page scrolling is paused while it is open and focus returns to the opener afterwards.
 */
export function Lightbox({
  src,
  alt,
  caption,
  download,
  onClose,
}: {
  src: string;
  alt: string;
  caption?: ReactNode;
  /** Link to download the original file, if offered. */
  download?: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [onClose]);

  // Rendered on <body>: an animated or clipped parent would otherwise trap the full-screen overlay.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={alt} className="fixed inset-0 z-[90] flex flex-col bg-[#0d0e13]" onClick={onClose}>
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6" onClick={(e) => e.stopPropagation()}>
        <p className="min-w-0 truncate text-sm text-white/70">{caption ?? alt}</p>
        <div className="flex shrink-0 items-center gap-2">
          {download && (
            <a href={download} className="hidden rounded-full px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 transition hover:text-signal hover:ring-signal sm:inline-flex">
              ↓ Download original
            </a>
          )}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-ink transition hover:bg-signal"
          >
            <span aria-hidden className="text-base leading-none">✕</span> Close
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-3 pb-4 sm:px-8 sm:pb-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-sm object-contain shadow-[0_40px_80px_-30px_rgba(0,0,0,.9)]" />
      </div>
    </div>,
    document.body,
  );
}

/** A clickable image that opens in the Lightbox. */
export function Expandable({
  fullSrc,
  alt,
  caption,
  download,
  className = "",
  inLockedForm = false,
  children,
}: {
  fullSrc: string;
  alt: string;
  caption?: ReactNode;
  download?: string;
  className?: string;
  /** Inside a disabled <fieldset> (a read-only form), a <button> would be disabled too: use an equivalent element. */
  inLockedForm?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const cls = `block w-full cursor-zoom-in text-left ${className}`;
  return (
    <>
      {inLockedForm ? (
        <div
          role="button"
          tabIndex={0}
          aria-label={`${alt} — view full size`}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(true))}
          className={cls}
        >
          {children}
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} aria-label={`${alt} — view full size`} className={cls}>
          {children}
        </button>
      )}
      {open && <Lightbox src={fullSrc} alt={alt} caption={caption} download={download} onClose={() => setOpen(false)} />}
    </>
  );
}
