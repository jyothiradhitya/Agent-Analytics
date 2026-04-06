# Multi-Agent Analytics Dashboard

## Overview

pnpm workspace monorepo using TypeScript. A full-stack multi-agent analytics platform that connects to any PostgreSQL or MySQL database and automatically generates interactive BI-style dashboards with KPI cards, charts, and AI insights.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM (for app DB) + dynamic pg/mysql2 connections (for user DBs)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS v4 + shadcn/ui + Recharts
- **Charts**: Recharts (area, bar, pie, histogram, line)

## Architecture

### Multi-Agent Backend (`artifacts/api-server/src/routes/analytics.ts`)

The analytics route implements a multi-agent pipeline:
1. **Database Connection Agent** — Accepts PostgreSQL/MySQL credentials, connects via `pg` or `mysql2`
2. **Schema Intelligence Agent** — Extracts tables, columns, row counts, PKs, FKs, relationships
3. **Insight Planning Agent** — Identifies measures, dimensions, time columns, key entities
4. **Query Agent** — Generates safe SQL with LIMIT 500, no hallucination (deterministic)
5. **Data Agent** — Executes queries safely with error handling
6. **Visualization Agent** — Selects chart type based on data shape (area/bar/pie/histogram)
7. **Dashboard Generator** — Combines KPIs, charts, insights into structured JSON
8. **Insight Agent** — Statistical analysis (min/max/avg/stddev, variability detection)
9. **AI Assistant Agent** — Natural language → SQL → chart + insight

### API Endpoints

- `POST /api/analytics/connect` — Connect to database
- `GET /api/analytics/schema` — Get schema
- `GET /api/analytics/status` — Connection status
- `GET /api/analytics/kpis` — KPI cards
- `GET /api/analytics/charts` — Chart configs
- `GET /api/analytics/insights` — AI insights
- `GET /api/analytics/dashboard` — Full dashboard (all agents)
- `POST /api/analytics/query` — Natural language query

### Frontend (`artifacts/analytics-dashboard/`)

Pages:
- `/` — Database connection form
- `/dashboard` — Main dashboard (KPIs + charts + insights grid)
- `/schema` — Schema explorer (table/column browser)
- `/assistant` — AI assistant (natural language queries)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/analytics-dashboard run dev` — run frontend locally

## Artifacts

- **analytics-dashboard** — React + Vite frontend at `/` (port 22341)
- **api-server** — Express backend at `/api` (port 8080)
