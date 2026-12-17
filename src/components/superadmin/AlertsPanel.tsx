import { useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, AlertOctagon, AlertTriangle, Info, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspaceAlerts } from "@/hooks/useWorkspaceAlerts";
import type { AlertSeverity } from "@/lib/workspaceAlerts";

const tone: Record<AlertSeverity, { icon: typeof Info; cls: string; label: string }> = {
  critical: { icon: AlertOctagon, cls: "text-destructive", label: "Critical" },
  warning: { icon: AlertTriangle, cls: "text-warning", label: "Warning" },
  info: { icon: Info, cls: "text-accent", label: "For information" },
};

export function AlertsPanel({ title = "Alerts", limit = 5 }: { title?: string; limit?: number }) {
  const alerts = useWorkspaceAlerts();
  const [all, setAll] = useState(false);
  const shown = all ? alerts : alerts.slice(0, limit);
  const count = (s: AlertSeverity) => alerts.filter((a) => a.severity === s).length;
  return (
    <section aria-label={title} className="rounded-lg border border-border bg-card text-card-foreground p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-base font-semibold flex items-center gap-2"><BellRing className="h-4 w-4 text-accent" />{title}</h2>
        <p className="text-xs text-muted-foreground">
          <span className="text-destructive font-medium">{count("critical")} critical</span> · <span className="text-warning font-medium">{count("warning")} warnings</span> · {count("info")} for information
        </p>
      </div>
      {alerts.length === 0 && <p className="text-sm text-muted-foreground py-3">Nothing needs your attention right now.</p>}
      <ul className="divide-y divide-border">
        {shown.map((a) => {
          const t = tone[a.severity];
          const body = (
            <>
              <t.icon className={`h-4 w-4 mt-0.5 shrink-0 ${t.cls}`} aria-label={t.label} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium break-words">{a.title}</span>
                <span className="block text-xs text-muted-foreground break-words">{a.detail}</span>
              </span>
              {a.route && <ChevronRight className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />}
            </>
          );
          return (
            <li key={a.id}>
              {a.route
                ? <Link to={a.route} className="flex items-start gap-3 py-2.5 hover:bg-muted/50 rounded-md px-1 -mx-1">{body}</Link>
                : <div className="flex items-start gap-3 py-2.5">{body}</div>}
            </li>
          );
        })}
      </ul>
      {alerts.length > limit && <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${alerts.length} alerts`}</Button>}
    </section>
  );
}
