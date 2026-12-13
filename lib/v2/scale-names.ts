/**
 * User-facing names for the micro / meso / macro scale-up (the methodology is
 * unchanged; only the presentation adapts to the building type).
 */
export function scaleNames(buildingType: string) {
  const t = buildingType.toLowerCase();
  const macro = "Building Form";
  if (/school|campus|educat|classroom|universit|college/.test(t)) return { micro: "Learning Spaces", meso: "Shared Learning Environments", macro: "Overall Building Organisation" };
  if (/library/.test(t)) return { micro: "Study Spaces", meso: "Shared Spaces", macro };
  if (/office|workplace/.test(t)) return { micro: "Workspaces", meso: "Shared Spaces", macro };
  if (/hotel|resort/.test(t)) return { micro: "Guest Accommodation", meso: "Shared Facilities", macro: "Overall Building Organisation" };
  if (/clinic|hospital|health/.test(t)) return { micro: "Care Spaces", meso: "Shared Spaces", macro };
  if (/museum|gallery/.test(t)) return { micro: "Gallery Spaces", meso: "Public Spaces", macro };
  if (/condo|residen|housing|apartment|home|hdb/.test(t)) return { micro: "Individual Homes", meso: "Shared Spaces", macro };
  return { micro: "Individual Spaces", meso: "Shared Spaces", macro };
}
