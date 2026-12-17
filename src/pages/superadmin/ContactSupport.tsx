import { useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, Mail, Paperclip, Send, X } from "lucide-react";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { useScopedSuperadminStore } from "@/lib/superadminScope";
import { usePersonaGuard } from "@/hooks/usePersonaGuard";
import { buildSupportEmail, ISSUE_SEGMENTS, SUPPORT_EMAIL, supportRequestSchema } from "@/lib/supportRequest";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const MAX_FILE_MB = 10;
const selectCls = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring";
const blank = { segment: "", customerName: "", subject: "", description: "" };

export default function ContactSupport() {
  const allowed = usePersonaGuard("support");
  const { session } = useSuperadminAuth();
  const { tenants } = useScopedSuperadminStore();
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mail, setMail] = useState<ReturnType<typeof buildSupportEmail> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!allowed || !session) return null;

  const isPartner = session.persona === "partner";
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = supportRequestSchema.safeParse({ ...form, customerName: isPartner && form.customerName ? form.customerName : undefined });
    if (!result.success) { setErrors(Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    const built = buildSupportEmail(result.data, { name: session.name, email: session.email, organisation: session.tenantName, role: session.primaryRoleName || (isPartner ? "Partner" : "Customer") }, file?.name);
    setErrors({}); setMail(built);
    window.location.href = built.href;
  };
  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE_MB * 1024 * 1024) { toast.error(`Attachment must be under ${MAX_FILE_MB} MB`); if (fileRef.current) fileRef.current.value = ""; return; }
    setFile(f);
  };
  const clearFile = () => { setFile(null); if (fileRef.current) fileRef.current.value = ""; };
  const err = (key: string) => errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>;

  return (
    <div className="space-y-6 text-foreground max-w-3xl">
      <header>
        <h1 className="text-3xl font-bold">Contact Support</h1>
        <p className="text-muted-foreground text-sm mt-1">Your request is emailed to <span className="text-foreground">{SUPPORT_EMAIL}</span>.</p>
      </header>

      {mail && (
        <div role="status" className="rounded-lg border border-border bg-card p-4 space-y-3">
          <p className="font-semibold flex items-center gap-2"><Mail className="h-4 w-4 text-accent" />Your email to {SUPPORT_EMAIL} is ready</p>
          <p className="text-sm text-muted-foreground">It has opened in your email app — press send there to deliver it.{file ? ` Remember to attach ${file.name} before sending.` : ""}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline"><a href={mail.href}><Mail className="h-4 w-4 mr-2" />Open email again</a></Button>
            <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(`To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.body}`).then(() => toast.success("Message copied"), () => toast.error("Could not copy the message"))}><Copy className="h-4 w-4 mr-2" />Copy message</Button>
            <Button size="sm" variant="ghost" onClick={() => { setMail(null); setForm(blank); clearFile(); }}>New request</Button>
          </div>
        </div>
      )}

      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="support-segment">Issue segment</Label>
            <select id="support-segment" className={selectCls} value={form.segment} onChange={(e) => { setForm({ ...form, segment: e.target.value }); setErrors(({ segment: _, ...rest }) => rest); }} aria-invalid={!!errors.segment}>
              <option value="">Select a segment…</option>
              {ISSUE_SEGMENTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {err("segment")}
          </div>
          {isPartner && (
            <div className="space-y-1.5">
              <Label htmlFor="support-customer">Customer name (optional)</Label>
              <select id="support-customer" className={selectCls} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })}>
                <option value="">Not about a specific customer</option>
                {tenants.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="support-subject">Subject</Label>
          <Input id="support-subject" maxLength={150} value={form.subject} onChange={(e) => { setForm({ ...form, subject: e.target.value }); setErrors(({ subject: _, ...rest }) => rest); }} aria-invalid={!!errors.subject} />
          {err("subject")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="support-description">Description</Label>
          <Textarea id="support-description" rows={7} maxLength={1500} value={form.description} onChange={(e) => { setForm({ ...form, description: e.target.value }); setErrors(({ description: _, ...rest }) => rest); }} aria-invalid={!!errors.description} />
          <div className="flex justify-between gap-3">{err("description") || <span />}<span className="text-xs text-muted-foreground">{form.description.length}/1500</span></div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="support-attachment">Attachment (optional)</Label>
          <Input id="support-attachment" ref={fileRef} type="file" onChange={(e) => pickFile(e.target.files?.[0])} className="cursor-pointer" />
          {file && <p className="text-xs text-muted-foreground flex items-center gap-2"><Paperclip className="h-3.5 w-3.5" />{file.name} · {(file.size / 1024).toFixed(0)} KB
            <button type="button" onClick={clearFile} aria-label="Remove attachment" className="hover:text-foreground"><X className="h-3.5 w-3.5" /></button></p>}
          <p className="text-xs text-muted-foreground">Up to {MAX_FILE_MB} MB. You add the file to the email yourself before sending.</p>
        </div>
        <Button type="submit"><Send className="h-4 w-4 mr-2" />Send to {SUPPORT_EMAIL}</Button>
      </form>
    </div>
  );
}
