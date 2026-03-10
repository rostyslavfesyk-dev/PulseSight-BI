# PulseSight — Widget & Chart Pattern Reference

## Two SVG Rendering Pipelines

### Pipeline 1: Dashboard Cards (buildCard → buildLineSvg / buildBarChart / buildDonut / buildTable / buildList)
- Line charts use a hybrid HTML+SVG approach:
  - Outer: `.chart-wrap` > `.chart-y-labels` (HTML spans) + `.chart-plot` > `.chart-canvas` (SVG) + `.chart-dots-layer` (HTML spans)
  - SVG uses `preserveAspectRatio="none"` with fixed `viewBox="0 0 640 200"`
  - Dots are rendered as HTML `.chart-dot` spans (not SVG circles) — allows correct CSS border-radius unaffected by aspect ratio
  - Interactive scrubber (crosshair + tooltip) attached via `attachChartScrubber()` after DOM insertion
  - Chart IDs registered in `chartRegistry` keyed by random hex suffix
  - Gradient ID uses random suffix to avoid collisions: `dash-line-${random}`
- Bar charts are horizontal (.hbar-*) with CSS fill bars, not SVG
- Donut uses SVG circle stroke-dasharray technique, `viewBox="0 0 200 200"`, rotated -90deg via CSS

### Pipeline 2: AI Widget Cards (buildWidgetCard inside buildWidgetCard function)
- Line charts use raw SVG `<polyline>` inside `.ai-line-chart` div, fixed `viewBox="0 0 640 220"`
- No interactive scrubber on AI line widgets
- Static gradient ID `lineFill` — will collide if multiple AI line widgets rendered simultaneously
- Bar charts use `.bar` divs with CSS `--value` custom property and `::after` pseudo-element
- Tables use `.ai-table` with `.row` divs (different from dashboard `.table-row` pattern)

### Pipeline 3: Download SVGs (buildLineSvgForDownload / buildBarSvgForDownload)
- Pure static SVG strings, font-family="Arial" (inconsistent with Inter/Fraunces used in app)
- No CSS variables; all colors hardcoded (#0f172a, #0f766e for line, #2563eb for bar)

## Card Markup Structure (Dashboard)
```
<div class="card [wide]">
  <div class="card-header">
    <div class="card-title"><h3>…</h3><p class="card-subtitle">…</p></div>
    <div class="legend">…</div> OR <button class="meta-btn">…</button>
  </div>
  [chart body]
  <div class="chart-footer">…</div>
</div>
```

## KPI Card Markup
```
<article class="kpi">
  <span>label</span>
  <strong>value</strong>
  <p class="trend [up|down]">trendText</p>
</article>
```

## Color Palette Used in Donut / Legend Dots
- primary → var(--accent) (#3b82f6)
- secondary → #60a5fa (hardcoded)
- accent → var(--warm) (#f97316)
- neutral → #94a3b8 (hardcoded)

## Animation Conventions
- Splash entrance: cubic-bezier(0.34, 1.56, 0.64, 1) for mark, cubic-bezier(0.16, 1, 0.3, 1) for content
- Dock popover: cubic-bezier(0.16, 1, 0.3, 1) 0.2s
- Content reveal: content-rise keyframe, staggered 60ms per block
- Chart scrubber: no animation (instant DOM updates)

## Data Key Mapping (confirmed from script.js usage)
| script.js reference | data.json key | Status |
|--------------------|---------------|--------|
| data.trends        | trends        | OK     |
| data.kpis          | kpis          | OK     |
| data.payerMix      | payerMix      | OK     |
| data.serviceLines  | serviceLines  | OK     |
| data.facilities    | facilities    | OK     |
| data.quality       | qualityMetrics| WRONG (mismatch) |
| data.careGaps      | careGaps      | OK     |
| data.operations    | operations    | OK     |
| data.revenueCycle  | revenueCycle  | OK     |
