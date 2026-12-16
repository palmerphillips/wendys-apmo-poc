import { z } from "zod";
import { generateNarrative } from "@/lib/ai";
import { analyze } from "@/lib/analyze";
import { fetchAll, getConnector } from "@/lib/connectors";
import { buildDataset } from "@/lib/ingest";
import type { SourceFile } from "@/lib/schema";

const MAX_FILES = 20;
const MAX_TOTAL_BYTES = 5 * 1024 * 1024;

const Body = z.object({
  connector: z.string().optional(),
  files: z
    .array(z.object({ name: z.string().min(1).max(200), content: z.string() }))
    .max(MAX_FILES)
    .optional(),
});

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request body." }, { status: 400 });

  const asOf = new Date().toISOString().slice(0, 10);
  let files: SourceFile[] = parsed.data.files ?? [];

  if (parsed.data.connector) {
    const connector = getConnector(parsed.data.connector, asOf);
    if (!connector) return Response.json({ error: `Unknown connector: ${parsed.data.connector}` }, { status: 400 });
    files = [...(await fetchAll(connector)), ...files];
  }
  if (files.length === 0) return Response.json({ error: "Provide files or a connector." }, { status: 400 });
  if (files.reduce((n, f) => n + f.content.length, 0) > MAX_TOTAL_BYTES) {
    return Response.json({ error: "Upload is too large (5 MB limit)." }, { status: 413 });
  }

  const dataset = buildDataset(files);
  const report = analyze(dataset, asOf);
  const result = await generateNarrative(report);
  return Response.json({
    report,
    narrative: result.narrative,
    provider: result.provider,
    warning: result.warning,
    mappings: dataset.datasets,
  });
}
