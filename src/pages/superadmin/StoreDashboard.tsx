import { Link } from "react-router-dom";
import { Store, Users, ShieldCheck, Boxes, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { modules } from "@/data/superadminData";
import { useScopedSuperadminStore } from "@/lib/superadminScope";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { AlertsPanel } from "@/components/superadmin/AlertsPanel";

const Stat = ({ icon: Icon, label, value, sub }: { icon: typeof Store; label: string; value: string | number; sub?: string }) => (
  <div className="rounded-lg border border-border bg-card p-4 min-w-0">
    <Icon className="h-4 w-4 text-accent mb-2" />
    <div className="text-2xl font-bold text-foreground break-words">{value}</div>
    <div className="text-xs text-muted-foreground mt-1">{label}</div>
    {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
  </div>
);

export default function StoreDashboard() {
  const { session } = useSuperadminAuth();
  const { users, locations, roles, audit, tenantModules } = useScopedSuperadminStore();
  const stores = locations.filter((l) => l.type === "Store");
  const departments = locations.filter((l) => l.type === "Department");
  const active = users.filter((u) => u.status === "active");
  const mfa = active.filter((u) => u.mfaEnabled).length;
  const enabled = modules.filter((m) => (tenantModules[session?.tenantId ?? ""] ?? []).includes(m.key));
  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? id;

  return (
    <div className="space-y-6 text-foreground">
      <header>
        <div className="flex items-center gap-2 mb-1 text-accent"><Store className="h-5 w-5" /><span className="text-xs uppercase tracking-[0.2em] font-semibold">Store Overview</span></div>
        <h1 className="text-3xl font-bold break-words">{session?.scopeName || stores[0]?.name || "Your store"}</h1>
        <p className="text-sm text-muted-foreground mt-1">{session?.tenantName} · your store team, access and alerts.</p>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={Users} label="Team members" value={users.length} sub={`${active.length} active · ${users.filter((u) => u.status === "invited").length} invited`} />
        <Stat icon={ShieldCheck} label="Active users with MFA" value={`${mfa} / ${active.length}`} sub={active.length && mfa < active.length ? "Ask the rest to turn it on" : "All protected"} />
        <Stat icon={Layers} label="Departments" value={departments.length} sub={departments.map((d) => d.name.replace(" Department", "")).join(" · ") || "None set up"} />
        <Stat icon={Boxes} label="Modules available" value={enabled.length} sub="Set by your organization" />
      </div>

      <AlertsPanel title="Alerts for your store" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-lg border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-semibold">Store team</h2>
            <Button asChild variant="link" size="sm" className="h-auto p-0"><Link to="/superadmin/users">Manage users</Link></Button>
          </div>
          {users.length === 0 ? <p className="text-sm text-muted-foreground py-3">No users assigned to this store yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border text-muted-foreground">{["Name", "Role", "Status", "MFA", "Last active"].map((h) => <th key={h} className="text-left p-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
                <tbody>{users.map((u) => (
                  <tr key={u.id} className="border-b border-border last:border-0">
                    <td className="p-2.5 font-medium min-w-36">{u.name}<div className="text-xs text-muted-foreground font-normal break-all">{u.email}</div></td>
                    <td className="p-2.5">{u.roleIds.map(roleName).join(", ")}</td>
                    <td className="p-2.5"><Badge variant="outline">{u.status}</Badge></td>
                    <td className={`p-2.5 ${u.mfaEnabled ? "" : "text-warning"}`}>{u.mfaEnabled ? "On" : "Off"}</td>
                    <td className="p-2.5 whitespace-nowrap text-muted-foreground">{u.lastActive}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
            <h2 className="text-base font-semibold mb-3">Modules for your store</h2>
            {enabled.length === 0 ? <p className="text-sm text-muted-foreground">No modules enabled.</p> : <div className="flex flex-wrap gap-2">{enabled.map((m) => <Badge key={m.key} variant="outline">{m.name}</Badge>)}</div>}
          </section>
          <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold">Recent store activity</h2>
              <Button asChild variant="link" size="sm" className="h-auto p-0"><Link to="/superadmin/audit">Audit log</Link></Button>
            </div>
            {audit.length === 0 && <p className="text-sm text-muted-foreground">No activity recorded for this store.</p>}
            <ul className="space-y-3">{audit.slice(0, 5).map((a) => (
              <li key={a.id} className="text-sm">
                <span className="font-medium">{a.actor}</span> <span className="text-muted-foreground">· {a.action}</span>
                <div className="text-xs text-muted-foreground break-words">{a.resource} · <span className={a.result === "denied" ? "text-destructive" : a.result === "pending" ? "text-warning" : ""}>{a.result}</span></div>
              </li>
            ))}</ul>
          </section>
        </div>
      </div>
    </div>
  );
}
