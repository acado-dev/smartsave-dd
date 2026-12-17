import { describe, expect, test } from "bun:test";
import { coverageFor, linesForNode, storesUnder, coverageSource } from "./storeSubscriptions";

const nodes = [
  { id: "hq", parentId: null, name: "HQ", type: "HQ" },
  { id: "north", parentId: "hq", name: "North Region", type: "Region" },
  { id: "south", parentId: "hq", name: "South Region", type: "Region" },
  { id: "n1", parentId: "north", name: "Store N1", type: "Store" },
  { id: "n2", parentId: "north", name: "Store N2", type: "Store" },
  { id: "s1", parentId: "south", name: "Store S1", type: "Store" },
  { id: "n1-deli", parentId: "n1", name: "Deli", type: "Department" },
];

describe("store-level subscriptions", () => {
  test("a subscription with no assigned stores applies to every store", () => {
    expect(coverageFor({}, nodes, "n1")).toBe("all");
    expect(coverageFor({ locationIds: [] }, nodes, "s1")).toBe("all");
  });
  test("a subscription assigned to a store applies only to that store", () => {
    expect(coverageFor({ locationIds: ["n1"] }, nodes, "n1")).toBe("direct");
    expect(coverageFor({ locationIds: ["n1"] }, nodes, "n2")).toBeNull();
    expect(coverageFor({ locationIds: ["n1"] }, nodes, "s1")).toBeNull();
  });
  test("a subscription assigned to a region reaches every store in that region and no other", () => {
    expect(coverageFor({ locationIds: ["north"] }, nodes, "n2")).toBe("inherited");
    expect(coverageSource({ locationIds: ["north"] }, nodes, "n2")).toBe("North Region");
    expect(coverageFor({ locationIds: ["north"] }, nodes, "s1")).toBeNull();
  });
  test("a region shows subscriptions held by only some of its stores as partial", () => {
    expect(coverageFor({ locationIds: ["n1"] }, nodes, "north")).toBe("partial");
    expect(coverageFor({ locationIds: ["n1"] }, nodes, "south")).toBeNull();
  });
  test("drilling to a store lists only the lines that apply there", () => {
    const lines = [{ id: "core" }, { id: "pac", locationIds: ["north"] }, { id: "labels", locationIds: ["s1"] }];
    expect(linesForNode(lines, nodes, "n1").map((x) => x.line.id)).toEqual(["core", "pac"]);
    expect(linesForNode(lines, nodes, "s1").map((x) => x.line.id)).toEqual(["core", "labels"]);
  });
  test("counts the stores under a region, not departments", () => {
    expect(storesUnder(nodes, "north").map((n) => n.id)).toEqual(["n1", "n2"]);
    expect(storesUnder(nodes, "hq")).toHaveLength(3);
    expect(storesUnder(nodes, "n1")).toHaveLength(1);
  });
});
