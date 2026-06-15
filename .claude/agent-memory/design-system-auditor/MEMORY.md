# PulseSight Design System Auditor — Persistent Memory

See detailed topic files linked below. This file is kept under 200 lines.

## Key Reference Files
- Tokens: styles.css :root block (line 354)
- Widget renderers: script.js buildCard (line 1557), buildWidgetCard (line 3063)
- Dashboard configs: buildExecutiveConfig / buildRevenueConfig / buildOperationsConfig / buildQualityConfig / buildPopulationConfig
- State: `preferences` (line 116), `dataStore` (line 128), `chartRegistry` (line 129)

## Design Token System (styles.css :354)
Nine tokens defined:
- `--bg` `--panel` `--ink` `--muted` `--accent` `--accent-dark` `--warm` `--border` `--shadow`
- Missing tokens: no red/danger, no success/green, no spacing scale, no radius scale, no z-index scale
- `--accent-dark` (#2563eb) is defined but rarely used; most hardcoded blues use #2563eb or #3b82f6 directly

## Confirmed Hardcoded Color Violations (Major Pattern)
Approximately 59 raw hex literals appear outside splash section in styles.css.
Key offenders (not using CSS vars):
- sidebar.css #ffffff #111827 — should be var(--panel) / var(--ink)
- .brand-title color: #111827 — should be var(--ink)
- .nav-item color: #111827, .nav-item.active bg: #f3f4f6
- .sidebar-profile border: rgba(229,231,235,0.9)
- Dock: .pop-head bg #0f172a (not a token; should be defined)
- donut-list-label/value: #0f172a (not var(--ink))
- .donut-stat-trend.up #16a34a / .down #dc2626 — no success/danger tokens
- .trend.up #16a34a / .trend.down #ef4444 — same issue

## SVG Rendering Conventions
Two separate SVG rendering pipelines exist (a design system split):
1. Dashboard widgets (buildCard path): HTML+CSS chart-wrap/chart-plot/chart-canvas structure with separate dots layer, scrubber, CSS-driven y-labels
2. AI widget cards (buildWidgetCard path): Raw SVG polyline inside .ai-line-chart div, no scrubber
3. Download SVGs: buildLineSvgForDownload/buildBarSvgForDownload use Arial font (not Inter/Fraunces)
- SVG gradient IDs are random per render (good for uniqueness); 'lineFill' in buildWidgetCard is static (collision risk if multiple AI widgets rendered simultaneously)
- aria-label on SVGs is generic ("Line chart", "Donut chart") — not data-specific

## Data Key Naming Mismatch
- data.json top-level key is `qualityMetrics` per CLAUDE.md
- script.js references `data.quality` (lines 472, 892, 1966) — wrong key name
- This means quality data never loads from live data.json; relies on fallback or undefined

## State Management
- preferences object correctly used by AI selects (syncSelects/handleSelectChange)
- buildWidgetCard does NOT check preferences.vizType before rendering — AI response type takes precedence without honoring locked vizType
- dataStore loaded once on boot via loadData(); no refresh mechanism

## JS Architecture Notes
- Script is NOT ESM (no `import`/`export`, no type="module") — it is a plain classic script
- CLAUDE.md incorrectly states ESM; actual file is a single classic IIFE + global scope
- All top-level `const` declarations are module-level globals — no encapsulation
- window.resize listener added per-input inside setupSuggestions (line 668) — accumulates if called multiple times
- Multiple document.addEventListener("keydown") registrations across the file (lines 2776, 2824, 2846, 2965, 2993) — not delegated

## Accessibility Gaps
- No :focus-visible styles anywhere in styles.css (only one :focus at line 928 for custom-query input)
- SVG aria-labels are generic, not data-aware
- KPI widget built at line 3148 hardcodes `.trend.up` regardless of direction (always green)
- Table header uses `style="font-weight: 600"` inline (line 3286) — not a CSS class; no scope=col on th

## Typography Magic Numbers
- font-size: 12.5px (lines 2333, 2505, etc.) — not on the type scale
- font-size: 10.5px (lines 2442, 2789) — not on the type scale
- font-weight: 650 (line 2450) — non-standard weight, may not render correctly on all fonts

## Hardcoded Business Logic in Frontend
- operatingMarginPrev = 4.5 hardcoded at script.js:825 — magic number baseline
- arTrend synthetic series: `arBase + (idx - 2) * 0.8` (line 1782) — fabricated data
- edTrend synthetic series: `edBase + (idx - 2) * 1.4` (line 1886) — fabricated data
- sepsisTrend: `sepsisBase - 1.2 + idx * 0.4` (line 1989) — fabricated data

## Detailed Topic Files
- patterns.md — widget rendering patterns, chart conventions
- violations.md — running log of confirmed CSS/JS violations
