const aiFab = document.getElementById("ai-fab");
const aiPanel = document.getElementById("ai-panel");
const aiClose = document.getElementById("ai-close");
const aiHome = document.getElementById("ai-home");
const aiChat = document.getElementById("ai-chat");
const aiChatKit = document.getElementById("ai-chatkit");
const aiBody = document.getElementById("ai-body");
const aiForm = document.getElementById("ai-form"); // home composer
const aiMessage = document.getElementById("ai-message"); // textarea
const aiChips = document.getElementById("ai-chips");
const aiChatForm = document.getElementById("ai-chat-form");
const aiChatMessage = document.getElementById("ai-chat-message");
const dataSelect = document.getElementById("ai-data-select");
const vizSelect = document.getElementById("ai-viz-select");
const chatDataSelect = document.getElementById("ai-chat-data");
const chatVizSelect = document.getElementById("ai-chat-viz");
const widgetTarget = document.getElementById("ai-widgets");
const chatkitRoot = document.getElementById("chatkit-root");
const chatkitFallback = document.getElementById("chatkit-fallback");
const notifyToggle = document.getElementById("notify-toggle");
const notifyPopover = document.getElementById("notify-popover");
const reportsToggle = document.getElementById("reports-toggle");
const reportsPopover = document.getElementById("reports-popover");
const actionDock = document.getElementById("action-dock");
const dashboardKpis = document.getElementById("dashboard-kpis");
const dashboardGrid = document.getElementById("dashboard-grid");
const modeButtons = document.querySelectorAll("[data-dashboard-mode]");
const reportOverlay = document.getElementById("report-overlay");
const reportOverlayTitle = document.getElementById("report-overlay-title");
const reportAiMessages = document.getElementById("report-ai-messages");
const reportAiStatus = document.getElementById("report-ai-status");

const preferences = {
  dataKey: "auto",
  vizType: "auto"
};

const visualsOnly = false;
const showInsights = true;

let chatkitInitialized = false;
let chatkitEnabled = false;
let chatkitInitAttempted = false;

let dataStore = null;
let currentDashboardMode = "executive";
let currentDashboardConfig = null;
let reportTimers = [];

const loadData = async () => {
  try {
    const response = await fetch("/data.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Data fetch failed");
    dataStore = await response.json();
  } catch (error) {
    console.warn("Using fallback data. Reason:", error?.message || error);
    dataStore = {
      meta: { system: "PulseSight Health", period: "FY2026 YTD" },
      trends: {
        months: ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan"],
        readmissionRate: [11.2, 10.7, 10.1, 9.9, 9.8, 9.6]
      },
      payerMix: [
        { payer: "Medicare", share: 42 },
        { payer: "Medicaid", share: 28 },
        { payer: "Commercial", share: 24 },
        { payer: "Self Pay", share: 6 }
      ],
      facilities: [
        { name: "Northview Medical", margin: 6.4, qualityScore: 92 },
        { name: "Eastwood Memorial", margin: 4.8, qualityScore: 88 },
        { name: "Harborline", margin: -1.2, qualityScore: 94 }
      ]
    };
  }
};

const formatCurrency = (value, compact = true) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  const abs = Math.abs(value);
  if (compact) {
    if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`;
    if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  }
  return `$${value.toLocaleString()}`;
};

const formatPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  const digits = Math.abs(value) >= 10 ? 0 : 1;
  return `${Number(value).toFixed(digits)}%`;
};

const formatNumber = (value, digits = 1) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return Number(value).toFixed(digits);
};

const computeDelta = (series = []) => {
  if (!Array.isArray(series) || series.length < 2) return { delta: 0, pct: 0 };
  const last = Number(series[series.length - 1]) || 0;
  const prev = Number(series[series.length - 2]) || 0;
  const delta = last - prev;
  const pct = prev !== 0 ? (delta / prev) * 100 : 0;
  return { delta, pct };
};

const setDeltaEl = (el, pct, prefix = "") => {
  if (!el) return;
  const isUp = pct >= 0;
  el.classList.toggle("up", isUp);
  el.classList.toggle("down", !isUp);
  const valueEl = el.querySelector("span");
  if (valueEl) valueEl.textContent = `${prefix}${isUp ? "+" : ""}${formatPercent(pct)}`;
};

const buildNotifyChart = (labels = [], series = []) => {
  const canvas = document.getElementById("notify-chart-canvas");
  const axis = document.getElementById("notify-chart-axis");
  if (!canvas || !axis || !series.length) return;

  const width = 520;
  const height = 160;
  const pad = { top: 12, right: 10, bottom: 26, left: 10 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const range = max - min || 1;
  const count = series.length;
  const scaleX = (idx) => pad.left + (idx / (count - 1 || 1)) * innerW;
  const scaleY = (val) => pad.top + innerH - ((val - min) / range) * innerH;

  const points = series.map((val, idx) => `${scaleX(idx)} ${scaleY(val)}`).join(" ");
  const areaPath =
    `M${pad.left} ${pad.top + innerH} ` +
    series.map((val, idx) => `L${scaleX(idx)} ${scaleY(val)}`).join(" ") +
    ` L${pad.left + innerW} ${pad.top + innerH} Z`;

  const avg = series.reduce((sum, val) => sum + val, 0) / series.length;
  const avgY = scaleY(avg);

  canvas.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" aria-label="Net revenue chart">
      <defs>
        <linearGradient id="notifyFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#93c5fd" stop-opacity="0.4" />
          <stop offset="100%" stop-color="#93c5fd" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path d="${points}" fill="none" stroke="#2563eb" stroke-width="3" />
      <path d="${areaPath}" fill="url(#notifyFill)" />
      <line x1="${pad.left}" y1="${avgY}" x2="${pad.left + innerW}" y2="${avgY}" stroke="#ef4444" stroke-dasharray="6 6" />
    </svg>
  `;

  const axisLabels = labels.length ? labels : series.map((_, idx) => `P${idx + 1}`);
  axis.innerHTML = axisLabels.map((label) => `<span>${label}</span>`).join("");
};

const updateNotifyPanel = () => {
  if (!dataStore) return;
  const trends = dataStore.trends || {};
  const months = trends.months || [];
  const netRevenue = trends.netRevenue || [];
  const readmission = trends.readmissionRate || [];
  const los = trends.averageLosDays || [];
  const cmi = trends.caseMixIndex || [];

  const metricMap = [
    {
      key: "metric-1",
      label: "Net Revenue",
      badge: "NR",
      value: netRevenue[netRevenue.length - 1],
      valueFormatter: (val) => formatCurrency((val || 0) * 1_000_000),
      delta: computeDelta(netRevenue).pct
    },
    {
      key: "metric-2",
      label: "Readmission Rate",
      badge: "RR",
      value: readmission[readmission.length - 1],
      valueFormatter: (val) => formatPercent(val),
      delta: computeDelta(readmission).pct
    },
    {
      key: "metric-3",
      label: "Average LOS",
      badge: "LOS",
      value: los[los.length - 1],
      valueFormatter: (val) => `${formatNumber(val, 1)} days`,
      delta: computeDelta(los).pct
    },
    {
      key: "metric-4",
      label: "Case Mix Index",
      badge: "CMI",
      value: cmi[cmi.length - 1],
      valueFormatter: (val) => formatNumber(val, 2),
      delta: computeDelta(cmi).pct
    }
  ];

  metricMap.forEach((metric) => {
    const labelEl = document.querySelector(`[data-notify-label="${metric.key}"]`);
    const badgeEl = document.querySelector(`[data-notify-badge="${metric.key}"]`);
    const valueEl = document.querySelector(`[data-notify-value="${metric.key}"]`);
    const deltaEl = document.querySelector(`[data-notify-delta="${metric.key}"]`);
    if (labelEl) labelEl.textContent = metric.label;
    if (badgeEl) badgeEl.textContent = metric.badge;
    if (valueEl) valueEl.textContent = metric.valueFormatter(metric.value);
    setDeltaEl(deltaEl, metric.delta);
  });

  const chartTitle = document.querySelector("[data-notify-chart-title]");
  const chartValue = document.querySelector("[data-notify-chart-value]");
  const chartDelta = document.querySelector("[data-notify-chart-delta]");
  if (chartTitle) chartTitle.textContent = "Net Revenue";
  if (chartValue) {
    const last = netRevenue[netRevenue.length - 1] || 0;
    chartValue.textContent = formatCurrency(last * 1_000_000);
  }
  if (chartDelta) setDeltaEl(chartDelta, computeDelta(netRevenue).pct);

  buildNotifyChart(months, netRevenue);
};

const getLatest = (series = []) => series[series.length - 1] ?? 0;
const getPrev = (series = []) => series[series.length - 2] ?? series[series.length - 1] ?? 0;
const getDeltaPct = (series = []) => {
  const last = Number(getLatest(series)) || 0;
  const prev = Number(getPrev(series)) || 0;
  if (!prev) return 0;
  return ((last - prev) / prev) * 100;
};

const makeKpi = (label, value, trendText, direction = "up") => ({
  label,
  value,
  trendText,
  direction
});

const renderKpis = (kpis = []) => {
  if (!dashboardKpis) return;
  dashboardKpis.innerHTML = "";
  kpis.forEach((kpi) => {
    const el = document.createElement("article");
    el.className = "kpi";
    el.innerHTML = `
      <span>${kpi.label}</span>
      <strong>${kpi.value}</strong>
      <p class="trend ${kpi.direction}">${kpi.trendText}</p>
    `;
    dashboardKpis.appendChild(el);
  });
};

const buildLineSvg = (labels, series, options = {}) => {
  const width = 640;
  const height = 220;
  const pad = { top: 20, right: 20, bottom: 30, left: 20 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const values = series.map((v) => Number(v) || 0);
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const count = Math.max(values.length, 1);
  const scaleX = (idx) => pad.left + (idx / (count - 1 || 1)) * innerW;
  const scaleY = (val) => pad.top + innerH - ((val - min) / range) * innerH;
  const points = values.map((v, idx) => `${scaleX(idx)} ${scaleY(v)}`).join(" ");
  const area =
    `M${pad.left} ${pad.top + innerH} ` +
    values.map((v, idx) => `L${scaleX(idx)} ${scaleY(v)}`).join(" ") +
    ` L${pad.left + innerW} ${pad.top + innerH} Z`;
  const gradId = `dash-line-${Math.random().toString(36).slice(2, 8)}`;
  const lineColor = options.lineColor || "#2563eb";
  const fillColor = options.fillColor || "#2563eb";

  const target = options.targetSeries || null;
  let targetPath = "";
  if (Array.isArray(target) && target.length) {
    const tvalues = target.map((v) => Number(v) || 0);
    const tpoints = tvalues.map((v, idx) => `${scaleX(idx)} ${scaleY(v)}`).join(" ");
    targetPath = `<polyline fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="6 6" points="${tpoints}" />`;
  }

  return `
    <svg viewBox="0 0 ${width} ${height}" aria-label="Line chart">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${fillColor}" stop-opacity="0.4" />
          <stop offset="100%" stop-color="${fillColor}" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path d="${area}" fill="url(#${gradId})" />
      <polyline fill="none" stroke="${lineColor}" stroke-width="3" points="${points}" />
      ${targetPath}
    </svg>
  `;
};

const buildBarChart = (labels = [], series = [], options = {}) => {
  const max = Math.max(...series.map((v) => Number(v) || 0), 1);
  const formatter =
    options.valueFormatter ||
    ((value) => `${value}${options.suffix ? options.suffix : ""}`);
  return `
    <div class="bar-chart">
      ${labels
        .map((label, idx) => {
          const value = Number(series[idx]) || 0;
          const pct = Math.round((value / max) * 100);
          return `
            <div class="bar" style="--value: ${pct}%">
              <span>${label}</span>
              <strong>${formatter(value, idx)}</strong>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
};

const buildDonut = (segments = [], totalLabel = "") => {
  const r = 70;
  const circumference = 2 * Math.PI * r;
  let offset = 0;
  const colors = ["var(--accent)", "#60a5fa", "var(--warm)", "#94a3b8"];
  const segs = segments.map((seg, idx) => {
    const value = Number(seg.value) || 0;
    const pct = value / 100;
    const dash = `${pct * circumference} ${circumference}`;
    const style = `stroke:${colors[idx % colors.length]}; stroke-dasharray:${dash}; stroke-dashoffset:${-offset};`;
    offset += pct * circumference;
    return `<circle class="donut-seg" cx="100" cy="100" r="${r}" style="${style}" />`;
  });

  return `
    <div class="donut">
      <svg viewBox="0 0 200 200" aria-label="Donut chart">
        <circle class="donut-base" cx="100" cy="100" r="${r}" />
        ${segs.join("")}
      </svg>
      <div class="donut-center">
        <strong>${totalLabel}</strong>
        <span>discharges</span>
      </div>
    </div>
  `;
};

const buildTable = (columns = [], rows = []) => {
  return `
    <div class="table">
      <div class="table-row header">
        ${columns.map((col) => `<span>${col}</span>`).join("")}
      </div>
      ${rows
        .map(
          (row) =>
            `<div class="table-row">${row
              .map((cell) => `<span>${cell}</span>`)
              .join("")}</div>`
        )
        .join("")}
    </div>
  `;
};

const buildList = (items = []) =>
  `<ul class="list">${items.map((item) => `<li><span>${item.label}</span><strong>${item.value}</strong></li>`).join("")}</ul>`;

const buildCard = (card) => {
  const el = document.createElement("div");
  el.className = `card${card.wide ? " wide" : ""}`;
  const headerRight = card.meta ? `<span class="pill">${card.meta}</span>` : "";
  const legend = card.legend
    ? `<div class="legend">${card.legend
        .map((item) => `<span><i class="dot ${item.type}"></i>${item.label}</span>`)
        .join("")}</div>`
    : "";

  let body = "";
  if (card.type === "line") {
    body = `<div class="chart">${buildLineSvg(card.labels, card.series, card.options)}</div>`;
  } else if (card.type === "bar") {
    body = buildBarChart(card.labels, card.series, card.options || {});
  } else if (card.type === "donut") {
    body = `${buildDonut(card.segments, card.totalLabel)}${buildList(card.list || [])}`;
  } else if (card.type === "table") {
    body = buildTable(card.columns, card.rows);
  } else if (card.type === "list") {
    body = buildList(card.items || []);
  }

  const footer = card.footer
    ? `<div class="chart-footer"><div><h4>${card.footer.title}</h4><p>${card.footer.body}</p></div><button class="ghost">${card.footer.cta}</button></div>`
    : "";

  el.innerHTML = `
    <div class="card-header">
      <h3>${card.title}</h3>
      ${legend || headerRight}
    </div>
    ${body}
    ${footer}
  `;
  return el;
};

const renderCards = (cards = []) => {
  if (!dashboardGrid) return;
  dashboardGrid.innerHTML = "";
  cards.forEach((card) => dashboardGrid.appendChild(buildCard(card)));
};

const buildExecutiveConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const netRevenue = trends.netRevenue || [];
  const readm = trends.readmissionRate || [];
  const los = trends.averageLosDays || [];
  const kpis = data.kpis || {};
  const serviceLines = data.serviceLines || [];
  const revenueCycle = data.revenueCycle || {};
  const facilities = data.facilities || [];

  const kpiItems = [
    makeKpi(
      "Net Patient Revenue",
      formatCurrency(getLatest(netRevenue) * 1_000_000),
      `${getDeltaPct(netRevenue).toFixed(1)}% vs last month`,
      getDeltaPct(netRevenue) >= 0 ? "up" : "down"
    ),
    makeKpi(
      "Operating Margin",
      `${kpis.operatingMargin ?? 0}%`,
      `${(kpis.operatingMargin ?? 0) > 4 ? "+" : ""}${(kpis.operatingMargin ?? 0) - 4.5}% vs target`,
      (kpis.operatingMargin ?? 0) >= 4.5 ? "up" : "down"
    ),
    makeKpi(
      "Average LOS",
      `${getLatest(los).toFixed(1)} days`,
      `${getDeltaPct(los).toFixed(1)}% vs last month`,
      getDeltaPct(los) <= 0 ? "up" : "down"
    ),
    makeKpi(
      "Readmission Rate",
      `${getLatest(readm).toFixed(1)}%`,
      `${getDeltaPct(readm).toFixed(1)}% vs last month`,
      getDeltaPct(readm) <= 0 ? "up" : "down"
    )
  ];

  const serviceTotal = serviceLines.reduce((sum, s) => sum + (s.discharges || 0), 0);
  const topSegments = serviceLines.slice(0, 3).map((s) => ({
    label: s.service,
    value: Math.round(((s.discharges || 0) / (serviceTotal || 1)) * 100)
  }));
  const other = 100 - topSegments.reduce((sum, seg) => sum + seg.value, 0);
  const segments = [...topSegments, { label: "Other", value: Math.max(other, 0) }];

  return {
    kpis: kpiItems,
    cards: [
      {
        type: "line",
        title: "Net Revenue Trend",
        wide: true,
        labels: months,
        series: netRevenue,
        options: { lineColor: "#2563eb", fillColor: "#2563eb" },
        legend: [
          { type: "primary", label: "Net revenue" },
          { type: "accent", label: "Target" }
        ],
        footer: {
          title: "Clinical Improvements",
          body: "Reduced sepsis response time by 18% and improved discharge planning compliance.",
          cta: "View details"
        }
      },
      {
        type: "donut",
        title: "Service Line Mix",
        meta: "30 days",
        segments,
        totalLabel: serviceTotal.toLocaleString(),
        list: segments.map((seg) => ({ label: seg.label, value: `${seg.value}%` }))
      },
      {
        type: "bar",
        title: "Revenue Cycle",
        meta: "Weekly",
        labels: ["Claims Clean", "Days in AR", "First Pass"],
        series: [revenueCycle.claimsCleanRate ?? 0, revenueCycle.daysInAr ?? 0, revenueCycle.firstPassYield ?? 0],
        options: {
          valueFormatter: (value, idx) => (idx === 1 ? `${value}` : `${value}%`)
        }
      },
      {
        type: "table",
        title: "Facility Benchmarking",
        meta: "Top 5 opportunities",
        wide: true,
        columns: ["Facility", "Capacity", "Quality Score", "Margin"],
        rows: facilities.map((f) => [
          f.name,
          `${f.capacity}%`,
          f.qualityScore,
          `${f.margin > 0 ? "+" : ""}${f.margin}%`
        ])
      }
    ]
  };
};

const buildRevenueConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const netRevenue = trends.netRevenue || [];
  const revenueCycle = data.revenueCycle || {};
  const payerMix = data.payerMix || [];
  const facilities = data.facilities || [];

  return {
    kpis: [
      makeKpi("Claims Clean", `${revenueCycle.claimsCleanRate ?? 0}%`, "vs last month", "up"),
      makeKpi("Days in AR", `${revenueCycle.daysInAr ?? 0}`, "vs target", "down"),
      makeKpi("First Pass Yield", `${revenueCycle.firstPassYield ?? 0}%`, "vs last month", "up"),
      makeKpi("Denial Rate", `${revenueCycle.denialRate ?? 0}%`, "vs last month", "down")
    ],
    cards: [
      {
        type: "line",
        title: "Net Revenue Trend",
        wide: true,
        labels: months,
        series: netRevenue,
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      },
      {
        type: "bar",
        title: "Revenue Cycle KPIs",
        meta: "Monthly",
        labels: ["Claims Clean", "Days in AR", "First Pass", "Denial Rate"],
        series: [
          revenueCycle.claimsCleanRate ?? 0,
          revenueCycle.daysInAr ?? 0,
          revenueCycle.firstPassYield ?? 0,
          revenueCycle.denialRate ?? 0
        ],
        options: {
          valueFormatter: (value, idx) => (idx === 1 ? `${value}` : `${value}%`)
        }
      },
      {
        type: "bar",
        title: "Payer Mix",
        meta: "Current",
        labels: payerMix.map((p) => p.payer),
        series: payerMix.map((p) => p.share),
        options: { suffix: "%" }
      },
      {
        type: "table",
        title: "Facility AR Exposure",
        meta: "Top locations",
        wide: true,
        columns: ["Facility", "Capacity", "Readmission", "Margin"],
        rows: facilities.map((f) => [
          f.name,
          `${f.capacity}%`,
          `${f.readmissionRate}%`,
          `${f.margin > 0 ? "+" : ""}${f.margin}%`
        ])
      }
    ]
  };
};

const buildOperationsConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const los = trends.averageLosDays || [];
  const operations = data.operations || {};
  const facilities = data.facilities || [];
  const careGaps = data.careGaps || [];

  return {
    kpis: [
      makeKpi("ED Wait", `${operations.edWaitTimeMinutes ?? 0} min`, "vs last month", "down"),
      makeKpi("Bed Turnover", `${operations.bedTurnoverHours ?? 0} hrs`, "vs last month", "up"),
      makeKpi("Staffing Var", `${operations.staffingVariancePct ?? 0}%`, "vs target", "down"),
      makeKpi("Overtime", `${operations.overtimeHours ?? 0}`, "hrs", "down")
    ],
    cards: [
      {
        type: "line",
        title: "Throughput Trend (LOS)",
        wide: true,
        labels: months,
        series: los,
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      },
      {
        type: "bar",
        title: "Operations Snapshot",
        meta: "Weekly",
        labels: ["ED Wait", "Bed Turnover", "Staffing Var", "Overtime"],
        series: [
          operations.edWaitTimeMinutes ?? 0,
          operations.bedTurnoverHours ?? 0,
          Math.abs(operations.staffingVariancePct ?? 0),
          operations.overtimeHours ?? 0
        ],
        options: {
          valueFormatter: (value, idx) => (idx === 2 ? `${value}%` : `${value}`)
        }
      },
      {
        type: "list",
        title: "Care Gaps",
        meta: "At-risk",
        items: careGaps.map((g) => ({ label: g.gap, value: g.members }))
      },
      {
        type: "table",
        title: "Facility Capacity",
        meta: "Current",
        wide: true,
        columns: ["Facility", "Capacity", "Quality Score"],
        rows: facilities.map((f) => [f.name, `${f.capacity}%`, f.qualityScore])
      }
    ]
  };
};

const buildQualityConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const readm = trends.readmissionRate || [];
  const quality = data.quality || [];
  const facilities = data.facilities || [];
  const careGaps = data.careGaps || [];

  const findMetric = (key) =>
    quality.find((q) => q.metric.toLowerCase().includes(key)) || { value: 0, target: 0 };

  return {
    kpis: [
      makeKpi("Readmission", `${getLatest(readm).toFixed(1)}%`, "vs last month", "down"),
      makeKpi("Sepsis Response", `${findMetric("sepsis").value}%`, "vs target", "down"),
      makeKpi("Discharge Plan", `${findMetric("discharge").value}%`, "vs target", "down"),
      makeKpi("Falls / 1k", `${findMetric("falls").value}`, "vs target", "down")
    ],
    cards: [
      {
        type: "line",
        title: "Readmission Trend",
        wide: true,
        labels: months,
        series: readm,
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      },
      {
        type: "table",
        title: "Quality Metrics",
        meta: "Current",
        columns: ["Metric", "Value", "Target"],
        rows: quality.map((q) => [q.metric, `${q.value}%`, `${q.target}%`])
      },
      {
        type: "list",
        title: "Care Gaps",
        meta: "Members",
        items: careGaps.map((g) => ({ label: g.gap, value: g.members }))
      },
      {
        type: "bar",
        title: "Facility Quality Scores",
        meta: "Snapshot",
        wide: true,
        labels: facilities.map((f) => f.name),
        series: facilities.map((f) => f.qualityScore ?? 0)
      }
    ]
  };
};

const buildPopulationConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const cmi = trends.caseMixIndex || [];
  const payerMix = data.payerMix || [];
  const careGaps = data.careGaps || [];
  const serviceLines = data.serviceLines || [];
  const kpis = data.kpis || {};

  const careGapTotal = careGaps.reduce((sum, g) => sum + (g.members || 0), 0);

  return {
    kpis: [
      makeKpi("Patient Satisfaction", `${kpis.patientSatisfaction ?? 0} / 5`, "vs last survey", "up"),
      makeKpi("Care Gaps", `${careGapTotal}`, "members", "down"),
      makeKpi("Case Mix Index", `${getLatest(cmi).toFixed(2)}`, "vs last month", "up"),
      makeKpi("Readmission", `${kpis.readmissionRate ?? 0}%`, "vs last month", "down")
    ],
    cards: [
      {
        type: "bar",
        title: "Care Gaps by Segment",
        wide: true,
        labels: careGaps.map((g) => g.gap),
        series: careGaps.map((g) => g.members)
      },
      {
        type: "line",
        title: "Case Mix Index Trend",
        meta: "Monthly",
        labels: months,
        series: cmi,
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      },
      {
        type: "bar",
        title: "Payer Mix",
        meta: "Current",
        labels: payerMix.map((p) => p.payer),
        series: payerMix.map((p) => p.share),
        options: { suffix: "%" }
      },
      {
        type: "table",
        title: "Service Line Performance",
        meta: "Discharges",
        wide: true,
        columns: ["Service", "Discharges", "Margin"],
        rows: serviceLines.map((s) => [s.service, s.discharges, `${s.margin}%`])
      }
    ]
  };
};

const buildDashboardConfig = (modeKey, data) => {
  switch (modeKey) {
    case "revenue":
      return buildRevenueConfig(data);
    case "operations":
      return buildOperationsConfig(data);
    case "quality":
      return buildQualityConfig(data);
    case "population":
      return buildPopulationConfig(data);
    default:
      return buildExecutiveConfig(data);
  }
};

const renderDashboard = (modeKey, options = {}) => {
  if (!dataStore) return;
  const config = buildDashboardConfig(modeKey, dataStore);
  currentDashboardConfig = config;
  renderKpis(config.kpis);
  renderCards(config.cards);
  revealDashboardBlocks();
  currentDashboardMode = modeKey;
};

const resolveModeFromQuery = (query = "") => {
  const text = query.toLowerCase();
  if (text.includes("revenue") || text.includes("claims") || text.includes("ar")) return "revenue";
  if (text.includes("operations") || text.includes("throughput") || text.includes("staffing"))
    return "operations";
  if (text.includes("quality") || text.includes("safety") || text.includes("readmission"))
    return "quality";
  if (text.includes("population") || text.includes("care gap") || text.includes("payer"))
    return "population";
  return null;
};

const buildCustomCardFromQuery = (query = "") => {
  const text = query.toLowerCase();
  const data = dataStore || {};
  const trends = data.trends || {};
  const months = trends.months || [];
  if (text.includes("payer")) {
    const payer = data.payerMix || [];
    return {
      index: 1,
      card: {
        type: "bar",
        title: "Payer Mix",
        meta: "Current",
        labels: payer.map((p) => p.payer),
        series: payer.map((p) => p.share)
      }
    };
  }
  if (text.includes("readmission")) {
    return {
      index: 0,
      card: {
        type: "line",
        title: "Readmission Rate Trend",
        wide: true,
        labels: months,
        series: trends.readmissionRate || [],
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      }
    };
  }
  if (text.includes("los")) {
    return {
      index: 0,
      card: {
        type: "line",
        title: "Average LOS Trend",
        wide: true,
        labels: months,
        series: trends.averageLosDays || [],
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      }
    };
  }
  if (text.includes("revenue cycle") || text.includes("claims")) {
    const rev = data.revenueCycle || {};
    return {
      index: 2,
      card: {
        type: "bar",
        title: "Revenue Cycle KPIs",
        meta: "Weekly",
        labels: ["Claims Clean", "Days in AR", "First Pass", "Denial Rate"],
        series: [rev.claimsCleanRate ?? 0, rev.daysInAr ?? 0, rev.firstPassYield ?? 0, rev.denialRate ?? 0],
        options: {
          valueFormatter: (value, idx) => (idx === 1 ? `${value}` : `${value}%`)
        }
      }
    };
  }
  if (text.includes("facility") || text.includes("benchmark")) {
    const facilities = data.facilities || [];
    return {
      index: 3,
      card: {
        type: "table",
        title: "Facility Benchmarking",
        meta: "Current",
        wide: true,
        columns: ["Facility", "Capacity", "Quality Score", "Margin"],
        rows: facilities.map((f) => [
          f.name,
          `${f.capacity}%`,
          f.qualityScore,
          `${f.margin > 0 ? "+" : ""}${f.margin}%`
        ])
      }
    };
  }
  if (text.includes("care gap")) {
    const careGaps = data.careGaps || [];
    return {
      index: 2,
      card: {
        type: "list",
        title: "Care Gaps",
        meta: "Members",
        items: careGaps.map((g) => ({ label: g.gap, value: g.members }))
      }
    };
  }
  if (text.includes("service line")) {
    const serviceLines = data.serviceLines || [];
    const total = serviceLines.reduce((sum, s) => sum + (s.discharges || 0), 0);
    const segments = serviceLines.slice(0, 3).map((s) => ({
      label: s.service,
      value: Math.round(((s.discharges || 0) / (total || 1)) * 100)
    }));
    return {
      index: 1,
      card: {
        type: "donut",
        title: "Service Line Mix",
        meta: "30 days",
        segments,
        totalLabel: total.toLocaleString(),
        list: segments.map((seg) => ({ label: seg.label, value: `${seg.value}%` }))
      }
    };
  }
  return null;
};

const applyCustomRequest = (query) => {
  if (!query) return;
  const modeMatch = resolveModeFromQuery(query);
  if (modeMatch) {
    setActiveModeButton(modeMatch);
    renderDashboard(modeMatch);
    return;
  }

  const base = currentDashboardConfig || buildExecutiveConfig(dataStore);
  const custom = buildCustomCardFromQuery(query);
  if (custom && base.cards[custom.index]) {
    base.cards[custom.index] = custom.card;
    currentDashboardConfig = base;
  }
  renderCards(base.cards);
  revealDashboardBlocks();
};

const clearReportTimers = () => {
  reportTimers.forEach((timer) => clearTimeout(timer));
  reportTimers = [];
};

const closeReportOverlay = () => {
  if (!reportOverlay) return;
  reportOverlay.hidden = true;
  clearReportTimers();
};

const openReportOverlay = (title = "Report") => {
  if (!reportOverlay) return;
  reportOverlay.hidden = false;
  if (reportOverlayTitle) reportOverlayTitle.textContent = title;
  if (reportAiMessages) reportAiMessages.innerHTML = "";
  if (reportAiStatus) reportAiStatus.textContent = "Thinking…";

  const steps = [
    {
      key: "s1",
      message:
        "This frames the core problem: the gap between health potential and daily behavior."
    },
    {
      key: "s2",
      message:
        "The report stresses that behavior change needs both motivation and tools, not just awareness campaigns."
    },
    {
      key: "s3",
      message:
        "Rising chronic disease costs make prevention and lifestyle interventions higher-leverage."
    },
    {
      key: "s4",
      message:
        "Accountability and transparency are positioned as prerequisites for system-level trust."
    },
    {
      key: "s5",
      message:
        "Aligning incentives with consumer behavior is highlighted as the path to sustained outcomes."
    }
  ];

  reportTimers.push(
    setTimeout(() => {
      if (reportAiStatus) reportAiStatus.textContent = "Reviewing…";
    }, 600)
  );

  steps.forEach((step, idx) => {
    reportTimers.push(
      setTimeout(() => {
        const target = document.querySelector(`[data-report-sentence="${step.key}"]`);
        document.querySelectorAll(".report-sentence").forEach((el) => el.classList.remove("highlight"));
        if (target) target.classList.add("highlight");
        if (reportAiMessages) {
          const msg = document.createElement("div");
          msg.className = "report-ai-message";
          msg.textContent = step.message;
          reportAiMessages.appendChild(msg);
          reportAiMessages.scrollTop = reportAiMessages.scrollHeight;
        }
        if (idx === steps.length - 1 && reportAiStatus) {
          reportAiStatus.textContent = "Summary ready";
        }
      }, 1400 + idx * 1400)
    );
  });
};

const setActiveModeButton = (modeKey) => {
  modeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.dashboardMode === modeKey);
  });
};

const addMessage = (text, role) => {
  if (visualsOnly) return;
  const message = document.createElement("div");
  message.className = `message ${role}`;
  message.textContent = text;
  aiBody.appendChild(message);
  aiBody.scrollTop = aiBody.scrollHeight;
};

const buildSuggestions = (message = "") => {
  const text = message.toLowerCase();
  const fallback = [
    "Show key drivers behind this change",
    "Compare to the previous quarter",
    "Highlight any outliers or risks"
  ];

  if (text.includes("revenue") || text.includes("margin")) {
    return [
      "Break revenue down by facility",
      "Compare net revenue vs operating margin",
      "Show month-over-month change"
    ];
  }
  if (text.includes("payer") || text.includes("mix")) {
    return [
      "Show payer mix by facility",
      "Highlight Medicaid share changes",
      "Compare payer mix to last quarter"
    ];
  }
  if (text.includes("readmission") || text.includes("quality") || text.includes("safety")) {
    return [
      "Compare readmissions by facility",
      "Overlay LOS vs readmission trend",
      "List top quality risks this month"
    ];
  }
  if (text.includes("operations") || text.includes("throughput") || text.includes("staffing")) {
    return [
      "Show ED wait vs staffing variance",
      "Compare bed turnover by facility",
      "Highlight operational bottlenecks"
    ];
  }
  if (text.includes("care gap") || text.includes("population")) {
    return [
      "Break care gaps by segment",
      "Show top 3 gaps trending up",
      "Compare care gaps to last month"
    ];
  }
  if (text.includes("facility") || text.includes("benchmark")) {
    return [
      "Rank facilities by margin",
      "Add quality score trend by site",
      "Flag sites below target thresholds"
    ];
  }
  return fallback;
};

const renderSuggestions = (suggestions = []) => {
  if (visualsOnly || !aiBody) return;
  const wrapper = document.createElement("div");
  wrapper.className = "message ai suggestion-block";
  wrapper.innerHTML = `
    <div class="suggestion-text">Want to develop this further?</div>
    <div class="suggestion-pills">
      ${suggestions
        .slice(0, 3)
        .map(
          (suggestion) =>
            `<button class="suggestion-pill" type="button" data-suggestion="${suggestion.replace(
              /"/g,
              "&quot;"
            )}">${suggestion}</button>`
        )
        .join("")}
    </div>
  `;
  aiBody.appendChild(wrapper);
  aiBody.scrollTop = aiBody.scrollHeight;
};

const setMode = (mode) => {
  const isChat = mode === "chat";
  const isHome = mode === "home";
  const isChatKit = mode === "chatkit";
  aiPanel.dataset.mode = mode;
  aiChat.hidden = !isChat;
  aiHome.hidden = !isHome;
  if (aiChatKit) aiChatKit.hidden = !isChatKit;
  if (isChat) setTimeout(() => aiChatMessage.focus(), 0);
  if (isHome) setTimeout(() => aiMessage.focus(), 0);
};

const togglePanel = (open) => {
  aiPanel.classList.toggle("open", open);
  aiPanel.setAttribute("aria-hidden", String(!open));
  document.body.classList.toggle("ai-open", open);
  if (actionDock) actionDock.style.display = open ? "none" : "inline-flex";
  if (open) {
    const hasHistory = aiBody.children.length > 0;
    setMode(hasHistory ? "chat" : "home");
    initChatKit();
  }
};

aiFab.addEventListener("click", () => togglePanel(true));
aiClose.addEventListener("click", () => togglePanel(false));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") togglePanel(false);
});

if (window.lucide && window.lucide.createIcons) {
  window.lucide.createIcons();
} else {
  window.addEventListener("load", () => {
    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  });
}

if (notifyToggle && notifyPopover) {
  const closeNotify = () => {
    notifyPopover.hidden = true;
    notifyToggle.setAttribute("aria-expanded", "false");
  };

  notifyToggle.addEventListener("click", (event) => {
    event.stopPropagation();
    const nextOpen = notifyPopover.hidden;
    notifyPopover.hidden = !nextOpen;
    notifyToggle.setAttribute("aria-expanded", String(nextOpen));
  });

  document.addEventListener("click", (event) => {
    if (!notifyPopover.hidden && !notifyPopover.contains(event.target) && event.target !== notifyToggle) {
      closeNotify();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNotify();
  });
}

if (reportsToggle && reportsPopover) {
  const closeReports = () => {
    reportsPopover.hidden = true;
    reportsToggle.setAttribute("aria-expanded", "false");
  };

  const closeReportsBtn = reportsPopover.querySelector(".reports-close");
  closeReportsBtn?.addEventListener("click", () => closeReports());

  reportsToggle.addEventListener("click", (event) => {
    event.stopPropagation();
    const nextOpen = reportsPopover.hidden;
    reportsPopover.hidden = !nextOpen;
    reportsToggle.setAttribute("aria-expanded", String(nextOpen));
  });

  document.addEventListener("click", (event) => {
    if (!reportsPopover.hidden && !reportsPopover.contains(event.target) && event.target !== reportsToggle) {
      closeReports();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeReports();
  });
}

// Ensure a predictable initial state.
setMode("home");
loadData().then(() => {
  updateNotifyPanel();
  renderDashboard("executive");
});

const syncSelects = () => {
  if (preferences.vizType === "kpi") preferences.vizType = "table";
  if (dataSelect) dataSelect.value = preferences.dataKey;
  if (chatDataSelect) chatDataSelect.value = preferences.dataKey;
  if (vizSelect) vizSelect.value = preferences.vizType;
  if (chatVizSelect) chatVizSelect.value = preferences.vizType;
};

const revealDashboardBlocks = () => {
  const blocks = document.querySelectorAll(
    ".content .topbar, .content .section-header, .content .kpi, .content .card"
  );
  blocks.forEach((el, idx) => {
    el.classList.add("fade-in");
    el.style.animationDelay = `${idx * 60}ms`;
  });
};

const handleSelectChange = (event) => {
  const target = event.target;
  if (!target) return;

  if (target === dataSelect || target === chatDataSelect) {
    preferences.dataKey = target.value;
  }

  if (target === vizSelect || target === chatVizSelect) {
    preferences.vizType = target.value === "kpi" ? "table" : target.value;
  }

  syncSelects();
};

dataSelect?.addEventListener("change", handleSelectChange);
vizSelect?.addEventListener("change", handleSelectChange);
chatDataSelect?.addEventListener("change", handleSelectChange);
chatVizSelect?.addEventListener("change", handleSelectChange);
syncSelects();
revealDashboardBlocks();

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const mode = button.dataset.dashboardMode || "executive";
    setActiveModeButton(mode);
    if (mode === "custom") return;
    renderDashboard(mode);
  });
});

document.querySelectorAll(".reports-file").forEach((item) => {
  item.addEventListener("click", () => {
    const title = item.querySelector(".reports-file-name")?.textContent?.trim() || "Report";
    openReportOverlay(title);
  });
});

document.querySelectorAll("[data-report-close]").forEach((btn) => {
  btn.addEventListener("click", closeReportOverlay);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && reportOverlay && !reportOverlay.hidden) {
    closeReportOverlay();
  }
});

const getChatKitUserId = () => {
  const key = "chatkit_user_id";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const next =
    (typeof crypto !== "undefined" && crypto.randomUUID && crypto.randomUUID()) ||
    `user-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(key, next);
  return next;
};

const initChatKit = async () => {
  if (!chatkitRoot || chatkitInitAttempted) return;
  chatkitInitAttempted = true;

  try {
    const configRes = await fetch("/api/chatkit/config");
    const config = await configRes.json();
    chatkitEnabled = Boolean(config.enabled);

    if (!chatkitEnabled) {
      if (chatkitFallback) chatkitFallback.hidden = false;
      return;
    }

    if (chatkitFallback) chatkitFallback.hidden = true;
    setMode("chatkit");

    const user = getChatKitUserId();

    const tryInit = () => {
      if (!chatkitRoot.setOptions) return false;
      chatkitRoot.setOptions({
        api: {
          async getClientSecret() {
            const response = await fetch("/api/chatkit/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ user })
            });
            const payload = await response.json();
            if (payload.error) {
              throw new Error(payload.error);
            }
            return payload.client_secret;
          }
        }
      });
      chatkitInitialized = true;
      return true;
    };

    if (!tryInit()) {
      const interval = setInterval(() => {
        if (tryInit()) clearInterval(interval);
      }, 200);
      setTimeout(() => clearInterval(interval), 6000);
    }
  } catch (error) {
    console.warn("ChatKit init failed:", error);
    if (chatkitFallback) chatkitFallback.hidden = false;
  }
};

const buildWidgetCard = (widget) => {
  const card = document.createElement("div");
  card.className = "card ai-widget-card";
  const showInsightsFlag = showInsights;

  const normalizeWidget = (input) => {
    if (!input || input.type !== "kpi") return input;
    return {
      type: "table",
      title: input.title || "Summary",
      data: {
        value: null,
        trend: null,
        labels: null,
        series: null,
        columns: ["Metric", "Value"],
        rows: [[input.title || "Value", input.data?.value ?? ""]],
        notes: input.data?.trend ? [input.data.trend] : null
      }
    };
  };

  widget = normalizeWidget(widget);

  const formatCompact = (value) => {
    if (value === null || value === undefined || Number.isNaN(value)) return "";
    const abs = Math.abs(value);
    if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
    if (abs >= 100) return `${value.toFixed(0)}`;
    if (abs >= 10) return `${value.toFixed(1)}`;
    return `${value.toFixed(2)}`;
  };

  const formatPercent = (value) => {
    if (!Number.isFinite(value)) return "";
    const rounded = Math.abs(value) >= 10 ? value.toFixed(0) : value.toFixed(1);
    return `${rounded}%`;
  };

  const buildLineInsights = (labels, series) => {
    if (!series.length) return { context: "", summary: "" };
    const first = series[0];
    const last = series[series.length - 1];
    const change = last - first;
    const pct = first !== 0 ? (change / first) * 100 : null;
    const dir = change > 0 ? "upward" : change < 0 ? "downward" : "flat";
    const maxVal = Math.max(...series);
    const minVal = Math.min(...series);
    const maxIdx = series.indexOf(maxVal);
    const minIdx = series.indexOf(minVal);
    const firstLabel = labels[0] || "start";
    const lastLabel = labels[labels.length - 1] || "end";
    const maxLabel = labels[maxIdx] || `P${maxIdx + 1}`;
    const minLabel = labels[minIdx] || `P${minIdx + 1}`;

    const context = `Context: ${widget.title} moves ${dir} from ${firstLabel} to ${lastLabel}.`;
    const summary =
      `Summary: ${dir} change of ${formatCompact(change)}${pct !== null ? ` (${formatPercent(pct)})` : ""}. ` +
      `Peak at ${maxLabel} (${formatCompact(maxVal)}), low at ${minLabel} (${formatCompact(minVal)}).`;

    return { context, summary };
  };

  const buildBarInsights = (labels, series) => {
    if (!series.length) return { context: "", summary: "" };
    const maxVal = Math.max(...series);
    const maxIdx = series.indexOf(maxVal);
    const total = series.reduce((sum, val) => sum + (Number(val) || 0), 0);
    const topLabel = labels[maxIdx] || `P${maxIdx + 1}`;
    const share = total > 0 ? (maxVal / total) * 100 : null;
    const context = `Context: ${widget.title} compares ${labels.length} categories.`;
    const summary =
      `Summary: ${topLabel} leads at ${formatCompact(maxVal)}` +
      `${share !== null ? ` (${formatPercent(share)} of total)` : ""}.`;
    return { context, summary };
  };

  if (widget.type === "kpi") {
    card.innerHTML = `
      <div class="card-header"><h3>${widget.title}</h3></div>
      <strong style="font-size: 28px">${widget.data.value ?? ""}</strong>
      <p class="trend up">${widget.data.trend ?? ""}</p>
    `;
  }

  if (widget.type === "note") {
    const notes = (widget.data.notes || []).map((note) => `<li>${note}</li>`).join("");
    card.innerHTML = `
      <div class="card-header"><h3>${widget.title}</h3></div>
      <ul class="list">${notes}</ul>
    `;
  }

  if (widget.type === "bar") {
    const labels = widget.data.labels || [];
    const series = widget.data.series || [];
    const bars = labels
      .map((label, idx) => {
        const value = series[idx] ?? 0;
        return `
          <div class="bar" style="--value: ${Math.min(value, 100)}%">
            <span>${label}</span>
            <strong>${value}</strong>
          </div>
        `;
      })
      .join("");

    const insights = buildBarInsights(labels, series);
    const insightHtml = showInsightsFlag
      ? `
      <div class="ai-insight">
        <p class="ai-context">${insights.context}</p>
        <p class="ai-summary">${insights.summary}</p>
      </div>
    `
      : "";
    card.innerHTML = `
      <div class="card-header"><h3>${widget.title}</h3></div>
      <div class="bar-chart">${bars}</div>
      ${insightHtml}
    `;
  }

  if (widget.type === "line") {
    const labels = widget.data.labels || [];
    const series = (widget.data.series || []).map((value) => Number(value) || 0);
    const width = 640;
    const height = 220;
    const pad = { top: 16, right: 16, bottom: 40, left: 46 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;
    const count = Math.max(series.length, 1);
    let min = Math.min(...series, 0);
    let max = Math.max(...series, 1);
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const range = max - min;

    const scaleX = (idx) => pad.left + (idx / (count - 1 || 1)) * innerW;
    const scaleY = (val) => pad.top + innerH - ((val - min) / range) * innerH;

    const points = series.map((value, idx) => `${scaleX(idx)} ${scaleY(value)}`).join(" ");
    const areaPath =
      `M${pad.left} ${pad.top + innerH} ` +
      series.map((value, idx) => `L${scaleX(idx)} ${scaleY(value)}`).join(" ") +
      ` L${pad.left + innerW} ${pad.top + innerH} Z`;

    const yTicks = 4;
    const formatVal = (val) => {
      if (Math.abs(val) >= 1000) return `${(val / 1000).toFixed(1)}k`;
      if (Math.abs(val) >= 100) return `${val.toFixed(0)}`;
      return `${val.toFixed(1)}`;
    };
    const gridLines = Array.from({ length: yTicks + 1 })
      .map((_, idx) => {
        const y = pad.top + (innerH / yTicks) * idx;
        const value = max - (range / yTicks) * idx;
        return `
          <g class="ai-line-grid">
            <line x1="${pad.left}" y1="${y}" x2="${pad.left + innerW}" y2="${y}" />
            <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end">${formatVal(value)}</text>
          </g>
        `;
      })
      .join("");

    const xLabels = labels.length ? labels : series.map((_, idx) => `P${idx + 1}`);
    const step = Math.max(1, Math.ceil(xLabels.length / 6));
    const xTicks = xLabels
      .map((label, idx) => {
        if (idx % step !== 0 && idx !== xLabels.length - 1) return "";
        const x = scaleX(idx);
        const y = pad.top + innerH + 18;
        return `<text class="ai-line-xlabel" x="${x}" y="${y}" text-anchor="middle">${label}</text>`;
      })
      .join("");

    const insights = buildLineInsights(xLabels, series);
    const insightHtml = showInsightsFlag
      ? `
      <div class="ai-insight">
        <p class="ai-context">${insights.context}</p>
        <p class="ai-summary">${insights.summary}</p>
      </div>
    `
      : "";
    card.innerHTML = `
      <div class="card-header"><h3>${widget.title}</h3></div>
      <div class="ai-line-chart">
        <svg viewBox="0 0 ${width} ${height}" aria-label="Line chart">
          <defs>
            <linearGradient id="lineFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.35" />
              <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaPath}" fill="url(#lineFill)" />
          <polyline fill="none" stroke="var(--accent)" stroke-width="3" points="${points}" />
          ${series
            .map((value, idx) => `<circle class="ai-line-dot" cx="${scaleX(idx)}" cy="${scaleY(value)}" r="3" />`)
            .join("")}
          ${xTicks}
        </svg>
      </div>
      ${insightHtml}
    `;
  }

  if (widget.type === "table") {
    const columns = widget.data.columns || [];
    const rows = widget.data.rows || [];
    const header = `<div class="row" style="font-weight: 600">${columns
      .map((col) => `<span>${col}</span>`)
      .join("")}</div>`;
    const body = rows
      .map(
        (row) => `<div class="row">${row.map((cell) => `<span>${cell}</span>`).join("")}</div>`
      )
      .join("");

    card.innerHTML = `
      <div class="card-header"><h3>${widget.title}</h3></div>
      <div class="ai-table">${header}${body}</div>
    `;
  }

  return card;
};

const renderWidgets = (widgets) => {
  widgetTarget.innerHTML = "";

  if (!widgets || widgets.length === 0) {
    const empty = document.createElement("div");
    empty.className = "card placeholder";
    empty.innerHTML = "<h3>No widgets returned</h3><p>Try a different prompt.</p>";
    widgetTarget.appendChild(empty);
    return;
  }

  const widget = widgets[0];
  widgetTarget.appendChild(buildWidgetCard(widget));
};

const renderWidgetsToChat = (widgets) => {
  if (!widgets || widgets.length === 0) return;

  if (visualsOnly) {
    aiBody.innerHTML = "";
  }

  const wrapper = document.createElement("div");
  wrapper.className = "message ai widgets";
  const widget = widgets[0];
  wrapper.appendChild(buildWidgetCard(widget));
  aiBody.appendChild(wrapper);
  aiBody.scrollTop = aiBody.scrollHeight;
};

const buildFallbackWidget = (prefs = {}) => {
  if (!dataStore) return null;
  const dataKey = prefs.dataKey || "auto";
  const vizType = prefs.vizType || "auto";

  const months = dataStore?.trends?.months || [];
  const netRevenue = dataStore?.trends?.netRevenue || [];
  const readm = dataStore?.trends?.readmissionRate || [];
  const payer = dataStore?.payerMix || [];
  const facilities = dataStore?.facilities || [];
  const serviceLines = dataStore?.serviceLines || [];
  const quality = dataStore?.quality || [];
  const operations = dataStore?.operations || {};
  const revenueCycle = dataStore?.revenueCycle || {};
  const careGaps = dataStore?.careGaps || [];
  const kpis = dataStore?.kpis || {};

  const makeLine = (title, labels, series) => ({
    type: "line",
    title,
    data: { labels, series }
  });
  const makeBar = (title, labels, series) => ({
    type: "bar",
    title,
    data: { labels, series }
  });

  const chooseViz = (labels, series) => {
    if (vizType === "line") return makeLine("Trend", labels, series);
    if (vizType === "bar") return makeBar("Comparison", labels, series);
    return makeLine("Trend", labels, series);
  };

  if (dataKey === "trends" || dataKey === "auto") {
    if (months.length && netRevenue.length) {
      return makeLine("Net Revenue Trend", months, netRevenue);
    }
    if (months.length && readm.length) {
      return makeLine("Readmission Rate Trend", months, readm);
    }
  }

  if (dataKey === "payerMix" && payer.length) {
    return makeBar(
      "Payer Mix (%)",
      payer.map((p) => p.payer),
      payer.map((p) => p.share)
    );
  }

  if (dataKey === "facilities" && facilities.length) {
    return makeBar(
      "Facility Margins",
      facilities.map((f) => f.name),
      facilities.map((f) => f.margin)
    );
  }

  if (dataKey === "serviceLines" && serviceLines.length) {
    return makeBar(
      "Service Line Discharges",
      serviceLines.map((s) => s.service),
      serviceLines.map((s) => s.discharges)
    );
  }

  if (dataKey === "quality" && quality.length) {
    return makeBar(
      "Quality Metrics",
      quality.map((q) => q.metric),
      quality.map((q) => q.value)
    );
  }

  if (dataKey === "operations") {
    return makeBar(
      "Operations Snapshot",
      ["ED Wait", "Bed Turnover", "Staffing Var", "Overtime"],
      [
        operations.edWaitTimeMinutes ?? 0,
        operations.bedTurnoverHours ?? 0,
        Math.abs(operations.staffingVariancePct ?? 0),
        operations.overtimeHours ?? 0
      ]
    );
  }

  if (dataKey === "revenueCycle") {
    return makeBar(
      "Revenue Cycle KPIs",
      ["Clean Claims", "Days in AR", "First Pass", "Denial Rate"],
      [
        revenueCycle.claimsCleanRate ?? 0,
        revenueCycle.daysInAr ?? 0,
        revenueCycle.firstPassYield ?? 0,
        revenueCycle.denialRate ?? 0
      ]
    );
  }

  if (dataKey === "careGaps" && careGaps.length) {
    return makeBar(
      "Care Gaps (Members)",
      careGaps.map((g) => g.gap),
      careGaps.map((g) => g.members)
    );
  }

  if (dataKey === "kpis") {
    return makeBar(
      "KPI Snapshot",
      ["Operating Margin", "Avg LOS", "Readmission"],
      [kpis.operatingMargin ?? 0, kpis.averageLosDays ?? 0, kpis.readmissionRate ?? 0]
    );
  }

  if (months.length && netRevenue.length) {
    return makeLine("Net Revenue Trend", months, netRevenue);
  }
  if (payer.length) {
    return makeBar(
      "Payer Mix (%)",
      payer.map((p) => p.payer),
      payer.map((p) => p.share)
    );
  }

  return null;
};

const sendMessage = async (message) => {
  try {
    addMessage(message, "user");
    addMessage("Thinking...", "ai");

    if (!dataStore) {
      await loadData();
    }

    const effectivePreferences = { ...preferences };

    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, data: dataStore, preferences: effectivePreferences })
    });

    const payload = await response.json();
    const lastMessage = aiBody.lastElementChild;

    if (payload.error) {
      if (lastMessage) {
        lastMessage.textContent = payload.message || payload.error;
      }
      return;
    }

    const widgets = Array.isArray(payload.widgets) ? payload.widgets : [];
    const answer = payload.answer_text || payload.message || "Here you go.";

    if (lastMessage) lastMessage.textContent = answer;

    if ((payload.kind === "widgets" || payload.kind === "both") && widgets.length) {
      renderWidgets(widgets);
      renderWidgetsToChat(widgets);
    }

    renderSuggestions(buildSuggestions(message));
  } catch (error) {
    const lastMessage = aiBody.lastElementChild;
    if (lastMessage) lastMessage.textContent = "Something went wrong.";
  }
};

const autosizeTextarea = (el) => {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
};

aiMessage.addEventListener("input", () => autosizeTextarea(aiMessage));
autosizeTextarea(aiMessage);

aiForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = aiMessage.value.trim();
  if (!message) return;
  aiMessage.value = "";
  autosizeTextarea(aiMessage);
  setMode("chat");
  await sendMessage(message);
});

aiChatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = aiChatMessage.value.trim();
  if (!message) return;
  aiChatMessage.value = "";
  await sendMessage(message);
});

aiChips?.addEventListener("click", (event) => {
  const btn = event.target?.closest?.("button.ai-chip");
  if (!btn) return;
  aiMessage.value = btn.textContent.trim();
  autosizeTextarea(aiMessage);
  aiMessage.focus();
});

aiBody?.addEventListener("click", (event) => {
  const btn = event.target?.closest?.(".suggestion-pill");
  if (!btn) return;
  const suggestion = btn.dataset.suggestion || btn.textContent.trim();
  if (!suggestion) return;
  setMode("chat");
  sendMessage(suggestion);
});
