import { refLabel } from "./brief-guide";

type Ref = { key: string; contentType: string; refType?: string; url?: string };

/** All site references a project holds, in a stable order, with readable labels. */
export function siteRefs<T extends Ref>(uploads: Partial<Record<string, T>>): (T & { label: string })[] {
  const order = ["site_plan", "location_map", "ref_1", "ref_2", "ref_3", "ref_4", "ref_5", "ref_6", "ref_7", "ref_8"];
  return order
    .map((k) => [k, uploads[k]] as const)
    .filter((e): e is readonly [string, T] => !!e[1])
    .map(([k, a]) => ({ ...a, label: a.refType ? refLabel(a.refType) : k === "site_plan" ? "Site plan" : k === "location_map" ? "Location map" : "Site reference" }));
}
