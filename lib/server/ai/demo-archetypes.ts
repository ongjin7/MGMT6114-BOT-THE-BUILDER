import "server-only";
import type { DiagramForm } from "@/lib/diagrams";

/**
 * Demo Mode knowledge base (pre-written, no AI). One archetype per diagram
 * form, so the concept's words, scale-up, review, refinements and images are
 * all generated from the SAME source and cannot contradict each other.
 */
export type Refinement = { title: string; description: string; change: string; scale: Partial<Record<"micro" | "meso" | "macro", string>>; dna: string };
export type Archetype = {
  form: DiagramForm;
  noun: string; // used in names: "The Living Opera"
  adj: string; // used when fused into another archetype
  essence: string; // 2–4 words: "Life as performance"
  motif: string; // what it contributes when fused: "productive terraces"
  place: string; // where a fusion lands in this archetype: "theatre boxes"
  gives: string; // emergent value fragment: "a stage for community"
  conventional: { name: string; idea: string; how: string };
  unconventional: { name: string; idea: string; how: string };
  micro: string;
  meso: string;
  macro: string;
  dna: [string, string, string];
  value: string; // ≤15 words
  breakFeature: string;
  breakChange: string;
  breakMacro: string;
  wildWord: string;
  wildChange: string;
  wildMacro: string;
  wildDna: string;
  borrow: { domain: string; change: string; dna: string };
  strongest: string;
  challenge: string; // ≤25 words, a question about THIS concept
  breakChallenge: string;
  nextChallenge: string;
  refinements: [Refinement, Refinement, Refinement];
  scores: [number, number, number, number, number]; // orig, interest, useful, depth, feasibility
  precedents: { name: string; location: string; resemblance: string; difference: string }[];
  fit: { verdict: "deliverable" | "adaptation" | "partnership" | "new_capability"; explanation: string; gaps: string };
  questions: [string, string, string];
  spec: string; // building description for the package
  partner: DiagramForm; // default pairing when only one inspiration is chosen
};

export const ARCHETYPES: Record<DiagramForm, Archetype> = {
  "stacked-stages": {
    form: "stacked-stages", noun: "Opera", adj: "Theatrical", essence: "Life as performance", motif: "sky stages", place: "theatre boxes", gives: "a stage for community",
    conventional: { name: "Sky Stage Residences", idea: "Shared sky gardens punctuate a calm residential tower.", how: "Every fifth floor opens as a double-height stage for residents' events; homes stack calmly between them." },
    unconventional: { name: "Vertical Opera", idea: "Daily life staged as a vertical performance.", how: "Balconies become theatre boxes facing shared sky stages, so neighbours are both audience and performers." },
    micro: "Balconies become private theatre boxes.", meso: "Sky stages gather neighbours every five floors.", macro: "The tower reads as a vertical sequence of stages.",
    dna: ["Communal sky stages", "Overlooking balconies", "Double-height event floors"], value: "Community gets a stage instead of a corridor.",
    breakFeature: "the repetitive typical floor", breakChange: "We broke the repetitive stack into three offset theatre tiers, each with its own stage.", breakMacro: "Three offset theatre tiers replace one repetitive stack.",
    wildWord: "Encore", wildChange: "We crowned the tower with an open-air rooftop amphitheatre visible across the city.", wildMacro: "A rooftop amphitheatre crowns the stacked stages.", wildDna: "Rooftop amphitheatre",
    borrow: { domain: "Concert hall", change: "Borrowed a concert hall's acoustic zoning to separate lively stages from quiet homes.", dna: "Acoustic zoning" },
    strongest: "Shared life becomes the building's architectural identity.",
    challenge: "Can lively sky stages stay neighbourly without noise reaching the homes around them?", breakChallenge: "Can three offset tiers share one efficient structural and lift core?", nextChallenge: "Will the stages stay used on ordinary weekdays, not only at events?",
    refinements: [
      { title: "Acoustic buffer floors", description: "Planted buffer levels separate stages from homes.", change: "Added planted acoustic buffer floors between each stage and the homes.", scale: { meso: "Planted buffer floors quieten each sky stage." }, dna: "Acoustic buffer floors" },
      { title: "Everyday stage use", description: "Stages host co-working, fitness and play between events.", change: "Programmed the stages for everyday use, not just events.", scale: { meso: "Sky stages host daily work, play and fitness." }, dna: "Multi-use stage floors" },
      { title: "Residents' curator", description: "A committee programmes seasons of shared events.", change: "Gave residents a curator role to programme the stages.", scale: { micro: "Residents programme their own stage seasons." }, dna: "Resident-run programming" },
    ],
    scores: [3, 4, 4, 4, 3],
    precedents: [
      { name: "The Interlace", location: "Singapore", resemblance: "Stacked blocks framing shared sky gardens", difference: "Here the shared floors are programmed performance stages" },
      { name: "Elbphilharmonie", location: "Hamburg", resemblance: "A public plaza lifted inside a tall building", difference: "Here stages repeat through a residential tower" },
    ],
    fit: { verdict: "deliverable", explanation: "A typical residential practice can deliver this with an acoustic consultant.", gaps: "Acoustic separation, event management" },
    questions: ["Acoustic separation between stages and homes", "Fire egress for gathering floors", "Management of shared programming"],
    spec: "a residential tower of stacked homes with projecting theatre-box balconies and double-height shared sky stages every five floors", partner: "stepped-terraces",
  },
  "stepped-terraces": {
    form: "stepped-terraces", noun: "Terraces", adj: "Living", essence: "Living, productive landscapes", motif: "productive terraces", place: "planted steps", gives: "a productive garden",
    conventional: { name: "Terraced Vineyard Residences", idea: "Stepped terraces give every home a productive garden.", how: "Setbacks form private planted terraces; harvest decks every five floors turn greenery into a social calendar." },
    unconventional: { name: "The Harvest Hillside", idea: "A tower farmed like a vineyard slope.", how: "Every terrace is a working garden; residents tend shared rows that ripen with the seasons." },
    micro: "Each home opens onto its own planted terrace.", meso: "Harvest decks gather neighbours around shared growing.", macro: "A stepped green silhouette reads as a terraced hillside.",
    dna: ["Productive terraces", "Stepped setbacks", "Shared harvest decks"], value: "Greenery becomes a shared seasonal ritual, not decoration.",
    breakFeature: "the even, pyramid-like stepping", breakChange: "We broke the even pyramid into staggered terraces that face different views and sun.", breakMacro: "Staggered terraces turn the hillside to sun and views.",
    wildWord: "Canopy", wildChange: "We added a crowning orchard canopy that shades the top terraces like a vineyard pergola.", wildMacro: "A rooftop orchard canopy crowns the planted hillside.", wildDna: "Rooftop orchard canopy",
    borrow: { domain: "Rice paddies", change: "Borrowed rice-paddy water cascades so rain flows terrace to terrace.", dna: "Rainwater cascade" },
    strongest: "Every home gets real, productive ground in the sky.",
    challenge: "Can the planted terraces carry soil and water loads without making the structure unusually deep?", breakChallenge: "Do staggered terraces still drain and share water simply?", nextChallenge: "Who maintains the shared harvest decks year-round?",
    refinements: [
      { title: "Lightweight planters", description: "Engineered soil and modular planters cut terrace loads.", change: "Swapped deep soil for lightweight modular planters.", scale: { micro: "Lightweight planters keep each terrace garden practical." }, dna: "Lightweight planters" },
      { title: "Rainwater cascade", description: "Terraces collect and pass rainwater downward.", change: "Made the terraces a rainwater cascade feeding the gardens below.", scale: { macro: "Rain cascades down the terraced hillside to the gardens." }, dna: "Terrace rainwater collection" },
      { title: "Shared growers' club", description: "A residents' club runs the harvest decks.", change: "Set up a residents' growers' club for the harvest decks.", scale: { meso: "A growers' club runs the shared harvest decks." }, dna: "Shared growing decks" },
    ],
    scores: [3, 4, 4, 4, 3],
    precedents: [
      { name: "Bosco Verticale", location: "Milan", resemblance: "Dense planting on residential balconies", difference: "Here planting is productive and terraced, not ecological cladding" },
      { name: "Kampung Admiralty", location: "Singapore", resemblance: "Stepped community gardens on a building", difference: "Here every home has its own productive terrace" },
    ],
    fit: { verdict: "partnership", explanation: "Deliverable with landscape and structural specialists on terrace loads.", gaps: "Planting design, irrigation, soil loads" },
    questions: ["Soil and water loads on terraces", "Irrigation and drainage strategy", "Long-term garden maintenance"],
    spec: "a stepped residential tower whose setbacks form private planted terraces and shared harvest decks", partner: "stacked-stages",
  },
  "cellular-cluster": {
    form: "cellular-cluster", noun: "Hive", adj: "Honeycomb", essence: "Interconnected communities", motif: "honeycomb cells", place: "home cells", gives: "a connected neighbourhood",
    conventional: { name: "Cluster Residences", idea: "Homes grouped into small neighbourly clusters.", how: "Four to six homes share a landing and lounge, so the tower becomes a stack of small communities." },
    unconventional: { name: "The Honeycomb", idea: "A tower assembled from interlocking home cells.", how: "Modular cells plug together in shifting patterns; shared cells appear wherever neighbours meet." },
    micro: "Each home is a distinct cell with its own outlook.", meso: "Shared cells form lounges where clusters meet.", macro: "An irregular honeycomb of cells replaces a flat façade.",
    dna: ["Modular residences", "Neighbourhood clusters", "Shared circulation nodes"], value: "Neighbours meet naturally where their cells connect.",
    breakFeature: "the regular grid of identical cells", breakChange: "We broke the regular grid so cells cluster in looser, more varied groups.", breakMacro: "Looser cell clusters give the tower a varied, open silhouette.",
    wildWord: "Bloom", wildChange: "We let cells 'bloom' outward around a crown of shared rooftop cells.", wildMacro: "Shared cells bloom into a rooftop crown.", wildDna: "Planted rooftop crown",
    borrow: { domain: "Bee colony", change: "Borrowed a bee colony's shared brood cells as communal nursery spaces.", dna: "Communal nurseries" },
    strongest: "The building is literally made of communities.",
    challenge: "Can varied interlocking cells stay buildable from a small set of repeatable modules?", breakChallenge: "Does the looser cluster still keep efficient vertical circulation?", nextChallenge: "How do residents choose which shared cells to join?",
    refinements: [
      { title: "Three-module kit", description: "All cells built from three repeatable module types.", change: "Rationalised the cells into a three-module kit.", scale: { macro: "Three repeatable modules assemble the whole honeycomb." }, dna: "Three-module system" },
      { title: "Cluster lifts", description: "Each cluster served by its own small lift.", change: "Gave each cluster a small lift and shared landing.", scale: { meso: "Each cluster shares a lift and landing lounge." }, dna: "Cluster-level lifts" },
      { title: "Adoptable shared cells", description: "Residents adopt shared cells for clubs.", change: "Let residents adopt shared cells for clubs and hobbies.", scale: { micro: "Residents adopt shared cells for their clubs." }, dna: "Adoptable shared rooms" },
    ],
    scores: [4, 4, 3, 4, 3],
    precedents: [
      { name: "Habitat 67", location: "Montreal", resemblance: "Stacked modular housing cells", difference: "Here shared cells are deliberately woven between homes" },
      { name: "The Interlace", location: "Singapore", resemblance: "Interlocking residential blocks", difference: "Here the unit is the small cluster, not the long block" },
    ],
    fit: { verdict: "partnership", explanation: "Feasible with a modular construction partner.", gaps: "Modular manufacture, tolerances" },
    questions: ["Module repetition versus variety", "Structural transfer between cells", "Waterproofing interlocking joints"],
    spec: "a residential tower assembled from interlocking modular home cells with shared lounge cells where clusters meet", partner: "vertical-village",
  },
  "rotating-modules": {
    form: "rotating-modules", noun: "Palazzo", adj: "Clockwork", essence: "Architecture in motion", motif: "pivoting screens", place: "floor plates", gives: "a building that adapts",
    conventional: { name: "Adaptive Screen Residences", idea: "Pivoting screens tune light and privacy precisely.", how: "Each home has operable bronze screens; the façade subtly changes through the day." },
    unconventional: { name: "Clockwork Palazzo", idea: "Spaces adapt like the parts of a watch.", how: "Offset floor plates and pivoting rooms let shared spaces change use through the day." },
    micro: "Pivoting screens personalise light and privacy.", meso: "Shared rooms adapt to different activities.", macro: "Offset plates give a precise, rotating silhouette.",
    dna: ["Precision detailing", "Adaptable rooms", "Pivoting façade screens"], value: "One building behaves like many through the day.",
    breakFeature: "the repetitive tower of identical floors", breakChange: "We broke the repetitive tower into adaptable, interconnected residential volumes.", breakMacro: "Interlocking volumes replace repetitive floor layouts.",
    wildWord: "Turning", wildChange: "We let the shared top floors slowly turn with the sun, like a watch's hand.", wildMacro: "A slowly turning crown follows the sun.", wildDna: "Rotating rooftop pavilion",
    borrow: { domain: "Swiss watch", change: "Borrowed a watch movement's gear train to link shared rooms.", dna: "Linked shared rooms" },
    strongest: "Adaptability is visible, precise and part of daily life.",
    challenge: "Can we simplify the moving façade system without losing adaptability?", breakChallenge: "Can interconnected volumes share one simple structural grid?", nextChallenge: "How are adaptable shared rooms booked and maintained?",
    refinements: [
      { title: "Fixed frame, moving screens", description: "Only light screens move; structure stays fixed.", change: "Kept structure fixed and limited movement to light screens.", scale: { micro: "Light screens move; the structure stays still." }, dna: "Fixed structural frame" },
      { title: "Manual-first controls", description: "Hand-operated screens with optional motors.", change: "Made screens manual-first, with optional motors.", scale: { micro: "Residents turn their own screens by hand." }, dna: "Manual screen control" },
      { title: "Bookable flex rooms", description: "Adaptable rooms booked through a simple app.", change: "Turned adaptable rooms into bookable flex spaces.", scale: { meso: "Flex rooms are booked for work, dining or play." }, dna: "Bookable flex rooms" },
    ],
    scores: [4, 4, 3, 4, 3], // moving screens: plausible, façade engineering to develop
    precedents: [
      { name: "Al Bahar Towers", location: "Abu Dhabi", resemblance: "Responsive moving façade screens", difference: "Here adaptability extends to shared rooms, not only shading" },
      { name: "Institut du Monde Arabe", location: "Paris", resemblance: "Mechanical façade apertures", difference: "Here residents control movement at home scale" },
    ],
    fit: { verdict: "partnership", explanation: "Needs a façade engineer for moving components.", gaps: "Kinetic façade, maintenance regime" },
    questions: ["Reliability of moving parts", "Maintenance access to screens", "Wind loads on operable elements"],
    spec: "a residential tower of offset floor plates with pivoting bronze screens and adaptable shared rooms", partner: "cellular-cluster",
  },
  "branching-arms": {
    form: "branching-arms", noun: "Octopus", adj: "Reaching", essence: "Distributed adaptability", motif: "branching wings", place: "branching wings", gives: "homes that reach outward",
    conventional: { name: "Core and Wings", idea: "A central core with homes in reaching wings.", how: "Wings branch from one core toward the best views, each with its own small lobby." },
    unconventional: { name: "The Reaching Octopus", idea: "Independent wings that each adapt to their own setting.", how: "Each wing is a semi-independent neighbourhood oriented to its own light, views and street edge." },
    micro: "Every home faces outward from its wing.", meso: "Each wing is its own small neighbourhood.", macro: "Wings branch from one core toward views and the street.",
    dna: ["Branching residential wings", "Central service core", "Independent residential wings"], value: "Each wing adapts to its own views, light and neighbours.",
    breakFeature: "the single central core", breakChange: "We split the single core into two smaller cores shared by the wings.", breakMacro: "Two cores let the wings extend in more directions.",
    wildWord: "Tide", wildChange: "We extended the lowest wing down to the street as a public garden ramp.", wildMacro: "The lowest wing steps down to the street as a garden ramp.", wildDna: "Street-level connections",
    borrow: { domain: "Coral polyps", change: "Borrowed coral polyps' independent feeding so each wing has its own amenities.", dna: "Wing-level amenities" },
    strongest: "Every home gets an outward-facing position.",
    challenge: "Can the projecting wings remain structurally efficient while keeping lift journeys practical?", breakChallenge: "Do two cores still read as one building with a shared address?", nextChallenge: "How do separate wings stay one residential community?",
    refinements: [
      { title: "Shorten and deepen the wings", description: "Shorter, deeper wings reduce cantilever spans and lift travel.", change: "Shortened and deepened the wings, supporting their ends on slim columns.", scale: { macro: "Shorter, deeper wings keep the branching form." }, dna: "Column-supported wings" },
      { title: "Introduce distributed lift lobbies", description: "A lift lobby where each wing meets the core shortens walking distances.", change: "Added a lift lobby at the root of each wing.", scale: { meso: "Each wing starts at its own lift lobby." }, dna: "Distributed lift lobbies" },
      { title: "Add connecting sky bridges", description: "Sky bridges between wings share structure and offer second routes to the lifts.", change: "Connected neighbouring wings with sky bridges.", scale: { meso: "Sky bridges link neighbouring wings." }, dna: "Connecting sky bridges" },
    ],
    scores: [4, 4, 3, 3, 3], // projecting wings: plausible, structure and lift travel to develop
    precedents: [
      { name: "Linked Hybrid", location: "Beijing", resemblance: "Residential wings connected high above ground", difference: "Here wings branch from a core rather than link towers" },
      { name: "The Interlace", location: "Singapore", resemblance: "Blocks reaching in different directions", difference: "Here each wing is a semi-independent neighbourhood" },
    ],
    fit: { verdict: "partnership", explanation: "Needs structural engineering input for the projecting wings.", gaps: "Cantilever structure, wind" },
    questions: ["Cantilever depth and deflection of the wings", "Lift travel distances along each wing", "Fire escape from the ends of the wings"],
    spec: "a residential tower of wings branching from a central core toward views, with lobbies at each wing", partner: "sky-bridges",
  },
  "vertical-village": {
    form: "vertical-village", noun: "Village", adj: "Hilltop", essence: "Vertical neighbourhoods", motif: "sky piazzas", place: "stacked houses", gives: "a village with piazzas",
    conventional: { name: "Courtyard Residences", idea: "Homes gathered around a shared green courtyard.", how: "Low-rise homes ring a courtyard on a podium, like a quiet town square." },
    unconventional: { name: "The Hill Town Stack", idea: "An Italian hill town stacked vertically.", how: "Small houses cluster around raised piazzas, with lanes and steps climbing between them." },
    micro: "Each home feels like a small house with a door.", meso: "Raised piazzas become the neighbourhood's living rooms.", macro: "Stacked houses read as a hill town on the skyline.",
    dna: ["Vertical neighbourhoods", "Sky piazzas", "House-scale homes"], value: "Neighbourhood life rises with the building, piazza by piazza.",
    breakFeature: "the single podium courtyard", breakChange: "We broke the single courtyard into a sequence of smaller raised piazzas.", breakMacro: "A sequence of raised piazzas climbs the building.",
    wildWord: "Festa", wildChange: "We added a rooftop festival piazza with a lantern canopy for the whole village.", wildMacro: "A lantern-lit festival piazza crowns the village.", wildDna: "Festival piazza",
    borrow: { domain: "Venetian canal", change: "Borrowed Venetian canals' front-door routes for lanes between houses.", dna: "Elevated residential lanes" },
    strongest: "Homes feel like houses in a neighbourhood, not units in a block.",
    challenge: "Can the climbing lanes and steps stay fully accessible without losing their village character?", breakChallenge: "Do several smaller piazzas each get enough light and life?", nextChallenge: "How do residents share and govern the piazzas?",
    refinements: [
      { title: "Lift-linked piazzas", description: "Every piazza reached step-free by lift.", change: "Connected every piazza step-free by lift.", scale: { meso: "Every piazza is reached step-free." }, dna: "Step-free piazzas" },
      { title: "Sun-oriented piazzas", description: "Piazzas rotated toward afternoon shade.", change: "Turned the piazzas toward shade and breeze.", scale: { macro: "Piazzas turn toward shade and breeze." }, dna: "Shaded piazzas" },
      { title: "Piazza committees", description: "Each piazza run by its neighbours.", change: "Gave each piazza its own neighbours' committee.", scale: { micro: "Neighbours run their own piazza." }, dna: "Piazza committees" },
    ],
    scores: [3, 4, 4, 4, 3],
    precedents: [
      { name: "Habitat 67", location: "Montreal", resemblance: "Stacked house-like units with terraces", difference: "Here houses gather around raised piazzas" },
      { name: "Kampung Admiralty", location: "Singapore", resemblance: "Community spaces layered vertically", difference: "Here the organising idea is a hill-town village" },
    ],
    fit: { verdict: "deliverable", explanation: "Within a typical residential practice's capability.", gaps: "Accessibility of climbing lanes" },
    questions: ["Step-free access to every level", "Fire separation between houses", "Daylight into lower piazzas"],
    spec: "a residential tower of small stacked houses clustered around raised piazzas linked by lanes and steps", partner: "stepped-terraces",
  },
  "perforated-volume": {
    form: "perforated-volume", noun: "Reef", adj: "Breathing", essence: "A building that breathes", motif: "breathing voids", place: "porous block", gives: "a building that breathes",
    conventional: { name: "Breezeway Residences", idea: "Cross-ventilated homes around planted breezeways.", how: "Openings through the block let breezes and light reach every home and corridor." },
    unconventional: { name: "The Breathing Reef", idea: "A porous block that breathes like a lung.", how: "Planted voids open through the whole mass, so air, light and life move through it." },
    micro: "Every home has air on two sides.", meso: "Planted voids become shared breathing rooms.", macro: "A porous mass lets wind and light pass through.",
    dna: ["Perforated massing", "Cross-ventilation", "Planted air voids"], value: "Comfort comes from airflow, not machines.",
    breakFeature: "the solid block form", breakChange: "We broke the block into two porous halves around a central wind canyon.", breakMacro: "Two porous halves frame a central wind canyon.",
    wildWord: "Exhale", wildChange: "We added a rooftop wind tower that visibly 'exhales' warm air.", wildMacro: "A rooftop wind tower exhales warm air.", wildDna: "Wind-catching tower",
    borrow: { domain: "Termite mound", change: "Borrowed a termite mound's stack ventilation to pull air upward.", dna: "Stack ventilation" },
    strongest: "Climate performance and identity come from the same idea.",
    challenge: "Can large voids keep comfort and privacy without wasting saleable floor area?", breakChallenge: "Does the wind canyon stay comfortable in storms?", nextChallenge: "How are the planted voids maintained safely?",
    refinements: [
      { title: "Fewer, larger voids", description: "Consolidate voids into a few generous ones.", change: "Consolidated voids into fewer, larger planted rooms.", scale: { macro: "Fewer, larger voids keep the block efficient." }, dna: "Consolidated air voids" },
      { title: "Privacy screens", description: "Planted screens shield homes facing voids.", change: "Added planted privacy screens around the voids.", scale: { micro: "Planted screens protect homes facing voids." }, dna: "Planted screens" },
      { title: "Storm shutters", description: "Operable shutters close voids in storms.", change: "Added storm shutters to the voids.", scale: { meso: "Voids close in storms, open in breezes." }, dna: "Storm shutters" },
    ],
    scores: [3, 4, 4, 4, 3],
    precedents: [
      { name: "Oasia Hotel Downtown", location: "Singapore", resemblance: "Porous green tower with sky gardens", difference: "Here voids are residential breathing rooms" },
      { name: "Bosco Verticale", location: "Milan", resemblance: "Planting integrated in the building mass", difference: "Here planting lines voids through the mass" },
    ],
    fit: { verdict: "partnership", explanation: "Deliverable with an environmental engineer.", gaps: "Airflow modelling, planting" },
    questions: ["Wind comfort in voids", "Loss of floor area", "Planting maintenance access"],
    spec: "a porous residential block with planted voids and breezeways passing through the mass", partner: "stepped-terraces",
  },
  "woven-bands": {
    form: "woven-bands", noun: "Loom", adj: "Woven", essence: "Bespoke woven layers", motif: "woven bands", place: "interlaced bands", gives: "a tailored façade",
    conventional: { name: "Tailored Façade Residences", idea: "A refined façade of layered horizontal bands.", how: "Alternating bands of terrace and screen give each floor a tailored, crafted edge." },
    unconventional: { name: "The Woven Tower", idea: "Floors interlace like threads in a fabric.", how: "Floor plates cross in alternating directions, weaving terraces and views into one fabric." },
    micro: "Each home sits within a crafted, tailored band.", meso: "Crossing bands create shared terraces where they overlap.", macro: "Interlaced floors read as a woven fabric.",
    dna: ["Layered floor bands", "Interlaced floor plates", "Tailored façade edges"], value: "Craft becomes structure, not just decoration.",
    breakFeature: "the even rhythm of bands", breakChange: "We broke the even rhythm so bands loosen and tighten up the tower.", breakMacro: "Bands loosen and tighten as the tower rises.",
    wildWord: "Selvedge", wildChange: "We let the top bands unravel into a rooftop pergola of threads.", wildMacro: "Top bands unravel into a rooftop pergola.", wildDna: "Open-band rooftop pergola",
    borrow: { domain: "Sartoria", change: "Borrowed a tailor's made-to-measure fitting for each home's band.", dna: "Customised home layouts" },
    strongest: "A clear, crafted identity that structures the whole tower.",
    challenge: "Can crossing floor plates stay structurally simple and repeatable?", breakChallenge: "Does the varying rhythm complicate construction?", nextChallenge: "How do crossing terraces avoid overlooking homes?",
    refinements: [
      { title: "Two-direction grid", description: "Only two band directions on a simple grid.", change: "Limited bands to two directions on one grid.", scale: { macro: "Two band directions keep the weave buildable." }, dna: "Two-direction grid" },
      { title: "Overlap terraces", description: "Shared terraces only where bands cross.", change: "Placed shared terraces only at band crossings.", scale: { meso: "Shared terraces sit only where bands cross." }, dna: "Crossing terraces" },
      { title: "Screened edges", description: "Woven screens prevent overlooking.", change: "Added woven privacy screens at band edges.", scale: { micro: "Woven screens prevent overlooking." }, dna: "Woven screens" },
    ],
    scores: [3, 3, 3, 4, 3],
    precedents: [
      { name: "The Interlace", location: "Singapore", resemblance: "Blocks stacked in crossing directions", difference: "Here the crossing is floor-by-floor, like threads" },
      { name: "56 Leonard Street", location: "New York", resemblance: "Shifted floor plates on a tower", difference: "Here floors interlace in a woven rhythm" },
    ],
    fit: { verdict: "adaptation", explanation: "Deliverable by adapting standard floor-plate structure.", gaps: "Transfer structures at crossings" },
    questions: ["Transfer structure at crossings", "Overlooking between bands", "Façade weatherproofing"],
    spec: "a residential tower of interlaced floor plates crossing in alternating directions with shared terraces at crossings", partner: "rotating-modules",
  },
  "sky-bridges": {
    form: "sky-bridges", noun: "Bridges", adj: "Bridging", essence: "Routes that connect", motif: "sky bridges", place: "linked towers", gives: "a connected skyline",
    conventional: { name: "Linked Towers", idea: "Two towers joined by shared sky bridges.", how: "Bridges at mid-height and top carry gardens and amenities between two residential towers." },
    unconventional: { name: "The Aqueduct", idea: "Infrastructure that is also a landmark.", how: "Three towers linked by a high public bridge that carries gardens, water and people across the site." },
    micro: "Homes look onto bridges full of life.", meso: "Sky bridges become shared streets in the air.", macro: "Linked towers form a gateway on the skyline.",
    dna: ["Linked towers", "Elevated streets", "Landmark sky bridge"], value: "The building connects its site like a piece of infrastructure.",
    breakFeature: "the symmetrical twin towers", breakChange: "We broke the symmetry so three towers of different heights share bridges.", breakMacro: "Three towers of different heights share bridges.",
    wildWord: "Arc", wildChange: "We arched a public garden bridge high over the street to the park.", wildMacro: "An arched garden bridge reaches across to the park.", wildDna: "Arched garden bridge",
    borrow: { domain: "Roman aqueduct", change: "Borrowed an aqueduct's water channel to carry rainwater along the bridges.", dna: "Bridge rainwater channel" },
    strongest: "A memorable skyline gesture that also connects people.",
    challenge: "Can the sky bridges stay structurally efficient while carrying gardens and public life?", breakChallenge: "Do towers of different heights still share services simply?", nextChallenge: "Should the bridges be public, private or both?",
    refinements: [
      { title: "Lighter bridge trusses", description: "Open trusses reduce bridge weight.", change: "Used light open trusses for the bridges.", scale: { macro: "Light trusses carry the bridges simply." }, dna: "Open-truss bridges" },
      { title: "Two-tier access", description: "Public lower bridge, private upper bridge.", change: "Made the lower bridge public and the upper private.", scale: { meso: "Lower bridge public, upper bridge for residents." }, dna: "Two-tier access" },
      { title: "Bridge amenities", description: "Pools and gardens located on bridges.", change: "Moved key amenities onto the bridges.", scale: { micro: "Residents swim and garden on the bridges." }, dna: "Bridge amenities" },
    ],
    scores: [3, 4, 4, 3, 3],
    precedents: [
      { name: "Marina Bay Sands", location: "Singapore", resemblance: "Towers linked by a high sky park", difference: "Here bridges are residential streets at several levels" },
      { name: "Linked Hybrid", location: "Beijing", resemblance: "Residential towers linked by bridges", difference: "Here one bridge becomes a public landmark" },
    ],
    fit: { verdict: "partnership", explanation: "Needs structural engineering for long bridges.", gaps: "Bridge structure, wind movement" },
    questions: ["Bridge structure and movement joints", "Wind on elevated gardens", "Public access and security"],
    spec: "linked residential towers of different heights connected by garden sky bridges", partner: "branching-arms",
  },
};

/** Demo ingredient → archetype. Ingredients not listed (e.g. the architect's own) have no demo archetype. */
export const INGREDIENT_FORM: Record<string, DiagramForm> = {
  "opera house": "stacked-stages", "string quartet": "stacked-stages", "lantern festival": "stacked-stages", lighthouse: "stacked-stages",
  vineyard: "stepped-terraces", "mountain switchback": "stepped-terraces", "tidal pool": "stepped-terraces", "old-growth forest": "stepped-terraces",
  beehive: "cellular-cluster", "jigsaw puzzle": "cellular-cluster", "seed pod": "cellular-cluster", "library card catalogue": "cellular-cluster",
  ferrari: "rotating-modules", "mechanical watch": "rotating-modules", compass: "rotating-modules", sundial: "rotating-modules",
  octopus: "branching-arms", "migrating birds": "branching-arms",
  "italian hill town": "vertical-village", "espresso bar": "vertical-village", "night market": "vertical-village", "open-world game": "vertical-village", "cruise ship": "vertical-village",
  lungs: "perforated-volume", "coral reef": "perforated-volume", iceberg: "perforated-volume", "murano glass": "perforated-volume",
  sartoria: "woven-bands", "weaving loom": "woven-bands", "cloud formation": "woven-bands",
  "venetian canal": "sky-bridges", "roman aqueduct": "sky-bridges", "suspension bridge": "sky-bridges",
};
