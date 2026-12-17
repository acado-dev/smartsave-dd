import type { Certification, Course } from "@/data/partnerEnablementData";

export type CourseStatus = "completed" | "in-progress" | "pending";
export type CertStatus = "active" | "in-progress" | "expired";

export const courseStatus = (c: Pick<Course, "progress">): CourseStatus =>
  c.progress >= 100 ? "completed" : c.progress > 0 ? "in-progress" : "pending";

/** A certificate is active once issued, until its valid-until date passes; no valid-until date means it never expires. */
export const certStatus = (c: Pick<Certification, "issuedOn" | "validUntil">, today: string): CertStatus =>
  !c.issuedOn ? "in-progress" : c.validUntil && c.validUntil < today ? "expired" : "active";

export function trainingStats(courses: Pick<Course, "progress">[]) {
  const by = (s: CourseStatus) => courses.filter((c) => courseStatus(c) === s).length;
  return { enrolled: courses.length, completed: by("completed"), inProgress: by("in-progress"), pending: by("pending") };
}

/** Financial year running April to March, e.g. 2026-11-17 → "FY 2026-27". */
export function financialYear(date: string): string {
  const [y, m] = date.split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `FY ${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export const fmtDate = (date: string) =>
  date ? new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
