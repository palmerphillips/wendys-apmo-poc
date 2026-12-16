import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { buildDataset } from "../ingest";
import { buildProjectBrief } from "../projectReport";
import { sampleFiles } from "../sample";

const report = analyze(buildDataset(sampleFiles("2026-03-02")), "2026-03-02");

describe("project brief", () => {
  it("returns undefined for an unknown project", () => {
    expect(buildProjectBrief(report, "Nope")).toBeUndefined();
  });

  it("explains a Red project with evidence-backed, prioritized actions", () => {
    const b = buildProjectBrief(report, "Loyalty Program Relaunch")!;
    expect(b.project.suggestedStatus).toBe("Red");
    expect(b.summary).toContain("reported Amber, but the data supports Red");
    const text = b.actions.map((a) => a.action).join("|");
    expect(text).toContain("Member data migration errors");
    expect(text).toContain("funding or scope decision");
    expect(b.actions[0].priority).toBe("high");
    expect(b.actions.filter((a) => a.action.startsWith("Reconcile"))).toHaveLength(1);
    expect(b.actions.map((a) => a.priority)).toEqual([...b.actions.map((a) => a.priority)].sort((x, y) => ({ high: 0, medium: 1, low: 2 })[x] - ({ high: 0, medium: 1, low: 2 })[y]));
  });

  it("handles a passed go-live", () => {
    const b = buildProjectBrief(report, "Drive-Thru AI Pilot")!;
    expect(b.actions[0].action).toContain("Re-baseline");
  });

  it("does not invent actions for a healthy project", () => {
    const b = buildProjectBrief(report, "Breakfast Menu Refresh")!;
    expect(b.actions).toHaveLength(1);
    expect(b.actions[0].action).toContain("No intervention needed");
  });

  it("lists milestones with state, and a project with none has an empty list", () => {
    const m = buildProjectBrief(report, "Mobile Ordering Revamp")!.project.milestoneList;
    expect(m.find((x) => x.name === "Payment certification")?.state).toBe("overdue");
    expect(buildProjectBrief(report, "Supply Chain Visibility")!.project.milestoneList).toEqual([]);
  });
});
