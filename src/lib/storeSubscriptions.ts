/** Pure helpers that decide which customer subscriptions apply to a store or any other node of the store tree. */
export interface TreeNode { id: string; parentId: string | null; name: string; type: string }
export interface CoverageLine { locationIds?: string[] }

/** all = whole customer · direct = assigned to this node · inherited = assigned above it · partial = assigned to some stores below it */
export type Coverage = "all" | "direct" | "inherited" | "partial";

export function ancestorIds(nodes: TreeNode[], id: string): string[] {
  const out: string[] = [];
  let cur = nodes.find((n) => n.id === id);
  while (cur?.parentId && !out.includes(cur.parentId)) {
    out.push(cur.parentId);
    cur = nodes.find((n) => n.id === cur!.parentId);
  }
  return out;
}

export function descendantNodeIds(nodes: TreeNode[], id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) nodes.filter((n) => n.parentId === out[i] && !out.includes(n.id)).forEach((n) => out.push(n.id));
  return out.slice(1);
}

/** Stores at or below a node. */
export function storesUnder<T extends TreeNode>(nodes: T[], id: string): T[] {
  const ids = new Set([id, ...descendantNodeIds(nodes, id)]);
  return nodes.filter((n) => ids.has(n.id) && n.type === "Store");
}

/** How a subscription line covers a node, or null when it does not apply there. A line with no assigned stores covers the whole customer. */
export function coverageFor(line: CoverageLine, nodes: TreeNode[], nodeId: string): Coverage | null {
  const assigned = line.locationIds ?? [];
  if (assigned.length === 0) return "all";
  if (assigned.includes(nodeId)) return "direct";
  if (ancestorIds(nodes, nodeId).some((id) => assigned.includes(id))) return "inherited";
  if (descendantNodeIds(nodes, nodeId).some((id) => assigned.includes(id))) return "partial";
  return null;
}

/** The lines that apply to a node, each with how it is covered. */
export function linesForNode<T extends CoverageLine>(lines: T[], nodes: TreeNode[], nodeId: string) {
  return lines.flatMap((line) => {
    const coverage = coverageFor(line, nodes, nodeId);
    return coverage ? [{ line, coverage }] : [];
  });
}

/** Name of the node a line reaches this node through (the assigned ancestor), for "Via Texas Region". */
export function coverageSource(line: CoverageLine, nodes: TreeNode[], nodeId: string): string | null {
  const via = ancestorIds(nodes, nodeId).find((id) => (line.locationIds ?? []).includes(id));
  return via ? nodes.find((n) => n.id === via)?.name ?? null : null;
}
