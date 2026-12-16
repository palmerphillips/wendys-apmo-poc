import type { Rag } from "./schema";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function iso(y: number, m: number, d: number): string | undefined {
  if (y < 100) y += 2000;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  return dt.toISOString().slice(0, 10);
}

/** Accepts ISO, M/D/YYYY, D-Mon-YY, "Mar 5, 2026", "5 March 2026". Returns ISO date or undefined. */
export function parseDate(input: string | undefined): string | undefined {
  if (!input) return undefined;
  const s = input.trim();
  if (!s) return undefined;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) return iso(+m[3], +m[1], +m[2]); // US format
  m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[a-z]*[-\s,]*(\d{2,4})$/);
  if (m) {
    const mi = MONTHS.indexOf(m[2].toLowerCase());
    return mi >= 0 ? iso(+m[3], mi + 1, +m[1]) : undefined;
  }
  m = s.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{2,4})$/);
  if (m) {
    const mi = MONTHS.indexOf(m[1].toLowerCase());
    return mi >= 0 ? iso(+m[3], mi + 1, +m[2]) : undefined;
  }
  return undefined;
}

/** "$1,200", "1.2M", "450k", "(500)" -> number. */
export function parseMoney(input: string | undefined): number | undefined {
  if (!input) return undefined;
  let s = input.trim().toLowerCase();
  if (!s || s === "-" || s === "n/a" || s === "tbd") return undefined;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[$,\s]/g, "");
  let mult = 1;
  if (s.endsWith("k")) mult = 1e3;
  else if (s.endsWith("m")) mult = 1e6;
  if (mult !== 1) s = s.slice(0, -1);
  const n = Number(s);
  if (!Number.isFinite(n)) return undefined;
  return (neg ? -n : n) * mult;
}

export function parsePercent(input: string | undefined): number | undefined {
  if (!input) return undefined;
  const s = input.trim().replace("%", "");
  if (!s) return undefined;
  const n = Number(s);
  if (!Number.isFinite(n)) return undefined;
  const pct = n > 0 && n <= 1 && !input.includes("%") ? n * 100 : n;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function parseRag(input: string | undefined): Rag | undefined {
  if (!input) return undefined;
  const s = input.trim().toLowerCase();
  if (!s) return undefined;
  if (/^(g|green|on track|on-track|ok|healthy|🟢)/.test(s)) return "Green";
  if (/^(a|amber|y|yellow|at risk|at-risk|watch|caution|🟡)/.test(s)) return "Amber";
  if (/^(r|red|off track|off-track|blocked|critical|late|🔴)/.test(s)) return "Red";
  return undefined;
}

export function parseSeverity(input: string | undefined): "High" | "Medium" | "Low" | undefined {
  if (!input) return undefined;
  const s = input.trim().toLowerCase();
  if (/^(h|high|critical|severe|3|major)/.test(s)) return "High";
  if (/^(m|med|medium|moderate|2)/.test(s)) return "Medium";
  if (/^(l|low|minor|1)/.test(s)) return "Low";
  return undefined;
}

export function parseOpen(input: string | undefined): boolean {
  if (!input) return true; // unknown state is treated as open (conservative)
  return !/(closed|resolved|mitigated|done|retired|accepted)/i.test(input);
}

export function normKey(s: string | undefined): string {
  return (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function normHeader(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();
}
