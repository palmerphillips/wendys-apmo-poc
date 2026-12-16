import { describe, expect, it, vi } from "vitest";
import { generateNarrative } from "../ai";
import { azureConfigFromEnv, azureProvider } from "../ai/azure";
import { analyze } from "../analyze";
import { buildDataset } from "../ingest";
import { sampleFiles } from "../sample";

const report = analyze(buildDataset(sampleFiles("2026-03-02")), "2026-03-02");

describe("narrative generation", () => {
  it("is unconfigured without all three Azure env vars", () => {
    expect(azureConfigFromEnv({ AZURE_OPENAI_ENDPOINT: "https://x" } as unknown as NodeJS.ProcessEnv)).toBeNull();
  });

  it("falls back with a warning when the provider throws", async () => {
    const res = await generateNarrative(report, { name: "broken", generate: async () => { throw new Error("boom"); } });
    expect(res.provider).toBe("offline-rules");
    expect(res.warning).toContain("boom");
    expect(res.narrative.recommendations.length).toBeGreaterThan(0);
  });

  it("falls back when the model returns JSON that does not match the schema", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"headline":1}' } }] }))));
    const p = azureProvider({ endpoint: "https://x.openai.azure.com", apiKey: "k", deployment: "d", apiVersion: "v" });
    const res = await generateNarrative(report, p);
    expect(res.provider).toBe("offline-rules");
    expect(res.warning).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("sends the derived report, not raw files, and the api-key header", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ headline: "h", executiveSummary: "s", highlights: [], concerns: [], recommendations: [], dataRequests: [], confidenceNote: "c" }) } }] })));
    vi.stubGlobal("fetch", fetchMock);
    const p = azureProvider({ endpoint: "https://x.openai.azure.com/", apiKey: "secret", deployment: "gpt", apiVersion: "2024-10-21" });
    const res = await generateNarrative(report, p);
    expect(res.provider).toBe("azure-openai:gpt");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.openai.azure.com/openai/deployments/gpt/chat/completions?api-version=2024-10-21");
    expect((init.headers as Record<string, string>)["api-key"]).toBe("secret");
    expect(String(init.body)).not.toContain("Project ID,Project Name"); // no raw CSV
    vi.unstubAllGlobals();
  });
});
