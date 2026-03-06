# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**PulseSight** - A healthcare Business Intelligence dashboard. Single-page app built with vanilla JS/CSS + Node.js/Express backend. AI-powered query system using OpenAI with graceful fallback to mock mode.

## Commands

```bash
# Run the server (port 3000 or $PORT)
npm start

# No build step, no tests, no linting configured
```

## Environment Setup

Copy `.env.example` to `.env`. Key variables:
- `OPENAI_API_KEY` — Optional; omit or set `AI_MODE=mock` to run without billing
- `OPENAI_MODEL` — Default: `gpt-4o-2024-08-06`
- `OPENAI_CHATKIT_WORKFLOW_ID` — For ChatKit/Agent Builder integration
- `AI_MODE` — `openai` or `mock`

## Architecture

### Tech Stack
- **Backend:** Node.js (ESM) + Express, serving `/public` as static root
- **Frontend:** Vanilla JS + CSS, no bundler or framework
- **AI:** OpenAI Responses API (strict JSON schema) + optional ChatKit

### Key Files
- `server.js` (841 lines) — Express server with all API endpoints and data inference logic
- `public/script.js` (3,347 lines) — Entire frontend application logic
- `public/styles.css` (3,720 lines) — All styling and animations
- `public/index.html` — Single-page shell with all markup
- `public/data.json` — Healthcare data source (in-memory cache on backend with mtime tracking)
- `public/report.html/js/css` — Separate reporting module

### Backend (server.js)

**API Endpoints:**
- `POST /api/ai` — Main query endpoint: natural language → widget JSON
- `POST /api/widgets` — Direct widget generation
- `POST /api/chatkit/session` — ChatKit/Agent Builder integration
- `GET /api/chatkit/config` — ChatKit availability check

**Data Inference Pipeline** (runs before calling OpenAI to reduce API calls):
1. `inferDataKey(message)` — keyword match → data subset (trends, payerMix, facilities, etc.)
2. `inferVizType(message, dataKey)` — intent → viz type (line, bar, table, donut, kpi)
3. `buildVisualWidget(data, dataKey, vizType)` — constructs widget object

**OpenAI integration** uses `strict: true` JSON schema enforcement for reliable parsing without extra validation.

### Frontend (script.js)

**State:** Global `preferences` object (stores user-locked `dataKey`/`vizType` overrides) and `dataStore` for data caching.

**Dashboard Modes:** 6 pre-built views — Executive, Revenue Cycle, Operations, Quality & Safety, Population Health, Custom.

**Widget Types:** line charts, bar charts, donut charts, KPI cards, tables, notes — all rendered as SVG client-side.

**AI Interaction:** Two-tier system:
- Simple queries → `/api/ai` (structured output, fast)
- Complex conversations → ChatKit (`/api/chatkit/session`, richer context)

**Preference Locking:** Users can lock `dataKey` and `vizType` to override AI suggestions — always respect these when building responses.

### Data Shape (data.json)
Top-level keys: `metadata`, `kpis`, `trends`, `payerMix`, `serviceLines`, `facilities`, `qualityMetrics`, `operations`, `revenueCycle`, `careGaps`
