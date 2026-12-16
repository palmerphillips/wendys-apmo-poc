import type { Report } from "../analyze";
import { NarrativeSchema, type Narrative, type NarrativeProvider } from "./types";

const SYSTEM = `You are an analyst supporting the Wendy's Advanced Program Management Office (APMO).
You receive a JSON analysis of a project portfolio and write the narrative for a leadership status report.

Rules:
- Use only facts present in the input. Never invent projects, numbers, dates, owners, or causes.
- Where data is missing or conflicting, say so plainly rather than guessing. Put the request in dataRequests.
- Cite sources: each highlight and concern lists the source file names it relied on (from the input "sources" fields).
- Recommendations must be specific, actionable, and tied to evidence in the input. Prioritize by impact.
- Be concise and plain. No filler.
- Respond with a single JSON object matching this shape and nothing else:
{"headline":string,"executiveSummary":string,"highlights":[{"text":string,"sources":string[]}],"concerns":[{"text":string,"project"?:string,"sources":string[]}],"recommendations":[{"action":string,"rationale":string,"project"?:string,"priority":"high"|"medium"|"low"}],"dataRequests":[{"ask":string,"why":string}],"confidenceNote":string}`;

export interface AzureConfig {
  endpoint: string;
  apiKey: string;
  deployment: string;
  apiVersion: string;
}

export function azureConfigFromEnv(env: NodeJS.ProcessEnv = process.env): AzureConfig | null {
  const { AZURE_OPENAI_ENDPOINT: endpoint, AZURE_OPENAI_API_KEY: apiKey, AZURE_OPENAI_DEPLOYMENT: deployment } = env;
  if (!endpoint || !apiKey || !deployment) return null;
  return { endpoint: endpoint.replace(/\/+$/, ""), apiKey, deployment, apiVersion: env.AZURE_OPENAI_API_VERSION || "2024-10-21" };
}

/**
 * Azure OpenAI chat completions. Only the derived report is sent, never the raw uploaded files.
 * For production inside Wendy's tenant, swap the api-key header for an Entra ID bearer token.
 */
export function azureProvider(cfg: AzureConfig): NarrativeProvider {
  return {
    name: `azure-openai:${cfg.deployment}`,
    async generate(report: Report): Promise<Narrative> {
      const url = `${cfg.endpoint.replace(/\/+$/, "")}/openai/deployments/${encodeURIComponent(cfg.deployment)}/chat/completions?api-version=${encodeURIComponent(cfg.apiVersion)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "api-key": cfg.apiKey },
        body: JSON.stringify({
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: JSON.stringify(report) },
          ],
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`Azure OpenAI returned ${res.status}`);
      const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const content = body.choices?.[0]?.message?.content;
      if (!content) throw new Error("Azure OpenAI returned no content");
      return NarrativeSchema.parse(JSON.parse(content));
    },
  };
}
