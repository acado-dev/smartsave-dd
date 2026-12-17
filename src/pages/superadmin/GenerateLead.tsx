import { ExternalLink } from "lucide-react";
import { usePersonaGuard } from "@/hooks/usePersonaGuard";
import { LEAD_FORM_URL } from "@/lib/leadForm";
import { Button } from "@/components/ui/button";

export default function GenerateLead() {
  const allowed = usePersonaGuard("lead");
  if (!allowed) return null;
  return (
    <div className="space-y-4 text-foreground">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Generate Lead</h1>
          <p className="text-muted-foreground text-sm mt-1">Tell us about a retailer you would like to introduce to Ithina.</p>
        </div>
        <Button asChild variant="outline" size="sm"><a href={LEAD_FORM_URL} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4 mr-2" />Open in new tab</a></Button>
      </header>
      <iframe title="Lead form" src={LEAD_FORM_URL} className="w-full h-[75vh] min-h-[560px] rounded-lg border border-border bg-card" />
    </div>
  );
}
