import Papa from "papaparse";
import {
  ENTITY_NAMES,
  SCHEMA,
  type BudgetLine,
  type EntityName,
  type Milestone,
  type Project,
  type RawRow,
  type Risk,
  type SourceFile,
} from "./schema";
import {
  normHeader,
  normKey,
  parseDate,
  parseMoney,
  parseOpen,
  parsePercent,
  parseRag,
  parseSeverity,
} from "./normalize";

export interface FieldMapping {
  header: string;
  field: string;
  confidence: number; // 0..1
}

export interface DatasetReport {
  file: string;
  entity: EntityName | null;
  rowCount: number;
  mappings: FieldMapping[];
  unmappedHeaders: string[];
  confidence: number;
  note?: string;
}

export interface Conflict {
  projectName: string;
  field: string;
  values: { source: string; value: string }[];
}

export interface Dataset {
  projects: Project[];
  milestones: Milestone[];
  risks: Risk[];
  budget: BudgetLine[];
  datasets: DatasetReport[];
  conflicts: Conflict[];
}

/** Parse CSV or JSON (array of objects) into string rows. */
export function parseFile(file: SourceFile): { headers: string[]; rows: RawRow[] } {
  const text = file.content.trim();
  if (file.name.toLowerCase().endsWith(".json") || text.startsWith("[") || text.startsWith("{")) {
    const parsed = JSON.parse(text);
    const arr: Record<string, unknown>[] = Array.isArray(parsed) ? parsed : (Object.values(parsed).find(Array.isArray) as Record<string, unknown>[]) ?? [];
    const rows = arr.map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v == null ? "" : String(v)])));
    const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
    return { headers, rows };
  }
  const res = Papa.parse<RawRow>(text, { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim() });
  return { headers: (res.meta.fields ?? []).filter(Boolean), rows: res.data };
}

function headerScore(header: string, synonym: string): number {
  const h = normHeader(header);
  const s = normHeader(synonym);
  if (h === s) return 1;
  if (` ${h} `.includes(` ${s} `)) return 0.75;
  if (` ${s} `.includes(` ${h} `)) return 0.6;
  return 0;
}

/** Greedy best-match assignment of headers to an entity's fields. */
function mapToEntity(headers: string[], entity: EntityName) {
  const def = SCHEMA[entity];
  const candidates: { header: string; field: string; score: number; required: boolean }[] = [];
  for (const f of def.fields) {
    for (const h of headers) {
      const score = Math.max(0, ...f.synonyms.map((s) => headerScore(h, s)));
      if (score >= 0.6) candidates.push({ header: h, field: f.key, score, required: f.required });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const usedH = new Set<string>();
  const usedF = new Set<string>();
  const mappings: FieldMapping[] = [];
  for (const c of candidates) {
    if (usedH.has(c.header) || usedF.has(c.field)) continue;
    usedH.add(c.header);
    usedF.add(c.field);
    mappings.push({ header: c.header, field: c.field, confidence: Number(c.score.toFixed(2)) });
  }
  const requiredHit = def.fields.filter((f) => f.required && usedF.has(f.key)).length;
  const total = mappings.reduce((a, m) => a + m.confidence, 0);
  return { mappings, score: total + requiredHit * 0.5 };
}

export function classify(headers: string[]) {
  const results = ENTITY_NAMES.map((e) => ({ entity: e, ...mapToEntity(headers, e) }));
  results.sort((a, b) => b.score - a.score);
  const best = results[0];
  const second = results[1];
  const minScore = 2.5;
  if (!best || best.score < minScore) return { entity: null as EntityName | null, mappings: [] as FieldMapping[], confidence: 0, ambiguous: false };
  const confidence = Math.min(1, Math.max(0.3, (best.score - (second?.score ?? 0)) / best.score + 0.4));
  return { entity: best.entity, mappings: best.mappings, confidence: Number(confidence.toFixed(2)), ambiguous: second && best.score - second.score < 0.5 };
}

function pick(row: RawRow, mappings: FieldMapping[], field: string): string | undefined {
  const m = mappings.find((x) => x.field === field);
  const v = m ? row[m.header] : undefined;
  return v && v.trim() ? v.trim() : undefined;
}

export function buildDataset(files: SourceFile[]): Dataset {
  const out: Dataset = { projects: [], milestones: [], risks: [], budget: [], datasets: [], conflicts: [] };
  const projectObs: { project: Partial<Project>; source: string }[] = [];

  for (const file of files) {
    let parsed;
    try {
      parsed = parseFile(file);
    } catch {
      out.datasets.push({ file: file.name, entity: null, rowCount: 0, mappings: [], unmappedHeaders: [], confidence: 0, note: "Could not parse file as CSV or JSON." });
      continue;
    }
    const { headers, rows } = parsed;
    const cls = classify(headers);
    const mapped = new Set(cls.mappings.map((m) => m.header));
    const report: DatasetReport = {
      file: file.name,
      entity: cls.entity,
      rowCount: rows.length,
      mappings: cls.mappings,
      unmappedHeaders: headers.filter((h) => !mapped.has(h)),
      confidence: cls.confidence,
      note: cls.entity === null ? "Columns did not match any APMO entity; needs manual mapping." : cls.ambiguous ? "Entity match is ambiguous; confirm the mapping." : undefined,
    };
    out.datasets.push(report);
    if (!cls.entity) continue;

    for (const row of rows) {
      const g = (f: string) => pick(row, cls.mappings, f);
      switch (cls.entity) {
        case "projects": {
          const name = g("name");
          if (!name) break;
          projectObs.push({
            source: file.name,
            project: {
              id: g("id"),
              name,
              owner: g("owner"),
              status: parseRag(g("status")),
              percentComplete: parsePercent(g("percentComplete")),
              goLiveDate: parseDate(g("goLiveDate")),
              lastUpdated: parseDate(g("lastUpdated")),
            },
          });
          break;
        }
        case "milestones": {
          const projectRef = g("projectRef");
          const name = g("name");
          if (!projectRef || !name) break;
          out.milestones.push({ projectRef, name, dueDate: parseDate(g("dueDate")), completedDate: parseDate(g("completedDate")), source: file.name });
          break;
        }
        case "risks": {
          const projectRef = g("projectRef");
          const title = g("title");
          if (!projectRef || !title) break;
          out.risks.push({ projectRef, title, severity: parseSeverity(g("severity")), owner: g("owner"), mitigation: g("mitigation"), open: parseOpen(g("state")), source: file.name });
          break;
        }
        case "budget": {
          const projectRef = g("projectRef");
          if (!projectRef) break;
          out.budget.push({ projectRef, approved: parseMoney(g("approved")), actual: parseMoney(g("actual")), forecast: parseMoney(g("forecast")), source: file.name });
          break;
        }
      }
    }
  }

  mergeProjects(out, projectObs);
  return out;
}

/** Merge project observations from several sources; record disagreements. */
function mergeProjects(out: Dataset, obs: { project: Partial<Project>; source: string }[]) {
  const byKey = new Map<string, { merged: Project; seen: Map<string, { source: string; value: string }[]> }>();
  const keyIndex = new Map<string, string>(); // any id/name key -> canonical key

  for (const { project, source } of obs) {
    const keys = [normKey(project.id), normKey(project.name)].filter(Boolean);
    const existing = keys.map((k) => keyIndex.get(k)).find(Boolean);
    const canon = existing ?? keys[keys.length - 1];
    let entry = byKey.get(canon);
    if (!entry) {
      entry = { merged: { name: project.name!, sources: [] }, seen: new Map() };
      byKey.set(canon, entry);
    }
    keys.forEach((k) => keyIndex.set(k, canon));
    entry.merged.sources.push(source);
    const fields: (keyof Project)[] = ["id", "owner", "status", "percentComplete", "goLiveDate", "lastUpdated"];
    for (const f of fields) {
      const v = project[f];
      if (v === undefined) continue;
      const list = entry.seen.get(f) ?? [];
      list.push({ source, value: String(v) });
      entry.seen.set(f, list);
      const cur = entry.merged[f];
      // Later wins for lastUpdated; first non-empty wins otherwise.
      if (cur === undefined || (f === "lastUpdated" && String(v) > String(cur))) (entry.merged as unknown as Record<string, unknown>)[f] = v;
    }
  }

  for (const { merged, seen } of byKey.values()) {
    out.projects.push(merged);
    for (const f of ["status", "goLiveDate", "owner"]) {
      const vals = seen.get(f) ?? [];
      if (new Set(vals.map((v) => v.value.toLowerCase())).size > 1) out.conflicts.push({ projectName: merged.name, field: f, values: vals });
    }
  }
}

/** Resolve a project reference (id or name) from a child row to a project. */
export function resolveProject(projects: Project[], ref: string): Project | undefined {
  const k = normKey(ref);
  return projects.find((p) => normKey(p.id) === k || normKey(p.name) === k);
}
