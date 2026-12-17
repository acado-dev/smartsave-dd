import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Building2, ChevronDown, ChevronRight, Eye, Layers, MapPin, Network, Search, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePersonaGuard } from "@/hooks/usePersonaGuard";
import { useSuperadminStore } from "@/hooks/useSuperadminStore";
import { useScopedSuperadminStore } from "@/lib/superadminScope";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { useCatalogStore, daysUntil, effectiveStatus, isMandatory, nodePath, type CustomerProduct } from "@/hooks/useCatalogStore";
import { SubscriptionDetailDialog } from "@/components/superadmin/CustomerProductsPanel";
import { ancestorIds, coverageFor, coverageSource, storesUnder, type Coverage } from "@/lib/storeSubscriptions";
import { tenantCommercial } from "@/lib/tenantCommercial";
import type { Location } from "@/data/superadminData";

const icons: Record<string, typeof Store> = { HQ: Building2, Region: MapPin, Country: MapPin, Store, Department: Layers, BusinessUnit: Network };
const n = (v: number) => v.toLocaleString();

const Stat = ({ label, value, tone }: { label: string; value: string | number; tone?: string }) => (
  <div className="rounded-lg border border-border bg-card p-3 min-w-0">
    <div className={`text-xl font-bold break-words ${tone ?? "text-foreground"}`}>{value}</div>
    <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
  </div>
);

export default function StoreExplorer() {
  usePersonaGuard("stores");
  const { session } = useSuperadminAuth();
  const isPartner = session?.persona === "partner";
  const { tenants, locations } = useScopedSuperadminStore();
  const allLocations = useSuperadminStore().locations;
  const cat = useCatalogStore();
  const [params, setParams] = useSearchParams();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [view, setView] = useState<CustomerProduct | null>(null);

  const set = (patch: Record<string, string | null>) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    return next;
  }, { replace: true });

  const tenant = tenants.find((t) => t.id === params.get("tenant")) ?? tenants[0];
  const q = (params.get("q") ?? "").trim().toLowerCase();
  if (!tenant) return <div className="py-16 text-center text-muted-foreground">No customers are available in your workspace yet.</div>;

  // The tree shows what this workspace may see; coverage is worked out against the customer's full tree.
  const nodes = locations.filter((l) => l.tenantId === tenant.id);
  const fullTree = allLocations.filter((l) => l.tenantId === tenant.id);
  const roots = nodes.filter((l) => !l.parentId || !nodes.some((p) => p.id === l.parentId));
  const node = nodes.find((l) => l.id === params.get("node")) ?? null;
  const kids = (id: string) => nodes.filter((l) => l.parentId === id);

  const lines = cat.customerProducts.filter((c) => c.tenantId === tenant.id).map((c) => {
    const sku = cat.skus.find((k) => k.id === c.skuId);
    return { c, sku, status: effectiveStatus(c), days: daysUntil(c.endDate) };
  }).filter((x) => x.sku);
  type Line = (typeof lines)[number];

  const rowsFor = (id: string | null): { x: Line; coverage: Coverage }[] => {
    if (id) return lines.flatMap((x) => { const coverage = coverageFor(x.c, fullTree, id); return coverage ? [{ x, coverage }] : []; });
    return lines
      .filter((x) => !nodes.length || !x.c.locationIds?.length || roots.some((r) => coverageFor(x.c, fullTree, r.id)))
      .map((x) => ({ x, coverage: (x.c.locationIds?.length ? "partial" : "all") as Coverage }));
  };
  const live = (rows: { x: Line }[]) => rows.filter((r) => r.x.status === "active" || r.x.status === "pending");
  const liveCount = (id: string) => live(rowsFor(id).filter((r) => r.coverage !== "partial")).length;
  const nextExpiry = (id: string) => live(rowsFor(id)).filter((r) => r.x.days !== null && r.x.days >= 0).sort((a, b) => a.x.days! - b.x.days!)[0]?.x;

  const rows = rowsFor(node?.id ?? null).sort((a, b) => (a.x.days ?? 1e9) - (b.x.days ?? 1e9));
  const stores = node ? storesUnder(nodes, node.id) : nodes.filter((l) => l.type === "Store");
  const childStores = node?.type === "Store" ? [] : stores;
  const renewals = live(rows).filter((r) => r.x.sku!.billing === "subscription" && r.x.days !== null && r.x.days >= 0 && r.x.days <= 90).length;
  const expired = rows.filter((r) => r.x.status === "expired").length;
  const commercial = tenantCommercial(tenant);
  const path = node ? [...ancestorIds(nodes, node.id).reverse().map((id) => nodes.find((l) => l.id === id)!).filter(Boolean), node] : [];

  // Search keeps matching nodes plus the branches that lead to them.
  const matches = q ? new Set(nodes.filter((l) => `${l.name} ${l.code ?? ""}`.toLowerCase().includes(q)).flatMap((l) => [l.id, ...ancestorIds(nodes, l.id)])) : null;

  const coverageLabel = (r: { x: Line; coverage: Coverage }) => {
    const names = (r.x.c.locationIds ?? []).map((id) => fullTree.find((l) => l.id === id)?.name).filter(Boolean).join(", ");
    if (r.coverage === "all") return { text: "All stores", sub: "Customer-wide contract" };
    if (r.coverage === "direct") return { text: node?.type === "Store" ? "This store" : `This ${node?.type.toLowerCase() ?? "node"}`, sub: names };
    if (r.coverage === "inherited") return { text: `Via ${coverageSource(r.x.c, fullTree, node!.id) ?? "parent"}`, sub: "Applies to every store below it" };
    return { text: "Selected stores only", sub: names };
  };

  const TreeRow = ({ l, depth }: { l: Location; depth: number }) => {
    if (matches && !matches.has(l.id)) return null;
    const children = kids(l.id);
    const open = matches ? true : !collapsed.has(l.id);
    const Icon = icons[l.type] ?? Building2;
    const active = node?.id === l.id;
    const count = liveCount(l.id);
    return (
      <li>
        <div className={`flex items-center gap-1 rounded-md ${active ? "bg-accent/15" : "hover:bg-muted/50"}`} style={{ paddingLeft: depth * 16 }}>
          {children.length ? (
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`${open ? "Collapse" : "Expand"} ${l.name}`}
              onClick={() => setCollapsed((prev) => { const next = new Set(prev); if (next.has(l.id)) next.delete(l.id); else next.add(l.id); return next; })}>
              {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </Button>
          ) : <span className="w-7 shrink-0" />}
          <button type="button" aria-pressed={active} onClick={() => set({ node: l.id })} className="flex flex-1 min-w-0 items-center gap-2 py-2 pr-2 text-left text-sm">
            <Icon className={`h-4 w-4 shrink-0 ${l.type === "Store" ? "text-accent" : "text-muted-foreground"}`} />
            <span className={`min-w-0 flex-1 break-words ${active ? "font-semibold text-foreground" : "text-foreground"}`}>{l.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground" title="Active subscriptions that apply here">{count}</span>
          </button>
        </div>
        {open && children.length > 0 && <ul>{children.map((c) => <TreeRow key={c.id} l={c} depth={depth + 1} />)}</ul>}
      </li>
    );
  };

  return (
    <div className="space-y-6 text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold">{isPartner ? "Customer Stores" : "Stores & Subscriptions"}</h1>
          <p className="text-sm text-muted-foreground mt-1">Open a customer's store tree and drill down to any region or store to see the subscriptions that apply there.</p>
        </div>
        <Button asChild variant="outline"><Link to="/superadmin/subscriptions">All subscriptions</Link></Button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] gap-5">
        <aside className="space-y-3 min-w-0" aria-label="Store tree">
          {tenants.length > 1 && (
            <div>
              <label className="text-xs font-medium text-muted-foreground" id="store-customer-label">Customer</label>
              <Select value={tenant.id} onValueChange={(id) => set({ tenant: id, node: null, q: null })}>
                <SelectTrigger aria-labelledby="store-customer-label" className="mt-1 h-auto min-h-10 text-left"><SelectValue /></SelectTrigger>
                <SelectContent className="dark">
                  {tenants.map((t) => <SelectItem key={t.id} value={t.id}>{t.name} · {tenantCommercial(t).storeFormat === "single" ? "Single store" : `Chain · ${n(t.storesCount)} stores`}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input aria-label="Search stores" placeholder="Search stores or codes…" className="pl-9" value={params.get("q") ?? ""} onChange={(e) => set({ q: e.target.value || null })} />
          </div>
          <div className="rounded-lg border border-border bg-card p-2">
            <button type="button" aria-pressed={!node} onClick={() => set({ node: null })}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm ${!node ? "bg-accent/15 font-semibold" : "hover:bg-muted/50"}`}>
              <Network className="h-4 w-4 text-muted-foreground shrink-0" /><span className="flex-1 min-w-0 break-words">{tenant.name} · all stores</span>
              <span className="text-xs text-muted-foreground font-normal">{live(rowsFor(null)).length}</span>
            </button>
            {nodes.length === 0
              ? <p className="px-2 py-4 text-sm text-muted-foreground">No store tree has been set up for this customer yet. Its subscriptions are listed for the customer as a whole.</p>
              : matches && matches.size === 0
                ? <p className="px-2 py-4 text-sm text-muted-foreground">No stores match your search.</p>
                : <ul className="mt-1">{roots.map((r) => <TreeRow key={r.id} l={r} depth={0} />)}</ul>}
          </div>
          <p className="text-xs text-muted-foreground">The number beside each row is the active subscriptions that apply there.</p>
        </aside>

        <section className="min-w-0 space-y-5" aria-label="Selected store details">
          <div>
            <nav aria-label="Location path" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground mb-1">
              <button type="button" className="hover:text-foreground underline-offset-2 hover:underline" onClick={() => set({ node: null })}>{tenant.name}</button>
              {path.map((p) => <span key={p.id} className="flex items-center gap-1"><ChevronRight className="h-3 w-3" /><button type="button" className="hover:text-foreground underline-offset-2 hover:underline" onClick={() => set({ node: p.id })}>{p.name}</button></span>)}
            </nav>
            <h2 className="text-2xl font-bold break-words">{node?.name ?? tenant.name}</h2>
            <div className="flex flex-wrap gap-2 mt-2">
              <Badge variant="outline">{node ? node.type : commercial.storeFormat === "single" ? "Single store" : "Chain of stores"}</Badge>
              {node?.code && <Badge variant="outline">{node.code}</Badge>}
              {!node && <Badge variant="outline">{tenant.industry} · {tenant.country}</Badge>}
              {!node && <Badge variant="outline" className={tenant.status === "suspended" ? "text-destructive border-destructive" : ""}>{tenant.status}</Badge>}
            </div>
          </div>

          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {node?.type === "Store" || node?.type === "Department"
              ? <Stat label="Part of" value={path.length > 1 ? path[path.length - 2].name : tenant.name} />
              : <Stat label={node ? "Stores in this branch" : "Customer stores"} value={node ? stores.length : n(tenant.storesCount)} />}
            <Stat label="Active subscriptions here" value={live(rows).length} />
            <Stat label="Renewals within 90 days" value={renewals} tone={renewals ? "text-warning" : undefined} />
            <Stat label="Expired licences" value={expired} tone={expired ? "text-destructive" : undefined} />
          </div>
          {!node && nodes.length > 0 && tenant.storesCount > stores.length && (
            <p className="text-xs text-muted-foreground">{n(stores.length)} of {n(tenant.storesCount)} stores are set up in the tree so far.</p>
          )}

          <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
            <h3 className="text-base font-semibold mb-1">{node ? `Subscriptions at ${node.name}` : "Subscriptions for this customer"}</h3>
            <p className="text-xs text-muted-foreground mb-3">Licence counts and usage are for the whole contract, not for a single store.</p>
            {rows.length === 0 ? <p className="text-sm text-muted-foreground py-3">No subscriptions apply here.</p> : (
              <ul className="divide-y divide-border">
                {rows.map((r) => {
                  const { c, sku, status, days } = r.x;
                  const cov = coverageLabel(r);
                  const urgent = status === "expired" || (days !== null && days <= 30);
                  return (
                    <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium break-words">{sku!.name}</div>
                          <div className="text-xs text-muted-foreground break-words">{sku!.code} · {nodePath(cat.nodes, sku!.nodeId).split(" › ")[0]}</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isMandatory(cat.nodes, sku!.nodeId) && <Badge variant="outline">Mandatory</Badge>}
                          {c.deployment && <Badge variant="outline">{c.deployment}</Badge>}
                          <Badge variant="outline" className={status === "expired" || status === "cancelled" ? "text-destructive border-destructive" : ""}>{status}</Badge>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`View ${sku!.name} details`} onClick={() => setView(c)}><Eye className="h-4 w-4" /></Button>
                        </div>
                      </div>
                      <dl className="mt-2 grid grid-cols-2 xl:grid-cols-4 gap-x-4 gap-y-2 text-sm">
                        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Applies to</dt><dd className="break-words">{cov.text}</dd>{cov.sub && <dd className="text-xs text-muted-foreground break-words">{cov.sub}</dd>}</div>
                        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Licences / usage</dt><dd>{n(c.quantity)} {c.usageUnit ?? "units"}</dd><dd className="text-xs text-muted-foreground">{c.used == null ? "Usage not reported" : `${n(c.used)} used`}</dd></div>
                        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Subscribed</dt><dd>{c.startDate || "—"}</dd><dd className="text-xs text-muted-foreground">{sku!.billing === "one-time" ? "One-time purchase" : `${sku!.term} · ${c.autoRenew ? "auto-renew" : "manual renewal"}`}</dd></div>
                        <div className="min-w-0"><dt className="text-xs text-muted-foreground">Expiry / renewal</dt><dd>{c.endDate || "No expiry"}</dd>
                          {days !== null && <dd className={`text-xs ${urgent ? "text-destructive font-medium" : days <= 90 ? "text-warning font-medium" : "text-muted-foreground"}`}>{days < 0 ? `${-days} days overdue` : `${days} days left`}</dd>}
                        </div>
                      </dl>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {childStores.length > 0 && (
            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h3 className="text-base font-semibold mb-3">{node ? `Stores under ${node.name}` : "Stores in the tree"} · {childStores.length}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border text-muted-foreground">{["Store", "Active subscriptions", "Next expiry", ""].map((h, i) => <th key={i} className="text-left p-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
                  <tbody>{childStores.map((s) => {
                    const next = nextExpiry(s.id);
                    return (
                      <tr key={s.id} className="border-b border-border last:border-0">
                        <td className="p-2.5 min-w-40 font-medium">{s.name}<div className="text-xs text-muted-foreground font-normal">{[s.code, nodes.find((l) => l.id === s.parentId)?.name].filter(Boolean).join(" · ")}</div></td>
                        <td className="p-2.5">{liveCount(s.id)}</td>
                        <td className="p-2.5 whitespace-nowrap">{next ? <>{next.c.endDate}<span className={`ml-2 text-xs ${next.days! <= 30 ? "text-destructive" : next.days! <= 90 ? "text-warning" : "text-muted-foreground"}`}>{next.days} days</span></> : "—"}</td>
                        <td className="p-2.5 text-right"><Button variant="outline" size="sm" onClick={() => set({ node: s.id })}>Open store</Button></td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      {view && <SubscriptionDetailDialog cp={view} tenantName={tenant.name} onClose={() => setView(null)} />}
    </div>
  );
}
