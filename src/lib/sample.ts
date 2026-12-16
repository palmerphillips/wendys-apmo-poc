import type { SourceFile } from "./schema";

/**
 * Illustrative sample data. All projects, people, and numbers are invented to
 * exercise the pipeline. Nothing here is real Wendy's data. Dates are relative
 * to `asOf` so the demo always looks current.
 */

const DAY = 86_400_000;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function sampleFiles(asOf: string): SourceFile[] {
  const base = Date.parse(asOf);
  const at = (off: number) => new Date(base + off * DAY);
  const us = (off: number) => {
    const d = at(off);
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
  };
  const dmy = (off: number) => {
    const d = at(off);
    return `${d.getUTCDate()}-${MON[d.getUTCMonth()]}-${String(d.getUTCFullYear()).slice(2)}`;
  };
  const isoD = (off: number) => at(off).toISOString().slice(0, 10);

  // 1. PMO tracker export (the "main" register). Mixed status vocabulary, US dates.
  const register = [
    "Project ID,Project Name,Project Manager,Overall Status,% Complete,Go Live,Last Updated",
    `WD-101,Mobile Ordering Revamp,Jordan Ellis,Green,72%,${us(45)},${us(-3)}`,
    `WD-102,Kitchen Display System Rollout,Priya Nair,On Track,55%,${us(70)},${us(-6)}`,
    `WD-103,Loyalty Program Relaunch,Marcus Webb,At Risk,40%,${us(30)},${us(-9)}`,
    `WD-104,POS Platform Upgrade,,Green,63%,${us(90)},${us(-41)}`,
    `WD-105,Drive-Thru AI Pilot,Sofia Reyes,Red,25%,${us(-12)},${us(-2)}`,
    `WD-106,Supply Chain Visibility,Tom Okafor,Green,30%,,${us(-5)}`,
    `WD-107,Breakfast Menu Refresh,Dana Kim,Green,85%,${us(21)},${us(-1)}`,
  ].join("\n");

  // 2. Jira-style milestone export. Different date format, name variations, one orphan project.
  const milestones = [
    "Project,Milestone,Due Date,Completed",
    `Mobile Ordering Revamp,Design sign-off,${dmy(-60)},${dmy(-58)}`,
    `Mobile Ordering Revamp,Beta release,${dmy(-14)},${dmy(-12)}`,
    `Mobile Ordering Revamp,Payment certification,${dmy(-8)},`,
    `Mobile Ordering Revamp,Go Live,${dmy(52)},`,
    `Kitchen Display System Rollout,Pilot stores live,${dmy(-20)},${dmy(-18)}`,
    `Kitchen Display System Rollout,Wave 1 rollout,${dmy(10)},`,
    `Kitchen Display System Rollout,Go Live,${dmy(70)},`,
    `loyalty program relaunch,Vendor contract signed,${dmy(-45)},${dmy(-40)}`,
    `loyalty program relaunch,Member migration plan,${dmy(-10)},`,
    `loyalty program relaunch,Legal review,${dmy(-4)},`,
    `loyalty program relaunch,Go Live,${dmy(30)},`,
    `POS Platform Upgrade,Vendor selection,${dmy(-70)},${dmy(-68)}`,
    `POS Platform Upgrade,Go Live,${dmy(90)},`,
    `Drive-Thru AI Pilot,Pilot kickoff,${dmy(-80)},${dmy(-79)}`,
    `Drive-Thru AI Pilot,Accuracy threshold met,${dmy(-25)},`,
    `Drive-Thru AI Pilot,Pilot readout,${dmy(-12)},`,
    `Breakfast Menu Refresh,Supplier confirmation,${dmy(-30)},${dmy(-28)}`,
    `Breakfast Menu Refresh,Go Live,${dmy(21)},`,
    `Franchise Portal Phase 2,Requirements,${dmy(15)},`,
  ].join("\n");

  // 3. Risk log. Different headers, one high risk with no mitigation.
  const risks = [
    "Project,Risk,Impact,Owner,Mitigation Plan,Status",
    "Mobile Ordering Revamp,Payment provider certification delay,Medium,Jordan Ellis,Weekly check-in with provider,Open",
    "Kitchen Display System Rollout,Hardware lead time for Wave 2,High,Priya Nair,Pre-order buffer stock,Open",
    "Loyalty Program Relaunch,Member data migration errors,High,Marcus Webb,,Open",
    "Loyalty Program Relaunch,Legal review of new terms,Medium,Marcus Webb,Escalate to counsel,Open",
    "Drive-Thru AI Pilot,Order accuracy below target,High,Sofia Reyes,Retrain model on regional accents,Open",
    "Drive-Thru AI Pilot,Franchisee pushback,Medium,Sofia Reyes,Franchise council briefing,Closed",
    "Breakfast Menu Refresh,Supplier capacity,Low,Dana Kim,Secondary supplier identified,Mitigated",
  ].join("\n");

  // 4. Finance export. Keyed by project code, currency formatting, one project absent (Supply Chain),
  //    and Drive-Thru has no forecast.
  const budget = [
    "Project Code,Approved Budget,Spend to Date,Forecast",
    '"WD-101","$1,800,000","$1,150,000","$1,840,000"',
    '"WD-102","$2,400,000","$1,010,000","$2,520,000"',
    '"WD-103","$900,000","$520,000","$1,150,000"',
    '"WD-104","$3,200,000","$1,900,000","$3,250,000"',
    '"WD-105","$600,000","$610,000",""',
    '"WD-107","$350,000","$290,000","$340,000"',
  ].join("\n");

  // 5. Steering committee snapshot (JSON). Disagrees with the PMO tracker on two projects.
  const snapshot = JSON.stringify(
    [
      { "Project Name": "Mobile Ordering Revamp", Health: "Green", "Target Date": isoD(45) },
      { "Project Name": "Loyalty Program Relaunch", Health: "Green", "Target Date": isoD(58) },
      { "Project Name": "POS Platform Upgrade", Health: "Green", "Target Date": isoD(90) },
      { "Project Name": "Drive-Thru AI Pilot", Health: "Amber", "Target Date": isoD(-12) },
    ],
    null,
    2,
  );

  return [
    { name: "pmo_tracker_export.csv", content: register },
    { name: "jira_milestones_export.csv", content: milestones },
    { name: "risk_log.csv", content: risks },
    { name: "finance_budget_export.csv", content: budget },
    { name: "steerco_snapshot.json", content: snapshot },
  ];
}
