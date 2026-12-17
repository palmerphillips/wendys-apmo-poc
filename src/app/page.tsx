"use client";

import { useState } from "react";
import { BrandMark } from "@/components/Brand";
import { GapsView, MappingView } from "@/components/GapsView";
import { ProjectDocument } from "@/components/ProjectDocument";
import { StatusDocument } from "@/components/StatusDocument";
import type { Narrative } from "@/lib/ai/types";
import type { Report } from "@/lib/analyze";
import type { DatasetReport } from "@/lib/ingest";
import { analyzeLocally } from "@/lib/runLocal";

/** Static (GitHub Pages) build: no server, analysis runs in the browser. */
const STATIC = process.env.NEXT_PUBLIC_STATIC === "1";

interface Result {
  report: Report;
  narrative: Narrative;
  provider: string;
  warning?: string;
  mappings: DatasetReport[];
}

type Tab = "report" | "project" | "gaps" | "mapping";

export default function Home() {
  const [result, setResult] = useState<Result | null>(null);
  const [tab, setTab] = useState<Tab>("report");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [project, setProject] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ name: string; content: string }[]>([]);

  async function run(body: object) {
    setBusy(true);
    setError(null);
    try {
      let json: Result;
      if (STATIC) {
        json = await analyzeLocally(body);
      } else {
        const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        json = await res.json();
        if (!res.ok) throw new Error((json as unknown as { error?: string }).error ?? "Request failed");
      }
      setResult(json);
      setProject(null);
      setTab("report");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setPicked(await Promise.all(files.map(async (f) => ({ name: f.name, content: await f.text() }))));
  }

  return (
    <div className="min-h-screen">
      <div className="no-print">
        <div className="bg-brand text-white">
          <div className="mx-auto flex max-w-[1000px] items-center justify-between px-6 py-4">
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-white px-2 py-1 shadow-sm">
                <BrandMark className="h-12 w-auto" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.25em] opacity-90">APMO</div>
                <div className="text-xl font-black">Portfolio Status Studio</div>
              </div>
            </div>
            <div className="rounded bg-white/15 px-2.5 py-1 text-xs font-semibold">Proof of concept</div>
          </div>
        </div>

        <div className="mx-auto max-w-[1000px] px-6 py-5">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-4">
            <button disabled={busy} onClick={() => run({ connector: "sample" })} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
              Load sample portfolio
            </button>
            <span className="text-sm text-muted">or</span>
            <input type="file" multiple accept=".csv,.json" onChange={onPick} className="max-w-[260px] text-sm" aria-label="Upload CSV or JSON files" />
            <button disabled={busy || picked.length === 0} onClick={() => run({ files: picked })} className="rounded-lg border border-ink px-4 py-2 text-sm font-bold hover:bg-canvas disabled:opacity-40">
              Analyze {picked.length > 0 ? `${picked.length} file${picked.length > 1 ? "s" : ""}` : "uploads"}
            </button>
            {busy && <span className="text-sm text-muted">Analyzing…</span>}
            {result && (
              <button onClick={() => window.print()} className="ml-auto rounded-lg border border-ink px-4 py-2 text-sm font-bold hover:bg-canvas">
                Print / Save PDF
              </button>
            )}
          </div>

          {error && <div role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
          {result?.warning && <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{result.warning}</div>}

          {result ? (
            <div className="mt-4 flex gap-1 border-b border-line" role="tablist">
              {([["report", "Portfolio report"], ["project", "Project report"], ["gaps", `Gaps & conflicts (${result.report.gaps.length + result.report.findings.length})`], ["mapping", "Source mapping"]] as [Tab, string][]).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px border-b-2 px-4 py-2 text-sm font-bold ${tab === id ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-10 text-center text-sm text-muted">
              Load the sample portfolio or upload CSV/JSON exports (tracker, milestones, risks, budget) to generate a status report.
              {STATIC && <><br />This demo runs entirely in your browser. Uploaded files are not sent anywhere.</>}
            </p>
          )}
        </div>
      </div>

      {result && (
        <div className="px-4 pb-12 print:p-0">
          {tab === "report" && (
            <StatusDocument report={result.report} narrative={result.narrative} provider={result.provider} onOpenProject={(n) => { setProject(n); setTab("project"); }} />
          )}
          {tab === "project" && (
            <>
              <div className="no-print mx-auto mb-4 flex max-w-[900px] items-center gap-3 text-sm">
                <label htmlFor="project-select" className="font-semibold">Project</label>
                <select id="project-select" value={project ?? result.report.projects[0]?.name} onChange={(e) => setProject(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2">
                  {result.report.projects.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
                </select>
              </div>
              <ProjectDocument report={result.report} name={project ?? result.report.projects[0]?.name} onBack={() => setTab("report")} />
            </>
          )}
          <div className="no-print">
            {tab === "gaps" && <GapsView report={result.report} />}
            {tab === "mapping" && <MappingView mappings={result.mappings} />}
          </div>
        </div>
      )}
    </div>
  );
}
