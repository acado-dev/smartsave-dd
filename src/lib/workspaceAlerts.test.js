import { describe, expect, test } from "bun:test";
import { buildAlerts } from "./workspaceAlerts";

const today = "2026-06-01";
const tenants = [{ id: "t1", name: "Chain A", storesCount: 10, status: "active" }, { id: "t2", name: "Shop B", storesCount: 1, status: "suspended" }];
const skus = [{ id: "s1", name: "Ithina Core" }];
const line = (o) => ({ id: "c1", tenantId: "t1", skuId: "s1", quantity: 10, status: "active", startDate: "2025-06-01", endDate: "2027-01-01", autoRenew: true, ...o });
const run = (persona, products, extra = {}) => buildAlerts({ persona, tenants, products, skus, today, ...extra });

describe("workspace alerts", () => {
  test("an expired licence is critical for a partner and names the customer", () => {
    const [a] = run("partner", [line({ endDate: "2026-05-20" })]);
    expect(a.severity).toBe("critical");
    expect(a.title).toBe("Chain A · Ithina Core licence expired");
  });
  test("renewal within 30 days is critical without auto-renew and info with it", () => {
    expect(run("organization", [line({ endDate: "2026-06-20", autoRenew: false })])[0].severity).toBe("critical");
    expect(run("organization", [line({ endDate: "2026-06-20", autoRenew: true })])[0].severity).toBe("info");
  });
  test("renewal in 31-90 days warns only when not on auto-renew", () => {
    expect(run("organization", [line({ endDate: "2026-08-01", autoRenew: false })])[0].severity).toBe("warning");
    expect(run("organization", [line({ endDate: "2026-08-01", autoRenew: true })])).toEqual([]);
    expect(run("organization", [line({ endDate: "2026-12-01", autoRenew: false })])).toEqual([]);
  });
  test("usage warns at 90% and is critical at 100%", () => {
    expect(run("tenant", [line({ used: 9 })])[0].severity).toBe("warning");
    expect(run("tenant", [line({ used: 10 })])[0].severity).toBe("critical");
    expect(run("tenant", [line({ used: 8 })])).toEqual([]);
  });
  test("a missing mandatory product is critical", () => {
    const [a] = run("organization", [], { gaps: [{ tenantId: "t1", names: ["Ithina Core"] }] });
    expect(a).toMatchObject({ severity: "critical", detail: "Missing Ithina Core" });
  });
  test("partner sees suspended customers but never user alerts", () => {
    const users = [{ id: "u", name: "X", status: "active", mfaEnabled: false }];
    const alerts = run("partner", [], { users });
    expect(alerts.map((a) => a.id)).toEqual(["sus-t2"]);
  });
  test("store admin sees people alerts and only urgent licence alerts", () => {
    const users = [{ id: "u", name: "X", status: "active", mfaEnabled: false }, { id: "v", name: "Y", status: "invited", mfaEnabled: false }];
    const alerts = run("store", [line({ id: "c1", endDate: "2026-08-01", autoRenew: false, used: 10 }), line({ id: "c2", endDate: "2026-05-01" })], { users, gaps: [{ tenantId: "t1", names: ["Ithina Core"] }] });
    expect(alerts.map((a) => a.id)).toEqual(["exp-c2", "u-mfa", "u-invited"]);
    expect(alerts[0].route).toBeUndefined();
  });
  test("alerts are ordered critical first", () => {
    const alerts = run("organization", [line({ id: "c1", endDate: "2026-08-01", autoRenew: false }), line({ id: "c2", endDate: "2026-05-01" })]);
    expect(alerts.map((a) => a.severity)).toEqual(["critical", "warning"]);
  });
});
