import type { Location } from "./superadminData";

const loc = (id: string, tenantId: string, name: string, type: Location["type"], parentId: string | null, code?: string): Location =>
  ({ id, tenantId, name, type, parentId, code });

/** Illustrative store trees for customers that had none, so chains can be browsed down to store level. */
export const demoStoreTree: Location[] = [
  loc("l-fm-hq", "t-freshmart", "FreshMart Co-op HQ", "HQ", null, "FM-HQ"),
  loc("l-fm-01", "t-freshmart", "FreshMart Kitsilano", "Store", "l-fm-hq", "FM-01"),
  loc("l-fm-02", "t-freshmart", "FreshMart Commercial Drive", "Store", "l-fm-hq", "FM-02"),
  loc("l-fm-03", "t-freshmart", "FreshMart Burnaby", "Store", "l-fm-hq", "FM-03"),
  loc("l-fm-04", "t-freshmart", "FreshMart Victoria", "Store", "l-fm-hq", "FM-04"),

  loc("l-gl-hq", "t-greenleaf", "GreenLeaf Markets HQ", "HQ", null, "GL-HQ"),
  loc("l-gl-west", "t-greenleaf", "West Coast Region", "Region", "l-gl-hq", "WEST"),
  loc("l-gl-mtn", "t-greenleaf", "Mountain Region", "Region", "l-gl-hq", "MTN"),
  loc("l-gl-w-01", "t-greenleaf", "GreenLeaf Portland Pearl", "Store", "l-gl-west", "W-01"),
  loc("l-gl-w-02", "t-greenleaf", "GreenLeaf Seattle Ballard", "Store", "l-gl-west", "W-02"),
  loc("l-gl-w-03", "t-greenleaf", "GreenLeaf Sacramento", "Store", "l-gl-west", "W-03"),
  loc("l-gl-m-01", "t-greenleaf", "GreenLeaf Denver Highlands", "Store", "l-gl-mtn", "M-01"),
  loc("l-gl-m-02", "t-greenleaf", "GreenLeaf Boulder", "Store", "l-gl-mtn", "M-02"),

  loc("l-im-hq", "t-infomil", "Infomil Retail HQ", "HQ", null, "IM-HQ"),
  loc("l-im-idf", "t-infomil", "Île-de-France Region", "Region", "l-im-hq", "IDF"),
  loc("l-im-occ", "t-infomil", "Occitanie Region", "Region", "l-im-hq", "OCC"),
  loc("l-im-idf-01", "t-infomil", "Hypermarché Paris Bercy", "Store", "l-im-idf", "IDF-01"),
  loc("l-im-idf-02", "t-infomil", "Hypermarché Versailles", "Store", "l-im-idf", "IDF-02"),
  loc("l-im-idf-03", "t-infomil", "Hypermarché Créteil", "Store", "l-im-idf", "IDF-03"),
  loc("l-im-occ-01", "t-infomil", "Hypermarché Toulouse Blagnac", "Store", "l-im-occ", "OCC-01"),
  loc("l-im-occ-02", "t-infomil", "Hypermarché Montpellier", "Store", "l-im-occ", "OCC-02"),

  loc("l-cs-01", "t-cornerstop", "CornerStop Camden", "Store", null, "CS-01"),
];

/** Additive: only customers that still exist and have no nodes yet receive a sample tree. */
export function addStoreTreeDemoData(locations: Location[], tenantIds: string[]): Location[] {
  const hasNodes = new Set(locations.map((l) => l.tenantId));
  const add = demoStoreTree.filter((l) => tenantIds.includes(l.tenantId) && !hasNodes.has(l.tenantId));
  return add.length ? [...locations, ...add.map((l) => ({ ...l }))] : locations;
}
