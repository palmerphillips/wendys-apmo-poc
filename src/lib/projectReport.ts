import { fmt, type Finding, type Gap, type ProjectView, type Report } from "./analyze";

export interface ProjectAction {
  action: string;
  rationale: string;
  priority: "high" | "medium" | "low";
}

export interface ProjectBrief {
  project: ProjectView;
  headline: string;
  summary: string;
  actions: ProjectAction[];
  findings: Finding[];
  gaps: Gap[];
  context: { total: number; rank: number; sameStatus: number; portfolioSuggested: Report["portfolio"]["suggested"] };
}

const WEIGHT = { Red: 2, Amber: 1, Green: 0 } as const;

/** Project-level view derived from the portfolio report. Rule-based, with every action tied to evidence. */
export function buildProjectBrief(report: Report, name: string): ProjectBrief | undefined {
  const p = report.projects.find((x) => x.name === name);
  if (!p) return undefined;

  const findings = report.findings.filter((f) => f.project === name);
  const gaps = report.gaps.filter((g) => g.project === name);
  const actions: ProjectAction[] = [];

  const overdue = p.milestoneList.filter((m) => m.state === "overdue");
  const goLivePassed = p.daysToGoLive !== undefined && p.daysToGoLive < 0 && (p.percentComplete ?? 0) < 100;
  if (goLivePassed) {
    actions.push({ priority: "high", action: "Re-baseline the go-live date or decide to stop.", rationale: `Go-live was ${p.goLiveDate} (${-p.daysToGoLive!} days ago) and the project is ${p.percentComplete ?? "?"}% complete.` });
  }
  if (overdue.length) {
    actions.push({
      priority: overdue.length >= 2 ? "high" : "medium",
      action: `Get a recovery date from ${p.owner ?? "the project owner"} for ${overdue.length === 1 ? "the overdue milestone" : "each overdue milestone"}.`,
      rationale: overdue.map((m) => `${m.name} (due ${m.dueDate})`).join("; ") + ".",
    });
  }
  for (const r of p.riskList.filter((r) => r.open && r.severity === "High" && !r.mitigation)) {
    actions.push({ priority: "high", action: `Assign a mitigation for the high risk "${r.title}".`, rationale: `No mitigation is recorded${r.owner ? `; risk owner is ${r.owner}` : ""}.` });
  }
  if (p.budget?.variancePct !== undefined && p.budget.variancePct > 5) {
    actions.push({
      priority: p.budget.variancePct > 20 ? "high" : "medium",
      action: p.budget.variancePct > 20 ? "Take the forecast overrun to the sponsor for a funding or scope decision." : "Ask for a variance explanation and a recovery plan.",
      rationale: `Forecast $${fmt(p.budget.forecast!)} vs approved $${fmt(p.budget.approved!)} (+${p.budget.variancePct}%).`,
    });
  }
  const conflicts = findings.filter((f) => f.kind === "conflict");
  if (conflicts.length) {
    actions.push({ priority: "medium", action: "Reconcile the conflicting sources before the next report.", rationale: conflicts.map((f) => f.message).join(" ") });
  }
  const stale = findings.find((f) => f.kind === "stale");
  if (stale) actions.push({ priority: "low", action: `Ask ${p.owner ?? "the project owner"} for a current update.`, rationale: stale.message });
  if (actions.length === 0) actions.push({ priority: "low", action: "No intervention needed. Continue normal reporting.", rationale: "Nothing in the supplied data contradicts the reported status." });

  const order = { high: 0, medium: 1, low: 2 };
  actions.sort((a, b) => order[a.priority] - order[b.priority]);

  const bits: string[] = [];
  if (p.percentComplete !== undefined) bits.push(`${p.percentComplete}% complete`);
  if (p.goLiveDate) bits.push(p.daysToGoLive! >= 0 ? `go-live ${p.goLiveDate} (${p.daysToGoLive} days)` : `go-live ${p.goLiveDate} (${-p.daysToGoLive!} days past)`);
  bits.push(`${p.milestones.done} of ${p.milestones.total} milestones done`);
  const mismatch = p.reportedStatus && p.reportedStatus !== p.suggestedStatus;
  const summary =
    `${name} is ${p.reportedStatus ? `reported ${p.reportedStatus}` : "reported with no status"}` +
    `${mismatch ? `, but the data supports ${p.suggestedStatus}` : p.reportedStatus ? ", which the data supports" : `; the data supports ${p.suggestedStatus}`}. ` +
    `${bits.join(", ")}. ` +
    (p.suggestedReasons.length ? `Drivers: ${p.suggestedReasons.join("; ")}.` : "No schedule, risk, or budget issues were found.") +
    ` Data completeness for this project is ${p.completeness}%.`;

  const rank = [...report.projects].sort((a, b) => WEIGHT[b.suggestedStatus] - WEIGHT[a.suggestedStatus]).findIndex((x) => x.name === name) + 1;
  return {
    project: p,
    headline: mismatch ? `Reported ${p.reportedStatus}, data says ${p.suggestedStatus}` : `${p.suggestedStatus}: ${p.suggestedReasons[0] ?? "on track"}`,
    summary,
    actions,
    findings,
    gaps,
    context: { total: report.projects.length, rank, sameStatus: report.projects.filter((x) => x.suggestedStatus === p.suggestedStatus).length, portfolioSuggested: report.portfolio.suggested },
  };
}
