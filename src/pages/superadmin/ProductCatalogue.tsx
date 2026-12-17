import { useSearchParams } from "react-router-dom";
import { Cpu, Layers, Package, RefreshCw, Search } from "lucide-react";
import { useCatalogStore, effectiveStatus } from "@/hooks/useCatalogStore";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { usePersonaGuard } from "@/hooks/usePersonaGuard";
import { catalogueRows, PRODUCT_TYPES, type ProductType } from "@/lib/productCatalogue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const typeIcon: Record<ProductType, typeof Cpu> = { Hardware: Cpu, "Ithina Core": Layers, Subscriptions: RefreshCw };
const typeNote: Record<ProductType, string> = {
  Hardware: "Displays, labels and communicators",
  "Ithina Core": "The platform every customer runs on",
  Subscriptions: "Maestro, assistants and connected apps",
};

export default function ProductCatalogue() {
  const allowed = usePersonaGuard("catalogue");
  const cat = useCatalogStore();
  const { session } = useSuperadminAuth();
  const [params, setParams] = useSearchParams();
  if (!allowed) return null;

  const type = params.get("type") ?? "all";
  const q = (params.get("q") ?? "").toLowerCase();
  const set = (key: string, value: string) => setParams((prev) => { const next = new URLSearchParams(prev); if (value && value !== "all") next.set(key, value); else next.delete(key); return next; }, { replace: true });

  const rows = catalogueRows(cat.nodes, cat.skus);
  const isCustomer = session?.persona !== "partner";
  const held = new Set(
    isCustomer
      ? cat.customerProducts.filter((c) => c.tenantId === session?.tenantId && ["active", "pending"].includes(effectiveStatus(c))).map((c) => c.skuId)
      : [],
  );
  const shown = rows.filter((r) => (type === "all" || r.type === type) && (!q || [r.name, r.code, r.category, ...r.skus.map((k) => `${k.name} ${k.code}`)].some((v) => v.toLowerCase().includes(q))));

  return (
    <div className="space-y-6 text-foreground">
      <header>
        <h1 className="text-3xl font-bold">Product Catalogue</h1>
        <p className="text-muted-foreground text-sm mt-1">{rows.length} products across hardware, Ithina Core and subscriptions</p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {PRODUCT_TYPES.map((t) => {
          const Icon = typeIcon[t];
          const active = type === t;
          return (
            <button key={t} type="button" aria-pressed={active} onClick={() => set("type", active ? "all" : t)}
              className={`text-left rounded-lg border p-4 transition-colors ${active ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted/40"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-accent" />{t}</span>
                <span className="text-2xl font-bold">{rows.filter((r) => r.type === t).length}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{typeNote[t]}</p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative w-full max-w-md">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search products" placeholder="Search products or options…" className="pl-9" value={params.get("q") ?? ""} onChange={(e) => set("q", e.target.value)} />
        </div>
        {(type !== "all" || q) && <Button variant="ghost" size="sm" onClick={() => setParams({}, { replace: true })}>Clear filters</Button>}
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="text-muted-foreground border-b border-border">
            <tr>{["Product", "Product type", "Category", "Options", "Billing"].map((h) => <th key={h} className="text-left p-3 whitespace-nowrap font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const billing = [...new Set(r.skus.map((k) => (k.billing === "subscription" ? `Subscription · ${k.term}` : "One-time purchase")))];
              const mine = r.skus.some((k) => held.has(k.id));
              return (
                <tr key={r.id} className="border-b border-border last:border-0 align-top">
                  <td className="p-3 min-w-56">
                    <div className="font-semibold flex items-center gap-x-2 gap-y-1 flex-wrap"><span className="flex items-start gap-2 min-w-0"><Package className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />{r.name}</span>
                      {r.mandatory && <Badge variant="outline" className="text-[10px]">Mandatory</Badge>}
                      {mine && <Badge className="text-[10px]">You have this</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{r.code}</p>
                    {r.description && <p className="text-xs text-muted-foreground mt-1 max-w-md">{r.description}</p>}
                  </td>
                  <td className="p-3 whitespace-nowrap"><Badge variant="outline">{r.type}</Badge></td>
                  <td className="p-3 text-muted-foreground min-w-40">{r.category}</td>
                  <td className="p-3 min-w-64">
                    {r.skus.length === 0 ? <span className="text-muted-foreground">Ask Ithina for options</span> : (
                      <ul className="space-y-1">
                        {r.skus.map((k) => <li key={k.id}><span>{k.name}</span> <span className="text-xs text-muted-foreground">{k.code}{k.attributes ? ` · ${k.attributes}` : ""}</span></li>)}
                      </ul>
                    )}
                  </td>
                  <td className="p-3 text-muted-foreground whitespace-nowrap">{billing.length ? billing.map((b) => <div key={b}>{b}</div>) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="py-10 text-center text-muted-foreground">No products match these filters.</p>}
      </div>
    </div>
  );
}
