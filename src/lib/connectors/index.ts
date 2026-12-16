import type { SourceFile } from "../schema";
import { sampleFiles } from "../sample";

/**
 * A connector is anything that can list and fetch tabular data. Real integrations
 * (an MCP server exposing Jira/Smartsheet/SharePoint tools, a REST API, a Graph
 * call) implement this same contract and return CSV or JSON text, so the rest of
 * the pipeline never changes.
 *
 * Sketch of an MCP-backed connector:
 *   list():  client.callTool("list_exports")      -> [{ name, description }]
 *   fetch(): client.callTool("get_export", {name}) -> { name, content }
 */
export interface Connector {
  readonly id: string;
  readonly label: string;
  readonly kind: "sample" | "mcp" | "api" | "file";
  list(): Promise<{ name: string; description?: string }[]>;
  fetch(name: string): Promise<SourceFile>;
}

export function sampleConnector(asOf: string): Connector {
  const files = sampleFiles(asOf);
  return {
    id: "sample",
    label: "Illustrative sample data",
    kind: "sample",
    async list() {
      return files.map((f) => ({ name: f.name }));
    },
    async fetch(name) {
      const f = files.find((x) => x.name === name);
      if (!f) throw new Error(`Unknown file: ${name}`);
      return f;
    },
  };
}

export async function fetchAll(c: Connector): Promise<SourceFile[]> {
  const items = await c.list();
  return Promise.all(items.map((i) => c.fetch(i.name)));
}

export function getConnector(id: string, asOf: string): Connector | undefined {
  return id === "sample" ? sampleConnector(asOf) : undefined;
}
