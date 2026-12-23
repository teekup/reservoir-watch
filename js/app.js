/**
 * BBMB HydroAtlas — Application Controller
 * Minimal language · Heavy SVG · Real-time seasonal & gate simulation
 */
import { BBMB_DAMS, DAM_SCIENCE, MONTHS, getDamSnapshot } from './data.js';
import { fmtElev, fmtVol, fmtFlow, fmtFlowNum, flowUnit, fmtMw, fmtDelta } from './units.js';
import { renderTelemetryStrip } from './svg-gauges.js';
import { renderCascadeSvg } from './svg-cascade.js';
import { renderMiniDamSvg, renderCutawaySvg, renderCutawayCard } from './svg-dams.js';
import { renderBasinMapSvg } from './svg-map.js';
import { renderHydrographSvg, renderInflowOutflowSvg, renderSankeySvg, renderPowerhouseSvg } from './svg-charts.js';
import { computeAlerts, renderAlertsGrid, renderGateSimulatorSvg, renderGateImpactSvg, renderOrgApparatusSvg } from './svg-ops.js';
import { interpolateEAC, elevFromAreaKm2, computeMassBalance, simulateFloodRouting } from './science.js';
import { renderGorgeElevationSvg, renderMassBalanceSvg, renderEacSedimentSvg, renderWeatherAndFloodSvg, renderNewsroomBriefHtml } from './svg-science.js';
import { mountTerrainMap, fly3DCameraPreset, fetchElevationProfile, fetchWeatherAndFlood, fetchGoogleFlood } from './maps-3d.js';
import { renderHomeHeroBanner, renderFriendlyDamCards, renderFloodEnsembleSvg, renderGoogleFloodHubCorridors, computeFloodRiskLevel } from './friendly.js';

const state = {
  view: 'cascade',
  unit: 'imperial', // 'imperial' (ft/TMC/cs) | 'metric' (m/BCM/m³s)
  monthIdx: 11,     // DEC 2026 default
  selectedDamId: 'bhakra',
  chartDamId: 'bhakra',
  allocMode: 'water',
  theme: 'dark',
  playing: false,
  playTimer: null,
  // Gate simulator state
  simDamId: 'bhakra',
  simLevelFt: 1616,
  simInflowCfs: 10800,
  simGateFt: 0,
  // 3D Terrain & Satellite Verifier state
  terrainDamId: 'bhakra',
  terrainMode: '3d',
  satAreaOverride: null,
  // Hydro-Met, Sedimentation & Flood Simulator state
  hydroDamId: 'bhakra',
  siltRegime: 'silted2026',
  floodGatePct: 20,
  rainMult: 1.0,
  // Google Flood Forecasting Hub state
  floodDamId: 'bhakra',
  ffRainMult: 1.0,
  ffGatePct: 20,
  googleFloodByDam: {},
  // Live fetched telemetry caches
  weatherByDam: {},
  elevByDam: {},
  lastTerrainKey: '',
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const damById = (id) => BBMB_DAMS.find((d) => d.id === id) || BBMB_DAMS[0];

/* ---------------- Rendering ---------------- */
function renderAll() {
  document.documentElement.setAttribute('data-theme', state.theme);
  $('#scrub-month').textContent = `${MONTHS[state.monthIdx]} 2026`;
  $('#month-slider').value = String(state.monthIdx);

  // Month tick highlights
  $$('.month-tick').forEach((el, i) => el.classList.toggle('active', i === state.monthIdx));

  // Unit toggle states
  $$('.unit-btn[data-unit]').forEach((b) => b.classList.toggle('active', b.dataset.unit === state.unit));
  $$('.unit-btn[data-alloc]').forEach((b) => b.classList.toggle('active', b.dataset.alloc === state.allocMode));

  // View tab states
  $$('.nav-tab').forEach((t) => t.classList.toggle('active', t.dataset.view === state.view));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${state.view}`));

  // Top telemetry strip (always visible)
  $('#telemetry-strip').innerHTML = renderTelemetryStrip(state.monthIdx, state.unit);

  // Alerts count & pill severity
  const alerts = computeAlerts(state.monthIdx, state.unit);
  const critCount = alerts.filter((a) => a.sev === 'crit').length;
  const watchCount = alerts.filter((a) => a.sev === 'watch').length;
  const pill = $('#btn-alerts');
  const activeCount = critCount + watchCount;
  $('#alert-count').textContent = String(activeCount);
  pill.classList.toggle('has-crit', critCount > 0);
  pill.classList.toggle('has-watch', critCount === 0 && watchCount > 0);

  // Render active view SVGs
  if (state.view === 'cascade') {
    const heroEl = $('#home-hero-banner');
    if (heroEl) heroEl.innerHTML = renderHomeHeroBanner(state.monthIdx, state.unit);
    const gridEl = $('#friendly-dams-grid');
    if (gridEl) {
      gridEl.innerHTML = renderFriendlyDamCards(state.monthIdx, state.unit, state.selectedDamId);
      $$('[data-jump-flood]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        state.floodDamId = b.dataset.jumpFlood;
        state.view = 'flood';
        renderAll();
      }));
      $$('[data-jump-3d]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        state.terrainDamId = b.dataset.jump3d;
        state.lastTerrainKey = '';
        state.view = 'terrain';
        renderAll();
      }));
      $$('[data-open-drawer]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        openDrawer(b.dataset.openDrawer);
      }));
    }
    $('#cascade-container').innerHTML = renderCascadeSvg(state.monthIdx, state.unit, state.selectedDamId);
  }

  if (state.view === 'flood') {
    renderFloodView();
  }

  if (state.view === 'dams') {
    $('#cutaway-grid').innerHTML = BBMB_DAMS.map((d, i) =>
      renderCutawayCard(d, getDamSnapshot(d, state.monthIdx), state.unit, i === 0)
    ).join('');
  }

  if (state.view === 'basin') {
    $('#map-container').innerHTML = renderBasinMapSvg(state.monthIdx, state.unit, state.selectedDamId);
    renderMapInspector();
  }

  if (state.view === 'history') {
    const dam = damById(state.chartDamId);
    $('#chart-title').textContent = `${dam.name.toUpperCase()} · 2026`;
    $('#chart-subtitle').textContent = `FRL ${fmtElev(dam.frlFt, state.unit, 0)} · DSL ${fmtElev(dam.dslFt, state.unit, 0)}`;
    $('#flow-unit-tag').textContent = flowUnit(state.unit).toUpperCase();
    $('#chart-dam-selector').innerHTML = BBMB_DAMS.map((d) =>
      `<button class="chip ${d.id === state.chartDamId ? 'active' : ''}" data-chart-dam="${d.id}">${d.code}</button>`
    ).join('');
    $('#hydrograph-container').innerHTML = renderHydrographSvg(dam, state.monthIdx);
    $('#inflow-outflow-container').innerHTML = renderInflowOutflowSvg(dam, state.monthIdx, state.unit);
  }

  if (state.view === 'share') {
    $('#sankey-container').innerHTML = renderSankeySvg(state.allocMode);
    $('#powerhouse-container').innerHTML = renderPowerhouseSvg(state.monthIdx);
  }

  if (state.view === 'ops') {
    $('#ops-alert-month').textContent = `${MONTHS[state.monthIdx]} 2026`;
    $('#ops-alert-dot').style.background = critCount > 0 ? 'var(--st-low)' : watchCount > 0 ? 'var(--st-watch)' : 'var(--st-high)';
    $('#alerts-grid').innerHTML = renderAlertsGrid(alerts);
    renderGateSim();
    $('#org-svg-container').innerHTML = renderOrgApparatusSvg();
  }

  if (state.view === 'terrain') {
    renderTerrainView();
  }

  if (state.view === 'hydromet') {
    renderHydroMetView();
  }

  // Refresh open drawer if visible
  if ($('#inspector-drawer').classList.contains('open')) {
    renderDrawerContent(damById(state.selectedDamId));
  }

  bindInteractiveNodes();
}

function renderMapInspector() {
  const dam = damById(state.selectedDamId);
  const s = getDamSnapshot(dam, state.monthIdx);
  $('#map-inspector').innerHTML = `
    <div class="cutaway-id">
      <span class="code-badge">${dam.code}</span>
      <div class="cutaway-title">
        <h3>${dam.name}</h3>
        <span>${dam.coords.lat.toFixed(4)}°N · ${dam.coords.lon.toFixed(4)}°E</span>
      </div>
    </div>
    ${renderMiniDamSvg(dam, s)}
    <div class="pin-kv-grid">
      <div class="pin-kv"><div class="pin-kv-k">LEVEL</div><div class="pin-kv-v" style="color:${s.status.color}">${fmtElev(s.elevFt, state.unit, 1)}</div></div>
      <div class="pin-kv"><div class="pin-kv-k">FILL</div><div class="pin-kv-v">${s.fillPct.toFixed(1)}%</div></div>
      <div class="pin-kv"><div class="pin-kv-k">STORAGE</div><div class="pin-kv-v">${fmtVol(s.liveStoredMcm, state.unit)}</div></div>
      <div class="pin-kv"><div class="pin-kv-k">HEADROOM</div><div class="pin-kv-v">${fmtElev(s.headroomFt, state.unit, 0)}</div></div>
      <div class="pin-kv"><div class="pin-kv-k">INFLOW</div><div class="pin-kv-v">${fmtFlowNum(s.inflowCfs, state.unit)} ${flowUnit(state.unit)}</div></div>
      <div class="pin-kv"><div class="pin-kv-k">OUTFLOW</div><div class="pin-kv-v">${fmtFlowNum(s.outflowCfs, state.unit)} ${flowUnit(state.unit)}</div></div>
    </div>
    <button class="btn-inspect" id="btn-map-inspect">OPEN CUTAWAY →</button>
  `;
  $('#btn-map-inspect').addEventListener('click', () => openDrawer(dam.id));
}

function renderGateSim() {
  const simDams = BBMB_DAMS.filter((d) => d.id !== 'sundernagar');
  const dam = simDams.find((d) => d.id === state.simDamId) || BBMB_DAMS[0];
  $('#gate-dam-meta').textContent = `${dam.code} · ${dam.spillwayGates} ${dam.type === 'barrage' ? 'BAYS' : 'RADIAL'}`;
  $('#gate-dam-selector').innerHTML = simDams.map((d) =>
    `<button class="chip ${d.id === dam.id ? 'active' : ''}" data-sim-dam="${d.id}">${d.code}</button>`
  ).join('');

  // Configure slider ranges to match chosen dam
  const slLvl = $('#sim-level');
  slLvl.min = String(Math.floor(dam.dslFt));
  slLvl.max = String(Math.ceil(dam.mwlFt));
  state.simLevelFt = Math.max(dam.dslFt, Math.min(dam.mwlFt, state.simLevelFt));
  slLvl.value = String(Math.round(state.simLevelFt));

  const slIn = $('#sim-inflow');
  const maxIn = dam.id === 'pandoh' ? 95000 : dam.id === 'nangal' ? 140000 : 180000;
  slIn.max = String(maxIn);
  state.simInflowCfs = Math.min(maxIn, state.simInflowCfs);
  slIn.value = String(state.simInflowCfs);

  const slGate = $('#sim-gate');
  slGate.value = String(state.simGateFt);

  $('#lbl-gate-level').textContent = fmtElev(state.simLevelFt, state.unit, 0);
  $('#lbl-gate-inflow').textContent = fmtFlow(state.simInflowCfs, state.unit);
  $('#lbl-gate-open').textContent = fmtElev(state.simGateFt, state.unit, 1);

  $('#gate-svg-container').innerHTML = renderGateSimulatorSvg(dam, state.simLevelFt, state.simInflowCfs, state.simGateFt, state.unit);
  $('#gate-impact-container').innerHTML = renderGateImpactSvg(dam, state.simLevelFt, state.simInflowCfs, state.simGateFt);

  const presets = [
    { id: 'dry',     label: 'DRY',           lvl: dam.dslFt + (dam.frlFt - dam.dslFt) * 0.25, inf: 8000,   gate: 0 },
    { id: 'normal',  label: 'DEC 2026',      lvl: getDamSnapshot(dam, state.monthIdx).elevFt, inf: getDamSnapshot(dam, state.monthIdx).inflowCfs, gate: 0 },
    { id: 'monsoon', label: 'MONSOON',       lvl: dam.frlFt - 4,                              inf: 68000,  gate: 1.5 },
    { id: 'flood',   label: '2025 FLOOD',    lvl: dam.frlFt + 2,                              inf: Math.min(maxIn, 128000), gate: 6.0 },
    { id: 'extreme', label: 'MAX SPILL',     lvl: dam.mwlFt - 1,                              inf: maxIn,  gate: 16.0 },
  ];
  $('#gate-presets').innerHTML = presets.map((p) =>
    `<button class="chip" data-preset="${p.id}">${p.label}</button>`
  ).join('');

  $$('#gate-presets .chip').forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      const p = presets[idx];
      state.simLevelFt = Math.round(p.lvl);
      state.simInflowCfs = Math.round(p.inf);
      state.simGateFt = p.gate;
      renderGateSim();
    });
  });

  $$('#gate-dam-selector .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.simDamId = btn.dataset.simDam;
      const nd = damById(state.simDamId);
      const ns = getDamSnapshot(nd, state.monthIdx);
      state.simLevelFt = Math.round(ns.elevFt);
      state.simInflowCfs = ns.inflowCfs;
      state.simGateFt = ns.elevFt >= nd.frlFt ? 2 : 0;
      renderGateSim();
    });
  });
}

/* ---------------- Inspector Drawer ---------------- */
function openDrawer(damId) {
  state.selectedDamId = damId;
  const dam = damById(damId);
  $('#drawer-code').textContent = dam.code;
  $('#drawer-name').textContent = dam.name;
  $('#drawer-sub').textContent = `${dam.reservoir} · ${dam.river} · ${dam.district}, ${dam.state}`;
  renderDrawerContent(dam);
  $('#inspector-drawer').classList.add('open');
  $('#drawer-backdrop').classList.add('open');
  $('#inspector-drawer').setAttribute('aria-hidden', 'false');
}

function closeDrawer() {
  $('#inspector-drawer').classList.remove('open');
  $('#drawer-backdrop').classList.remove('open');
  $('#inspector-drawer').setAttribute('aria-hidden', 'true');
}

function renderDrawerContent(dam) {
  const s = getDamSnapshot(dam, state.monthIdx);
  $('#drawer-body').innerHTML = `
    <div class="drawer-section">
      <div class="drawer-section-label">
        <span>CUTAWAY · ${MONTHS[state.monthIdx]} 2026</span>
        <span style="color:${s.status.color}">${s.status.label} · ${s.fillPct.toFixed(1)}%</span>
      </div>
      <div id="drawer-cutaway-svg">${renderCutawaySvg(dam, s, state.unit, 'drw')}</div>
    </div>

    <div class="drawer-kv">
      <div class="dkv"><div class="dkv-k">LEVEL</div><div class="dkv-v" style="color:${s.status.color}">${fmtElev(s.elevFt, state.unit, 1)}</div></div>
      <div class="dkv"><div class="dkv-k">FRL</div><div class="dkv-v">${fmtElev(dam.frlFt, state.unit, 0)}</div></div>
      <div class="dkv"><div class="dkv-k">DSL</div><div class="dkv-v">${fmtElev(dam.dslFt, state.unit, 0)}</div></div>
      <div class="dkv"><div class="dkv-k">LIVE STORED</div><div class="dkv-v">${fmtVol(s.liveStoredMcm, state.unit)}</div></div>
      <div class="dkv"><div class="dkv-k">LIVE CAP</div><div class="dkv-v">${fmtVol(dam.liveMcm, state.unit)}</div></div>
      <div class="dkv"><div class="dkv-k">GROSS CAP</div><div class="dkv-v">${fmtVol(dam.grossMcm, state.unit)}</div></div>
      <div class="dkv"><div class="dkv-k">INFLOW</div><div class="dkv-v">${fmtFlow(s.inflowCfs, state.unit)}</div></div>
      <div class="dkv"><div class="dkv-k">OUTFLOW</div><div class="dkv-v">${fmtFlow(s.outflowCfs, state.unit)}</div></div>
      <div class="dkv"><div class="dkv-k">VS 2025</div><div class="dkv-v ${s.deltaYrPct >= 0 ? 'delta-up' : 'delta-dn'}">${fmtDelta(s.deltaYrPct, ' pt')}</div></div>
      <div class="dkv"><div class="dkv-k">HEIGHT</div><div class="dkv-v">${dam.heightM} m</div></div>
      <div class="dkv"><div class="dkv-k">SPILLWAY</div><div class="dkv-v">${dam.spillwayGates} GATES</div></div>
      <div class="dkv"><div class="dkv-k">SILT LOSS</div><div class="dkv-v" style="color:var(--st-watch)">−${dam.siltLossPct}%</div></div>
    </div>

    ${dam.powerHouses.length ? `
      <div class="drawer-section">
        <div class="drawer-section-label"><span>POWER HOUSES</span><span>${fmtMw(dam.installedMw)}</span></div>
        <div class="ph-chip-list">
          ${dam.powerHouses.map((p) => `<div class="ph-chip"><div><strong>${p.name}</strong><br/><span>${p.units}</span></div><strong>${Math.round(p.mw)} MW</strong></div>`).join('')}
        </div>
      </div>
    ` : ''}

    <div class="drawer-section">
      <div class="drawer-section-label"><span>2026 CYCLE</span><span>${dam.code}</span></div>
      ${renderHydrographSvg(dam, state.monthIdx)}
    </div>

    ${dam.id !== 'sundernagar' ? `<button class="btn-inspect" id="btn-drawer-sim" style="width:100%">SIMULATE GATES →</button>` : ''}
  `;

  const simBtn = $('#btn-drawer-sim');
  if (simBtn) {
    simBtn.addEventListener('click', () => {
      state.simDamId = dam.id;
      state.simLevelFt = Math.round(s.elevFt);
      state.simInflowCfs = s.inflowCfs;
      state.simGateFt = s.elevFt >= dam.frlFt ? 2 : 0;
      state.view = 'ops';
      closeDrawer();
      renderAll();
    });
  }
}

/* ---------------- Tooltips & Click Delegation ---------------- */
function bindInteractiveNodes() {
  const tip = $('#svg-tooltip');
  const hideTip = () => tip.classList.remove('show');

  $$('[data-dam-id]').forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = '1';

    el.addEventListener('click', (e) => {
      const mJump = el.dataset.monthJump;
      if (mJump !== undefined) {
        state.monthIdx = Number(mJump);
        renderAll();
        return;
      }
      e.stopPropagation();
      const id = el.dataset.damId;
      state.selectedDamId = id;
      if (state.view === 'basin') {
        renderAll();
      } else {
        openDrawer(id);
      }
    });

    if (el.dataset.tipType === 'dam') {
      el.addEventListener('mouseenter', (e) => {
        const dam = damById(el.dataset.damId);
        const s = getDamSnapshot(dam, state.monthIdx);
        tip.innerHTML = `
          <div class="tt-head">${dam.code} · ${dam.name.toUpperCase()}</div>
          <div class="tt-row"><span>LEVEL</span><b>${fmtElev(s.elevFt, state.unit, 1)}</b></div>
          <div class="tt-row"><span>FILL</span><b style="color:${s.status.color}">${s.fillPct.toFixed(1)}%</b></div>
          <div class="tt-row"><span>IN / OUT</span><b>${fmtFlowNum(s.inflowCfs, state.unit)} / ${fmtFlowNum(s.outflowCfs, state.unit)}</b></div>
          ${dam.installedMw ? `<div class="tt-row"><span>POWER</span><b>${Math.round(s.mwActive)} MW</b></div>` : ''}
        `;
        tip.style.left = `${e.clientX}px`;
        tip.style.top = `${e.clientY}px`;
        tip.classList.add('show');
      });
      el.addEventListener('mousemove', (e) => {
        tip.style.left = `${e.clientX}px`;
        tip.style.top = `${e.clientY}px`;
      });
      el.addEventListener('mouseleave', hideTip);
    }

    if (el.dataset.tipType === 'month') {
      el.addEventListener('mouseenter', (e) => {
        const dam = damById(el.dataset.damId);
        const mi = Number(el.dataset.monthIdx);
        const r = dam.monthly2026[mi];
        tip.innerHTML = `
          <div class="tt-head">${dam.code} · ${MONTHS[mi]} 2026</div>
          <div class="tt-row"><span>2026</span><b>${r.fillPct.toFixed(1)}%</b></div>
          <div class="tt-row"><span>2025</span><b>${dam.monthly2025[mi]}%</b></div>
          <div class="tt-row"><span>AVG</span><b>${dam.monthlyAvg[mi]}%</b></div>
        `;
        tip.style.left = `${e.clientX}px`;
        tip.style.top = `${e.clientY}px`;
        tip.classList.add('show');
      });
      el.addEventListener('mousemove', (e) => {
        tip.style.left = `${e.clientX}px`;
        tip.style.top = `${e.clientY}px`;
      });
      el.addEventListener('mouseleave', hideTip);
    }
  });

  $$('[data-month-jump]').forEach((el) => {
    if (el.dataset.boundM) return;
    el.dataset.boundM = '1';
    el.addEventListener('click', () => {
      state.monthIdx = Number(el.dataset.monthJump);
      renderAll();
    });
  });

  $$('[data-chart-dam]').forEach((el) => {
    el.addEventListener('click', () => {
      state.chartDamId = el.dataset.chartDam;
      renderAll();
    });
  });
}

/* ---------------- Exports ---------------- */
function exportCsv() {
  const header = 'code,dam,reservoir,river,month,elevation_ft,frl_ft,dsl_ft,fill_pct,live_stored_mcm,inflow_cfs,outflow_cfs,active_mw\n';
  const rows = BBMB_DAMS.map((d) => {
    const s = getDamSnapshot(d, state.monthIdx);
    return [d.code, d.name, d.reservoir, d.river, MONTHS[state.monthIdx] + '-2026', s.elevFt, d.frlFt, d.dslFt, s.fillPct, s.liveStoredMcm.toFixed(2), s.inflowCfs, s.outflowCfs, s.mwActive].join(',');
  }).join('\n');
  const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `bbmb-dams-${MONTHS[state.monthIdx].toLowerCase()}-2026.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function downloadCutawaySvg() {
  const svg = $('#drawer-cutaway-svg svg');
  if (!svg) return;
  const clone = svg.cloneNode(true);
  const defs = $('.svg-defs defs').cloneNode(true);
  clone.insertBefore(defs, clone.firstChild);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const blob = new Blob([clone.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `bbmb-${state.selectedDamId}-${MONTHS[state.monthIdx].toLowerCase()}-2026.svg`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------------- Playback ---------------- */
function togglePlay() {
  state.playing = !state.playing;
  $('#play-icon').innerHTML = state.playing
    ? '<rect x="4" y="3" width="3.6" height="12" rx="1" fill="currentColor"/><rect x="10.4" y="3" width="3.6" height="12" rx="1" fill="currentColor"/>'
    : '<polygon points="5,3 15,9 5,15" fill="currentColor"/>';

  if (state.playing) {
    state.playTimer = setInterval(() => {
      state.monthIdx = (state.monthIdx + 1) % 12;
      renderAll();
    }, 950);
  } else {
    clearInterval(state.playTimer);
    state.playTimer = null;
  }
}

/* ---------------- Init ---------------- */
function init() {
  // Month ticks
  $('#month-ticks').innerHTML = MONTHS.map((m, i) =>
    `<span class="month-tick" data-month="${i}">${m}</span>`
  ).join('');
  $$('.month-tick').forEach((t) => {
    t.addEventListener('click', () => {
      state.monthIdx = Number(t.dataset.month);
      renderAll();
    });
  });

  // Nav tabs
  $$('.nav-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.view = tab.dataset.view;
      renderAll();
    });
  });

  // Alert pill jumps straight to OPS view
  $('#btn-alerts').addEventListener('click', () => {
    state.view = 'ops';
    renderAll();
  });

  // Unit & allocation toggles
  $$('.unit-btn[data-unit]').forEach((b) => {
    b.addEventListener('click', () => {
      state.unit = b.dataset.unit;
      renderAll();
    });
  });
  $$('.unit-btn[data-alloc]').forEach((b) => {
    b.addEventListener('click', () => {
      state.allocMode = b.dataset.alloc;
      renderAll();
    });
  });

  // Season scrubber
  $('#month-slider').addEventListener('input', (e) => {
    state.monthIdx = Number(e.target.value);
    renderAll();
  });
  $('#btn-play').addEventListener('click', togglePlay);

  // Gate simulator sliders
  $('#sim-level').addEventListener('input', (e) => { state.simLevelFt = Number(e.target.value); renderGateSim(); });
  $('#sim-inflow').addEventListener('input', (e) => { state.simInflowCfs = Number(e.target.value); renderGateSim(); });
  $('#sim-gate').addEventListener('input', (e) => { state.simGateFt = Number(e.target.value); renderGateSim(); });

  // Theme & export
  $('#btn-theme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    renderAll();
  });
  $('#btn-export-csv').addEventListener('click', exportCsv);
  $('#btn-download-svg').addEventListener('click', downloadCutawaySvg);

  // Drawer & Newsroom close
  $('#btn-close-drawer').addEventListener('click', closeDrawer);
  $('#drawer-backdrop').addEventListener('click', closeDrawer);
  $('#btn-newsroom').addEventListener('click', openNewsroom);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDrawer();
      closeNewsroom();
    }
  });

  // 3D·SAT mode & camera presets
  $$('[data-tmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.terrainMode = btn.dataset.tmode;
      $$('[data-tmode]').forEach((b) => b.classList.toggle('active', b.dataset.tmode === state.terrainMode));
      state.lastTerrainKey = '';
      renderTerrainView();
    });
  });
  $$('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fly3DCameraPreset(damById(state.terrainDamId), btn.dataset.cam);
    });
  });

  // HYDRO·MET silt regime & flood simulation sliders
  $$('[data-silt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.siltRegime = btn.dataset.silt;
      $$('[data-silt]').forEach((b) => b.classList.toggle('active', b.dataset.silt === state.siltRegime));
      renderHydroMetView();
    });
  });
  $('#flood-gate-slider').addEventListener('input', (e) => {
    state.floodGatePct = Number(e.target.value);
    renderHydroMetView();
  });
  $('#flood-rain-slider').addEventListener('input', (e) => {
    state.rainMult = Number(e.target.value);
    renderHydroMetView();
  });

  renderAll();
}

/* ---------------- View 7: 3D·SAT & Elevation Verification ---------------- */
function renderTerrainView() {
  const dam = damById(state.terrainDamId);
  const sci = DAM_SCIENCE[dam.id];
  const snap = getDamSnapshot(dam, state.monthIdx);

  $('#terrain-title').textContent = `${dam.name.toUpperCase()} · ${dam.reservoir.toUpperCase()}`;
  $('#terrain-coords').textContent = `${dam.coords.lat.toFixed(4)}°N · ${dam.coords.lon.toFixed(4)}°E`;
  $('#terrain-dam-selector').innerHTML = BBMB_DAMS.map((d) =>
    `<button class="chip ${d.id === dam.id ? 'active' : ''}" data-terrain-dam="${d.id}">${d.code}</button>`
  ).join('');
  $$('#terrain-dam-selector .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.terrainDamId = btn.dataset.terrainDam;
      state.satAreaOverride = null;
      state.lastTerrainKey = '';
      renderTerrainView();
    });
  });

  // Real Wikimedia Commons Photo
  $('#dam-photo-box').innerHTML = `
    <figure class="dam-photo-fig">
      <img src="${sci.photo.url}" alt="${sci.photo.caption}" loading="lazy" referrerpolicy="no-referrer" />
      <figcaption class="dam-photo-cap">
        <span>${sci.photo.caption}</span>
        <a href="${sci.photo.sourceUrl}" target="_blank" rel="noopener">${sci.photo.credit} ↗</a>
      </figcaption>
    </figure>
  `;

  // Satellite Water-Spread Area -> Elevation Verifier
  renderSatVerifyBox(dam, snap);

  // Google Maps 3D / 2D / Static Sat mount (only remount when dam or mode changes)
  const terrainKey = `${dam.id}:${state.terrainMode}`;
  if (state.lastTerrainKey !== terrainKey) {
    state.lastTerrainKey = terrainKey;
    mountTerrainMap($('#map-3d-host'), $('#terrain-alert'), dam, state.terrainMode);
  }

  // Google Elevation API Gorge Cross-Section
  const cachedElev = state.elevByDam[dam.id];
  $('#gorge-svg-container').innerHTML = renderGorgeElevationSvg(dam, cachedElev, snap.elevFt, state.unit);
  if (cachedElev && !cachedElev._loading && !cachedElev._err) {
    const deltaFt = snap.elevFt - (sci.gorgePath.bedM / 0.3048);
    $('#gorge-delta-tag').textContent = `DEPTH OVER BED ~${fmtElev(Math.max(0, deltaFt), state.unit, 0)}`;
    $('#terrain-dem-tag').textContent = `DEM ${cachedElev.minM.toFixed(0)}m–${cachedElev.maxM.toFixed(0)}m`;
  } else if (!cachedElev) {
    state.elevByDam[dam.id] = { _loading: true };
    fetchElevationProfile(dam.id)
      .then((data) => {
        state.elevByDam[dam.id] = data;
        if (state.view === 'terrain' && state.terrainDamId === dam.id) renderTerrainView();
      })
      .catch((err) => {
        state.elevByDam[dam.id] = { _err: err?.message || 'Unavailable', samples: [] };
        $('#gorge-delta-tag').textContent = `ELEVATION: ${state.elevByDam[dam.id]._err}`;
      });
  }
}

function renderSatVerifyBox(dam, snap) {
  const sci = DAM_SCIENCE[dam.id];
  const pts = sci.eacCurve;
  const minArea = pts[0].areaKm2;
  const maxArea = pts[pts.length - 1].areaKm2;
  const gaugeEac = interpolateEAC(dam.id, snap.elevFt, state.siltRegime);
  const activeArea = state.satAreaOverride ?? gaugeEac.areaKm2;
  const satInferredFt = elevFromAreaKm2(dam.id, activeArea);
  const diffFt = satInferredFt - snap.elevFt;

  $('#sat-verify-body').innerHTML = `
    <div class="sat-verify-wrap">
      <div class="slider-row">
        <div class="slider-lbl"><span class="mono">OBSERVED WATER SPREAD</span><strong class="mono">${activeArea.toFixed(2)} km²</strong></div>
        <input type="range" id="sat-area-slider" min="${minArea.toFixed(1)}" max="${maxArea.toFixed(1)}" step="${Math.max(0.05, (maxArea - minArea) / 60).toFixed(2)}" value="${activeArea.toFixed(2)}" />
      </div>
      <div class="verify-kv">
        <div class="dkv"><div class="dkv-k">SAT-INFERRED LEVEL</div><div class="dkv-v" style="color:var(--accent)">${fmtElev(satInferredFt, state.unit, 1)}</div></div>
        <div class="dkv"><div class="dkv-k">GAUGE VS SATELLITE</div><div class="dkv-v" style="color:${Math.abs(diffFt) <= 3 ? 'var(--st-high)' : 'var(--st-watch)'}">${diffFt >= 0 ? '+' : '−'}${fmtElev(Math.abs(diffFt), state.unit, 1)}</div></div>
        <div class="dkv"><div class="dkv-k">EXPECTED SPREAD</div><div class="dkv-v">${gaugeEac.areaKm2.toFixed(2)} km²</div></div>
        <div class="dkv"><div class="dkv-k">SILT OFFSET (${dam.siltLossPct}%)</div><div class="dkv-v">−${fmtVol(gaugeEac.siltLostMcm, state.unit)}</div></div>
      </div>
    </div>
  `;
  $('#sat-area-slider').addEventListener('input', (e) => {
    state.satAreaOverride = Number(e.target.value);
    renderSatVerifyBox(dam, snap);
  });
}

/* ---------------- View 8: HYDRO·MET (Weather, Mass Balance, E-A-C, Flood Hub) ---------------- */
function renderHydroMetView() {
  const dam = damById(state.hydroDamId);
  const sci = DAM_SCIENCE[dam.id];
  const snap = getDamSnapshot(dam, state.monthIdx);

  $('#hydro-title').textContent = `${dam.name.toUpperCase()} · CATCHMENT MET & BALANCE`;
  $('#hydro-dam-selector').innerHTML = BBMB_DAMS.map((d) =>
    `<button class="chip ${d.id === dam.id ? 'active' : ''}" data-hydro-dam="${d.id}">${d.code}</button>`
  ).join('');
  $$('#hydro-dam-selector .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.hydroDamId = btn.dataset.hydroDam;
      renderHydroMetView();
    });
  });

  let wx = state.weatherByDam[dam.id];
  if (!wx) {
    state.weatherByDam[dam.id] = { _loading: true };
    fetchWeatherAndFlood(dam.id)
      .then((data) => {
        state.weatherByDam[dam.id] = data;
        if (state.view === 'hydromet' && state.hydroDamId === dam.id) renderHydroMetView();
      })
      .catch((err) => {
        state.weatherByDam[dam.id] = { _err: err?.message || 'Weather offline', current: {}, daily: [], glofasDaily: [] };
      });
  }

  const curW = wx?.current || {};
  $('#hydro-source-tag').textContent = wx && !wx._loading
    ? (wx.weatherSource || 'ECMWF + GLOFAS')
    : 'FETCHING LIVE MET...';

  const nextRainMm = (wx?.daily || []).slice(0, 3).reduce((acc, d) => acc + (d.precipMm || 0), 0);
  const glofasPeak = (wx?.glofasDaily || []).reduce((acc, g) => Math.max(acc, g.dischargeMaxM3s || 0), 0);

  const balance = computeMassBalance(dam, state.monthIdx, wx, state.siltRegime);
  $('#weather-strip').innerHTML = `
    <div class="wx-card"><div class="wx-k mono">AIR TEMP · RH</div><div class="wx-v mono">${curW.tempC != null ? `${curW.tempC.toFixed(1)}°C` : '--'}</div><div class="wx-sub mono">RH ${curW.humidityPct ?? '--'}% · ${curW.condition || 'Live'}</div></div>
    <div class="wx-card"><div class="wx-k mono">WIND · CLOUD</div><div class="wx-v mono">${curW.windKmh != null ? `${curW.windKmh.toFixed(1)} km/h` : '--'}</div><div class="wx-sub mono">CLOUD ${curW.cloudCoverPct ?? '--'}% · ${curW.pressureHpa ? `${curW.pressureHpa.toFixed(0)} hPa` : 'Surface'}</div></div>
    <div class="wx-card"><div class="wx-k mono">72H CATCHMENT QPF</div><div class="wx-v mono">${nextRainMm.toFixed(1)} mm</div><div class="wx-sub mono">SNOW ${((wx?.daily?.[0]?.snowfallMm) || 0).toFixed(1)} mm</div></div>
    <div class="wx-card"><div class="wx-k mono">LAKE EVAPORATION</div><div class="wx-v mono">${balance.evap.mmDay.toFixed(2)} mm/d</div><div class="wx-sub mono">−${fmtFlow(balance.evap.cfs, state.unit)} LOSS</div></div>
    <div class="wx-card"><div class="wx-k mono">GLOFAS FLOOD PEAK</div><div class="wx-v mono">${glofasPeak ? `${glofasPeak.toFixed(0)} m³/s` : 'BASELINE'}</div><div class="wx-sub mono">GMP WX: ${wx?.googleWeatherStatus || 'CHECKING'}</div></div>
  `;

  $('#balance-svg-container').innerHTML = renderMassBalanceSvg(dam, balance, state.unit);

  const curEac = interpolateEAC(dam.id, snap.elevFt, state.siltRegime);
  const siltPct = curEac.designMcm > 0 ? Math.round((curEac.siltLostMcm / curEac.designMcm) * 100) : 0;
  $('#eac-loss-tag').textContent = state.siltRegime === 'design'
    ? '0% DESIGN BASELINE'
    : `−${fmtVol(curEac.siltLostMcm, state.unit)} (−${siltPct}%)`;
  $('#eac-svg-container').innerHTML = renderEacSedimentSvg(dam, snap.elevFt, state.siltRegime, state.unit);

  $('#lbl-flood-gate').textContent = `${state.floodGatePct}%`;
  $('#lbl-rain-mult').textContent = `${state.rainMult.toFixed(2)}×`;
  const floodSim = simulateFloodRouting({
    dam,
    baseElevFt: snap.elevFt,
    monthIdx: state.monthIdx,
    dailyWeather: wx?.daily || [],
    glofasDaily: wx?.glofasDaily || [],
    siltRegime: state.siltRegime,
    gateOpeningPct: state.floodGatePct,
    rainMultiplier: state.rainMult,
  });
  $('#flood-svg-container').innerHTML = renderWeatherAndFloodSvg(dam, floodSim, state.unit);
  $('#floodhub-link').href = sci.floodHub.url;
  $('#floodhub-meta').innerHTML = `
    <span>STATION: ${sci.floodHub.stationName}</span>
    <span>DS GAUGE: ${sci.floodHub.riverGauge} (TRAVEL ${sci.floodHub.travelHrs}h)</span>
    <span style="color:${floodSim.exceedsFrl ? 'var(--st-low)' : 'var(--st-high)'}">${floodSim.exceedsFrl ? 'SPILL / FRL EXCEEDANCE PROJECTED' : 'WITHIN SAFE FLOOD CUSHION'}</span>
  `;
}

/* ---------------- Newsroom / Broadcast Briefing Modal ---------------- */
function openNewsroom() {
  const modal = $('#newsroom-modal');
  modal.hidden = false;
  modal.innerHTML = renderNewsroomBriefHtml(state.monthIdx, state.unit, state.weatherByDam);
  $('#btn-close-newsroom').addEventListener('click', closeNewsroom);
  $('#btn-copy-script').addEventListener('click', (e) => {
    const txt = e.currentTarget.dataset.script || '';
    navigator.clipboard?.writeText(txt).catch(() => {});
    e.currentTarget.textContent = 'COPIED TO CLIPBOARD ✓';
  });
}

function closeNewsroom() {
  const modal = $('#newsroom-modal');
  if (modal) modal.hidden = true;
}

/* ---------------- Dedicated View: Google Flood Forecasting Hub ---------------- */
function renderFloodView() {
  const dam = damById(state.floodDamId);
  const sci = DAM_SCIENCE[dam.id];
  const snap = getDamSnapshot(dam, state.monthIdx);

  $('#ff-title').textContent = `Google Flood Forecasting · ${dam.name} Corridor`;
  $('#ff-open-hub-btn').href = sci.floodHub.url;

  $('#ff-dam-selector').innerHTML = BBMB_DAMS.map((d) =>
    `<button class="chip ${d.id === dam.id ? 'active' : ''}" data-ff-dam="${d.id}">${d.name}</button>`
  ).join('');
  $$('#ff-dam-selector .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.floodDamId = btn.dataset.ffDam;
      renderFloodView();
    });
  });

  let fData = state.googleFloodByDam[dam.id];
  if (!fData) {
    state.googleFloodByDam[dam.id] = { _loading: true, ensembleDaily: [] };
    fetchGoogleFlood(dam.id)
      .then((data) => {
        state.googleFloodByDam[dam.id] = data;
        if (state.view === 'flood' && state.floodDamId === dam.id) renderFloodView();
      })
      .catch((err) => {
        state.googleFloodByDam[dam.id] = {
          _err: err?.message || 'Unavailable',
          googleFloodApiStatus: 'OFFLINE',
          ensembleDaily: [],
        };
        if (state.view === 'flood' && state.floodDamId === dam.id) renderFloodView();
      });
    fData = state.googleFloodByDam[dam.id];
  }

  const badgeText = fData._loading
    ? 'CHECKING GOOGLE FLOOD API...'
    : fData.googleFloodApiStatus === 'OK'
      ? 'LIVE · GOOGLE FLOOD API v1'
      : 'GOOGLE FLOOD HUB + GLOFAS v4 LIVE';
  $('#ff-source-badge').textContent = badgeText;

  const risk = computeFloodRiskLevel(dam, snap, fData, state.ffRainMult);
  $('#ff-live-dot').style.background = risk.color;
  $('#ff-risk-banner').innerHTML = `
    <div class="ff-risk-strip" style="border-color:${risk.color}">
      <div class="ff-risk-pill" style="background:${risk.color}">${risk.level}</div>
      <div class="ff-risk-copy">
        <strong>${dam.name} (${dam.river} River) — ${Math.round(snap.fillPct)}% full · ${fmtElev(snap.headroomFt, state.unit, 1)} below full level</strong>
        <p>${risk.desc}</p>
      </div>
      <div class="ff-risk-meta">
        <span>Downstream Town</span>
        <strong>${sci.floodHub.riverGauge}</strong>
        <small>Water arrives in ~${sci.floodHub.travelHrs} hrs</small>
      </div>
    </div>
  `;

  $('#ff-ensemble-svg').innerHTML = renderFloodEnsembleSvg(dam, fData, state.unit);

  const activeAlertsCount = (fData.activeFlashFloods || []).length;
  const apiStatusMsg = fData.googleFloodApiStatus === 'OK'
    ? `Google Flood Forecasting API v1 is connected. Active flash flood alerts in India: <strong>${activeAlertsCount}</strong>.`
    : `Google Flood Forecasting API v1 requires pilot allowlisting on this project (<code>${fData.googleFloodApiStatus || 'checking'}</code>), so this chart shows live <strong>Copernicus GloFAS v4</strong> river discharge forecasts paired with direct <strong>Google Flood Hub</strong> links below.`;
  $('#ff-api-status-note').innerHTML = apiStatusMsg;

  // Scenario simulation outcome
  $('#ff-lbl-gate').textContent = `${state.ffGatePct}%`;
  $$('#ff-scenario-chips .chip').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.ffRain) === state.ffRainMult);
  });
  const sim = simulateFloodRouting({
    dam,
    baseElevFt: snap.elevFt,
    monthIdx: state.monthIdx,
    dailyWeather: (fData.ensembleDaily || []).map((d) => ({ date: d.date, precipMm: d.rainMm, tempMaxC: d.tempMaxC })),
    glofasDaily: (fData.ensembleDaily || []).map((d) => ({ dischargeMeanM3s: d.meanM3s, dischargeMaxM3s: d.maxM3s })),
    siltRegime: state.siltRegime,
    gateOpeningPct: state.ffGatePct,
    rainMultiplier: state.ffRainMult,
  });

  $('#ff-scenario-outcome').innerHTML = `
    <div class="ff-out-row">
      <span>Projected 7-Day Peak Level</span>
      <strong class="mono" style="color:${sim.exceedsFrl ? '#FB7185' : '#10B981'}">${fmtElev(sim.peakElevFt, state.unit, 1)}</strong>
    </div>
    <div class="ff-out-row">
      <span>Peak Inflow Coming In</span>
      <strong class="mono">${fmtFlow(sim.peakInflowCfs, state.unit)}</strong>
    </div>
    <div class="ff-out-row">
      <span>Peak Spillway Release</span>
      <strong class="mono">${fmtFlow(sim.peakSpillCfs, state.unit)}</strong>
    </div>
    <div class="ff-out-verdict ${sim.exceedsFrl ? 'warn' : 'ok'}">
      ${sim.exceedsFrl
        ? `<strong>Heads up:</strong> Under this rain scenario, water would reach or pass full level. Opening spillway gates earlier creates extra safety cushion.`
        : `<strong>All clear:</strong> Even under this scenario, ${dam.name} stays ${fmtElev(Math.max(0, sim.minHeadroomFt), state.unit, 1)} below its full level.`}
    </div>
  `;

  $('#gfh-corridors-grid').innerHTML = renderGoogleFloodHubCorridors(state.floodDamId, state.unit);
  $$('[data-select-flood-dam]').forEach((b) => {
    b.addEventListener('click', () => {
      state.floodDamId = b.dataset.selectFloodDam;
      renderFloodView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

// Bind quick-jump chips and Flood Forecast interactive controls once DOM is ready
$$('[data-view-jump]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.view = btn.dataset.viewJump;
    renderAll();
  });
});
$$('#ff-scenario-chips .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.ffRainMult = Number(btn.dataset.ffRain);
    renderFloodView();
  });
});
const ffGateSlider = $('#ff-gate-slider');
if (ffGateSlider) {
  ffGateSlider.addEventListener('input', (e) => {
    state.ffGatePct = Number(e.target.value);
    renderFloodView();
  });
}

init();


