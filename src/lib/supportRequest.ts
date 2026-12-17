import { z } from "zod";

export const SUPPORT_EMAIL = "sales@ithina.com";

export const ISSUE_SEGMENTS = [
  "Hardware & displays",
  "Ithina Core",
  "Subscriptions & licences",
  "Renewals & billing",
  "Installation & onboarding",
  "Other",
] as const;

export const supportRequestSchema = z.object({
  segment: z.enum(ISSUE_SEGMENTS, { errorMap: () => ({ message: "Choose an issue segment" }) }),
  customerName: z.string().trim().max(120).optional(),
  subject: z.string().trim().min(3, "Subject is required").max(150, "Subject must be under 150 characters"),
  description: z.string().trim().min(10, "Please describe the issue (at least 10 characters)").max(1500, "Description must be under 1500 characters"),
});
export type SupportRequest = z.infer<typeof supportRequestSchema>;

export interface SupportSender { name: string; email: string; organisation: string; role: string }

/** The email a support request becomes: always addressed to Ithina sales, with every value URL-encoded. */
export function buildSupportEmail(request: SupportRequest, sender: SupportSender, attachmentName?: string) {
  const subject = `[${request.segment}] ${request.subject}`;
  const body = [
    `Issue segment: ${request.segment}`,
    request.customerName ? `Customer: ${request.customerName}` : null,
    `From: ${sender.name} <${sender.email}>`,
    `Organisation: ${sender.organisation} (${sender.role})`,
    "",
    request.description,
    attachmentName ? `\nAttachment: ${attachmentName} (please attach this file before sending)` : null,
  ].filter((l) => l !== null).join("\n");
  return { to: SUPPORT_EMAIL, subject, body, href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}
