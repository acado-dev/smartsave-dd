import { useState } from "react";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { LEADS_STORAGE_KEY } from "@/lib/leadForm";
import { PRODUCT_TYPES } from "@/lib/productCatalogue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const schema = z.object({
  company: z.string().trim().min(2, "Company name is required").max(120),
  contact: z.string().trim().min(2, "Contact name is required").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  phone: z.string().trim().max(40),
  country: z.string().trim().max(80),
  stores: z.coerce.number().int().min(1, "At least one store").max(100000),
  interests: z.array(z.string()),
  notes: z.string().trim().max(1000),
});
const blank = { company: "", contact: "", email: "", phone: "", country: "", stores: "1", interests: [] as string[], notes: "" };

/** Sample lead form shown inside the Generate Lead frame until a hosted form address is supplied. */
export default function LeadForm() {
  const { session } = useSuperadminAuth();
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = schema.safeParse(form);
    if (!result.success) { setErrors(Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    try {
      const saved = JSON.parse(localStorage.getItem(LEADS_STORAGE_KEY) ?? "[]");
      localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify([...(Array.isArray(saved) ? saved : []), { ...result.data, partnerId: session?.partnerId ?? null, submittedBy: session?.email ?? "", submittedAt: new Date().toISOString() }]));
    } catch { /* storage unavailable: the confirmation still shows */ }
    setErrors({}); setSent(true);
  };
  const field = (key: "company" | "contact" | "email" | "phone" | "country" | "stores", label: string, type = "text") => (
    <div className="space-y-1.5">
      <Label htmlFor={`lead-${key}`}>{label}</Label>
      <Input id={`lead-${key}`} type={type} value={form[key]} onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setErrors(({ [key]: _, ...rest }) => rest); }} aria-invalid={!!errors[key]} />
      {errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground p-5">
      <div className="max-w-2xl mx-auto">
        {sent ? (
          <div className="py-16 text-center space-y-3" role="status">
            <CheckCircle2 className="h-10 w-10 mx-auto text-accent" />
            <h1 className="text-xl font-semibold">Lead submitted</h1>
            <p className="text-sm text-muted-foreground">Thank you. The Ithina sales team will follow up with {form.company}.</p>
            <Button variant="outline" onClick={() => { setForm(blank); setSent(false); }}>Submit another lead</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <h1 className="text-xl font-semibold">New lead</h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field("company", "Company name")}
              {field("contact", "Contact name")}
              {field("email", "Contact email", "email")}
              {field("phone", "Phone (optional)")}
              {field("country", "Country (optional)")}
              {field("stores", "Number of stores", "number")}
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Interested in</legend>
              <div className="flex flex-wrap gap-4">
                {PRODUCT_TYPES.map((t) => (
                  <label key={t} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={form.interests.includes(t)} onChange={() => setForm({ ...form, interests: form.interests.includes(t) ? form.interests.filter((x) => x !== t) : [...form.interests, t] })} />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="space-y-1.5">
              <Label htmlFor="lead-notes">Notes (optional)</Label>
              <Textarea id="lead-notes" rows={4} maxLength={1000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <Button type="submit">Submit lead</Button>
          </form>
        )}
      </div>
    </div>
  );
}
