import type { Tenant, User, AuditLog } from "../data/superadminData";
import type { CustomerProduct, Sku } from "../hooks/useCatalogStore";

export type AlertPersona = "platform" | "partner" | "organization" | "tenant" | "store";
export type AlertSeverity = "critical" | "warning" | "info";
export interface WorkspaceAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  /** Screen that lets this persona act on, or read more about, the alert. */
  route?: string;
}

export interface AlertInput {
  persona: AlertPersona;
  tenants: Tenant[];
  users?: User[];
  audit?: AuditLog[];
  products: CustomerProduct[];
  skus: Sku[];
  /** Mandatory products a tenant holds no live licence for. */
  gaps?: { tenantId: string; names: string[] }[];
  today?: string;
}

const rank: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Alerts each workspace sees:
 * - licence alerts (expired, renewal, usage, mandatory gaps): platform, partner, organization, tenant;
 *   a store admin only sees the urgent ones (expired or due within 30 days) because they affect store service
 * - customer status alerts (suspended / trial): platform and partner
 * - people & access alerts (suspended, invited, MFA, denied actions): organization, tenant, store
 */
export function buildAlerts({ persona, tenants, users = [], audit = [], products, skus, gaps = [], today = new Date().toISOString().slice(0, 10) }: AlertInput): WorkspaceAlert[] {
  const out: WorkspaceAlert[] = [];
  const ids = new Set(tenants.map((t) => t.id));
  const multi = persona === "platform" || persona === "partner";
  const who = (id: string) => (multi ? `${tenants.find((t) => t.id === id)?.name ?? id} · ` : "");
  const subsRoute = persona === "store" ? undefined : "/superadmin/subscriptions";

  for (const c of products) {
    if (!ids.has(c.tenantId) || c.status === "cancelled") continue;
    const sku = skus.find((k) => k.id === c.skuId);
    const name = sku?.name ?? "Unavailable SKU";
    const days = c.endDate ? Math.round((Date.parse(c.endDate) - Date.parse(today)) / 86400000) : null;
    const expired = c.status === "expired" || (days !== null && days < 0);
    if (expired) {
      out.push({ id: `exp-${c.id}`, severity: "critical", title: `${who(c.tenantId)}${name} licence expired`, detail: c.endDate ? `Expired on ${c.endDate}${days !== null && days < 0 ? ` · ${Math.abs(days)} days overdue` : ""}` : "Marked as expired", route: subsRoute });
      continue;
    }
    if (days !== null && days <= 90) {
      const manual = !c.autoRenew;
      if (days <= 30) out.push({ id: `ren-${c.id}`, severity: manual ? "critical" : "info", title: `${who(c.tenantId)}${name} ${manual ? "expires" : "renews"} in ${plural(days, "day")}`, detail: manual ? `Ends ${c.endDate} · not on auto-renew, action needed` : `Auto-renews on ${c.endDate}`, route: subsRoute });
      else if (manual && persona !== "store") out.push({ id: `ren-${c.id}`, severity: "warning", title: `${who(c.tenantId)}${name} due for renewal in ${days} days`, detail: `Ends ${c.endDate} · not on auto-renew`, route: subsRoute });
    }
    if (persona !== "store" && c.used != null && c.quantity > 0) {
      const pct = Math.round((c.used / c.quantity) * 100);
      const unit = c.usageUnit ?? "units";
      if (pct >= 100) out.push({ id: `use-${c.id}`, severity: "critical", title: `${who(c.tenantId)}${name} licence fully used`, detail: `${c.used.toLocaleString()} of ${c.quantity.toLocaleString()} ${unit} (${pct}%)`, route: subsRoute });
      else if (pct >= 90) out.push({ id: `use-${c.id}`, severity: "warning", title: `${who(c.tenantId)}${name} at ${pct}% of licence`, detail: `${c.used.toLocaleString()} of ${c.quantity.toLocaleString()} ${unit} used`, route: subsRoute });
    }
  }

  if (persona !== "store") {
    for (const g of gaps) {
      if (!ids.has(g.tenantId) || g.names.length === 0) continue;
      out.push({ id: `gap-${g.tenantId}`, severity: "critical", title: `${who(g.tenantId)}Mandatory product not subscribed`, detail: `Missing ${g.names.join(", ")}`, route: subsRoute });
    }
  }

  if (multi) {
    for (const t of tenants) {
      if (t.status === "suspended") out.push({ id: `sus-${t.id}`, severity: "critical", title: `${t.name} is suspended`, detail: `${plural(t.storesCount, "store")} without service`, route: "/superadmin/tenants" });
      else if (t.status === "trial") out.push({ id: `tri-${t.id}`, severity: "info", title: `${t.name} is on trial`, detail: `${plural(t.storesCount, "store")} · not yet converted`, route: "/superadmin/tenants" });
    }
  } else {
    const suspended = users.filter((u) => u.status === "suspended");
    const invited = users.filter((u) => u.status === "invited");
    const noMfa = users.filter((u) => u.status === "active" && !u.mfaEnabled);
    if (suspended.length) out.push({ id: "u-suspended", severity: "warning", title: `${plural(suspended.length, "user")} suspended`, detail: suspended.map((u) => u.name).slice(0, 3).join(", "), route: "/superadmin/users" });
    if (noMfa.length) out.push({ id: "u-mfa", severity: "warning", title: `${plural(noMfa.length, "active user")} without MFA`, detail: noMfa.map((u) => u.name).slice(0, 3).join(", "), route: "/superadmin/users" });
    if (invited.length) out.push({ id: "u-invited", severity: "info", title: `${plural(invited.length, "invitation")} not yet accepted`, detail: invited.map((u) => u.name).slice(0, 3).join(", "), route: "/superadmin/users" });
    const denied = audit.filter((a) => a.result === "denied");
    const pending = audit.filter((a) => a.result === "pending");
    if (denied.length) out.push({ id: "a-denied", severity: "warning", title: `${plural(denied.length, "denied action")} in your scope`, detail: `${denied[0].actor} · ${denied[0].action}`, route: "/superadmin/audit" });
    if (pending.length) out.push({ id: "a-pending", severity: "info", title: `${plural(pending.length, "approval")} waiting`, detail: `${pending[0].actor} · ${pending[0].action}`, route: "/superadmin/audit" });
  }

  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
