import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { z } from "zod";
import { toast } from "sonner";
import { modules, type Tenant, type TenantTier, type ModuleKey } from "@/data/superadminData";
import { superadminActions } from "@/hooks/useSuperadminStore";
import { useScopedSuperadminStore } from "@/lib/superadminScope";
import { tenantCommercial, tenantCommercialSchema } from "@/lib/tenantCommercial";
import { RefreshCw } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PartnerFormDialog } from "@/components/superadmin/PartnerFormDialog";

const schema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  industry: z.string().trim().min(2, "Industry is required").max(80),
  country: z.string().trim().min(2, "Country is required").max(60),
  tier: z.enum(["Enterprise", "Mid-Market", "SMB", "Single-Store"]),
  status: z.enum(["active", "suspended", "trial"]),
  primaryContact: z.string().trim().min(2, "Contact name required").max(80),
  contactEmail: z.string().trim().email("Invalid email").max(120),
  storesCount: z.coerce.number().int().min(0).max(100000),
  monthlyRevenue: z.coerce.number().min(0).max(10000000),
  modules: z.array(z.string()).min(1, "Select at least one module"),
  currency: z.string().min(3).max(3),
  timezone: z.string().min(1).max(60),
  internalTenantId: z.string().trim().max(60).regex(/^[A-Za-z0-9_-]*$/, "Letters, numbers, - and _ only"),
  customerMasterUuid: z.string().trim().regex(/^$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Must be a valid UUID"),
});

const CURRENCIES = [["USD","US Dollar"],["EUR","Euro"],["GBP","British Pound"],["PLN","Polish Zloty"],["INR","Indian Rupee"],["CHF","Swiss Franc"],["AED","UAE Dirham"],["SGD","Singapore Dollar"],["AUD","Australian Dollar"],["CAD","Canadian Dollar"]];
const TIMEZONES = ["UTC","Europe/London","Europe/Paris","Europe/Berlin","Europe/Warsaw","Europe/Ljubljana","America/New_York","America/Chicago","America/Los_Angeles","Asia/Kolkata","Asia/Dubai","Asia/Singapore","Australia/Sydney"];
const genInternalId = () => `t-${crypto.randomUUID().slice(0, 8)}`;
const genUuid = () => crypto.randomUUID();

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tenant?: Tenant | null;
}

const empty = {
  name: "",
  industry: "",
  country: "",
  tier: "SMB" as TenantTier,
  status: "trial" as Tenant["status"],
  primaryContact: "",
  contactEmail: "",
  storesCount: 1,
  monthlyRevenue: 0,
  salesChannel: "direct" as "direct" | "partner",
  partnerName: "",
  partnerId: "",
  storeFormat: "single" as "chain" | "single",
  deployment: "cloud" as "cloud" | "onprem" | "hybrid",
  modules: ["admin"] as string[],
  currency: "USD",
  timezone: "UTC",
  internalTenantId: "",
  customerMasterUuid: "",
};

export function TenantFormDialog({ open, onOpenChange, tenant }: Props) {
  const { partners } = useScopedSuperadminStore();
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isEdit = !!tenant;

  useEffect(() => {
    if (tenant) {
      setForm({
        name: tenant.name, industry: tenant.industry, country: tenant.country,
        tier: tenant.tier, status: tenant.status,
        primaryContact: tenant.primaryContact, contactEmail: tenant.contactEmail,
        storesCount: tenant.storesCount, monthlyRevenue: tenant.monthlyRevenue,
        modules: [...tenant.modules],
        ...tenantCommercial(tenant),
        deployment: tenant.deployment ?? "cloud",
        partnerId: tenant.partnerId ?? "",
        currency: tenant.currency ?? "USD",
        timezone: tenant.timezone ?? "UTC",
        internalTenantId: tenant.internalTenantId ?? tenant.id,
        customerMasterUuid: tenant.customerMasterUuid ?? "",
      });
    } else {
      setForm({ ...empty, internalTenantId: genInternalId(), customerMasterUuid: genUuid() });
    }
    setErrors({});
  }, [tenant, open]);

  const submit = () => {
    const parsed = schema.safeParse(form);
    const commercial = tenantCommercialSchema.safeParse(form);
    if (form.salesChannel === "partner" && !partners.some((p) => p.id === form.partnerId)) {
      setErrors({ partnerName: "Select a partner from the partner master" }); return;
    }
    if (!parsed.success || !commercial.success) {
      const errs: Record<string, string> = {};
      if (!parsed.success) parsed.error.issues.forEach((i) => { errs[String(i.path[0])] = i.message; });
      if (!commercial.success) commercial.error.issues.forEach((i) => { errs[String(i.path[0])] = i.message; });
      setErrors(errs);
      return;
    }
    parsed.data.internalTenantId ||= genInternalId();
    parsed.data.customerMasterUuid ||= genUuid();
    const data = { ...parsed.data, ...commercial.data, partnerId: form.salesChannel === "partner" ? form.partnerId : "", modules: parsed.data.modules as ModuleKey[] } as Omit<Tenant, "id" | "createdAt" | "usersCount">;
    if (isEdit && tenant) {
      superadminActions.updateTenant(tenant.id, data);
      toast.success(`${data.name} updated`);
    } else {
      superadminActions.createTenant(data);
      toast.success(`${data.name} provisioned`);
    }
    onOpenChange(false);
  };

  const toggleModule = (k: string) => {
    setForm((f) => ({
      ...f,
      modules: f.modules.includes(k) ? f.modules.filter((m) => m !== k) : [...f.modules, k],
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[hsl(222,47%,8%)] border-white/10 text-slate-200 max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-white">{isEdit ? "Edit tenant" : "Provision new tenant"}</DialogTitle>
          <DialogDescription className="text-slate-400">
            {isEdit ? "Update tenant details, modules, and status." : "Create a client organization with module access."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Customer format" error={errors.storeFormat}>
            <Select value={form.storeFormat} onValueChange={(value: "chain" | "single") => setForm({ ...form, storeFormat: value, storesCount: value === "single" ? 1 : form.storesCount })}>
              <SelectTrigger aria-label="Customer format"><SelectValue /></SelectTrigger>
              <SelectContent className="dark"><SelectItem value="single">Single store</SelectItem><SelectItem value="chain">Chain of stores</SelectItem></SelectContent>
            </Select>
          </Field>
          <Field label="Sales channel" error={errors.salesChannel}>
            <Select value={form.salesChannel} onValueChange={(value: "direct" | "partner") => setForm({ ...form, salesChannel: value, partnerName: value === "direct" ? "" : form.partnerName })}>
              <SelectTrigger aria-label="Sales channel"><SelectValue /></SelectTrigger>
              <SelectContent className="dark"><SelectItem value="direct">Direct customer</SelectItem><SelectItem value="partner">Partner-sourced customer</SelectItem></SelectContent>
            </Select>
          </Field>
          {form.salesChannel === "partner" && (
            <div className="sm:col-span-2">
              <Field label="Partner" error={errors.partnerName}>
                <Select value={form.partnerId} onValueChange={(id) => { const partner = partners.find((p) => p.id === id); if (partner) setForm({ ...form, partnerId: partner.id, partnerName: partner.name }); }}>
                  <SelectTrigger aria-label="Partner"><SelectValue placeholder="Select partner" /></SelectTrigger>
                  <SelectContent className="dark">{partners.filter((p) => p.status === "active" || p.id === form.partnerId).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}{p.status === "inactive" ? " (inactive)" : ""}</SelectItem>)}</SelectContent>
                </Select>
                <Button variant="link" size="sm" onClick={() => setPartnerOpen(true)}>Add new partner</Button>
              </Field>
            </div>
          )}
          <Field label="Tenant name" error={errors.name}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bg-white/5 border-white/10 text-white" />
          </Field>
          <Field label="Industry" error={errors.industry}>
            <Input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="bg-white/5 border-white/10 text-white" />
          </Field>
          <Field label="Country" error={errors.country}>
            <Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="bg-white/5 border-white/10 text-white" />
          </Field>
          <Field label="Tier" error={errors.tier}>
            <select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value as TenantTier })}
              className="w-full bg-white/5 border border-white/10 text-white rounded-md px-3 h-10 text-sm">
              <option value="Enterprise">Enterprise</option>
              <option value="Mid-Market">Mid-Market</option>
              <option value="SMB">SMB</option>
              <option value="Single-Store">Single-Store</option>
            </select>
          </Field>
          <Field label="Primary contact" error={errors.primaryContact}>
            <Input value={form.primaryContact} onChange={(e) => setForm({ ...form, primaryContact: e.target.value })} className="bg-white/5 border-white/10 text-white" />
          </Field>
          <Field label="Contact email" error={errors.contactEmail}>
            <Input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="bg-white/5 border-white/10 text-white" />
          </Field>
          <Field label="Stores" error={errors.storesCount}>
            <Input aria-label="Stores" type="number" min={1} disabled={form.storeFormat === "single"} value={form.storesCount} onChange={(e) => setForm({ ...form, storesCount: Number(e.target.value) })} className="bg-white/5 border-white/10 text-white" />
          </Field>
          <Field label={`Monthly revenue (${form.currency})`} error={errors.monthlyRevenue}>
            <Input type="number" value={form.monthlyRevenue} onChange={(e) => setForm({ ...form, monthlyRevenue: Number(e.target.value) })} className="bg-white/5 border-white/10 text-white" />
          </Field>
          <Field label="Timezone" error={errors.timezone}>
            <Select value={form.timezone} onValueChange={(v) => setForm({ ...form, timezone: v })}>
              <SelectTrigger aria-label="Timezone"><SelectValue /></SelectTrigger>
              <SelectContent className="dark">{TIMEZONES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Currency" error={errors.currency}>
            <Select value={form.currency} onValueChange={(v) => setForm({ ...form, currency: v })}>
              <SelectTrigger aria-label="Currency"><SelectValue /></SelectTrigger>
              <SelectContent className="dark">{CURRENCIES.map(([c, n]) => <SelectItem key={c} value={c}>{c} — {n}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Core deployment" error={errors.deployment}>
            <Select value={form.deployment} onValueChange={(value: "cloud" | "onprem" | "hybrid") => setForm({ ...form, deployment: value })}>
              <SelectTrigger aria-label="Core deployment"><SelectValue /></SelectTrigger>
              <SelectContent className="dark">
                <SelectItem value="cloud">Cloud</SelectItem>
                <SelectItem value="onprem">On-Prem</SelectItem>
                <SelectItem value="hybrid">Hybrid (Cloud + On-Prem)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status" error={errors.status}>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Tenant["status"] })}
              className="w-full bg-white/5 border border-white/10 text-white rounded-md px-3 h-10 text-sm">
              <option value="active">Active</option>
              <option value="trial">Trial</option>
              <option value="suspended">Suspended</option>
            </select>
          </Field>
          <IdField label="Internal tenant ID" error={errors.internalTenantId} value={form.internalTenantId} onChange={(v) => setForm({ ...form, internalTenantId: v })} onRegen={() => setForm({ ...form, internalTenantId: genInternalId() })} />
          <IdField label="Customer Master tenant UUID" error={errors.customerMasterUuid} value={form.customerMasterUuid} onChange={(v) => setForm({ ...form, customerMasterUuid: v })} onRegen={() => setForm({ ...form, customerMasterUuid: genUuid() })} />
        </div>

        <div>
          <Label className="text-slate-300 text-xs uppercase tracking-wider">Modules enabled</Label>
          {errors.modules && <div className="text-xs text-[hsl(4,84%,75%)] mt-1">{errors.modules}</div>}
          <div className="grid grid-cols-2 gap-2 mt-2">
            {modules.map((m) => (
              <label key={m.key} className="flex items-start gap-2 p-3 rounded bg-white/5 border border-white/10 cursor-pointer hover:bg-white/[0.07]">
                <Checkbox checked={form.modules.includes(m.key)} onCheckedChange={() => toggleModule(m.key)} className="mt-0.5" />
                <div>
                  <div className="text-sm text-white">{m.name}</div>
                  <div className="text-[11px] text-slate-400">{m.description}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="bg-transparent border-white/20 text-white hover:bg-white/5">Cancel</Button>
          <Button onClick={submit} className="bg-[hsl(217,91%,60%)] hover:bg-[hsl(217,91%,55%)] text-white">
            {isEdit ? "Save changes" : "Provision tenant"}
          </Button>
        </DialogFooter>
      </DialogContent>
      <PartnerFormDialog open={partnerOpen} onOpenChange={setPartnerOpen} onSaved={(partner) => setForm((f) => ({ ...f, partnerId: partner.id, partnerName: partner.name }))} />
    </Dialog>
  );
}

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
  <div>
    <Label className="text-slate-300 text-xs uppercase tracking-wider mb-1.5 block">{label}</Label>
    {children}
    {error && <div className="text-xs text-[hsl(4,84%,75%)] mt-1">{error}</div>}
  </div>
);

const IdField = ({ label, error, value, onChange, onRegen }: { label: string; error?: string; value: string; onChange: (v: string) => void; onRegen: () => void }) => (
  <Field label={label} error={error}>
    <div className="flex gap-2">
      <Input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="bg-white/5 border-white/10 text-white font-mono text-xs" />
      <Button type="button" variant="outline" size="icon" aria-label={`Regenerate ${label}`} onClick={onRegen} className="shrink-0 bg-transparent border-white/20 text-white hover:bg-white/5"><RefreshCw className="h-4 w-4" /></Button>
    </div>
    <div className="text-[11px] text-slate-500 mt-1">Pre-filled — edit or clear to auto-generate on save</div>
  </Field>
);
