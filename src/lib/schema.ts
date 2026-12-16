/**
 * Canonical APMO schema. Every source, whatever its shape, is mapped into these
 * entities. `synonyms` drive the heuristic mapper; `required` drives gap analysis.
 */

export type EntityName = "projects" | "milestones" | "risks" | "budget";
export type Rag = "Green" | "Amber" | "Red";

export interface FieldDef {
  key: string;
  label: string;
  required: boolean;
  synonyms: string[];
}

export interface EntityDef {
  name: EntityName;
  label: string;
  fields: FieldDef[];
}

export const SCHEMA: Record<EntityName, EntityDef> = {
  projects: {
    name: "projects",
    label: "Project register",
    fields: [
      { key: "id", label: "Project ID", required: false, synonyms: ["project id", "id", "key", "project key", "project code", "code"] },
      { key: "name", label: "Project name", required: true, synonyms: ["project", "project name", "name", "title", "summary", "initiative"] },
      { key: "owner", label: "Owner", required: true, synonyms: ["owner", "project manager", "pm", "lead", "assignee", "manager"] },
      { key: "status", label: "Status (RAG)", required: true, synonyms: ["status", "rag", "health", "overall status", "state"] },
      { key: "percentComplete", label: "% complete", required: false, synonyms: ["percent complete", "% complete", "pct complete", "progress", "completion"] },
      { key: "goLiveDate", label: "Go-live date", required: true, synonyms: ["go live", "go-live", "go live date", "launch date", "target date", "due date", "end date", "delivery date"] },
      { key: "lastUpdated", label: "Last updated", required: false, synonyms: ["last updated", "updated", "last update", "modified", "last modified"] },
    ],
  },
  milestones: {
    name: "milestones",
    label: "Milestones",
    fields: [
      { key: "projectRef", label: "Project", required: true, synonyms: ["project", "project id", "project name", "project key", "project code"] },
      { key: "name", label: "Milestone", required: true, synonyms: ["milestone", "name", "task", "deliverable", "title"] },
      { key: "dueDate", label: "Due date", required: true, synonyms: ["due", "due date", "planned date", "target date", "baseline date"] },
      { key: "completedDate", label: "Completed date", required: false, synonyms: ["completed", "completed date", "actual date", "done date", "closed"] },
    ],
  },
  risks: {
    name: "risks",
    label: "Risks & issues",
    fields: [
      { key: "projectRef", label: "Project", required: true, synonyms: ["project", "project id", "project name", "project key", "project code"] },
      { key: "title", label: "Risk", required: true, synonyms: ["risk", "risk title", "title", "description", "issue"] },
      { key: "severity", label: "Severity", required: true, synonyms: ["severity", "impact", "priority", "rating", "level"] },
      { key: "owner", label: "Risk owner", required: false, synonyms: ["owner", "risk owner", "assigned to"] },
      { key: "mitigation", label: "Mitigation", required: false, synonyms: ["mitigation", "response", "action", "mitigation plan"] },
      { key: "state", label: "State", required: false, synonyms: ["state", "status", "open/closed", "risk status"] },
    ],
  },
  budget: {
    name: "budget",
    label: "Budget",
    fields: [
      { key: "projectRef", label: "Project", required: true, synonyms: ["project", "project id", "project name", "project key", "project code", "cost center"] },
      { key: "approved", label: "Approved budget", required: true, synonyms: ["approved", "approved budget", "budget", "baseline", "authorized", "total budget"] },
      { key: "actual", label: "Actual to date", required: false, synonyms: ["actual", "actuals", "spent", "spend to date", "actual to date", "ytd"] },
      { key: "forecast", label: "Forecast at completion", required: false, synonyms: ["forecast", "eac", "estimate at completion", "forecast at completion", "projected"] },
    ],
  },
};

export const ENTITY_NAMES = Object.keys(SCHEMA) as EntityName[];

/** Normalized rows after mapping. Values are strings until `normalize` runs. */
export type RawRow = Record<string, string>;

export interface Project {
  id?: string;
  name: string;
  owner?: string;
  status?: Rag;
  percentComplete?: number;
  goLiveDate?: string; // ISO yyyy-mm-dd
  lastUpdated?: string;
  sources: string[];
}

export interface Milestone {
  projectRef: string;
  name: string;
  dueDate?: string;
  completedDate?: string;
  source: string;
}

export interface Risk {
  projectRef: string;
  title: string;
  severity?: "High" | "Medium" | "Low";
  owner?: string;
  mitigation?: string;
  open: boolean;
  source: string;
}

export interface BudgetLine {
  projectRef: string;
  approved?: number;
  actual?: number;
  forecast?: number;
  source: string;
}

export interface SourceFile {
  name: string;
  content: string; // CSV or JSON text
}
