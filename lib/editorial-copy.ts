/**
 * Reviewed presentation copy for saved concepts (display only — the saved concept, its rationale and
 * every record stay unchanged). Written from each concept's saved rationale, design specification and
 * design features; nothing here adds a feature the design does not have.
 *
 * Matched by concept name AND building type, so a demo replay of a journey (same concept) shows the same
 * copy, while an unrelated future build never inherits it. Future builds use their own BUILD rationale,
 * which the evaluation prompt now asks to be written in this style.
 */
export type EditorialCopy = {
  /** One sentence: the distinctive idea or benefit (shown under the title). */
  subtitle?: string;
  /** About 20–35 words: the idea, the physical features, the experience. */
  description: string;
  /** Two-line site-context summary (the full qualifications stay behind Read more). */
  siteSummary?: string;
  /** "Why it matters": what the design achieves and what it gives the people using it (one sentence). */
  whyItMatters?: string;
  /** Expanded site note: where the site is and what surrounds it (from the corrected site reading). */
  siteSetting?: string;
  /** Expanded site note: how those conditions shape the proposal (from the saved design). */
  siteArchitecture?: string;
};

const COPY: { concept: string; type: RegExp; copy: EditorialCopy }[] = [
  {
    concept: "Stacked Opera Boxes",
    type: /residen|condo/i,
    copy: {
      subtitle: "Private and shared viewing boxes above the civic district.",
      description:
        "An 18-storey residential tower conceived as a vertical opera house for daily life. Projecting and recessed planted loggias become private and shared viewing boxes, framing the civic district while filtering sun and street noise.",
      siteSummary:
        "Conceptual residential tower on the Lee Kong Chian School of Business site near SMU. Surrounding context is indicative; exact boundaries, height limits and planning restrictions remain unverified.",
      siteSetting: "The site sits on the north side of Stamford Road between Queen Street to the west and Victoria Street to the east, with the Cathedral of the Good Shepherd immediately north and Bras Basah Road beyond. CHIJMES and the SMRT Building lie across Victoria Street; the School of Accountancy, SMU Connexion and the National Museum lie to the west and south-west.",
      siteArchitecture:
        "The slender tower addresses three street frontages. Its projecting and recessed planted loggias look out over the surrounding civic district while filtering sun and noise from the busy central-city streets.",
    },
  },
  {
    concept: "Cipher Promenade",
    type: /hotel|resort/i,
    copy: {
      description:
        "A resort organised as a sequence of staggered garden courts. Angled guest wings look onto landscaped courts, while a lifted guest promenade and a hidden service spine keep guests, visitors and service on separate routes.",
      siteSummary:
        "Conceptual redevelopment of the inland Singapore Oceanarium site. Surrounding context is indicative; exact development boundaries and planning restrictions remain unverified.",
      whyItMatters: "Garden courts give guests a changing sequence of views, while separate routes keep guests, visitors and hotel service from crossing paths.",
      siteSetting:
        "The study area sits inland within Resorts World Sentosa, not on the shoreline. Adventure Cove Waterpark lies to the north-west, the Marine Mammal Habitat to the north, the Research & Learning Centre to the east, Universal Studios to the south-east, and the Convention Centre and Resorts World Station to the south, linked by internal resort roads and planted buffers.",
      siteArchitecture:
        "With attractions on most sides, the resort turns inward. Staggered garden courts and angled guest wings look onto landscaped courts, public arrival stays at the lower edges, a lifted promenade keeps guests above visitor flows, and the service spine runs behind rooms and restaurants. Any sea views would be distant.",
    },
  },
  {
    concept: "Verandah Cloister",
    type: /residen|condo/i,
    copy: {
      description:
        "The school's courtyard logic becomes a set of residential neighbourhoods. Wide planted verandahs serve as streets, meeting places and shade, so residents pass from street to verandah to court before reaching a quieter home.",
      siteSummary:
        "Conceptual residential transformation of the Lee Kong Chian School of Business on Stamford Road. Surrounding context is indicative; the existing structure, exact boundaries and planning restrictions remain unverified.",
      whyItMatters: "Shared courts and planted verandahs give residents a place to meet, shade from the tropical sun and a quieter, more private route to their own front door.",
      siteSetting: "The site sits on the north side of Stamford Road between Queen Street to the west and Victoria Street to the east, with the Cathedral of the Good Shepherd immediately north and Bras Basah Road beyond. CHIJMES and the SMRT Building lie across Victoria Street; the School of Accountancy, SMU Connexion and the National Museum lie to the west and south-west.",
      siteArchitecture:
        "Three street frontages give the condominium a porous retail and clubhouse edge at ground level, with residential courts and verandahs set behind it. The proposal explores retaining parts of the existing educational frame, which depends on structural investigation.",
    },
  },
];

export function editorialCopy(conceptName: string | undefined, buildingType: string | undefined): EditorialCopy | null {
  if (!conceptName) return null;
  return COPY.find((c) => c.concept === conceptName && c.type.test(buildingType ?? ""))?.copy ?? null;
}
