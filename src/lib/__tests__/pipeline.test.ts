import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { buildDataset } from "../ingest";
import { parseDate, parseMoney, parseRag } from "../normalize";
import { sampleFiles } from "../sample";

const ASOF = "2026-03-02";

describe("normalizers", () => {
  it("parses dates in common formats", () => {
    expect(parseDate("3/5/2026")).toBe("2026-03-05");
    expect(parseDate("5-Mar-26")).toBe("2026-03-05");
    expect(parseDate("Mar 5, 2026")).toBe("2026-03-05");
    expect(parseDate("2026-13-40")).toBeUndefined();
  });
  it("parses money and RAG vocab", () => {
    expect(parseMoney('$1,800,000')).toBe(1800000);
    expect(parseMoney("1.2M")).toBe(1200000);
    expect(parseMoney("")).toBeUndefined();
    expect(parseRag("On Track")).toBe("Green");
    expect(parseRag("At Risk")).toBe("Amber");
  });
});

describe("pipeline on sample data", () => {
  const data = buildDataset(sampleFiles(ASOF));
  const report = analyze(data, ASOF);

  it("classifies every file into the right entity", () => {
    const m = Object.fromEntries(data.datasets.map((d) => [d.file, d.entity]));
    expect(m).toEqual({
      "pmo_tracker_export.csv": "projects",
      "jira_milestones_export.csv": "milestones",
      "risk_log.csv": "risks",
      "finance_budget_export.csv": "budget",
      "steerco_snapshot.json": "projects",
    });
  });

  it("merges the two project sources and records conflicts", () => {
    expect(data.projects).toHaveLength(7);
    expect(data.conflicts.length).toBeGreaterThanOrEqual(3);
    const fields = data.conflicts.map((c) => `${c.projectName}:${c.field}`);
    expect(fields).toContain("Loyalty Program Relaunch:status");
    expect(fields).toContain("Loyalty Program Relaunch:goLiveDate");
    expect(fields).toContain("Drive-Thru AI Pilot:status");
  });

  it("matches children by name (case-insensitive) and by project code", () => {
    const loyalty = report.projects.find((p) => p.name === "Loyalty Program Relaunch")!;
    expect(loyalty.milestones.total).toBe(4);
    expect(loyalty.budget?.approved).toBe(900000);
  });

  it("surfaces gaps and findings", () => {
    const gap = (project: string, area: string) => report.gaps.some((g) => g.project === project && g.area === area);
    expect(gap("POS Platform Upgrade", "Owner")).toBe(true);
    expect(gap("Supply Chain Visibility", "Go-live date")).toBe(true);
    expect(gap("Supply Chain Visibility", "Approved budget")).toBe(true);
    expect(report.gaps.some((g) => g.message.includes("Franchise Portal Phase 2"))).toBe(true);
    expect(report.findings.some((f) => f.project === "Loyalty Program Relaunch" && f.kind === "risk")).toBe(true);
    expect(report.findings.some((f) => f.project === "POS Platform Upgrade" && f.kind === "stale")).toBe(true);
  });

  it("flags Green-reported projects the data contradicts", () => {
    const mismatch = report.findings.filter((f) => f.kind === "status-mismatch").map((f) => f.project);
    expect(mismatch).toContain("Mobile Ordering Revamp"); // Green, but a milestone is overdue
    expect(mismatch).toContain("Loyalty Program Relaunch");
    expect(mismatch).not.toContain("Kitchen Display System Rollout"); // 5% over is within tolerance
  });

  it("compares forecast only against projects that have a forecast", () => {
    // Drive-Thru has approved budget but no forecast; it must not dilute the variance.
    expect(report.portfolio.approvedWithForecast).toBe(report.portfolio.approved - 600000);
  });

  it("gives one reconcile recommendation per project", async () => {
    const { fallbackProvider } = await import("../ai/fallback");
    const n = await fallbackProvider.generate(report);
    const recon = n.recommendations.filter((r) => r.action.startsWith("Reconcile")).map((r) => r.project);
    expect(new Set(recon).size).toBe(recon.length);
  });

  it("does not flag agreeing statuses as conflicts", () => {
    const f = data.conflicts.map((c) => `${c.projectName}:${c.field}`);
    expect(f).not.toContain("Mobile Ordering Revamp:status");
  });
});
