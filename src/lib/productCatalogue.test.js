import { describe, expect, test } from "bun:test";
import { catalogueRows, productType } from "./productCatalogue";

const node = (id, parentId, kind, name, extra = {}) => ({ id, parentId, kind, name, code: id, description: "", status: "approved", ...extra });
const sku = (id, nodeId, billing, extra = {}) => ({ id, nodeId, code: id, name: id, attributes: "", billing, term: "annual", price: 1, currency: "EUR", channels: [], status: "approved", ...extra });

const nodes = [
  node("c-core", null, "group", "Ithina Core", { mandatory: true }), node("p-os", "c-core", "product", "Ithina OS"),
  node("c-hw", null, "group", "Hardware"), node("f-esl", "c-hw", "group", "ESL"), node("p-label", "f-esl", "product", "Label"), node("v-label", "p-label", "variant", "2.9 inch"),
  node("c-mae", null, "group", "Maestro"), node("p-pac", "c-mae", "product", "PAC Assistant"), node("p-draft", "c-mae", "product", "Unreleased", { status: "draft" }),
];
const skus = [sku("k-os", "p-os", "subscription"), sku("k-label", "v-label", "one-time"), sku("k-pac", "p-pac", "subscription"), sku("k-old", "p-pac", "subscription", { status: "retired" })];

describe("partner and customer product catalogue", () => {
  test("groups products as Hardware, Ithina Core or Subscriptions", () => {
    const rows = catalogueRows(nodes, skus);
    expect(Object.fromEntries(rows.map((r) => [r.name, r.type]))).toEqual({ "Ithina OS": "Ithina Core", Label: "Hardware", "PAC Assistant": "Subscriptions" });
  });
  test("shows only approved products and options, including options on a model", () => {
    const rows = catalogueRows(nodes, skus);
    expect(rows.find((r) => r.name === "Unreleased")).toBeUndefined();
    expect(rows.find((r) => r.name === "PAC Assistant").skus.map((k) => k.id)).toEqual(["k-pac"]);
    expect(rows.find((r) => r.name === "Label").skus.map((k) => k.id)).toEqual(["k-label"]);
    expect(rows.find((r) => r.name === "Label").category).toBe("Hardware › ESL");
    expect(rows.find((r) => r.name === "Ithina OS").mandatory).toBe(true);
  });
  test("a new category sold only one-time counts as hardware", () => {
    expect(productType({ id: "c-new", name: "Accessories" }, [{ billing: "one-time" }])).toBe("Hardware");
    expect(productType({ id: "c-new", name: "Apps" }, [{ billing: "subscription" }])).toBe("Subscriptions");
  });
});
