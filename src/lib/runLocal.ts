import { fallbackProvider } from "./ai/fallback";
import type { Narrative } from "./ai/types";
import { analyze, type Report } from "./analyze";
import { fetchAll, sampleConnector } from "./connectors";
import { buildDataset, type DatasetReport } from "./ingest";
import type { SourceFile } from "./schema";

export interface AnalysisResult {
  report: Report;
  narrative: Narrative;
  provider: string;
  warning?: string;
  mappings: DatasetReport[];
}

/** Full pipeline in the browser. Used by the static (GitHub Pages) build, which has no server. */
export async function analyzeLocally(input: { connector?: string; files?: SourceFile[] }): Promise<AnalysisResult> {
  const asOf = new Date().toISOString().slice(0, 10);
  const files: SourceFile[] = [...(input.connector === "sample" ? await fetchAll(sampleConnector(asOf)) : []), ...(input.files ?? [])];
  if (files.length === 0) throw new Error("Provide files or a connector.");
  const dataset = buildDataset(files);
  const report = analyze(dataset, asOf);
  return { report, narrative: await fallbackProvider.generate(report), provider: fallbackProvider.name, mappings: dataset.datasets };
}
