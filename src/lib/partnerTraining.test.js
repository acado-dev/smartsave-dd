import { describe, expect, test } from "bun:test";
import { certStatus, courseStatus, financialYear, trainingStats } from "./partnerTraining";
import { courses } from "../data/partnerEnablementData";

describe("partner training and certifications", () => {
  test("counts enrolled, completed, in-progress and pending courses", () => {
    expect(trainingStats(courses)).toEqual({ enrolled: 5, completed: 3, inProgress: 2, pending: 0 });
    expect(courseStatus({ progress: 0 })).toBe("pending");
  });
  test("a certificate is active until its valid-until date passes, and never expires without one", () => {
    expect(certStatus({ issuedOn: "2026-11-17", validUntil: "2027-11-17" }, "2027-11-17")).toBe("active");
    expect(certStatus({ issuedOn: "2026-11-17", validUntil: "2027-11-17" }, "2027-11-18")).toBe("expired");
    expect(certStatus({ issuedOn: "2026-11-17", validUntil: "" }, "2040-01-01")).toBe("active");
    expect(certStatus({ issuedOn: "", validUntil: "" }, "2026-12-17")).toBe("in-progress");
  });
  test("financial year runs April to March", () => {
    expect(financialYear("2026-11-17")).toBe("FY 2026-27");
    expect(financialYear("2027-03-31")).toBe("FY 2026-27");
    expect(financialYear("2027-04-01")).toBe("FY 2027-28");
  });
});
