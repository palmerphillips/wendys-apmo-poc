import { z } from "zod";
import type { Report } from "../analyze";

export const NarrativeSchema = z.object({
  headline: z.string(),
  executiveSummary: z.string(),
  highlights: z.array(z.object({ text: z.string(), sources: z.array(z.string()).default([]) })),
  concerns: z.array(z.object({ text: z.string(), project: z.string().optional(), sources: z.array(z.string()).default([]) })),
  recommendations: z.array(
    z.object({
      action: z.string(),
      rationale: z.string(),
      project: z.string().optional(),
      priority: z.enum(["high", "medium", "low"]),
    }),
  ),
  dataRequests: z.array(z.object({ ask: z.string(), why: z.string() })),
  confidenceNote: z.string(),
});

export type Narrative = z.infer<typeof NarrativeSchema>;

export interface NarrativeResult {
  narrative: Narrative;
  /** Which provider produced this, and any reason we fell back. */
  provider: string;
  warning?: string;
}

/** Any model backend (Azure OpenAI, Copilot Studio agent, offline fallback) implements this. */
export interface NarrativeProvider {
  readonly name: string;
  generate(report: Report): Promise<Narrative>;
}
