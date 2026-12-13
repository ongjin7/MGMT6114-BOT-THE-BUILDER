import type { ConceptPackage, ImageKind, SiteAnalysis } from "./schemas";

/**
 * Composes the final image request text from the confirmed package's
 * prompts, its single design specification and the site analysis, so every
 * view shares one description of the building and its context.
 */
export function composeImagePrompt(
  kind: ImageKind,
  pkg: ConceptPackage,
  site: SiteAnalysis | null,
  referenceNames: string[],
): string {
  const siteBlock = site
    ? [
        "SITE CONTEXT (from the architect's reference images; not a survey):",
        `- Observed: ${site.observed.join("; ") || "none recorded"}`,
        `- Inferred (indicative): ${site.inferred.join("; ") || "none"}`,
        `- Unknown (use plausible approximate massing, indicative only): ${site.unknown.join("; ") || "none"}`,
        `- Orientation: ${site.orientation}. Boundary: ${site.boundary}. Roads: ${site.roads}.`,
        `- Neighbouring massing: ${site.neighbouringMassing}. Open space/landscape: ${site.openSpaceAndLandscape}.`,
        `- Summary: ${site.imageContextSummary}`,
      ].join("\n")
    : "SITE CONTEXT: no site reference images were supplied; depict plausible, indicative surroundings consistent with the brief rather than a generic skyline.";

  const siteRefs = referenceNames.filter((n) => n !== "approved concept sketch");
  const refs = [
    referenceNames.includes("approved concept sketch")
      ? "REFERENCE: the approved concept sketch is attached — keep its architectural organisation, massing and key features; render it to this view's standard without adding unrelated features."
      : "",
    siteRefs.length
      ? `SITE REFERENCES ATTACHED: ${siteRefs.join(", ")}. Use them only to place the building on its site (boundary, orientation, roads, neighbouring footprints and open space). Do not reproduce the map or plan graphics in the output.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const guard =
    "RULES: Show only the confirmed concept; add no new design features. Do not depict identifiable landmarks, duplicate existing buildings or imply a surveyed model. No people's names, no creative-method names, no watermarks; avoid unnecessary or inaccurate labels.";

  if (kind === "night" || kind === "rain") {
    const edit = kind === "night" ? pkg.imagePrompts.night : pkg.imagePrompts.rain;
    return [
      edit,
      kind === "night"
        ? "Change only the lighting to night, with interior and landscape lighting."
        : "Change only the weather to heavy tropical rain.",
      "The supplied image is the daytime render and is the edit reference. Preserve the building geometry, materials, camera position, framing, adjacent buildings, streetscape and landscape exactly.",
      guard,
    ].join("\n\n");
  }

  const main = kind === "concept_sheet" ? pkg.imagePrompts.conceptSheet : pkg.imagePrompts.day;
  return [
    main,
    `DESIGN SPECIFICATION (identical across all views): ${pkg.designSpecification}`,
    siteBlock,
    refs,
    kind === "concept_sheet"
      ? "FORMAT: landscape 16:9 concept sheet; consistent black architectural line drawings with light grey shading on white; left = overall whole-building design in its urban setting; right = sectional perspective, cutaway, axonometric or diagram of the creative principle. Competition-quality linework."
      : "FORMAT: landscape realistic editorial exterior perspective in clear tropical daylight; believable scale, materials, shadows, vegetation and streetscape; competition-quality architectural photography look.",
    guard,
  ]
    .filter(Boolean)
    .join("\n\n");
}
