import type { DatasetReport } from "@/lib/ingest";
import type { Report, Severity } from "@/lib/analyze";

const SEV: Record<Severity, string> = { high: "var(--red)", medium: "var(--amber)", low: "var(--muted)" };

function SevDot({ s }: { s: Severity }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SEV[s] }} title={s} />;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wider">{title}</h2>
      {children}
    </section>
  );
}

export function GapsView({ report }: { report: Report }) {
  return (
    <div className="mx-auto grid max-w-[900px] gap-5">
      <Card title="Data completeness by project">
        <div className="space-y-2">
          {report.projects.map((p) => (
            <div key={p.name} className="flex items-center gap-3 text-sm">
              <div className="w-60 shrink-0 truncate font-medium">{p.name}</div>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-canvas">
                <div className="h-full rounded-full" style={{ width: `${p.completeness}%`, background: p.completeness >= 80 ? "var(--green)" : p.completeness >= 60 ? "var(--amber)" : "var(--red)" }} />
              </div>
              <div className="w-10 text-right text-xs text-muted">{p.completeness}%</div>
            </div>
          ))}
        </div>
      </Card>

      <Card title={`Gaps (${report.gaps.length})`}>
        {report.gaps.length === 0 ? (
          <p className="text-sm text-muted">No gaps against the expected schema.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {report.gaps.map((g, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-1.5"><SevDot s={g.severity} /></span>
                <span>{g.message}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Conflicts and inconsistencies (${report.findings.length})`}>
        {report.findings.length === 0 ? (
          <p className="text-sm text-muted">No conflicts detected.</p>
        ) : (
          <ul className="space-y-2.5 text-sm">
            {report.findings.map((f) => (
              <li key={f.id} className="flex items-start gap-2.5">
                <span className="mt-1.5"><SevDot s={f.severity} /></span>
                <span>
                  <span className="font-bold">{f.project}.</span> {f.message}
                  <span className="ml-1 text-[11px] text-muted">[{Array.from(new Set(f.sources)).join(", ")}]</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function MappingView({ mappings }: { mappings: DatasetReport[] }) {
  return (
    <div className="mx-auto grid max-w-[900px] gap-5">
      <p className="text-sm text-muted">
        Each source was matched to the APMO schema by column names. Review low-confidence matches before relying on the report.
      </p>
      {mappings.map((m) => (
        <Card key={m.file} title={m.file}>
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span>Recognized as <b>{m.entity ?? "unknown"}</b></span>
            <span className="text-muted">{m.rowCount} rows</span>
            <span className="text-muted">Confidence {Math.round(m.confidence * 100)}%</span>
          </div>
          {m.note && <p className="mb-2 text-sm" style={{ color: "var(--amber)" }}>{m.note}</p>}
          <table className="w-full text-left text-xs">
            <tbody>
              {m.mappings.map((x) => (
                <tr key={x.header} className="border-b border-line">
                  <td className="py-1 pr-3 font-mono">{x.header}</td>
                  <td className="py-1 pr-3 text-muted">maps to</td>
                  <td className="py-1 pr-3 font-semibold">{x.field}</td>
                  <td className="py-1 text-right text-muted">{Math.round(x.confidence * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          {m.unmappedHeaders.length > 0 && <p className="mt-2 text-xs text-muted">Ignored columns: {m.unmappedHeaders.join(", ")}</p>}
        </Card>
      ))}
    </div>
  );
}
