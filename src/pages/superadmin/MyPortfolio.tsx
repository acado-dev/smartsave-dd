import { Link } from "react-router-dom";
import { Building2, CalendarClock, Handshake, LifeBuoy, Mail, MapPin, Phone, Store, User } from "lucide-react";
import type { Partner } from "@/data/superadminData";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { useScopedSuperadminStore, canAccess } from "@/lib/superadminScope";
import { useCatalogStore, effectiveStatus, daysUntil } from "@/hooks/useCatalogStore";
import { usePersonaGuard } from "@/hooks/usePersonaGuard";
import { partnerReport } from "@/lib/partnerReporting";
import { partnerRole } from "@/lib/partnerRole";
import { DEPLOYMENT_LABELS } from "@/lib/tenantCommercial";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const count = (n: number) => n.toLocaleString();
function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="border-b border-border py-3 min-w-0"><div className="text-2xl font-bold break-words">{value}</div><div className="text-xs text-muted-foreground mt-1">{label}</div></div>;
}
function Detail({ icon: Icon, label, value }: { icon: typeof User; label: string; value?: string | number | null }) {
  return (
    <div className="flex gap-3 min-w-0">
      <Icon className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
      <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-sm break-words whitespace-pre-wrap">{value || "Not provided"}</dd></div>
    </div>
  );
}
function PartnerCard({ partner, heading }: { partner: Partner; heading: string }) {
  return (
    <Card className="bg-card border-border rounded-lg">
      <CardContent className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{heading}</p>
            <h2 className="text-xl font-semibold break-words">{partner.name}</h2>
          </div>
          <div className="flex gap-2 flex-wrap"><Badge>{partnerRole(partner.type)}</Badge><Badge variant="outline" className="capitalize">{partner.status}</Badge></div>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Detail icon={User} label="Primary contact" value={partner.primaryContact} />
          <Detail icon={Mail} label="Contact email" value={partner.contactEmail} />
          <Detail icon={Phone} label="Phone" value={partner.phone} />
          <Detail icon={MapPin} label="Country" value={partner.country} />
          <Detail icon={CalendarClock} label="Partner since" value={partner.createdAt} />
          <Detail icon={Handshake} label="Notes" value={partner.notes} />
        </dl>
      </CardContent>
    </Card>
  );
}

export default function MyPortfolio() {
  const allowed = usePersonaGuard("portfolio");
  const { session } = useSuperadminAuth();
  const { partners, tenants } = useScopedSuperadminStore();
  const cat = useCatalogStore();
  if (!allowed || !session) return null;

  if (session.persona === "partner") {
    const partner = partners.find((p) => p.id === session.partnerId);
    if (!partner) return <p className="py-12 text-center text-muted-foreground">Your partner record is no longer available.</p>;
    const r = partnerReport(partner, tenants, cat.customerProducts, cat.skus);
    return (
      <div className="space-y-6 text-foreground">
        <header><h1 className="text-3xl font-bold">My Portfolio</h1><p className="text-muted-foreground text-sm mt-1">Your partner profile and the business you have brought to Ithina</p></header>
        <PartnerCard partner={partner} heading="Partner information" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          <Stat label="Customers brought" value={r.customers.length} />
          <Stat label="Stores brought" value={count(r.stores)} />
          <Stat label="Chains / single stores" value={`${r.chains} / ${r.singleStores}`} />
          <Stat label="Active subscriptions" value={r.subscriptions} />
          <Stat label="Renewals within 90 days" value={r.renewals.length} />
          <Stat label="Expired licences" value={r.expired} />
        </div>
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Associated customers</h2>
            <Button asChild variant="outline" size="sm"><Link to="/superadmin/partners">Full licence report</Link></Button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="text-muted-foreground border-b border-border"><tr>{["Customer", "Country", "Format", "Stores", "Status", ""].map((h) => <th key={h} className="text-left p-3 whitespace-nowrap font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {r.customers.map((t) => (
                  <tr key={t.id} className="border-b border-border last:border-0">
                    <td className="p-3 font-medium">{t.name}</td>
                    <td className="p-3">{t.country}</td>
                    <td className="p-3 whitespace-nowrap">{(t.storeFormat ?? (t.storesCount === 1 ? "single" : "chain")) === "single" ? "Single store" : "Chain"}</td>
                    <td className="p-3">{count(t.storesCount)}</td>
                    <td className="p-3 capitalize">{t.status}</td>
                    <td className="p-3 text-right"><Button asChild variant="ghost" size="sm"><Link to={`/superadmin/stores?tenant=${encodeURIComponent(t.id)}`}><Store className="h-4 w-4 mr-2" />Browse stores</Link></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {r.customers.length === 0 && <p className="py-8 text-center text-muted-foreground">No customers are linked to you yet.</p>}
          </div>
        </section>
      </div>
    );
  }

  const tenant = tenants[0];
  if (!tenant) return <p className="py-12 text-center text-muted-foreground">Your organisation record is no longer available.</p>;
  const partner = tenant.partnerId ? partners.find((p) => p.id === tenant.partnerId) : undefined;
  const live = cat.customerProducts.filter((c) => c.tenantId === tenant.id && ["active", "pending"].includes(effectiveStatus(c)));
  const next = live.filter((c) => c.endDate && (daysUntil(c.endDate) ?? -1) >= 0).sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
  const format = (tenant.storeFormat ?? (tenant.storesCount === 1 ? "single" : "chain")) === "single" ? "Single store" : "Chain";

  return (
    <div className="space-y-6 text-foreground">
      <header><h1 className="text-3xl font-bold">My Portfolio</h1><p className="text-muted-foreground text-sm mt-1">Your organisation, your partner and what you hold with Ithina</p></header>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="bg-card border-border rounded-lg">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0"><p className="text-xs uppercase tracking-wider text-muted-foreground">Organisation</p><h2 className="text-xl font-semibold break-words">{tenant.name}</h2></div>
              <div className="flex gap-2 flex-wrap"><Badge>{format}</Badge><Badge variant="outline" className="capitalize">{tenant.status}</Badge></div>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Detail icon={User} label="Primary contact" value={tenant.primaryContact} />
              <Detail icon={Mail} label="Contact email" value={tenant.contactEmail} />
              <Detail icon={MapPin} label="Country" value={tenant.country} />
              <Detail icon={Building2} label="Industry" value={tenant.industry} />
              <Detail icon={Store} label="Stores" value={count(tenant.storesCount)} />
              <Detail icon={CalendarClock} label="Customer since" value={tenant.createdAt} />
              {tenant.deployment && <Detail icon={Building2} label="Core deployment" value={DEPLOYMENT_LABELS[tenant.deployment]} />}
              {(tenant.currency || tenant.timezone) && <Detail icon={MapPin} label="Currency · Timezone" value={[tenant.currency, tenant.timezone].filter(Boolean).join(" · ")} />}
            </dl>
          </CardContent>
        </Card>
        {partner ? <PartnerCard partner={partner} heading="Your partner" /> : (
          <Card className="bg-card border-border rounded-lg">
            <CardContent className="p-5 space-y-3">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Your partner</p>
              <h2 className="text-xl font-semibold break-words">{tenant.partnerName || "Ithina (direct)"}</h2>
              <p className="text-sm text-muted-foreground">{tenant.partnerName ? "Contact details for this partner are not on file yet." : "You work with Ithina directly, without a partner."}</p>
              <dl><Detail icon={Mail} label="Contact email" value="sales@ithina.com" /></dl>
            </CardContent>
          </Card>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Stores" value={count(tenant.storesCount)} />
        <Stat label="Active subscriptions" value={live.length} />
        <Stat label="Next renewal" value={next ? next.endDate : "—"} />
        <Stat label="Days to next renewal" value={next ? daysUntil(next.endDate) ?? "—" : "—"} />
      </div>
      <div className="flex flex-wrap gap-3">
        {canAccess("stores", session.persona) && <Button asChild variant="outline"><Link to="/superadmin/stores"><Store className="h-4 w-4 mr-2" />Stores & subscriptions</Link></Button>}
        <Button asChild variant="outline"><Link to="/superadmin/support"><LifeBuoy className="h-4 w-4 mr-2" />Contact support</Link></Button>
      </div>
    </div>
  );
}
