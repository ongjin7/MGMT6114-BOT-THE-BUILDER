/**
 * Plain-English copy for the ingredients captured in the two published demo journeys (LKCSB condominium and
 * The Tidal Canopy resort). Written from each ingredient's saved working principle — display text only, so
 * the replayed Live content is unchanged. Live AI projects get this copy from the SPARK prompt instead.
 */
export type IngredientCopy = { means: string; adds: string };

const COPY: Record<string, IngredientCopy> = {
  // — LKCSB Residential Transformation (condominium) —
  "campus cloister": { means: "Homes arranged around shared courtyards, like a university cloister, with covered walks along the edges.", adds: "Quiet shared spaces between private homes." },
  "shophouse stack": { means: "Narrow, deep homes lit from inside by small courtyards and light wells, like Singapore shophouses.", adds: "Daylight and air deep inside the building." },
  "tropical verandah": { means: "Wide, shaded verandahs along the building edges that work as outdoor rooms.", adds: "More usable outdoor living in the heat." },
  "river delta": { means: "Paths that branch out like a river delta, spreading people and daylight through the building.", adds: "Easier movement and brighter circulation." },
  "terraced hillside": { means: "The building steps back floor by floor like a hillside, with gardens on every terrace.", adds: "Garden terraces and open views." },
  "concert hall acoustics": { means: "Layers of space that separate noisy, busy areas from quiet homes, as a concert hall does with sound.", adds: "Calmer homes beside lively shared areas." },
  "lecture theatre ring": { means: "Corridors that wrap around a shared central space, like the ring around a lecture theatre.", adds: "A clear heart everyone moves around." },
  "library stacks": { means: "Compact, repeatable home modules that can be combined or rearranged like library shelving.", adds: "Flexible layouts that can change over time." },
  "arcade street": { means: "A sheltered, shop-lined walkway where residents and visitors can meet, browse and spend time.", adds: "More activity on the ground floor." },
  "courtyard mosque": { means: "Open, shaded courtyards that cool the air and gather people, as in traditional courtyard mosques.", adds: "Cool, sociable outdoor rooms." },
  "mangrove rootfield": { means: "A network of slender supports that lifts parts of the building, leaving room underneath for gardens and walkways.", adds: "A lighter building and an open ground floor." },
  "rail junction": { means: "Clear main routes that branch at obvious points, like a well-planned railway junction.", adds: "Easier wayfinding through the development." },
  "water garden": { means: "Shallow planted pools and rain gardens woven into the shared outdoor areas.", adds: "Cooler, greener spaces that handle rainwater." },
  "craft loom": { means: "Screens and frames woven across the façade like threads on a loom.", adds: "Texture, shade and a distinctive façade." },
  "courtyard school": { means: "Groups of homes clustered around their own small shared courts, like classrooms around school courtyards.", adds: "Smaller neighbourhoods inside a large building." },
  "bento layout": { means: "Homes and rooms fitted together precisely, like compartments in a bento box.", adds: "More variety in a compact footprint." },
  "wind tower": { means: "Tall open shafts that pull breezes up through the building to cool it naturally.", adds: "Natural ventilation and fresher air." },
  "promenade deck": { means: "A continuous walkway along the building edge, like a ship's deck, linking rooms and viewpoints.", adds: "A shared route with changing views." },
  "reef lagoon": { means: "Sheltered, connected pockets of space, like the calm pools of a lagoon, for different groups of residents.", adds: "Varied shared spaces that still connect." },
  "subway map": { means: "A simple network of routes with a few clear stops, like a metro map, so the building is easy to read.", adds: "A building that is easy to navigate." },
  "seed pod": { means: "A protective outer shell that opens into a generous, light-filled interior.", adds: "Privacy outside, openness inside." },
  "tidal flats": { means: "Edges that change use through the day or the weather, like land that is sometimes dry, sometimes wet.", adds: "Flexible spaces for rain or shine." },
  "beehive lattice": { means: "Many small, similar units grouped into one ordered whole, like cells in a honeycomb.", adds: "A strong identity from simple repetition." },
  "music score": { means: "A rhythm of repeated elements with planned variations, like a musical score, across the façade and spaces.", adds: "A lively, rhythmic building." },

  // — The Tidal Canopy, Sentosa (resort hotel) —
  "resort promenade": { means: "An arrival route that moves guests from busy public areas into progressively more private resort spaces.", adds: "A memorable arrival and calmer guest areas." },
  "tropical conservatory": { means: "Light, airy enclosures that filter sun, air and movement like a glasshouse full of plants.", adds: "Bright, green spaces protected from the heat." },
  "sentosa waterfront": { means: "Guest rooms stacked so each level looks over shaded, shared terraces below.", adds: "Better views and shaded communal edges." },
  "coral shelf": { means: "Layered outdoor terraces that step down the building, with planting woven between levels.", adds: "More outdoor space and closeness to nature." },
  "cipher system": { means: "A pattern of repeated elements with deliberate exceptions, revealing views and spaces one by one.", adds: "A sense of discovery as guests move through." },
  "constellation cluster": { means: "Separate buildings or pavilions grouped around shared gardens, like stars in a constellation.", adds: "Distinct guest areas with shared heart spaces." },
  "arrival canopy": { means: "A sheltered entrance that gathers visitors before opening into a generous arrival space.", adds: "A clearer, more welcoming arrival." },
  "hotel courtyard": { means: "Shared open courtyards cut into the building to bring light and air into deep floors.", adds: "Brighter rooms and calm outdoor spaces." },
  "shaded arcade": { means: "Covered walkways that connect restaurants, pools and rooms out of the sun and rain.", adds: "Comfortable movement around the resort." },
  "reef edge": { means: "A porous outer edge with sheltered nooks where guests can retreat, like hiding places along a reef.", adds: "Private corners along shared spaces." },
  "tidal terrace": { means: "Activities stepped up the building toward the best light and views.", adds: "The best spaces get the best views." },
  "mangrove network": { means: "A web of linked paths through planting that keeps guests apart yet connected, like mangrove roots.", adds: "Privacy without losing connection." },
  "archive vault": { means: "Spaces arranged so guests pass through a series of thresholds into the most private areas.", adds: "Clear layers of privacy and exclusivity." },
  "orbital system": { means: "Guest wings arranged around a calm central core, like planets orbiting a sun.", adds: "A peaceful centre the whole resort shares." },
  "astral navigation": { means: "Landmark features placed so guests always know where they are, as sailors steer by the stars.", adds: "Intuitive wayfinding across the resort." },
  "lattice weave": { means: "An interlocking framework that is structure, shade and walkway at the same time.", adds: "One system that shades and connects." },
  "signal code": { means: "Repeated rooms and façade elements with a few deliberate exceptions that stand out.", adds: "Order with memorable moments." },
  "material stratigraphy": { means: "Different materials and textures give each level of the building its own character, like layers of rock.", adds: "A more distinctive, layered façade." },
  "moon phases": { means: "Spaces that change in mood and intensity in a gradual sequence, like the phases of the moon.", adds: "A journey from lively to tranquil." },
  "library stack": { means: "Quiet rooms layered above busy shared spaces, like reading rooms above a library floor.", adds: "Calm rooms above lively amenities." },
  "navigation chart": { means: "A clear hierarchy of main routes and destinations, like a sea chart.", adds: "Guests find their way without signs." },
  "deep sea vent": { means: "Energy and activity concentrated around protected central spaces.", adds: "A vibrant core with calm surroundings." },
  "glassmaking furnace": { means: "Contrasting warm enclosed spaces and cool open ones, like the heat and cooling of a glassworks.", adds: "Dramatic contrasts between spaces." },
  "migration corridor": { means: "A continuous route through the resort with places to pause along the way, like a migration path.", adds: "A walk with resting spots and views." },
};

export function ingredientCopy(name: string): IngredientCopy | null {
  return COPY[name.trim().toLowerCase()] ?? null;
}
