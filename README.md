# TED API Explorer + JanusGraph Knowledge Graph

Professional React explorer for the [TED Search API v3](https://docs.ted.europa.eu/api/latest/search.html) with regex-based entity extraction and a JanusGraph knowledge graph visualized via force-directed layout.

## Szybki start (krotko)

```bash
# 1) instalacja
npm install

# 2) baza JanusGraph (Docker)
npm run janusgraph:up

# 3) API (port 3001)
npm run api

# 4) frontend (port 5173)
npm run dev
```

Po zmianach w `server/*.mjs`:

```bash
npm run api:restart
```

Przydatne:

```bash
npm run build
npm run extract:report
npm run janusgraph:down
```

## Stack

- **Frontend:** Vite, React, TypeScript, Tailwind CSS, react-force-graph-2d, react-hot-toast
- **Graph DB:** JanusGraph + Gremlin Server (Docker, in-memory)
- **Backend:** Express + Gremlin HTTP endpoint (`http://localhost:8182/gremlin`)

> **Architecture note:** The browser cannot use Gremlin socket safely. Graph client runs in `server/neo4jDriver.mjs` (singleton compatibility wrapper). React calls `/api/graph/*` via HTTP (proxied in dev).

## Quick start

```bash
# 1. JanusGraph
npm run janusgraph:up

# 2. API server (TED proxy + graph routes)
npm run api

# 3. Frontend
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Gremlin endpoint: `http://localhost:8182/gremlin`.

## Workflow

1. **TED Search** — find notices, inspect raw JSON.
2. **Build Knowledge Graph** — regex extraction → idempotent Gremlin upsert.
3. **Graph Explorer** — fetch/visualize nodes (color by label), auto-refresh, node inspector.

## Graph model

| Node | Key | Relationships |
|------|-----|---------------|
| `Organization` | `nip` | `ISSUED_BY` → Tender |
| `Tender` | `id` | `HAS_CATEGORY` → CPV, `PERFORMED_AT` → Location |
| `CPV` | `code` | |
| `Location` | `city`, `postcode` | |

## Ekstrakcja eForms (`eformsXml.ts`)

- Domyślne wyszukiwanie: `publication-date >= 2024-02-07` (natywny UBL eForms w `/xml`; wcześniejsze daty 2024 to często jeszcze TED_EXPORT).
- Wszystkie `form-type` → `parseEformsXml` → `ParsedGraphData` → graf (przycisk **Extract → graf** w JSON Inspector).
- Stary `TED_EXPORT` nie jest obsługiwany.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Vite dev server |
| `npm run api` | Express API :3001 (JanusGraph + TED proxy) |
| `npm run janusgraph:up` | `docker compose up -d` |
| `npm run janusgraph:down` | Stop JanusGraph |
| `npm run neo4j:up` | Alias to `npm run janusgraph:up` |
| `npm run neo4j:down` | Alias to `npm run janusgraph:down` |
| `npm run build` | Production build |

## Environment

See `.env.example`. Key variables:

- `VITE_GRAPH_API_URL` — leave empty in dev (uses Vite proxy to `:3001`)
- `JANUSGRAPH_URL`, `JANUSGRAPH_TRAVERSAL_SOURCE` — used by API server
