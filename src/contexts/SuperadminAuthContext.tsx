import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { users as seedUsers, roles as seedRoles, tenants as seedTenants, locations as seedLocations } from "@/data/superadminData";
import { partnerRole } from "@/lib/partnerRole";
import { getSuperadminPartners } from "@/hooks/useSuperadminStore";

export type Persona = "platform" | "partner" | "organization" | "tenant" | "store";

export interface SuperadminSession {
  userId: string;
  email: string;
  name: string;
  persona: Persona;
  /** "platform" for platform persona, otherwise the tenant id */
  tenantId: string;
  tenantName: string;
  /** Restricted to these org-tree nodes for the tenant persona; empty for org/platform */
  locationIds: string[];
  primaryRoleName: string;
  /** Set for the partner persona: the partner master record this login belongs to. */
  partnerId?: string;
  /** Human-readable scope: region / store names for tenant and store admins. */
  scopeName?: string;
}

interface Ctx {
  session: SuperadminSession | null;
  signIn: (email: string) => { ok: boolean; error?: string };
  signOut: () => void;
}

const STORAGE_KEY = "ithina.superadmin.session.v1";
const AuthCtx = createContext<Ctx | null>(null);

export const DEMO_ACCOUNTS: { email: string; label: string; sub: string }[] = [
  { email: "anjali@ithina.ai", label: "Platform Super Admin", sub: "All tenants · governance · audit" },
  { email: "morgan@northstar.example", label: "Partner — Northstar Retail Solutions", sub: "Your customers, stores & renewals" },
  { email: "alex@europa.example", label: "Partner — Europa Store Systems", sub: "Your customers, stores & renewals" },
  { email: "jamie@highstreet.example", label: "Partner — High Street Connect", sub: "Your customers, stores & renewals" },
  { email: "marcus.t@bucees.com", label: "Organization Admin — Buc-ee's", sub: "Tenant-wide scope" },
  { email: "a.kowalski@zabka.pl", label: "Organization Admin — Żabka Group", sub: "Tenant-wide scope" },
  { email: "priya@smartstore.io", label: "Organization Admin — SmartStore", sub: "Tenant-wide scope" },
  { email: "j.cole@bucees.com", label: "Tenant Admin — Buc-ee's · Texas", sub: "Region-scoped users & roles" },
  { email: "p.nowak@zabka.pl", label: "Tenant Admin — Żabka · Warsaw + Kraków", sub: "Region-scoped users & roles" },
  { email: "t.vaughn@bucees.com", label: "Store Admin — Buc-ee's #101 New Braunfels", sub: "One store · team & alerts" },
  { email: "m.lis@zabka.pl", label: "Store Admin — Żabka W-001 Mokotów", sub: "One store · team & alerts" },
];

function buildSession(email: string): SuperadminSession | null {
  const user = seedUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    // Partner logins come from the Partner Master contact email; inactive partners cannot sign in.
    const partner = getSuperadminPartners().find((p) => p.contactEmail && p.contactEmail.toLowerCase() === email.toLowerCase());
    if (!partner || partner.status !== "active") return null;
    return {
      userId: `partner-user-${partner.id}`,
      email: partner.contactEmail,
      name: partner.primaryContact || partner.name,
      persona: "partner",
      tenantId: "",
      tenantName: partner.name,
      locationIds: [],
      primaryRoleName: partnerRole(partner.type),
      partnerId: partner.id,
    };
  }
  const primaryRole = seedRoles.find((r) => r.id === user.roleIds[0]);
  let persona: Persona = "tenant";
  if (primaryRole?.id === "r-super" || primaryRole?.id === "r-platform" || primaryRole?.id === "r-support" || primaryRole?.id === "r-module") {
    persona = "platform";
  } else if (primaryRole?.id === "r-owner") {
    persona = "organization";
  } else if (primaryRole?.id === "r-store-mgr") {
    persona = "store";
  } else {
    persona = "tenant";
  }
  const scoped = persona === "tenant" || persona === "store";
  const scopeName = scoped
    ? user.locationIds.map((id) => seedLocations.find((l) => l.id === id)?.name).filter(Boolean).join(" + ")
    : undefined;
  const tenant = seedTenants.find((t) => t.id === user.tenantId);
  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    persona,
    tenantId: user.tenantId,
    tenantName: user.tenantId === "platform" ? "Ithina Platform" : tenant?.name ?? user.tenantId,
    locationIds: scoped ? user.locationIds : [],
    primaryRoleName: primaryRole?.name ?? "User",
    scopeName,
  };
}

export function SuperadminAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SuperadminSession | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      // We persist only the email and rebuild the session from seed data so a
      // change in the demo data shape never leaves a partial/stale session.
      const parsed = JSON.parse(raw);
      const email = typeof parsed === "string" ? parsed : parsed?.email;
      if (!email || typeof email !== "string") {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      const rebuilt = buildSession(email);
      if (!rebuilt) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return rebuilt;
    } catch {
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      return null;
    }
  });

  useEffect(() => {
    try {
      if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify({ email: session.email }));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, [session]);

  const value = useMemo<Ctx>(
    () => ({
      session,
      signIn: (email) => {
        const s = buildSession(email.trim());
        if (!s) return { ok: false, error: "No matching user or active partner found for that email." };
        setSession(s);
        return { ok: true };
      },
      signOut: () => setSession(null),
    }),
    [session],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useSuperadminAuth(): Ctx {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useSuperadminAuth must be used inside <SuperadminAuthProvider>");
  return ctx;
}
