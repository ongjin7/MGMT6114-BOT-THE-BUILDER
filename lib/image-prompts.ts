import type { ConceptPackage, ImageKind, SiteAnalysis } from "./schemas";

/**
 * Composes the final image request text from the confirmed package's
 * prompts, its single design specification and the site analysis, so every
 * view shares one description of the building and its context.
 */

const SITE_FIRST = "SITE FIRST: the actual site geography takes precedence over aspirational wishes in the brief. Never move the building to a shoreline, waterfront, hilltop or open setting the site references do not show; never invent direct water access, coastal edges or unobstructed views. Where a wish such as sea views depends on the site, show it only as far as the site allows.";
export function composeImagePrompt(
  kind: ImageKind,
  pkg: ConceptPackage,
  site: SiteAnalysis | null,
  referenceNames: string[],
  /** The approved version's visual brief and features: what the sheet must explain. */
  concept?: { visual?: { format: string; centralIdea: string; mustShow: string[]; relationships: string[]; highlight: string }; features?: string[] },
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
        `- ${SITE_FIRST}`,
      ].join("\n")
    : "SITE CONTEXT: no site reference images were supplied; depict plausible, indicative surroundings consistent with the brief rather than a generic skyline.";

  const siteRefs = referenceNames.filter((n) => n !== "approved concept sketch" && n !== "approved concept sheet");
  const refs = [
    referenceNames.includes("approved concept sketch")
      ? "REFERENCE: the approved concept sketch is attached — keep its architectural organisation, massing and key features; render it to this view's standard without adding unrelated features."
      : "",
    referenceNames.includes("approved concept sheet")
      ? "REFERENCE: the approved concept sheet is attached — this perspective must show the SAME building: identical massing, number and arrangement of floors, façade design, materials, signature features and landscape. Only the viewpoint and rendering style change."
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
      ? [
          "FORMAT: one landscape 3:2 architectural competition concept board on warm white paper, two panels with a clean gutter.",
          "LEFT (about 60%): a compelling whole-building perspective of THIS design — distinctive massing and identity, articulated façades, real materials and textures, landscaping, people for scale, and the surrounding context — rendered as refined architectural illustration (crisp ink linework with soft watercolour washes), not a photo and not a basic geometric model.",
          `RIGHT (about 40%): ${concept?.visual ? `a ${concept.visual.format.replace(/-/g, " ")} that explains the central creative principle: ${concept.visual.centralIdea}. Show ${concept.visual.mustShow.join("; ")}. Make these relationships readable: ${concept.visual.relationships.join("; ")}.` : "the most suitable section, cutaway, axonometric or relationship diagram explaining how the central creative principle organises the building."}`,
          concept?.visual ? `Highlight ${concept.visual.highlight} in a single cobalt-blue accent; everything else in ink, warm greys and natural material tones.` : "Use one cobalt-blue accent for the key idea; otherwise ink, warm greys and natural material tones.",
          concept?.features?.length ? `Key features that must be visible and correct: ${concept.features.join("; ")}.` : "",
          "NO TEXT anywhere in the image: no titles, labels, annotations, numbers, legends or lettering — the presentation adds its own labels.",
        ]
          .filter(Boolean)
          .join(" ")
      : "FORMAT: landscape realistic editorial exterior perspective in clear daylight suited to the site's climate; believable scale, materials, shadows, vegetation, people and streetscape; the same massing, façades and landscape as the concept sheet; competition-quality architectural photography look; no text.",
    guard,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Extra direction for an approved showcase regeneration of Day / Night / Rain (high quality, larger size).
 * Generic to any project: the building, site and landmarks come from the concept package and site reading.
 */
export const SHOWCASE: Partial<Record<ImageKind, string>> = {
  day: "SHOWCASE QUALITY: a photorealistic architectural visualisation of competition standard, landscape 3:2, professional eye-level or slightly elevated camera with a natural lens. Show the completed building within its ACTUAL surroundings from the site context: the real neighbouring buildings and identifiable landmarks named there, a believable streetscape or resort setting, people at human scale. Emphasise massing, façade articulation, material fidelity and texture, balconies or guest rooms, sky gardens and terraces, pools or communal spaces where the design has them, and mature landscaping. Natural daylight, accurate shadows, realistic glass reflections, atmospheric depth. Avoid generic skyscrapers, stock-resort imagery, cartoon or toy-like geometry, distorted proportions and over-detailed AI artefacts.",
  night: "SHOWCASE QUALITY: the SAME building, SAME camera position, lens and composition as the attached day render — identical massing, number of floors, façade design, features, materials, landscaping and surroundings. Change only the time of day: dusk-to-night sky, warm architectural lighting, illuminated interiors and balconies or guest rooms, lit terraces, communal spaces, pools and water features, tropical landscape lighting and realistic surrounding city or resort lighting. Photorealistic, competition standard.",
  rain: "SHOWCASE QUALITY: the SAME building, SAME camera position, lens and composition as the attached day render — identical massing, number of floors, façade design, features, materials, landscaping and surroundings. Change only the weather: heavy tropical rainfall, overcast sky, wet surfaces, puddles and reflections, people using covered walkways and sheltered spaces, rain on terraces and planting, the building visibly working in the rain. Photorealistic, competition standard.",
};
