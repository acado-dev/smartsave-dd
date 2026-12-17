import type { Partner } from "@/data/superadminData";

/** The three partner roles Ithina works with. */
export const PARTNER_ROLES = ["Implementation Partner", "Lead Generator", "Reseller"] as const;
export type PartnerRole = (typeof PARTNER_ROLES)[number];

const LEGACY: Record<string, PartnerRole> = {
  "System Integrator": "Implementation Partner",
  "Referral Partner": "Lead Generator",
  Distributor: "Reseller",
};

/** Role shown for a partner; records saved with an older type are mapped, never rewritten. */
export const partnerRole = (type: Partner["type"] | string | undefined): PartnerRole =>
  (PARTNER_ROLES as readonly string[]).includes(type ?? "") ? (type as PartnerRole) : LEGACY[type ?? ""] ?? "Reseller";
