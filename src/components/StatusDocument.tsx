import { fmt, type Report } from "@/lib/analyze";
import type { Narrative } from "@/lib/ai/types";
import type { Rag } from "@/lib/schema";
import { BrandMark } from "./Brand";

const RAG_COLOR: Record<Rag, string> = { Green: "var(--green)", Amber: "var(--amber)", Red: "var(--red)" };

export function RagChip({ status }: { status?: Rag }) {
  if (!status) return <span className="rounded-full border border-line px-2 py-0.5 text-xs text-muted">None</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold text-white" style={{ background: RAG_COLOR[status] }}>
      {status}
    </span>
  );
}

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

const PRIORITY: Record<string, string> = { high: "var(--red)", medium: "var(--amber)", low: "var(--muted)" };

export function StatusDocument({ report, narrative, provider, onOpenProject }: { report: Report; narrative: Narrative; provider: string; onOpenProject?: (name: string) => void }) {
  const p = report.portfolio;
  const variance = p.approvedWithForecast ? Math.round(((p.forecast - p.approvedWithForecast) / p.approvedWithForecast) * 100) : undefined;

  return (
    <article className="doc mx-auto max-w-[900px] rounded-xl border border-line bg-white p-8 shadow-sm">
      <header className="flex items-start justify-between border-b-4 border-brand pb-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Advanced Program Management Office</div>
          <h1 className="mt-1 text-3xl font-black leading-tight">Portfolio Status Report</h1>
          <p className="mt-1 text-lg font-semibold">{narrative.headline}</p>
        </div>
        <div className="flex flex-col items-end gap-1 text-right text-sm text-muted">
          <BrandMark />
          <div className="font-semibold text-ink">As of {report.asOf}</div>
          <div>{p.projects} projects</div>
        </div>
      </header>

      <p className="mt-5 text-[15px] leading-relaxed">{narrative.executiveSummary}</p>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Reported R / A / G" value={`${p.reported.Red} / ${p.reported.Amber} / ${p.reported.Green}`} sub={p.reported.Unknown ? `${p.reported.Unknown} with no status` : "Owner-reported"} />
        <Kpi label="Data-supported R / A / G" value={`${p.suggested.Red} / ${p.suggested.Amber} / ${p.suggested.Green}`} sub="From milestones, risks, budget" />
        <Kpi label="Forecast vs approved" value={variance === undefined ? "n/a" : `${variance >= 0 ? "+" : ""}${variance}%`} sub={p.approvedWithForecast ? `$${fmt(p.forecast)} of $${fmt(p.approvedWithForecast)}` : "No forecast data"} />
        <Kpi label="Overdue / high risks" value={`${p.overdueMilestones} / ${p.openHighRisks}`} sub="Milestones / open risks" />
      </div>

      <Section title="Project health">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="text-[11px] uppercase tracking-wide text-muted">
              {["Project", "Owner", "Reported", "Data says", "Done", "Go-live", "Milestones", "Budget"].map((h) => (
                <th key={h} className="border-b border-line py-1.5 pr-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.projects.map((x) => (
              <tr key={x.name} className="avoid-break border-b border-line align-top">
                <td className="py-2 pr-2 font-semibold">
                  {onOpenProject ? <button onClick={() => onOpenProject(x.name)} className="text-left underline decoration-line underline-offset-2 hover:text-brand hover:decoration-brand" title="Open project report">{x.name}</button> : x.name}
                </td>
                <td className="py-2 pr-2">{x.owner ?? <span className="text-muted">Missing</span>}</td>
                <td className="py-2 pr-2"><RagChip status={x.reportedStatus} /></td>
                <td className="py-2 pr-2">
                  <RagChip status={x.suggestedStatus} />
                  {x.suggestedReasons.length > 0 && <div className="mt-1 max-w-[150px] text-[11px] leading-snug text-muted">{x.suggestedReasons.join("; ")}</div>}
                </td>
                <td className="py-2 pr-2">{x.percentComplete !== undefined ? `${x.percentComplete}%` : <span className="text-muted">n/a</span>}</td>
                <td className="whitespace-nowrap py-2 pr-2">
                  {x.goLiveDate ?? <span className="text-muted">Missing</span>}
                  {x.daysToGoLive !== undefined && <div className="text-[11px] text-muted">{x.daysToGoLive >= 0 ? `in ${x.daysToGoLive}d` : `${-x.daysToGoLive}d past`}</div>}
                </td>
                <td className="py-2 pr-2">
                  {x.milestones.total ? `${x.milestones.done}/${x.milestones.total}` : <span className="text-muted">None</span>}
                  {x.milestones.overdue > 0 && <div className="text-[11px] font-semibold" style={{ color: "var(--red)" }}>{x.milestones.overdue} overdue</div>}
                </td>
                <td className="py-2 pr-2">
                  {x.budget?.variancePct !== undefined ? (
                    <span className="font-semibold" style={{ color: x.budget.variancePct > 5 ? "var(--red)" : "inherit" }}>
                      {x.budget.variancePct >= 0 ? "+" : ""}{x.budget.variancePct}%
                    </span>
                  ) : (
                    <span className="text-muted">{x.budget ? "No forecast" : "None"}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {narrative.highlights.length > 0 && (
        <Section title="Highlights">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {narrative.highlights.map((h, i) => <li key={i}>{h.text}</li>)}
          </ul>
        </Section>
      )}

      {narrative.concerns.length > 0 && (
        <Section title="Concerns">
          <ul className="space-y-2 text-sm">
            {narrative.concerns.map((c, i) => (
              <li key={i} className="avoid-break">
                {c.project && <span className="font-bold">{c.project}: </span>}
                {c.text}
                {c.sources.length > 0 && <span className="ml-1 text-[11px] text-muted">[{c.sources.join(", ")}]</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Recommended next steps">
        <ol className="space-y-2.5 text-sm">
          {narrative.recommendations.map((r, i) => (
            <li key={i} className="avoid-break flex gap-3">
              <span className="mt-0.5 h-5 w-1.5 shrink-0 rounded" style={{ background: PRIORITY[r.priority] }} title={`${r.priority} priority`} />
              <div>
                <div className="font-semibold">{r.action}</div>
                <div className="text-muted">{r.rationale}</div>
              </div>
            </li>
          ))}
          {narrative.recommendations.length === 0 && <li className="text-muted">No actions identified from the data provided.</li>}
        </ol>
      </Section>

      <Section title="Data needed to complete the picture">
        <ul className="space-y-1.5 text-sm">
          {narrative.dataRequests.map((d, i) => (
            <li key={i}><span className="font-semibold">{d.ask}.</span> <span className="text-muted">{d.why}</span></li>
          ))}
        </ul>
      </Section>

      <footer className="mt-8 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
        <p>{narrative.confidenceNote}</p>
        <p className="mt-1">
          Sources: {report.sourceFiles.map((s) => s.file).join(", ")}. Narrative by {provider}. Data completeness {p.avgCompleteness}%.
        </p>
      </footer>
    </article>
  );
}
