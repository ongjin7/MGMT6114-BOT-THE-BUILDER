/**
 * Plain-English copy for the ingredients captured in the two published demo journeys (LKCSB condominium and
 * The Tidal Canopy resort). Written from each ingredient's saved working principle — display text only, so
 * the replayed Live content is unchanged. Live AI projects get this copy from the SPARK prompt instead.
 */
export type IngredientCopy = { means: string; adds: string };

const COPY: Record<string, IngredientCopy> = {
  // — LKCSB Residential Transformation (condominium) —
  "campus cloister": { means: "Homes set around quiet garden courtyards, with covered walkways running along every side.", adds: "Calm shared gardens just outside your door." },
  "shophouse stack": { means: "Narrow homes stacked in rows, each with a small open-air courtyard bringing light into the middle.", adds: "Daylight and breeze deep inside every home." },
  "tropical verandah": { means: "Wide, shaded balconies run along the building, giving residents outdoor space just outside their homes.", adds: "More outdoor living, shade and chances to meet." },
  "river delta": { means: "Walkways split into smaller paths, linking different parts of the building with routes worth exploring.", adds: "Many ways home, and new corners to discover." },
  "terraced hillside": { means: "The building steps back floor by floor, each level topped with a planted garden terrace.", adds: "A garden for every floor, and open views." },
  "concert hall acoustics": { means: "Busy shared spaces sit on the lower floors, with homes tucked above behind buffer rooms and gardens.", adds: "Quiet homes, lively amenities, no clash." },
  "lecture theatre ring": { means: "Corridors loop around a central open hall, so every floor looks into the building's shared heart.", adds: "A visible centre where neighbours cross paths." },
  "library stacks": { means: "Homes built from repeating modules that can be joined or split as families grow.", adds: "Layouts that change as life changes." },
  "arcade street": { means: "A covered street of cafés and shops runs through the ground floor, open to residents and passers-by.", adds: "A lively front door shared with the city." },
  "courtyard mosque": { means: "Shaded courtyards with trees and water sit between the blocks, cooling the air around them.", adds: "Cool outdoor rooms for gathering in the heat." },
  "mangrove rootfield": { means: "Slender columns lift parts of the building off the ground, leaving shady gardens and paths underneath.", adds: "An open, shady ground floor for everyone." },
  "rail junction": { means: "A few wide main corridors branch off at clear crossing points, each marked by a lobby or garden.", adds: "Simple routes nobody gets lost in." },
  "water garden": { means: "Shallow planted pools and rain gardens wind through the courtyards and terraces.", adds: "Cooler, greener spaces that soak up rain." },
  "craft loom": { means: "Timber or metal screens criss-cross the façade like woven threads, shading the windows behind.", adds: "Shade, privacy and a façade you remember." },
  "courtyard school": { means: "Small groups of homes cluster around their own shared courts, like classrooms around a playground.", adds: "Small neighbourhoods inside a big building." },
  "bento layout": { means: "Homes of different sizes fit snugly together like compartments in a bento box.", adds: "More home types on a compact site." },
  "wind tower": { means: "Tall open shafts rise through the building, drawing breezes up through corridors and homes.", adds: "Fresh air without relying on air-con." },
  "promenade deck": { means: "A continuous open walkway wraps the building's edge like a ship's deck, with seats and viewpoints.", adds: "A daily stroll with changing views." },
  "reef lagoon": { means: "Sheltered pockets of garden and seating sit along a shared route, each with its own character.", adds: "A quiet nook for every kind of neighbour." },
  "subway map": { means: "Coloured routes and a few clear 'stops' — lifts, gardens, lobbies — organise the whole building.", adds: "A building anyone can find their way around." },
  "seed pod": { means: "A building wrapped in a protective outer layer that opens into a bright communal garden at its centre.", adds: "Privacy from the street, openness inside." },
  "tidal flats": { means: "Ground-floor spaces with folding walls and canopies open up in good weather and close in rain.", adds: "Shared spaces that work in sun and storms." },
  "beehive lattice": { means: "Many small, similar homes slot together into one patterned block, like cells in a honeycomb.", adds: "A strong identity from simple repetition." },
  "music score": { means: "Balconies alternate in size and position, so the façade changes rhythm as you look up.", adds: "A lively façade that's never monotonous." },

  // — The Tidal Canopy, Sentosa (resort hotel) —
  "resort promenade": { means: "A garden route leads guests from the busy lobby, past pools and courtyards, into quiet private wings.", adds: "An arrival that slows guests into holiday mode." },
  "tropical conservatory": { means: "Light roofs and screens cover lush indoor gardens, keeping guests out of the sun but in the greenery.", adds: "Bright, green spaces sheltered from the heat." },
  "sentosa waterfront": { means: "Guest rooms step down towards shaded terraces and pools, each floor looking over the one below.", adds: "A view and a terrace from every room." },
  "coral shelf": { means: "Planted terraces step down the building like shelves, with greenery spilling between levels.", adds: "Outdoor space and nature at every level." },
  "cipher system": { means: "Rows of repeated screens with a few deliberate gaps, each opening onto a surprise view or garden.", adds: "Moments of discovery as guests walk through." },
  "constellation cluster": { means: "Separate guest pavilions scattered through a garden, joined by paths around shared pools.", adds: "Villa-like privacy with a shared heart." },
  "arrival canopy": { means: "A low, sheltered entrance that opens into a tall, bright arrival hall.", adds: "A memorable, welcoming first moment." },
  "hotel courtyard": { means: "Open courtyards cut into the building, bringing daylight and breezes to the inner rooms.", adds: "Brighter rooms and calm outdoor spaces." },
  "shaded arcade": { means: "Covered walkways link the restaurants, pools and rooms, so guests stay out of the sun and rain.", adds: "Comfortable walks around the resort, any weather." },
  "reef edge": { means: "The building's edge breaks into alcoves, cabanas and screened nooks where guests can tuck away.", adds: "Private corners right beside shared spaces." },
  "tidal terrace": { means: "Pools, bars and lounges step up the building, with the best views reserved for the top.", adds: "The best spaces get the best views." },
  "mangrove network": { means: "Raised paths wind through dense planting, so guests pass each other without seeing into rooms.", adds: "Privacy without feeling cut off." },
  "archive vault": { means: "Guests pass through a sequence of gates, courtyards and doors, each more private than the last.", adds: "A growing sense of exclusivity." },
  "orbital system": { means: "Guest wings curve around a calm central garden and pool that everyone can see.", adds: "A peaceful centre the whole resort shares." },
  "astral navigation": { means: "A few striking landmarks — a tower, a sculpture, a tall tree — are visible from everywhere.", adds: "Guests always know where they are." },
  "lattice weave": { means: "A woven frame wraps the building, carrying walkways and shading the rooms behind it.", adds: "One structure that shades and connects." },
  "signal code": { means: "Rows of identical rooms broken by a few bold exceptions — a projecting suite, a cut-out terrace.", adds: "Calm order with memorable highlights." },
  "material stratigraphy": { means: "Each band of floors gets its own material — stone at the base, timber above, light screens at the top.", adds: "A richer façade that tells floors apart." },
  "moon phases": { means: "Spaces shift gradually from bright and busy near the entrance to dim and tranquil at the far end.", adds: "A journey from lively to restful." },
  "library stack": { means: "Quiet guest rooms sit above the busy restaurants and lounges, separated by a garden floor.", adds: "Calm rooms above lively amenities." },
  "navigation chart": { means: "One main route connects every key destination, with smaller paths peeling off to the rooms.", adds: "Guests find their way without signs." },
  "deep sea vent": { means: "Restaurants, bars and the pool cluster at the centre, with quiet rooms spreading out around them.", adds: "A buzzing core with calm surroundings." },
  "glassmaking furnace": { means: "Warm, enclosed lounges sit beside cool, open courtyards, so each step brings a change of mood.", adds: "Dramatic contrasts between spaces." },
  "migration corridor": { means: "A long garden walk crosses the resort, with shaded pavilions and lookouts to pause along the way.", adds: "A walk with resting spots and views." },
};

export function ingredientCopy(name: string): IngredientCopy | null {
  return COPY[name.trim().toLowerCase()] ?? null;
}
