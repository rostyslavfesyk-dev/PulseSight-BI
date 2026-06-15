const byId = (id) => document.getElementById(id);

const seedFromString = (value) => {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const mulberry32 = (seed) => {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};

const formatPercent = (value, digits = 1) => `${value.toFixed(digits)}%`;

const formatCurrency = (value) => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  return `$${value.toLocaleString()}`;
};

const formatDate = (date) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);

const randBetween = (rng, min, max, digits = 1) =>
  Number((min + rng() * (max - min)).toFixed(digits));

const buildFacilities = (rng) => {
  const names = [
    "Northview Medical",
    "Harborline",
    "Eastwood Memorial",
    "Cedar Ridge",
    "Summit Regional",
    "Lakeside Point"
  ];
  return names.slice(0, 5).map((name) => ({
    name,
    margin: randBetween(rng, 1.8, 7.6, 1),
    readmit: randBetween(rng, 8.4, 12.9, 1),
    los: randBetween(rng, 4.2, 6.8, 1),
    quality: randBetween(rng, 86, 96, 0)
  }));
};

const REPORT_TEMPLATES = {
  "Health Equity Dashboards": {
    tag: "Population Equity",
    owner: "Equity Steering Committee",
    summary: [
      "Equity gaps remain concentrated in high-deprivation neighborhoods with higher ED utilization.",
      "Preventable readmissions are trending down in two priority segments after outreach expansion.",
      "Access barriers persist for language and transportation, impacting preventive screenings."
    ],
    findings: [
      "Black and Hispanic patients show a 1.6x higher avoidable admission rate vs system average.",
      "SDOH screening completion rose to 78% but follow-up services lag by 14 points.",
      "Primary care appointment wait times exceed 21 days in three zip clusters."
    ],
    actions: [
      "Expand community health worker coverage for top five risk corridors.",
      "Scale bilingual care navigation for diabetic patients.",
      "Launch transportation pilots tied to appointment adherence."
    ],
    chartTitle: "Equity Gap Index (Last 6 Months)",
    chartType: "line",
    kpis: (rng) => [
      { label: "Equity Gap Index", value: randBetween(rng, 12, 18, 1), meta: "Target < 10" },
      { label: "SDOH Screen Rate", value: formatPercent(randBetween(rng, 72, 84, 1)), meta: "Top quartile" },
      { label: "Avoidable ED Visits", value: randBetween(rng, 820, 1150, 0), meta: "Monthly" },
      { label: "Care Navigation Reach", value: formatPercent(randBetween(rng, 58, 72, 1)), meta: "Priority cohort" }
    ]
  },
  "Readmissions & Length of Stay": {
    tag: "Clinical Utilization",
    owner: "Care Management",
    summary: [
      "30-day readmissions improved across four service lines, led by heart failure and COPD.",
      "LOS variance is driven by discharge delays in SNF placements and imaging backlogs.",
      "Two facilities show sustained gains after case management staffing changes."
    ],
    findings: [
      "Heart failure readmissions fell 1.2 points after post-discharge call expansion.",
      "LOS for ortho DRGs is 0.8 days above benchmark.",
      "Observation stays are up 9% driven by ED boarding."
    ],
    actions: [
      "Expand weekend discharge coverage in high-volume units.",
      "Standardize SNF placement handoff checklist.",
      "Deploy LOS dashboard to unit managers weekly."
    ],
    chartTitle: "Readmission & LOS Trend",
    chartType: "line",
    kpis: (rng) => [
      { label: "30-Day Readmit", value: formatPercent(randBetween(rng, 8.4, 11.2, 1)), meta: "Target 9%" },
      { label: "Average LOS", value: `${randBetween(rng, 4.6, 6.2, 1)} days`, meta: "Benchmark 5.1" },
      { label: "Discharge Before Noon", value: formatPercent(randBetween(rng, 34, 48, 1)), meta: "Goal 40%" },
      { label: "Avoidable Readmits", value: formatPercent(randBetween(rng, 14, 20, 1)), meta: "Top DRGs" }
    ]
  },
  "Predictive Risk & Cost Bloomers": {
    tag: "Predictive Modeling",
    owner: "Analytics Lab",
    summary: [
      "Risk models identify a concentrated cohort driving avoidable spend and utilization spikes.",
      "High-risk flags align with care gap closures in chronic disease programs.",
      "Proactive interventions lowered projected ED use in the top risk decile."
    ],
    findings: [
      "Top 5% risk cohort accounts for 41% of projected avoidable costs.",
      "Model AUC holds at 0.82 with strong calibration for CHF and CKD.",
      "Care gap closure rate improved 11 points with targeted outreach."
    ],
    actions: [
      "Integrate risk scores into daily inpatient rounds.",
      "Automate referrals to care management for top-decile patients.",
      "Pilot outreach cadence optimization for high-risk diabetics."
    ],
    chartTitle: "Risk Cohort Cost Impact",
    chartType: "bars",
    kpis: (rng) => [
      { label: "High-Risk Patients", value: randBetween(rng, 920, 1280, 0), meta: "Flagged this month" },
      { label: "Projected Avoidable Cost", value: formatCurrency(randBetween(rng, 9.8, 14.2, 1) * 1_000_000), meta: "Annualized" },
      { label: "Model AUC", value: randBetween(rng, 0.78, 0.86, 2), meta: "CHF + COPD" },
      { label: "Intervention Acceptance", value: formatPercent(randBetween(rng, 48, 62, 1)), meta: "Top decile" }
    ]
  },
  "Multi-Hospital Performance Pack": {
    tag: "System Performance",
    owner: "Executive Office",
    summary: [
      "System-wide margin recovered after service line adjustments and staffing optimization.",
      "Quality composite scores rose across inpatient and ambulatory lines.",
      "Two facilities lead market share growth in cardiology and orthopedics."
    ],
    findings: [
      "Operating margin improved 0.7 points with reduced agency usage.",
      "Outpatient access expanded by 6% with new scheduling capacity.",
      "Service line contribution margins vary by 4.2 points across sites."
    ],
    actions: [
      "Scale staffing playbook from top-performing facilities.",
      "Target cardiology growth in underserved corridors.",
      "Align supply chain contracts with highest-cost DRGs."
    ],
    chartTitle: "System Margin Trend",
    chartType: "line",
    kpis: (rng) => [
      { label: "Net Revenue", value: formatCurrency(randBetween(rng, 128, 156, 1) * 1_000_000), meta: "Quarter" },
      { label: "Operating Margin", value: formatPercent(randBetween(rng, 2.8, 5.2, 1)), meta: "Target 4%" },
      { label: "Quality Composite", value: randBetween(rng, 88, 95, 0), meta: "Index" },
      { label: "Market Share", value: formatPercent(randBetween(rng, 31, 36, 1)), meta: "Primary region" }
    ]
  },
  "Operational Performance Reports": {
    tag: "Operations",
    owner: "Operations Leadership",
    summary: [
      "OR block utilization rebounded after schedule optimization in three service lines.",
      "Bed turnover slowed by imaging and transport bottlenecks during peak hours.",
      "Provider productivity remains strong but variance exists across facilities."
    ],
    findings: [
      "OR turnover time improved 9 minutes after staffing shift changes.",
      "Bed turnaround exceeds 120 minutes in two hospitals.",
      "Clinic no-show rates are up 3.5 points in cardiology."
    ],
    actions: [
      "Deploy transport runners during 11am-3pm surge window.",
      "Rebalance OR block allocations weekly based on utilization.",
      "Pilot automated patient reminders for high no-show clinics."
    ],
    chartTitle: "Operational Throughput Snapshot",
    chartType: "bars",
    kpis: (rng) => [
      { label: "OR Utilization", value: formatPercent(randBetween(rng, 72, 84, 1)), meta: "Target 80%" },
      { label: "Turnaround Time", value: `${randBetween(rng, 86, 118, 0)} min`, meta: "Median" },
      { label: "Bed Turnover", value: `${randBetween(rng, 2.4, 3.2, 1)}x`, meta: "Per day" },
      { label: "Staffing Variance", value: formatPercent(randBetween(rng, -6, 4, 1)), meta: "Against plan" }
    ]
  }
};

const DATA_PACKS = {
  "Equity Slices": {
    title: "Equity Slices",
    description: "Segmented outcomes by race, payer, language, and geography."
  },
  "Clinical + Operational KPIs": {
    title: "Clinical + Operational KPIs",
    description: "LOS, readmissions, throughput, quality and utilization data."
  },
  "Geospatial Equity": {
    title: "Geospatial Equity",
    description: "SDOH indices layered with access and utilization by zip code."
  },
  "EHR + Integrations": {
    title: "EHR + Integrations",
    description: "Epic, claims, labs, scheduling, and revenue cycle feeds."
  },
  "Lab Packet": {
    title: "Lab Packet",
    description: "Volumes, implant usage, procedure mix, margins, outcomes."
  },
  "EHR Usage Efficiency": {
    title: "EHR Usage Efficiency",
    description: "Physician pajama time, in-basket load, documentation burden."
  }
};

const buildChartData = (rng, type) => {
  if (type === "bars") {
    return [
      { label: "Top Decile", value: randBetween(rng, 62, 86, 0) },
      { label: "Mid Decile", value: randBetween(rng, 38, 55, 0) },
      { label: "Lower Decile", value: randBetween(rng, 18, 32, 0) }
    ];
  }
  return Array.from({ length: 6 }, () => randBetween(rng, 8, 14, 1));
};

const buildSectionCards = (rng, dataPacks) => {
  const sections = [];

  if (dataPacks.includes("Equity Slices")) {
    sections.push({
      title: "Equity Slice Highlights",
      body:
        "Disparities are most pronounced in chronic disease management and preventive screenings.",
      bars: [
        { label: "Diabetes Control", value: randBetween(rng, 58, 72, 0) },
        { label: "Hypertension Control", value: randBetween(rng, 54, 68, 0) },
        { label: "Preventive Screening", value: randBetween(rng, 62, 78, 0) }
      ]
    });
  }

  if (dataPacks.includes("Clinical + Operational KPIs")) {
    sections.push({
      title: "Clinical KPI Watchlist",
      body: "Service lines with the largest month-over-month variance.",
      bars: [
        { label: "Cardiology", value: randBetween(rng, 64, 82, 0) },
        { label: "Orthopedics", value: randBetween(rng, 52, 74, 0) },
        { label: "Oncology", value: randBetween(rng, 58, 76, 0) }
      ]
    });
  }

  if (dataPacks.includes("Geospatial Equity")) {
    sections.push({
      title: "Geospatial Equity Signals",
      body: "Highest need corridors show elevated ED use and lower primary care access.",
      bars: [
        { label: "Zone A", value: randBetween(rng, 68, 82, 0) },
        { label: "Zone B", value: randBetween(rng, 52, 68, 0) },
        { label: "Zone C", value: randBetween(rng, 44, 62, 0) }
      ]
    });
  }

  if (dataPacks.includes("EHR + Integrations")) {
    sections.push({
      title: "Integration Coverage",
      body: "Key systems integrated into the analytics environment.",
      bars: [
        { label: "Epic ADT", value: randBetween(rng, 86, 96, 0) },
        { label: "Claims Feeds", value: randBetween(rng, 78, 90, 0) },
        { label: "Scheduling", value: randBetween(rng, 72, 88, 0) }
      ]
    });
  }

  if (dataPacks.includes("Lab Packet")) {
    sections.push({
      title: "Lab & Procedure Summary",
      body: "Volumes and margins highlight rising cath lab activity.",
      bars: [
        { label: "Cath Lab Volume", value: randBetween(rng, 68, 82, 0) },
        { label: "Implant Usage", value: randBetween(rng, 44, 60, 0) },
        { label: "Net Margin", value: randBetween(rng, 32, 48, 0) }
      ]
    });
  }

  if (dataPacks.includes("EHR Usage Efficiency")) {
    sections.push({
      title: "EHR Efficiency Signals",
      body: "Pajama time remains elevated in select specialties.",
      bars: [
        { label: "Pajama Time", value: randBetween(rng, 22, 34, 0) },
        { label: "In-Basket Load", value: randBetween(rng, 54, 68, 0) },
        { label: "Doc Time", value: randBetween(rng, 48, 62, 0) }
      ]
    });
  }

  return sections;
};

const buildReportPayload = ({ type, dataPacks }) => {
  const packs = dataPacks && dataPacks.length ? dataPacks : ["Clinical + Operational KPIs"];
  const dateKey = new Date().toISOString().slice(0, 10);
  const seedKey = `${type}|${packs.join(",")}|${dateKey}`;
  const rng = mulberry32(seedFromString(seedKey));

  const template = REPORT_TEMPLATES[type] || REPORT_TEMPLATES["Multi-Hospital Performance Pack"];
  const kpis = template.kpis(rng);
  const facilities = buildFacilities(rng);
  const chartData = buildChartData(rng, template.chartType);
  const sections = buildSectionCards(rng, packs);

  const reportId = `RC-${Math.floor(randBetween(rng, 6020, 8790, 0))}`;
  const periodOptions = ["FY2026 Q1", "FY2026 Q2", "Rolling 90 Days", "FY2026 YTD"];
  const period = periodOptions[Math.floor(rng() * periodOptions.length)];

  return {
    meta: {
      title: type,
      tag: template.tag,
      owner: template.owner,
      reportId,
      period,
      system: "RenalCare Health System",
      generated: formatDate(new Date()),
      dataPacks: packs
    },
    summary: template.summary,
    findings: template.findings,
    actions: template.actions,
    kpis,
    facilities,
    chart: { title: template.chartTitle, type: template.chartType, data: chartData },
    sections,
    sources: [
      { name: "Epic EHR", status: "Synced 2 hrs ago" },
      { name: "Claims Feeds", status: "Daily refresh" },
      { name: "Lab Systems", status: "Near real-time" },
      { name: "Scheduling", status: "Every 6 hours" }
    ]
  };
};

const renderKpis = (kpis) => {
  const grid = byId("report-kpis");
  if (!grid) return;
  grid.innerHTML = "";
  kpis.forEach((kpi) => {
    const card = document.createElement("div");
    card.className = "report-kpi";
    const label = document.createElement("span");
    label.textContent = kpi.label;
    const value = document.createElement("strong");
    value.textContent = kpi.value;
    const meta = document.createElement("small");
    meta.textContent = kpi.meta;
    card.append(label, value, meta);
    grid.appendChild(card);
  });
};

const renderSummary = (summaryLines) => {
  const body = byId("report-summary-body");
  if (!body) return;
  body.innerHTML = "";
  summaryLines.forEach((line) => {
    const p = document.createElement("p");
    p.textContent = line;
    body.appendChild(p);
  });
};

const renderList = (items, targetId) => {
  const list = byId(targetId);
  if (!list) return;
  list.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    list.appendChild(li);
  });
};

const renderChart = (chart) => {
  const container = byId("report-chart");
  const title = byId("report-chart-title");
  if (!container) return;
  if (title) title.textContent = chart.title;
  container.innerHTML = "";

  if (chart.type === "bars") {
    const wrapper = document.createElement("div");
    wrapper.className = "report-mini-bars";
    chart.data.forEach((row) => {
      const line = document.createElement("div");
      line.className = "report-mini-row";
      const label = document.createElement("span");
      label.textContent = row.label;
      const bar = document.createElement("div");
      bar.className = "report-mini-bar";
      const fill = document.createElement("span");
      fill.style.width = `${row.value}%`;
      bar.appendChild(fill);
      const value = document.createElement("span");
      value.textContent = `${row.value}%`;
      line.append(label, bar, value);
      wrapper.appendChild(line);
    });
    container.appendChild(wrapper);
    return;
  }

  const width = 520;
  const height = 150;
  const pad = { top: 12, right: 12, bottom: 18, left: 12 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const values = chart.data;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((val, idx) => {
      const x = pad.left + (idx / (values.length - 1)) * innerW;
      const y = pad.top + innerH - ((val - min) / range) * innerH;
      return `${x},${y}`;
    })
    .join(" ");

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${chart.title}">
      <defs>
        <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.4" />
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
        </linearGradient>
      </defs>
      <polyline points="${points}" fill="none" stroke="#0f766e" stroke-width="3" />
      <polygon points="${pad.left},${pad.top + innerH} ${points} ${pad.left + innerW},${
    pad.top + innerH
  }" fill="url(#chartFill)" />
    </svg>
  `;
};

const renderDataPacks = (packs) => {
  const container = byId("report-data-packs-list");
  if (!container) return;
  container.innerHTML = "";
  const list = packs && packs.length ? packs : ["Core KPI Base"];
  list.forEach((pack) => {
    const pill = document.createElement("span");
    pill.className = "report-pill";
    pill.textContent = pack;
    container.appendChild(pill);
  });
};

const renderSources = (sources) => {
  const container = byId("report-source-grid");
  if (!container) return;
  container.innerHTML = "";
  sources.forEach((source) => {
    const row = document.createElement("div");
    row.className = "report-source";
    const name = document.createElement("span");
    name.textContent = source.name;
    const status = document.createElement("span");
    status.textContent = source.status;
    row.append(name, status);
    container.appendChild(row);
  });
};

const renderTable = (facilities) => {
  const container = byId("report-table");
  if (!container) return;
  container.innerHTML = "";

  const header = document.createElement("div");
  header.className = "report-table-row header";
  header.innerHTML = `
    <div>Facility</div>
    <div>Margin</div>
    <div>Readmit</div>
    <div>LOS</div>
    <div>Quality</div>
  `;
  container.appendChild(header);

  facilities.forEach((facility) => {
    const row = document.createElement("div");
    row.className = "report-table-row data";
    row.innerHTML = `
      <div>${facility.name}</div>
      <div>${formatPercent(facility.margin, 1)}</div>
      <div>${formatPercent(facility.readmit, 1)}</div>
      <div>${facility.los.toFixed(1)} days</div>
      <div>${facility.quality}</div>
    `;
    container.appendChild(row);
  });
};

const renderSections = (sections) => {
  const container = byId("report-sections");
  if (!container) return;
  container.innerHTML = "";
  sections.forEach((section) => {
    const card = document.createElement("div");
    card.className = "report-section-card";
    const title = document.createElement("h3");
    title.textContent = section.title;
    const body = document.createElement("p");
    body.textContent = section.body;
    card.append(title, body);

    if (section.bars && section.bars.length) {
      const bars = document.createElement("div");
      bars.className = "report-mini-bars";
      section.bars.forEach((barRow) => {
        const row = document.createElement("div");
        row.className = "report-mini-row";
        const label = document.createElement("span");
        label.textContent = barRow.label;
        const bar = document.createElement("div");
        bar.className = "report-mini-bar";
        const fill = document.createElement("span");
        fill.style.width = `${barRow.value}%`;
        bar.appendChild(fill);
        const value = document.createElement("span");
        value.textContent = `${barRow.value}%`;
        row.append(label, bar, value);
        bars.appendChild(row);
      });
      card.appendChild(bars);
    }

    container.appendChild(card);
  });
};

const renderReport = (payload) => {
  if (!payload) return;
  const { meta } = payload;

  byId("report-title").textContent = meta.title;
  byId("report-tag").textContent = meta.tag;
  byId("report-system").textContent = meta.system;
  byId("report-period").textContent = meta.period;
  byId("report-generated").textContent = meta.generated;
  byId("report-id").textContent = meta.reportId;
  byId("report-owner").textContent = meta.owner;
  byId("report-footer-system").textContent = meta.system;

  renderKpis(payload.kpis);
  renderSummary(payload.summary);
  renderList(payload.findings, "report-findings");
  renderList(payload.actions, "report-actions-list");
  renderChart(payload.chart);
  renderDataPacks(meta.dataPacks);
  renderSources(payload.sources);
  renderTable(payload.facilities);
  renderSections(payload.sections);
};

const loadPayload = () => {
  const stored = localStorage.getItem("reportPayload");
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed?.meta?.title) return parsed;
    } catch (error) {
      console.warn("Failed to parse stored report payload.");
    }
  }

  const params = new URLSearchParams(window.location.search);
  const type = params.get("type") || "Multi-Hospital Performance Pack";
  const data = params.get("data");
  const dataPacks = data ? data.split(",").map((item) => decodeURIComponent(item)) : Object.keys(DATA_PACKS);
  return buildReportPayload({ type: decodeURIComponent(type), dataPacks });
};

const payload = loadPayload();
renderReport(payload);
