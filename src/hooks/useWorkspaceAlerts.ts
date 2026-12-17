import { useMemo } from "react";
import { useScopedSuperadminStore } from "@/lib/superadminScope";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { useCatalogStore, mandatoryGaps } from "@/hooks/useCatalogStore";
import { buildAlerts } from "@/lib/workspaceAlerts";

/** Alerts for the signed-in workspace, derived from its scoped tenants, people and licences. */
export function useWorkspaceAlerts() {
  const { session } = useSuperadminAuth();
  const { tenants, users, audit } = useScopedSuperadminStore();
  const cat = useCatalogStore();
  return useMemo(() => buildAlerts({
    persona: session?.persona ?? "platform",
    tenants, users, audit,
    products: cat.customerProducts,
    skus: cat.skus,
    gaps: tenants.map((t) => ({ tenantId: t.id, names: mandatoryGaps(cat, t.id).map((n) => n.name) })),
  }), [session?.persona, tenants, users, audit, cat]);
}
