/**
 * Editable sample briefs for Project Setup ("Load a sample brief"), one per demo journey. Loading one only
 * fills the form — no AI call. Technical parameters (site area, GFA, storeys, height
 * limit…) are deliberately blank: unknown until the architect supplies site references.
 * Demo builds started from My Studio use the first one.
 */
export type SampleBrief = {
  id: "lkcsb" | "tidal" | "garden";
  name: string;
  description: string;
  brief: typeof LKCSB;
};

const LKCSB = {
  buildingType: "Residential condominium",
  location: "Lee Kong Chian School of Business, 50 Stamford Road, Singapore 178899",
  siteDescription:
    "An existing educational building within Singapore Management University's central-city campus. Explore the potential transformation of the Lee Kong Chian School of Business into a distinctive residential condominium.",
  siteArea: "",
  grossFloorArea: "",
  storeys: "",
  heightLimit: "",
  otherParameters: "",
  userRequirements:
    "Urban professionals, young couples, families and international residents seeking a centrally located home with convenient access to the city.",
  components:
    "Residential apartments of different sizes; residents' clubhouse; shared gardens and sky terraces; recreational facilities; social and community spaces; small retail spaces; private dining and event spaces; appropriate residential circulation and servicing.",
  designPriorities: "Distinctive identity, Community, Greenery, Privacy, Natural ventilation, Flexibility, Wellbeing, Spatial efficiency",
  style: "Open to creative interpretations of how an existing educational building and its site could be transformed into a distinctive contemporary residential development.",
  designQuestion:
    "How might an existing educational building be reimagined as a distinctive residential development? Consider adaptive reuse where technically feasible, residential conversion, partial structural retention, hybrid redevelopment, and complete redevelopment as a hypothetical alternative — without assuming demolition or that the existing structure suits residential use.",
  functionalLevel: "3",
  aestheticLevel: "4",
  mandatoryConstraints:
    "Appropriate residential functionality, accessibility, safety, fire egress and applicable planning and building requirements (subject to verification).",
};

const TIDAL: typeof LKCSB = {
  buildingType: "Luxury resort hotel",
  location: "Singapore Oceanarium, 24 Sentosa Gateway, Sentosa Island, Singapore 098137",
  siteDescription:
    "A hypothetical future redevelopment of the existing Singapore Oceanarium venue within Resorts World Sentosa. The site occupies a prominent position within Sentosa's integrated resort environment, surrounded by major attractions, hotels, landscaped spaces and waterfront connections. The Oceanarium is an existing operating attraction: this is a speculative architectural exercise, not an approved proposal or an assumption that the venue is vacant.",
  siteArea: "",
  grossFloorArea: "",
  storeys: "",
  heightLimit: "",
  otherParameters: "",
  userRequirements:
    "International leisure travellers, affluent couples, families, wellness travellers and visitors seeking a distinctive luxury resort experience in Sentosa.",
  components:
    "Luxury guest rooms and suites; sea-facing accommodation; multiple swimming pools; spa and wellness facilities; fitness and recreational spaces; signature restaurants and bars; outdoor dining terraces; landscaped gardens; event and private function spaces; sky lounges and viewing decks; family-friendly facilities; hotel servicing and back-of-house facilities.",
  designPriorities:
    "Distinctive identity, Distinctive architecture, Greenery, Wellbeing, Sustainability, Views, Privacy, Natural ventilation, Craft and materials, Indoor-outdoor living",
  style:
    "Contemporary tropical architecture, sculptural forms, marine-inspired spatial concepts, lush landscaping, natural materials and seamless integration between indoor and outdoor environments.",
  designQuestion:
    "Can we create a luxury resort that feels like an extension of Sentosa's natural marine environment, rather than another conventional hotel tower? Areas worth exploring (not a fixed list): marine and coastal ecosystems, tropical landscape systems, organic spatial organisation, new guest experiences, indoor-outdoor living, distinctive resort architecture and efficient hotel operations.",
  functionalLevel: "4",
  aestheticLevel: "5",
  mandatoryConstraints:
    "Appropriate hotel functionality, guest and service circulation, fire safety, universal accessibility, acoustic privacy, coastal resilience and relevant environmental and planning requirements (subject to verification).",
};

/** The brief of the Live run behind the GARDEN OASIS demo journey (Layered Water Court), as entered. */
const GARDEN: typeof LKCSB = {
  buildingType: "Mixed-use development",
  location: "Jurong East",
  siteDescription: "Within Chinese Garden compounds, near the Jurong Lake. Vast greenery all around, with easy connectivity.",
  siteArea: "",
  grossFloorArea: "",
  storeys: "",
  heightLimit: "",
  otherParameters: "",
  userRequirements: "Young professionals, travellers seeking a quiet escape, office employees",
  components: "Retail spaces, serviced apartments, hotel, offices",
  designPriorities: "Distinctive identity, Views, Greenery, Community",
  style: "modern, green, uniquely Singaporean",
  designQuestion: "How can we create a project in the heart of Chinese Gardens that combines greenery, modern design, while highlighting the Singapore unique heritage?",
  functionalLevel: "3",
  aestheticLevel: "5",
  mandatoryConstraints: "",
};

export const SAMPLE_BRIEFS: SampleBrief[] = [
  { id: "lkcsb", name: "LKCSB Residential Transformation", description: "Reimagine SMU's Lee Kong Chian School of Business as a residential condominium.", brief: LKCSB },
  { id: "tidal", name: "The Tidal Canopy — Sentosa", description: "Explore a distinctive luxury resort hotel within Sentosa's integrated resort environment.", brief: TIDAL },
  { id: "garden", name: "Garden Oasis — Jurong East", description: "Shape a green mixed-use development in the Chinese Garden, beside Jurong Lake.", brief: GARDEN },
];

/** Preloads Project Setup for Demo builds. */
export const EXAMPLE_BRIEF = LKCSB;
