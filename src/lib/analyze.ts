import { resolveProject, type Dataset } from "./ingest";
import { ENTITY_NAMES, SCHEMA, type EntityName, type Rag } from "./schema";

export type Severity = "high" | "medium" | "low";

export interface Gap {
  scope: "portfolio" | "project";
  project?: string;
  area: string;
  severity: Severity;
  message: string;
}

export interface Finding {
  id: string;
  project: string;
  kind: "status-mismatch" | "budget" | "schedule" | "risk" | "stale" | "conflict";
  severity: Severity;
  message: string;
  sources: string[];
}

export interface ProjectView {
  name: string;
  owner?: string;
  reportedStatus?: Rag;
  suggestedStatus: Rag;
  suggestedReasons: string[];
  percentComplete?: number;
  goLiveDate?: string;
  daysToGoLive?: number;
  lastUpdated?: string;
  milestones: { total: number; done: number; overdue: number; nextDue?: { name: string; date: string } };
  risks: { open: number; high: number; unmitigatedHigh: number };
  budget?: { approved?: number; actual?: number; forecast?: number; variancePct?: number };
  milestoneList: { name: string; dueDate?: string; completedDate?: string; state: "done" | "overdue" | "upcoming" | "undated"; source: string }[];
  riskList: { title: string; severity?: "High" | "Medium" | "Low"; owner?: string; mitigation?: string; open: boolean; source: string }[];
  /** Share of expected data points that are present, 0..100. */
  completeness: number;
  sources: string[];
}

export interface Report {
  asOf: string;
  portfolio: {
    projects: number;
    reported: Record<Rag | "Unknown", number>;
    suggested: Record<Rag, number>;
    approved: number;
    /** Approved budget only for projects that also have a forecast, so forecast vs approved compares like with like. */
    approvedWithForecast: number;
    forecast: number;
    actual: number;
    openHighRisks: number;
    overdueMilestones: number;
    avgCompleteness: number;
  };
  projects: ProjectView[];
  gaps: Gap[];
  findings: Finding[];
  sourceFiles: { file: string; entity: EntityName | null; rows: number; confidence: number; note?: string }[];
}

const DAY = 86_400_000;
const days = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / DAY);
const sev: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

export function analyze(data: Dataset, asOf: string): Report {
  const gaps: Gap[] = [];
  const findings: Finding[] = [];
  let fid = 0;
  const addFinding = (f: Omit<Finding, "id">) => findings.push({ id: `F${++fid}`, ...f });

  // Portfolio-level coverage: which entities arrived at all?
  const present = new Set(data.datasets.filter((d) => d.entity).map((d) => d.entity as EntityName));
  for (const e of ENTITY_NAMES) {
    if (!present.has(e)) {
      gaps.push({
        scope: "portfolio",
        area: SCHEMA[e].label,
        severity: e === "projects" ? "high" : "medium",
        message: `No source provided ${SCHEMA[e].label.toLowerCase()} data. Sections that depend on it cannot be reported.`,
      });
    }
  }
  for (const d of data.datasets) {
    if (!d.entity) {
      gaps.push({ scope: "portfolio", area: d.file, severity: "medium", message: `${d.file} was not recognized. ${d.note ?? ""}`.trim() });
    } else if (d.confidence < 0.6 || d.note) {
      gaps.push({ scope: "portfolio", area: d.file, severity: "low", message: `${d.file} mapped to ${SCHEMA[d.entity].label} with low confidence. Confirm the field mapping.` });
    }
  }

  // Orphan child rows.
  const orphanRefs = new Map<string, number>();
  for (const row of [...data.milestones, ...data.risks, ...data.budget]) {
    if (!resolveProject(data.projects, row.projectRef)) orphanRefs.set(row.projectRef, (orphanRefs.get(row.projectRef) ?? 0) + 1);
  }
  for (const [ref, n] of orphanRefs) {
    gaps.push({ scope: "portfolio", area: "Project matching", severity: "medium", message: `"${ref}" appears in ${n} row(s) but is not in the project register. Add it or fix the name.` });
  }

  const views: ProjectView[] = data.projects.map((p) => {
    const ms = data.milestones.filter((m) => resolveProject(data.projects, m.projectRef) === p);
    const rs = data.risks.filter((r) => resolveProject(data.projects, r.projectRef) === p);
    const bs = data.budget.filter((b) => resolveProject(data.projects, b.projectRef) === p);

    const overdue = ms.filter((m) => m.dueDate && !m.completedDate && m.dueDate < asOf);
    const upcoming = ms
      .filter((m) => m.dueDate && !m.completedDate && m.dueDate >= asOf)
      .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))[0];
    const openRisks = rs.filter((r) => r.open);
    const highRisks = openRisks.filter((r) => r.severity === "High");
    const unmitigated = highRisks.filter((r) => !r.mitigation);

    const approved = bs.reduce<number | undefined>((a, b) => (b.approved === undefined ? a : (a ?? 0) + b.approved), undefined);
    const actual = bs.reduce<number | undefined>((a, b) => (b.actual === undefined ? a : (a ?? 0) + b.actual), undefined);
    const forecast = bs.reduce<number | undefined>((a, b) => (b.forecast === undefined ? a : (a ?? 0) + b.forecast), undefined);
    const variancePct = approved && forecast !== undefined ? Math.round(((forecast - approved) / approved) * 100) : undefined;

    const daysToGoLive = p.goLiveDate ? days(p.goLiveDate, asOf) : undefined;

    // Suggested status from evidence, independent of what was self-reported.
    const reasons: string[] = [];
    let score = 0;
    if (overdue.length >= 2) { score = Math.max(score, 2); reasons.push(`${overdue.length} milestones overdue`); }
    else if (overdue.length === 1) { score = Math.max(score, 1); reasons.push("1 milestone overdue"); }
    if (daysToGoLive !== undefined && daysToGoLive < 0 && (p.percentComplete ?? 0) < 100) { score = 2; reasons.push("go-live date has passed"); }
    if (variancePct !== undefined && variancePct > 20) { score = 2; reasons.push(`forecast ${variancePct}% over budget`); }
    else if (variancePct !== undefined && variancePct > 5) { score = Math.max(score, 1); reasons.push(`forecast ${variancePct}% over budget`); }
    if (unmitigated.length) { score = Math.max(score, 1); reasons.push(`${unmitigated.length} high risk(s) with no mitigation`); }
    const suggested: Rag = score >= 2 ? "Red" : score === 1 ? "Amber" : "Green";

    // Findings.
    const src = p.sources;
    if (p.status === "Green" && suggested !== "Green") {
      addFinding({ project: p.name, kind: "status-mismatch", severity: suggested === "Red" ? "high" : "medium", message: `Reported Green, but the data points to ${suggested}: ${reasons.join("; ")}.`, sources: src });
    } else if (p.status === "Amber" && suggested === "Red") {
      addFinding({ project: p.name, kind: "status-mismatch", severity: "medium", message: `Reported Amber, but the data points to Red: ${reasons.join("; ")}.`, sources: src });
    }
    if (variancePct !== undefined && variancePct > 5) {
      addFinding({ project: p.name, kind: "budget", severity: variancePct > 20 ? "high" : "medium", message: `Forecast of $${fmt(forecast!)} exceeds approved $${fmt(approved!)} by ${variancePct}%.`, sources: bs.map((b) => b.source) });
    }
    if (p.goLiveDate) {
      const goLiveMs = ms.find((m) => /go[\s-]?live|launch/i.test(m.name) && m.dueDate);
      if (goLiveMs && Math.abs(days(goLiveMs.dueDate!, p.goLiveDate)) > 7) {
        addFinding({ project: p.name, kind: "conflict", severity: "medium", message: `Go-live is ${p.goLiveDate} in the register but ${goLiveMs.dueDate} in the milestone plan.`, sources: [...src, goLiveMs.source] });
      }
    }
    if (p.lastUpdated && days(asOf, p.lastUpdated) > 14) {
      addFinding({ project: p.name, kind: "stale", severity: days(asOf, p.lastUpdated) > 30 ? "medium" : "low", message: `Last updated ${days(asOf, p.lastUpdated)} days ago (${p.lastUpdated}).`, sources: src });
    }
    for (const r of unmitigated) {
      addFinding({ project: p.name, kind: "risk", severity: "high", message: `High risk "${r.title}" has no mitigation recorded.`, sources: [r.source] });
    }

    // Project-level gaps and completeness.
    const checks: [boolean, string, Severity][] = [
      [!!p.owner, "Owner", "medium"],
      [!!p.status, "Status (RAG)", "medium"],
      [!!p.goLiveDate, "Go-live date", "medium"],
      [p.percentComplete !== undefined, "% complete", "low"],
      [!!p.lastUpdated, "Last-updated date", "low"],
      [ms.length > 0, "Milestones", "medium"],
      [rs.length > 0, "Risk log entries", "low"],
      [approved !== undefined, "Approved budget", "medium"],
      [forecast !== undefined, "Budget forecast", "low"],
    ];
    // Don't flag gaps for an entity that was never supplied; that is reported once at portfolio level.
    const entityOf: Record<string, EntityName> = { Milestones: "milestones", "Risk log entries": "risks", "Approved budget": "budget", "Budget forecast": "budget" };
    let have = 0;
    for (const [ok, label, severity] of checks) {
      if (ok) have++;
      else if (!entityOf[label] || present.has(entityOf[label])) gaps.push({ scope: "project", project: p.name, area: label, severity, message: `No ${label.toLowerCase()} on record for ${p.name}.` });
    }

    return {
      name: p.name,
      owner: p.owner,
      reportedStatus: p.status,
      suggestedStatus: suggested,
      suggestedReasons: reasons,
      percentComplete: p.percentComplete,
      goLiveDate: p.goLiveDate,
      daysToGoLive,
      lastUpdated: p.lastUpdated,
      milestones: { total: ms.length, done: ms.filter((m) => m.completedDate).length, overdue: overdue.length, nextDue: upcoming ? { name: upcoming.name, date: upcoming.dueDate! } : undefined },
      risks: { open: openRisks.length, high: highRisks.length, unmitigatedHigh: unmitigated.length },
      milestoneList: ms
        .map((m) => ({
          name: m.name,
          dueDate: m.dueDate,
          completedDate: m.completedDate,
          source: m.source,
          state: (m.completedDate ? "done" : !m.dueDate ? "undated" : m.dueDate < asOf ? "overdue" : "upcoming") as "done" | "overdue" | "upcoming" | "undated",
        }))
        .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")),
      riskList: rs.map((r) => ({ title: r.title, severity: r.severity, owner: r.owner, mitigation: r.mitigation, open: r.open, source: r.source })),
      budget: bs.length ? { approved, actual, forecast, variancePct } : undefined,
      completeness: Math.round((have / checks.length) * 100),
      sources: src,
    };
  });

  // Conflicting values across sources for the same project.
  for (const c of data.conflicts) {
    addFinding({
      project: c.projectName,
      kind: "conflict",
      severity: c.field === "status" ? "high" : "medium",
      message: `Sources disagree on ${c.field}: ${c.values.map((v) => `${v.value} (${v.source})`).join(" vs ")}.`,
      sources: c.values.map((v) => v.source),
    });
  }

  findings.sort((a, b) => sev[a.severity] - sev[b.severity]);
  gaps.sort((a, b) => sev[a.severity] - sev[b.severity]);

  const sum = (f: (v: ProjectView) => number) => views.reduce((a, v) => a + f(v), 0);
  const count = (s: Rag | "Unknown") => views.filter((v) => (v.reportedStatus ?? "Unknown") === s).length;
  return {
    asOf,
    portfolio: {
      projects: views.length,
      reported: { Green: count("Green"), Amber: count("Amber"), Red: count("Red"), Unknown: count("Unknown") },
      suggested: {
        Green: views.filter((v) => v.suggestedStatus === "Green").length,
        Amber: views.filter((v) => v.suggestedStatus === "Amber").length,
        Red: views.filter((v) => v.suggestedStatus === "Red").length,
      },
      approved: sum((v) => v.budget?.approved ?? 0),
      approvedWithForecast: sum((v) => (v.budget?.forecast !== undefined ? (v.budget.approved ?? 0) : 0)),
      forecast: sum((v) => v.budget?.forecast ?? 0),
      actual: sum((v) => v.budget?.actual ?? 0),
      openHighRisks: sum((v) => v.risks.high),
      overdueMilestones: sum((v) => v.milestones.overdue),
      avgCompleteness: views.length ? Math.round(sum((v) => v.completeness) / views.length) : 0,
    },
    projects: views,
    gaps,
    findings,
    sourceFiles: data.datasets.map((d) => ({ file: d.file, entity: d.entity, rows: d.rowCount, confidence: d.confidence, note: d.note })),
  };
}

export function fmt(n: number): string {
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (Math.abs(n) >= 1e3) return `${Math.round(n / 1e3)}K`;
  return String(Math.round(n));
}
