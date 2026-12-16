import type { Report } from "../analyze";
import { azureConfigFromEnv, azureProvider } from "./azure";
import { fallbackProvider } from "./fallback";
import type { NarrativeProvider, NarrativeResult } from "./types";

export function selectProvider(): NarrativeProvider {
  const cfg = azureConfigFromEnv();
  return cfg ? azureProvider(cfg) : fallbackProvider;
}

/** Never throws: any model failure degrades to the rule-based narrative with a warning. */
export async function generateNarrative(report: Report, provider: NarrativeProvider = selectProvider()): Promise<NarrativeResult> {
  try {
    return { narrative: await provider.generate(report), provider: provider.name };
  } catch (e) {
    const reason = e instanceof Error ? e.message : "unknown error";
    return {
      narrative: await fallbackProvider.generate(report),
      provider: fallbackProvider.name,
      warning: provider === fallbackProvider ? undefined : `AI provider failed (${reason}). Showing rule-based summary instead.`,
    };
  }
}
