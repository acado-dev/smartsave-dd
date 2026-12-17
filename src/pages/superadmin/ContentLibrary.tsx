import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Check, Download, Files, Lock, Search } from "lucide-react";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { usePersonaGuard } from "@/hooks/usePersonaGuard";
import { contentAssets, type ContentAsset } from "@/data/partnerEnablementData";
import { fmtDate } from "@/lib/partnerTraining";
import { downloadSampleAsset } from "@/lib/partnerDownloads";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const REQUESTS_KEY = "ithina.partner.contentRequests.v1";
const CATEGORIES: ContentAsset["category"][] = ["Datasheets", "Sales Enablement", "Technical Documentation"];
const selectCls = "h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring";

const readRequests = (): Record<string, string[]> => {
  try { const v = JSON.parse(localStorage.getItem(REQUESTS_KEY) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; }
};

export default function ContentLibrary() {
  const allowed = usePersonaGuard("library");
  const { session } = useSuperadminAuth();
  const [params, setParams] = useSearchParams();
  const who = session?.partnerId ?? session?.userId ?? "";
  const [requested, setRequested] = useState<string[]>(() => readRequests()[who] ?? []);
  if (!allowed || !session) return null;

  const category = params.get("category") ?? "all";
  const q = (params.get("q") ?? "").toLowerCase();
  const set = (key: string, value: string) => setParams((prev) => { const next = new URLSearchParams(prev); if (value && value !== "all") next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const shown = contentAssets.filter((a) => (category === "all" || a.category === category) && (!q || [a.title, a.category, a.fileType].some((v) => v.toLowerCase().includes(q))));

  const requestAccess = (a: ContentAsset) => {
    const next = [...requested, a.id];
    setRequested(next);
    try { localStorage.setItem(REQUESTS_KEY, JSON.stringify({ ...readRequests(), [who]: next })); } catch { /* keeps working for this visit */ }
    toast.success(`Access requested for ${a.title}`);
  };

  return (
    <div className="space-y-6 text-foreground">
      <header>
        <h1 className="text-3xl font-bold">Content Library</h1>
        <p className="text-muted-foreground text-sm mt-1">Find approved sales and technical assets. Restricted files require approval.</p>
      </header>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative w-full sm:w-96">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search content" placeholder="Search by title, category or file type…" className="pl-9" value={params.get("q") ?? ""} onChange={(e) => set("q", e.target.value)} />
        </div>
        <select aria-label="Content category" className={selectCls} value={category} onChange={(e) => set("category", e.target.value)}>
          <option value="all">All content</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="text-sm text-muted-foreground">{shown.length} {shown.length === 1 ? "asset" : "assets"}</span>
      </div>

      <div className="rounded-lg border border-border bg-card p-4 space-y-5">
        {shown.length === 0 && <p className="py-8 text-center text-muted-foreground">No content matches these filters.</p>}
        {CATEGORIES.filter((c) => shown.some((a) => a.category === c)).map((c) => (
          <section key={c} aria-labelledby={`cat-${c}`} className="space-y-3">
            <h2 id={`cat-${c}`} className="font-semibold">{c}</h2>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {shown.filter((a) => a.category === c).map((a) => {
                const pending = requested.includes(a.id);
                return (
                  <div key={a.id} className="rounded-lg border border-border p-3 flex flex-wrap items-center gap-x-4 gap-y-3">
                    <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${a.restricted ? "bg-orange-500/15 text-orange-600 dark:text-orange-400" : "bg-blue-500/15 text-blue-500"}`}>{a.restricted ? <Lock className="h-5 w-5" /> : <Files className="h-5 w-5" />}</div>
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="font-semibold break-words">{a.title}</p>
                      <p className="text-sm text-muted-foreground">{a.fileType} · {a.sizeKb} KB · Updated {fmtDate(a.updatedOn)} · {a.owner}</p>
                    </div>
                    {a.restricted
                      ? <Button variant="outline" size="sm" disabled={pending} onClick={() => requestAccess(a)} aria-label={pending ? `Access requested: ${a.title}` : `Request access: ${a.title}`}>{pending ? <Check className="h-4 w-4 mr-2" /> : <Lock className="h-4 w-4 mr-2" />}{pending ? "Access requested" : "Request access"}</Button>
                      : <Button variant="secondary" size="sm" onClick={() => downloadSampleAsset({ ...a, updatedOn: fmtDate(a.updatedOn) })} aria-label={`Download: ${a.title}`}><Download className="h-4 w-4 mr-2" />Download</Button>}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
