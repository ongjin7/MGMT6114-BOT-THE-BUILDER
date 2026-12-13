"use client";
import { useMemo } from "react";
import type { DiagramSpec } from "@/lib/diagrams";
import { sketchSvg, type SketchKind, type SketchText } from "@/lib/sketch";

const LABEL: Record<SketchKind, string> = {
  morph: "Sketch: the inspiration turning into the building",
  street: "Sketch: street-level view of the concept",
  section: "Sketch: section showing life inside",
  elevation: "Sketch: building elevation",
};

/**
 * Hand-drawn concept sketch generated from the concept's structured spec.
 * Markup comes from our own pure function; any text is escaped there.
 */
export function Sketch({
  kind,
  spec,
  text,
  palette = "paper",
  className = "",
  w,
  h,
}: {
  kind: SketchKind;
  spec: DiagramSpec;
  text?: SketchText;
  palette?: "paper" | "day" | "night" | "rain";
  className?: string;
  w?: number;
  h?: number;
}) {
  const key = JSON.stringify([kind, spec, text, palette, w, h]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const svg = useMemo(() => sketchSvg(kind, spec, text, palette, { w, h }), [key]);
  return <div role="img" aria-label={LABEL[kind]} className={`[&>svg]:h-full [&>svg]:w-full ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
