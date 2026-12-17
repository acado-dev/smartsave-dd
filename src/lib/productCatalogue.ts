import type { CatalogNode, Sku } from "@/hooks/useCatalogStore";

export const PRODUCT_TYPES = ["Hardware", "Ithina Core", "Subscriptions"] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export interface CatalogueRow {
  id: string;
  name: string;
  code: string;
  description: string;
  type: ProductType;
  /** Category path above the product, e.g. "Hardware › Displays". */
  category: string;
  mandatory: boolean;
  skus: Sku[];
}

const chain = (nodes: CatalogNode[], id: string): CatalogNode[] => {
  const out: CatalogNode[] = [];
  let cur = nodes.find((x) => x.id === id);
  while (cur) { out.unshift(cur); cur = cur.parentId ? nodes.find((x) => x.id === cur!.parentId) : undefined; }
  return out;
};

/** Ithina Core and Hardware follow their top-level category; everything else is a subscription unless it is only sold one-time. */
export function productType(root: CatalogNode | undefined, skus: Pick<Sku, "billing">[]): ProductType {
  if (root?.id === "c-core" || root?.name === "Ithina Core") return "Ithina Core";
  if (root?.id === "c-hw" || root?.name === "Hardware") return "Hardware";
  return skus.length > 0 && skus.every((k) => k.billing === "one-time") ? "Hardware" : "Subscriptions";
}

/** Read-only catalogue for partners and customers: approved products with their approved options. */
export function catalogueRows(nodes: CatalogNode[], skus: Sku[]): CatalogueRow[] {
  return nodes
    .filter((n) => n.kind === "product")
    .map((p) => ({ p, path: chain(nodes, p.id) }))
    .filter(({ path }) => path.every((n) => n.status === "approved"))
    .map(({ p, path }) => {
      const own = skus.filter((k) => k.status === "approved" && chain(nodes, k.nodeId).some((n) => n.id === p.id) && chain(nodes, k.nodeId).every((n) => n.status === "approved"));
      return {
        id: p.id, name: p.name, code: p.code, description: p.description,
        type: productType(path[0], own),
        category: path.slice(0, -1).map((n) => n.name).join(" › "),
        mandatory: path.some((n) => n.mandatory),
        skus: own,
      };
    });
}
