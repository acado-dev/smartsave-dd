import { Link } from "react-router-dom";
import { Handshake, CalendarClock, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useScopedSuperadminStore } from "@/lib/superadminScope";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { useCatalogStore } from "@/hooks/useCatalogStore";
import { partnerReport } from "@/lib/partnerReporting";
import { licenseMix, hardwareStats, coreDeployment } from "@/lib/subscriptionSummary";
import { tenantDeploymentLabel } from "@/lib/tenantCommercial";
import { LicenseMixGrid } from "@/components/superadmin/LicenseMix";
import { AlertsPanel } from "@/components/superadmin/AlertsPanel";

const n = (v: number) => v.toLocaleString();
const Stat = ({ label, value, tone }: { label: string; value: string | number; tone?: string }) => (
  <div className="rounded-lg border border-border bg-card p-4 min-w-0">
    <div className={`text-2xl font-bold break-words ${tone ?? "text-foreground"}`}>{value}</div>
    <div className="text-xs text-muted-foreground mt-1">{label}</div>
  </div>
);

export default function PartnerDashboard() {
  const { session } = useSuperadminAuth();
  const { partners, tenants } = useScopedSuperadminStore();
  const cat = useCatalogStore();
  const partner = partners[0];
  if (!partner) {
    return <div className="py-16 text-center text-muted-foreground">Your partner record is no longer available. Please contact your Ithina account manager.</div>;
  }
  const r = partnerReport(partner, tenants, cat.customerProducts, cat.skus);
  const ids = r.customers.map((t) => t.id);
  const hw = hardwareStats(cat, ids);
  const dep = coreDeployment(cat, ids);
  const due = r.rows
    .filter((x) => x.status === "expired" || ((x.status === "active" || x.status === "pending") && x.days !== null && x.days <= 90))
    .sort((a, b) => (a.days ?? 0) - (b.days ?? 0));
  const nextRenewal = (id: string) => r.rows.filter((x) => x.c.tenantId === id && x.status === "active" && x.days !== null && x.days >= 0).sort((a, b) => a.days! - b.days!)[0];

  return (
    <div className="space-y-6 text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 text-accent"><Handshake className="h-5 w-5" /><span className="text-xs uppercase tracking-[0.2em] font-semibold">Partner Workspace</span></div>
          <h1 className="text-3xl font-bold break-words">{partner.name}</h1>
          <p className="text-sm text-muted-foreground mt-1">Welcome {session?.name}. Customers and stores you have brought to Ithina, their subscriptions and upcoming renewals.</p>
        </div>
        <Button asChild variant="outline"><Link to="/superadmin/partners">Full portfolio report<ArrowUpRight className="h-4 w-4 ml-2" /></Link></Button>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Stat label="Customers brought" value={r.customers.length} />
        <Stat label="Stores brought" value={n(r.stores)} />
        <Stat label="Chains / single stores" value={`${r.chains} / ${r.singleStores}`} />
        <Stat label="Active subscriptions" value={r.subscriptions} />
        <Stat label="Renewals within 90 days" value={r.renewals.length} tone={r.renewals.length ? "text-warning" : undefined} />
        <Stat label="Expired licences" value={r.expired} tone={r.expired ? "text-destructive" : undefined} />
      </div>

      <AlertsPanel title="Alerts for your customers" />

      <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-semibold flex items-center gap-2"><CalendarClock className="h-4 w-4 text-accent" />Renewals and expiry</h2>
          <Button asChild variant="link" size="sm" className="h-auto p-0"><Link to="/superadmin/subscriptions">All subscriptions</Link></Button>
        </div>
        {due.length === 0 ? <p className="text-sm text-muted-foreground py-3">No licences expired or due in the next 90 days.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border text-muted-foreground">{["Customer", "Product / SKU", "Licences", "Expiry", "Status"].map((h) => <th key={h} className="text-left p-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{due.map((x) => (
                <tr key={x.c.id} className="border-b border-border last:border-0 align-top">
                  <td className="p-2.5 font-medium min-w-36">{x.tenant?.name}</td>
                  <td className="p-2.5 min-w-48">{x.sku?.name ?? "Unavailable SKU"}<div className="text-xs text-muted-foreground">{x.sku?.code ?? x.c.skuId}</div></td>
                  <td className="p-2.5 whitespace-nowrap">{n(x.c.quantity)} {x.c.usageUnit ?? "units"}</td>
                  <td className="p-2.5 whitespace-nowrap">{x.c.endDate || "—"}<div className="text-xs text-muted-foreground">{x.c.autoRenew ? "Auto-renew" : "Manual renewal"}</div></td>
                  <td className="p-2.5 whitespace-nowrap"><span className={x.status === "expired" || (x.days ?? 99) <= 30 ? "text-destructive font-medium" : "text-warning font-medium"}>{x.status === "expired" ? (x.days !== null && x.days < 0 ? `Expired ${Math.abs(x.days)} days ago` : "Expired") : `${x.days} days left`}</span></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-semibold">Your customers and stores</h2>
          <Button asChild variant="link" size="sm" className="h-auto p-0"><Link to="/superadmin/tenants">Customer details</Link></Button>
        </div>
        {r.customers.length === 0 ? <p className="text-sm text-muted-foreground py-3">No customers are linked to your partner record yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border text-muted-foreground">{["Customer", "Format", "Stores", "Deployment", "Active subscriptions", "Next renewal", "Status"].map((h) => <th key={h} className="text-left p-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{r.customers.map((t) => {
                const next = nextRenewal(t.id);
                return (
                  <tr key={t.id} className="border-b border-border last:border-0">
                    <td className="p-2.5 font-medium min-w-40">{t.name}<div className="text-xs text-muted-foreground font-normal">{t.industry} · {t.country}</div><Button asChild variant="link" size="sm" className="h-auto p-0 text-xs"><Link to={`/superadmin/stores?tenant=${encodeURIComponent(t.id)}`}>Browse stores</Link></Button></td>
                    <td className="p-2.5 whitespace-nowrap">{(t.storeFormat ?? (t.storesCount === 1 ? "single" : "chain")) === "single" ? "Single store" : "Chain"}</td>
                    <td className="p-2.5">{n(t.storesCount)}</td>
                    <td className="p-2.5 whitespace-nowrap">{tenantDeploymentLabel(t, coreDeployment(cat, [t.id]))}</td>
                    <td className="p-2.5">{r.live.filter((x) => x.c.tenantId === t.id && x.sku?.billing === "subscription").length}</td>
                    <td className="p-2.5 whitespace-nowrap">{next ? `${next.c.endDate} · ${next.days} days` : "—"}</td>
                    <td className="p-2.5"><Badge variant="outline" className={t.status === "suspended" ? "text-destructive border-destructive" : ""}>{t.status}</Badge></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Products and licences across your customers</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Stat label="Displays active / total" value={`${n(hw.displaysActive)} / ${n(hw.displaysTotal)}`} />
          <Stat label="D.COM active / total" value={`${n(hw.dcomActive)} / ${n(hw.dcomTotal)}`} />
          <Stat label="Core stores · Cloud / On-Prem" value={`${n(dep.cloud)} / ${n(dep.onPrem)}`} />
        </div>
        <LicenseMixGrid groups={licenseMix(cat, ids)} showTenants />
      </section>
    </div>
  );
}
