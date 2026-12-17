import { describe, expect, test } from "bun:test";
import { buildSupportEmail, supportRequestSchema } from "./supportRequest";

const sender = { name: "Morgan Ellis", email: "morgan@northstar.example", organisation: "Northstar", role: "Partner" };
const valid = { segment: "Hardware & displays", subject: "Displays offline", description: "Ten displays went offline & need help?" };

describe("contact support request", () => {
  test("is emailed to sales@ithina.com with segment, subject and description", () => {
    const mail = buildSupportEmail(supportRequestSchema.parse(valid), sender);
    expect(mail.to).toBe("sales@ithina.com");
    expect(mail.href.startsWith("mailto:sales@ithina.com?subject=")).toBe(true);
    expect(mail.subject).toBe("[Hardware & displays] Displays offline");
    expect(mail.body).toContain("Ten displays went offline & need help?");
    expect(mail.body).not.toContain("Customer:");
    expect(mail.href).not.toContain("& need");
  });
  test("customer name and attachment are optional and included when given", () => {
    const mail = buildSupportEmail(supportRequestSchema.parse({ ...valid, customerName: "FreshMart" }), sender, "photo.png");
    expect(mail.body).toContain("Customer: FreshMart");
    expect(mail.body).toContain("photo.png");
  });
  test("segment, subject and description are required", () => {
    expect(supportRequestSchema.safeParse({ ...valid, segment: "" }).success).toBe(false);
    expect(supportRequestSchema.safeParse({ ...valid, subject: " " }).success).toBe(false);
    expect(supportRequestSchema.safeParse({ ...valid, description: "short" }).success).toBe(false);
  });
});
