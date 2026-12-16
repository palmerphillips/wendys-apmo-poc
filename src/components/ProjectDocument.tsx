import { fmt, type Report } from "@/lib/analyze";
import { buildProjectBrief } from "@/lib/projectReport";
import { BrandMark } from "./Brand";
import { RagChip } from "./StatusDocument";

const PRIORITY: Record<string, string> = { high: "var(--red)", medium: "var(--amber)", low: "var(--muted)" };
const SEV: Record<string, string> = { High: "var(--red)", Medium: "var(--amber)", Low: "var(--muted)" };

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="avoid-break rounded-lg border border-line p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-2xl font-extrabold">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2 break-after-avoid border-b-2 border-brand pb-1 text-sm font-extrabold uppercase tracking-wider">{title}</h2>
      {children}
    </section>
  );
}

const STATE_LABEL = { done: "Done", overdue: "Overdue", upcoming: "Upcoming", undated: "No date" } as const;
const STATE_COLOR = { done: "var(--green)", overdue: "var(--red)", upcoming: "var(--muted)", undated: "var(--amber)" } as const;

export function ProjectDocument({ report, name, onBack }: { report: Report; name: string; onBack: () => void }) {
  const brief = buildProjectBrief(report, name);
  if (!brief) return null;
  const p = brief.project;
  const b = p.budget;
  const spentPct = b?.approved && b.actual !== undefined ? Math.round((b.actual / b.approved) * 100) : undefined;
  const forecastPct = b?.approved && b.forecast !== undefined ? Math.round((b.forecast / b.approved) * 100) : undefined;
  const barMax = Math.max(100, forecastPct ?? 0, spentPct ?? 0);

  return (
    <article className="doc mx-auto max-w-[900px] rounded-xl border border-line bg-white p-8 shadow-sm">
      <button onClick={onBack} className="no-print mb-3 text-sm font-semibold text-brand hover:underline">
        ← Back to portfolio report
      </button>

      <header className="flex items-start justify-between border-b-4 border-brand pb-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Project Status Report</div>
          <h1 className="mt-1 text-3xl font-black leading-tight">{p.name}</h1>
          <p className="mt-1 text-lg font-semibold">{brief.headline}</p>
        </div>
        <div className="flex flex-col items-end gap-1 text-right text-sm text-muted">
          <BrandMark />
          <div className="font-semibold text-ink">As of {report.asOf}</div>
          <div>Owner: {p.owner ?? "Not recorded"}</div>
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="flex items-center gap-2">Reported <RagChip status={p.reportedStatus} /></span>
        <span className="flex items-center gap-2">Data supports <RagChip status={p.suggestedStatus} /></span>
        <span className="text-muted">
          Rated {p.suggestedStatus} on the data. {brief.context.sameStatus} of {brief.context.total} projects share that rating.
        </span>
      </div>

      <p className="mt-4 text-[15px] leading-relaxed">{brief.summary}</p>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Complete" value={p.percentComplete !== undefined ? `${p.percentComplete}%` : "n/a"} sub={`${p.milestones.done}/${p.milestones.total} milestones`} />
        <Kpi label="Go-live" value={p.goLiveDate ?? "Missing"} sub={p.daysToGoLive === undefined ? undefined : p.daysToGoLive >= 0 ? `in ${p.daysToGoLive} days` : `${-p.daysToGoLive} days past`} />
        <Kpi label="Open risks" value={`${p.risks.open}`} sub={`${p.risks.high} high, ${p.risks.unmitigatedHigh} unmitigated`} />
        <Kpi label="Forecast vs approved" value={b?.variancePct !== undefined ? `${b.variancePct >= 0 ? "+" : ""}${b.variancePct}%` : "n/a"} sub={b?.approved !== undefined ? `$${fmt(b.forecast ?? b.approved)} of $${fmt(b.approved)}` : "No budget data"} />
      </div>

      <Section title="Recommended actions">
        <ol className="space-y-2.5 text-sm">
          {brief.actions.map((a, i) => (
            <li key={i} className="avoid-break flex gap-3">
              <span className="mt-0.5 h-5 w-1.5 shrink-0 rounded" style={{ background: PRIORITY[a.priority] }} title={`${a.priority} priority`} />
              <div>
                <div className="font-semibold">{a.action}</div>
                <div className="text-muted">{a.rationale}</div>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Milestones">
        {p.milestoneList.length === 0 ? (
          <p className="text-sm text-muted">No milestones were provided for this project.</p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-muted">
                {["Milestone", "Due", "Completed", "State"].map((h) => <th key={h} className="border-b border-line py-1.5 pr-2 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {p.milestoneList.map((m, i) => (
                <tr key={i} className="avoid-break border-b border-line">
                  <td className="py-2 pr-2 font-semibold">{m.name}</td>
                  <td className="whitespace-nowrap py-2 pr-2">{m.dueDate ?? <span className="text-muted">Missing</span>}</td>
                  <td className="whitespace-nowrap py-2 pr-2">{m.completedDate ?? <span className="text-muted">-</span>}</td>
                  <td className="py-2 pr-2 font-semibold" style={{ color: STATE_COLOR[m.state] }}>{STATE_LABEL[m.state]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Risks">
        {p.riskList.length === 0 ? (
          <p className="text-sm text-muted">No risks are logged for this project. That may mean none exist or that the log is incomplete.</p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-muted">
                {["Risk", "Severity", "Owner", "Mitigation", "State"].map((h) => <th key={h} className="border-b border-line py-1.5 pr-2 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {p.riskList.map((r, i) => (
                <tr key={i} className="avoid-break border-b border-line align-top">
                  <td className="py-2 pr-2 font-semibold">{r.title}</td>
                  <td className="py-2 pr-2 font-semibold" style={{ color: r.severity ? SEV[r.severity] : "var(--muted)" }}>{r.severity ?? "Unrated"}</td>
                  <td className="py-2 pr-2">{r.owner ?? <span className="text-muted">None</span>}</td>
                  <td className="py-2 pr-2">{r.mitigation ?? <span className="font-semibold" style={{ color: r.severity === "High" && r.open ? "var(--red)" : "var(--muted)" }}>None recorded</span>}</td>
                  <td className="py-2 pr-2">{r.open ? "Open" : "Closed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Budget">
        {!b || b.approved === undefined ? (
          <p className="text-sm text-muted">No approved budget was provided for this project.</p>
        ) : (
          <div className="avoid-break text-sm">
            <div className="relative h-4 overflow-hidden rounded-full bg-canvas">
              {spentPct !== undefined && <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(spentPct / barMax) * 100}%`, background: "var(--brand)" }} />}
            </div>
            <div className="relative mt-1 h-2">
              <div className="absolute top-0 h-2 w-px bg-ink" style={{ left: `${(100 / barMax) * 100}%` }} title="Approved" />
              {forecastPct !== undefined && <div className="absolute top-0 h-2 w-px" style={{ left: `${(forecastPct / barMax) * 100}%`, background: "var(--amber)" }} title="Forecast" />}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">
              <span>Approved <b className="text-ink">${fmt(b.approved)}</b> (black tick)</span>
              <span>Spent to date <b className="text-ink">{b.actual !== undefined ? `$${fmt(b.actual)} (${spentPct}%)` : "not provided"}</b></span>
              <span>Forecast <b className="text-ink">{b.forecast !== undefined ? `$${fmt(b.forecast)} (${forecastPct}%)` : "not provided"}</b> (amber tick)</span>
            </div>
            {p.percentComplete !== undefined && spentPct !== undefined && spentPct - p.percentComplete > 15 && (
              <p className="mt-2">
                <b>{spentPct}% of budget is spent for {p.percentComplete}% complete.</b> Spend is running ahead of progress.
              </p>
            )}
          </div>
        )}
      </Section>

      {brief.findings.length > 0 && (
        <Section title="Conflicts and inconsistencies">
          <ul className="space-y-1.5 text-sm">
            {brief.findings.map((f) => (
              <li key={f.id} className="avoid-break">
                {f.message} <span className="text-[11px] text-muted">[{Array.from(new Set(f.sources)).join(", ")}]</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {brief.gaps.length > 0 && (
        <Section title="Data gaps for this project">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {brief.gaps.map((g, i) => <li key={i}>{g.message}</li>)}
          </ul>
        </Section>
      )}

      <footer className="mt-8 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
        Sources: {p.sources.join(", ")}
        {p.milestoneList.length || p.riskList.length ? `, ${Array.from(new Set([...p.milestoneList.map((m) => m.source), ...p.riskList.map((r) => r.source)])).join(", ")}` : ""}. This project report is generated by fixed rules from the same analysis as the portfolio report. Data completeness {p.completeness}%.
      </footer>
    </article>
  );
}
