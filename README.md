# APMO Portfolio Status Studio (proof of concept)

Combines project data from several sources into one branded status report, flags
gaps and conflicts, and recommends next steps. All sample data is invented.

## Run
Requires Node 20+.

    npm install
    npm run dev        # http://localhost:3000
    npm test

Click **Load sample portfolio**, or upload CSV/JSON exports.

## How it works
1. `lib/connectors`  Connector contract (list/fetch). An MCP or API source implements this and returns CSV/JSON.
2. `lib/ingest`      Matches columns to the APMO schema (`lib/schema.ts`), normalizes dates/money/RAG, merges sources, records conflicts.
3. `lib/analyze`     Coverage gaps, cross-source conflicts, status-vs-evidence checks, per-project completeness.
4. `lib/ai`          Narrative and recommendations. Azure OpenAI if configured (`.env.example`), otherwise rules. Only the derived report is sent to the model, never raw files. Any model failure falls back to rules with a warning.
5. `components`      Branded status document (print to PDF), gaps view, mapping view.

## Not yet built
Real connectors, XLSX upload, user-confirmed/saved field mappings, DOCX/PPTX export,
authentication, Entra ID auth for Azure OpenAI, official Wendy's brand assets (colors in
`globals.css` are placeholders).
