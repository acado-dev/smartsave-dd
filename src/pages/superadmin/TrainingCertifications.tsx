import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Award, CalendarDays, Check, CheckCircle2, Clock, Download, GraduationCap, Play, Search, Video } from "lucide-react";
import { useSuperadminAuth } from "@/contexts/SuperadminAuthContext";
import { usePersonaGuard } from "@/hooks/usePersonaGuard";
import { certifications, courses, type Certification, type Course } from "@/data/partnerEnablementData";
import { certStatus, courseStatus, financialYear, fmtDate, trainingStats, type CertStatus } from "@/lib/partnerTraining";
import { downloadCertificate, downloadCsv } from "@/lib/partnerDownloads";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const selectCls = "h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring";
const statusLabel: Record<CertStatus, string> = { active: "Active", "in-progress": "In Progress", expired: "Expired" };
const statusCls: Record<CertStatus, string> = {
  active: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  "in-progress": "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  expired: "bg-red-500/15 text-red-600 dark:text-red-400",
};

function StatusPill({ status }: { status: CertStatus }) {
  const Icon = status === "active" ? Check : Clock;
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${statusCls[status]}`}><Icon className="h-3.5 w-3.5" />{statusLabel[status]}</span>;
}
function DateCell({ label, date }: { label?: string; date: string }) {
  return <div>{label && <div className="text-xs text-muted-foreground mb-0.5">{label}</div>}<div className="flex items-center gap-1.5 text-sm whitespace-nowrap">{date ? <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" /> : null}{fmtDate(date)}</div></div>;
}

export default function TrainingCertifications() {
  const allowed = usePersonaGuard("training");
  const { session } = useSuperadminAuth();
  const [params, setParams] = useSearchParams();
  const [playing, setPlaying] = useState<Course | null>(null);
  if (!allowed || !session) return null;

  const today = new Date().toISOString().slice(0, 10);
  const set = (key: string, value: string, fallback: string) => setParams((prev) => { const next = new URLSearchParams(prev); if (value && value !== fallback) next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const tab = params.get("tab") ?? "certifications";
  const fy = params.get("fy") ?? "all";
  const q = (params.get("q") ?? "").toLowerCase();
  const listFilter = params.get("status") ?? "all";
  const listQ = (params.get("cq") ?? "").toLowerCase();

  const courseOf = (c: Certification) => courses.find((x) => x.id === c.courseId);
  const stats = trainingStats(courses);
  const years = [...new Set(certifications.filter((c) => c.issuedOn).map((c) => financialYear(c.issuedOn)))].sort();
  const matches = (c: Certification, text: string) => !text || [c.name, courseOf(c)?.name ?? ""].some((v) => v.toLowerCase().includes(text));
  const inYear = (c: Certification) => fy === "all" || (!!c.issuedOn && financialYear(c.issuedOn) === fy);
  const certs = certifications.filter((c) => inYear(c) && matches(c, q));
  const earned = certs.filter((c) => c.issuedOn).sort((a, b) => b.issuedOn.localeCompare(a.issuedOn) || a.name.localeCompare(b.name));
  const shownCourses = courses.filter((c) => !q || c.name.toLowerCase().includes(q));
  const running = shownCourses.filter((c) => courseStatus(c) === "in-progress");
  const list = certs.filter((c) => (listFilter === "all" || certStatus(c, today) === listFilter) && matches(c, listQ));

  const certificate = (c: Certification) => downloadCertificate({ name: c.name, course: courseOf(c)?.name ?? "", holder: session.name, organisation: session.tenantName, issuedOn: fmtDate(c.issuedOn), validUntil: fmtDate(c.validUntil) });
  const action = (c: Certification) => c.issuedOn
    ? <Button variant="outline" size="sm" onClick={() => certificate(c)} aria-label={`Download certificate: ${c.name}`}><Download className="h-4 w-4 mr-2" />Certificate</Button>
    : <Button variant="outline" size="sm" onClick={() => setPlaying(courseOf(c) ?? null)} aria-label={`Continue: ${courseOf(c)?.name}`}><Play className="h-4 w-4 mr-2" />Continue</Button>;
  const exportCsv = () => downloadCsv(
    [["Certification", "Training course", "Status", "Issued on", "Valid until"], ...certs.map((c) => [c.name, courseOf(c)?.name ?? "", statusLabel[certStatus(c, today)], c.issuedOn, c.validUntil])],
    "training-certifications.csv",
  );

  const tiles = [
    { label: "Courses Enrolled", value: stats.enrolled, Icon: Video, cls: "bg-blue-500/10 border-blue-500/20", icon: "bg-blue-500/20 text-blue-600 dark:text-blue-400" },
    { label: "Courses Completed", value: stats.completed, Icon: CheckCircle2, cls: "bg-emerald-500/10 border-emerald-500/20", icon: "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400" },
    { label: "Courses In Progress", value: stats.inProgress, Icon: Play, cls: "bg-violet-500/10 border-violet-500/20", icon: "bg-violet-500/20 text-violet-600 dark:text-violet-400" },
    { label: "Courses Pending", value: stats.pending, Icon: Clock, cls: "bg-orange-500/10 border-orange-500/20", icon: "bg-orange-500/20 text-orange-600 dark:text-orange-400" },
  ];
  const tabs = [
    { id: "certifications", label: `Certifications (${earned.length})` },
    { id: "training", label: `Available Training (${shownCourses.length})` },
    { id: "completed", label: `Certification Completed (${earned.filter((c) => certStatus(c, today) === "active").length})` },
  ];

  const earnedRows = (rows: Certification[]) => rows.length === 0 ? <p className="py-6 text-sm text-muted-foreground">No certifications match these filters.</p> : (
    <ul className="divide-y divide-border">
      {rows.map((c) => (
        <li key={c.id} className="py-3 grid grid-cols-2 lg:grid-cols-[minmax(0,2.2fr)_auto_1fr_1fr_auto] gap-x-6 gap-y-3 items-center">
          <div className="flex items-start gap-3 min-w-0 col-span-2 lg:col-span-1">
            <Award className="h-5 w-5 mt-0.5 text-blue-500 shrink-0" />
            <div className="min-w-0"><p className="font-semibold break-words">{c.name}</p><p className="text-sm text-muted-foreground">Training Course: {courseOf(c)?.name}</p></div>
          </div>
          <div className="lg:w-28"><StatusPill status={certStatus(c, today)} /></div>
          <DateCell label="Issued On" date={c.issuedOn} />
          <DateCell label="Valid Until" date={c.validUntil} />
          <div className="lg:justify-self-end">{action(c)}</div>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-6 text-foreground">
      <header>
        <h1 className="text-3xl font-bold">Training & Certifications</h1>
        <p className="text-muted-foreground text-sm mt-1">Build product knowledge, complete required learning and keep partner certifications current.</p>
      </header>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {tiles.map(({ label, value, Icon, cls, icon }) => (
          <div key={label} className={`rounded-lg border p-4 flex items-center gap-4 ${cls}`}>
            <div className={`h-11 w-11 rounded-lg flex items-center justify-center shrink-0 ${icon}`}><Icon className="h-5 w-5" /></div>
            <div className="min-w-0"><div className="text-2xl font-bold leading-tight">{value}</div><div className="text-sm text-muted-foreground">{label}</div></div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <select aria-label="Financial year" className={selectCls} value={fy} onChange={(e) => set("fy", e.target.value, "all")}>
          <option value="all">All financial years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <div className="relative w-full sm:w-96">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search courses or certifications" placeholder="Search courses or certifications" className="pl-9" value={params.get("q") ?? ""} onChange={(e) => set("q", e.target.value, "")} />
        </div>
        <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4 mr-2" />Export to Excel / CSV</Button>
      </div>

      <div role="tablist" aria-label="Training sections" className="flex flex-wrap gap-x-2 border-b border-border">
        {tabs.map((t) => (
          <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => set("tab", t.id, "certifications")}
            className={`px-3 py-2 text-sm -mb-px border-b-2 ${tab === t.id ? "border-primary text-foreground font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{t.label}</button>
        ))}
      </div>

      {tab === "certifications" && <>
        <section className="rounded-lg border border-border bg-card p-4" aria-labelledby="my-certs">
          <h2 id="my-certs" className="text-lg font-semibold mb-1">My Certifications</h2>
          {earnedRows(earned)}
          <p className="text-xs text-muted-foreground pt-3 border-t border-border">Reminders are sent 60, 30 and 7 days before a certification expires.</p>
        </section>

        <section className="rounded-lg border border-orange-500/25 bg-orange-500/5 p-4 space-y-3" aria-labelledby="in-progress">
          <h2 id="in-progress" className="text-lg font-semibold">Courses In Progress</h2>
          {running.length === 0 && <p className="text-sm text-muted-foreground">No courses in progress.</p>}
          {running.map((c) => (
            <div key={c.id} className="rounded-lg border border-orange-500/25 bg-orange-500/10 p-3 flex flex-wrap items-center gap-x-4 gap-y-3">
              <div className="h-11 w-11 rounded-lg bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">{c.format === "Video" ? <Video className="h-5 w-5" /> : <GraduationCap className="h-5 w-5" />}</div>
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-muted-foreground">{c.format === "Video" ? "Video · " : ""}{c.minutes} mins · {c.level}</p>
                <p className="text-sm text-muted-foreground">{c.progress}% {c.format === "Video" ? "watched" : "complete"}</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold bg-orange-500/20 text-orange-600 dark:text-orange-400"><Clock className="h-3.5 w-3.5" />In Progress</span>
              <Button variant="outline" size="sm" onClick={() => setPlaying(c)} aria-label={`Continue: ${c.name}`}><Play className="h-4 w-4 mr-2" />Continue</Button>
            </div>
          ))}
        </section>

        <section className="rounded-lg border border-border bg-card p-4 space-y-4" aria-labelledby="cert-list">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="cert-list" className="text-lg font-semibold">Certifications List</h2>
            <div className="flex flex-wrap gap-3">
              <select aria-label="Filter certifications" className={selectCls} value={listFilter} onChange={(e) => set("status", e.target.value, "all")}>
                <option value="all">All Certifications</option><option value="active">Active</option><option value="in-progress">In Progress</option><option value="expired">Expired</option>
              </select>
              <div className="relative w-full sm:w-64">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input aria-label="Search certifications" placeholder="Search certifications" className="pl-9" value={params.get("cq") ?? ""} onChange={(e) => set("cq", e.target.value, "")} />
              </div>
            </div>
          </div>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left"><tr>{["#", "Certification", "Training Course", "Status", "Issued On", "Valid Until", "Actions"].map((h) => <th key={h} className="p-3 font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>
                {list.map((c, i) => (
                  <tr key={c.id} className="border-t border-border">
                    <td className="p-3 text-muted-foreground">{i + 1}</td>
                    <td className="p-3 min-w-52"><span className="flex items-center gap-2 font-semibold"><span className="h-7 w-7 rounded-md bg-blue-500/15 text-blue-500 flex items-center justify-center shrink-0"><Award className="h-4 w-4" /></span>{c.name}</span></td>
                    <td className="p-3 whitespace-nowrap">{courseOf(c)?.name}</td>
                    <td className="p-3"><StatusPill status={certStatus(c, today)} /></td>
                    <td className="p-3"><DateCell date={c.issuedOn} /></td>
                    <td className="p-3"><DateCell date={c.validUntil} /></td>
                    <td className="p-3">{action(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.length === 0 && <p className="py-8 text-center text-muted-foreground">No certifications match these filters.</p>}
          </div>
        </section>
      </>}

      {tab === "training" && (
        <section className="rounded-lg border border-border bg-card p-4" aria-labelledby="training-list">
          <h2 id="training-list" className="text-lg font-semibold mb-1">Available Training</h2>
          {shownCourses.length === 0 && <p className="py-6 text-sm text-muted-foreground">No courses match your search.</p>}
          <ul className="divide-y divide-border">
            {shownCourses.map((c) => {
              const done = courseStatus(c) === "completed";
              return (
                <li key={c.id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-500/15 text-blue-500 flex items-center justify-center shrink-0">{c.format === "Video" ? <Video className="h-5 w-5" /> : <GraduationCap className="h-5 w-5" />}</div>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-sm text-muted-foreground">{c.format} · {c.minutes} mins · {c.level}</p>
                    <div className="mt-1.5 h-1.5 w-full max-w-xs rounded-full bg-muted" role="progressbar" aria-valuenow={c.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.name} progress`}><div className="h-full rounded-full bg-primary" style={{ width: `${c.progress}%` }} /></div>
                  </div>
                  <span className="text-sm text-muted-foreground w-24">{done ? "Completed" : `${c.progress}% done`}</span>
                  {done
                    ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-600 dark:text-emerald-400 w-28"><CheckCircle2 className="h-4 w-4" />Completed</span>
                    : <Button variant="outline" size="sm" className="w-28" onClick={() => setPlaying(c)} aria-label={`Continue: ${c.name}`}><Play className="h-4 w-4 mr-2" />{c.progress > 0 ? "Continue" : "Start"}</Button>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tab === "completed" && (
        <section className="rounded-lg border border-border bg-card p-4" aria-labelledby="completed-certs">
          <h2 id="completed-certs" className="text-lg font-semibold mb-1">Certification Completed</h2>
          {earnedRows(earned.filter((c) => certStatus(c, today) === "active"))}
        </section>
      )}

      <Dialog open={!!playing} onOpenChange={(open) => !open && setPlaying(null)}>
        <DialogContent className="bg-background text-foreground border-border max-w-md">
          <DialogHeader>
            <DialogTitle>{playing?.name}</DialogTitle>
            <DialogDescription>{playing?.format} · {playing?.minutes} mins · {playing?.level}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${playing?.progress ?? 0}%` }} /></div>
            <p className="text-sm">{playing?.progress}% complete · about {playing ? Math.ceil((playing.minutes * (100 - playing.progress)) / 100) : 0} mins left</p>
            <p className="text-sm text-muted-foreground">The course material for this training has not been added yet, so it cannot be played here.</p>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPlaying(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
