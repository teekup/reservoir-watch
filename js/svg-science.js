/**
 * BBMB HydroAtlas — Scientific & Broadcast SVG Renderers
 * 1. Google Elevation API Gorge Cross-Section + Water Datum Overlay
 * 2. All-Inputs / All-Outputs Reservoir Mass Balance SVG
 * 3. Bathymetric Sedimentation E-A-C Curve SVG (Design vs 2026 Silted)
 * 4. 7-Day Weather QPF + GloFAS Ensemble + Flood-Wave Routing SVG
 * 5. Broadcast / Newsroom Anchor Briefing HTML
 */
import { BBMB_DAMS, DAM_SCIENCE, MONTHS, getDamSnapshot } from './data.js';
import { fmtElev, fmtVol, fmtFlow, fmtFlowNum, flowUnit, elevUnit, FT_TO_M } from './units.js';
import { interpolateEAC, elevFromAreaKm2 } from './science.js';

function sciClamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/* ---------- 1. Live Google Elevation Gorge Cross-Section SVG ---------- */
export function renderGorgeElevationSvg(dam, elevData, currentElevFt, unit) {
  const sci = DAM_SCIENCE[dam.id];
  const samples = elevData?.samples || [];
  const W = 680;
  const H = 260;
  const pad = { l: 58, r: 24, t: 24, b: 34 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  if (!samples.length) {
    return `
      <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${dam.name} gorge elevation profile loading">
        <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="var(--bg-page)" />
        <text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="var(--ink-dim)" class="mono" font-size="11">
          AWAITING GOOGLE ELEVATION API TRANSECT (${sci.gorgePath.start[0].toFixed(3)}°N → ${sci.gorgePath.end[0].toFixed(3)}°N)...
        </text>
      </svg>`;
  }

  const ptsFt = samples.map((s) => s.elevationFt);
  const yMinFt = Math.min(...ptsFt, dam.dslFt - 25);
  const yMaxFt = Math.max(...ptsFt, dam.crestFt + 35);
  const mapX = (idx) => pad.l + (idx / Math.max(1, samples.length - 1)) * pw;
  const mapY = (ft) => pad.t + (1 - (ft - yMinFt) / Math.max(1, yMaxFt - yMinFt)) * ph;

  const linePts = samples.map((s, i) => `${mapX(i).toFixed(1)},${mapY(s.elevationFt).toFixed(1)}`).join(' ');
  const polyPts = `${pad.l},${pad.t + ph} ${linePts} ${pad.l + pw},${pad.t + ph}`;

  const yWater = mapY(currentElevFt);
  const yFrl = mapY(dam.frlFt);
  const yCrest = mapY(dam.crestFt);
  const yDsl = mapY(dam.dslFt);
  const minDemFt = Math.min(...ptsFt);
  const maxDemFt = Math.max(...ptsFt);
  const resM = samples[0]?.resolutionM ? `${samples[0].resolutionM.toFixed(1)}m DEM` : 'SRTM/Google DEM';

  return `
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${dam.name} Google Elevation gorge profile">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="var(--bg-page)" stroke="var(--border)" />
      <!-- Water column inside valley up to current water level -->
      <rect x="${pad.l}" y="${sciClamp(yWater, pad.t, pad.t + ph).toFixed(1)}" width="${pw}" height="${Math.max(0, pad.t + ph - sciClamp(yWater, pad.t, pad.t + ph)).toFixed(1)}" fill="url(#gradWaterDeep)" opacity="0.45" />
      <!-- DEM Terrain Polygon -->
      <polygon points="${polyPts}" fill="var(--bg-elev)" stroke="none" />
      <polygon points="${polyPts}" fill="url(#patBedrock)" opacity="0.7" />
      <polyline points="${linePts}" fill="none" stroke="#94A3B8" stroke-width="2.4" stroke-linejoin="round" />

      <!-- Datum lines -->
      <line x1="${pad.l}" y1="${yCrest.toFixed(1)}" x2="${pad.l + pw}" y2="${yCrest.toFixed(1)}" stroke="var(--ink-dim)" stroke-dasharray="4 3" stroke-width="1" />
      <text x="${pad.l + 6}" y="${yCrest - 4}" fill="var(--ink-muted)" class="mono" font-size="9">CREST ${fmtElev(dam.crestFt, unit, 0)}</text>

      <line x1="${pad.l}" y1="${yFrl.toFixed(1)}" x2="${pad.l + pw}" y2="${yFrl.toFixed(1)}" stroke="var(--st-watch)" stroke-dasharray="5 3" stroke-width="1.2" />
      <text x="${pad.l + pw - 6}" y="${yFrl - 4}" text-anchor="end" fill="var(--st-watch)" class="mono" font-size="9">FRL ${fmtElev(dam.frlFt, unit, 0)}</text>

      <line x1="${pad.l}" y1="${yWater.toFixed(1)}" x2="${pad.l + pw}" y2="${yWater.toFixed(1)}" stroke="#22D3EE" stroke-width="2" />
      <text x="${pad.l + 6}" y="${yWater - 5}" fill="#22D3EE" class="mono" font-size="10" font-weight="600">GAUGE ${fmtElev(currentElevFt, unit, 1)}</text>

      ${yDsl < pad.t + ph - 8 ? `
        <line x1="${pad.l}" y1="${yDsl.toFixed(1)}" x2="${pad.l + pw}" y2="${yDsl.toFixed(1)}" stroke="var(--st-low)" stroke-dasharray="2 3" stroke-width="1" />
        <text x="${pad.l + pw - 6}" y="${yDsl + 10}" text-anchor="end" fill="var(--st-low)" class="mono" font-size="8.5">DSL ${fmtElev(dam.dslFt, unit, 0)}</text>
      ` : ''}

      <!-- Y ticks -->
      <text x="${pad.l - 6}" y="${pad.t + 10}" text-anchor="end" fill="var(--ink-dim)" class="mono" font-size="9">${fmtElev(yMaxFt, unit, 0)}</text>
      <text x="${pad.l - 6}" y="${pad.t + ph}" text-anchor="end" fill="var(--ink-dim)" class="mono" font-size="9">${fmtElev(yMinFt, unit, 0)}</text>

      <!-- Footer metadata -->
      <text x="${pad.l}" y="${H - 10}" fill="var(--ink-dim)" class="mono" font-size="9">LEFT ABUTMENT (${sci.gorgePath.start[0].toFixed(3)}°N)</text>
      <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" fill="var(--accent)" class="mono" font-size="9">GOOGLE ELEVATION · ${resM} · VALLEY ${fmtElev(minDemFt, unit, 0)}–${fmtElev(maxDemFt, unit, 0)}</text>
      <text x="${pad.l + pw}" y="${H - 10}" text-anchor="end" fill="var(--ink-dim)" class="mono" font-size="9">RIGHT ABUTMENT (${sci.gorgePath.end[0].toFixed(3)}°N)</text>
    </svg>
  `;
}

/* ---------- 2. All-Inputs / All-Outputs Reservoir Mass Balance SVG ---------- */
export function renderMassBalanceSvg(dam, balance, unit) {
  const W = 820;
  const H = 360;
  const poolX = 330;
  const poolY = 58;
  const poolW = 160;
  const poolH = 240;

  const totalIn = Math.max(1, balance.totalInCfs);
  const totalOut = Math.max(1, balance.totalOutCfs);
  const inCount = balance.inputs.length;
  const outCount = balance.outputs.length;

  const inNodes = balance.inputs.map((inp, idx) => {
    const y = 52 + idx * (252 / Math.max(1, inCount - 1 || 1));
    const sw = sciClamp((inp.cfs / totalIn) * 26, 2, 22);
    const ty = poolY + 26 + idx * ((poolH - 52) / Math.max(1, inCount - 1 || 1));
    return `
      <path d="M 190 ${y} C 255 ${y}, 265 ${ty}, ${poolX} ${ty}" fill="none" stroke="${inp.color}" stroke-width="${sw.toFixed(1)}" opacity="0.72" />
      <rect x="14" y="${y - 16}" width="176" height="32" rx="7" fill="var(--bg-page)" stroke="${inp.color}" stroke-opacity="0.45" />
      <text x="22" y="${y - 2}" fill="var(--ink-muted)" font-size="10" font-weight="600">${inp.label}</text>
      <text x="22" y="${y + 11}" fill="${inp.color}" class="mono" font-size="10" font-weight="600">+${fmtFlow(inp.cfs, unit)}</text>
    `;
  }).join('');

  const outNodes = balance.outputs.map((out, idx) => {
    const y = 56 + idx * (244 / Math.max(1, outCount - 1 || 1));
    const sw = sciClamp((out.cfs / totalOut) * 26, 2, 22);
    const sy = poolY + 28 + idx * ((poolH - 56) / Math.max(1, outCount - 1 || 1));
    return `
      <path d="M ${poolX + poolW} ${sy} C ${poolX + poolW + 65} ${sy}, ${poolX + poolW + 75} ${y}, 630 ${y}" fill="none" stroke="${out.color}" stroke-width="${sw.toFixed(1)}" opacity="0.76" />
      <rect x="630" y="${y - 16}" width="176" height="32" rx="7" fill="var(--bg-page)" stroke="${out.color}" stroke-opacity="0.45" />
      <text x="638" y="${y - 2}" fill="var(--ink-muted)" font-size="10" font-weight="600">${out.label}</text>
      <text x="638" y="${y + 11}" fill="${out.color}" class="mono" font-size="10" font-weight="600">−${fmtFlow(out.cfs, unit)}</text>
    `;
  }).join('');

  const fillFrac = sciClamp(balance.eac.activeMcm / Math.max(1, dam.grossMcm), 0.1, 0.95);
  const waterH = poolH * fillFrac;
  const siltFrac = sciClamp(balance.eac.siltLostMcm / Math.max(1, dam.grossMcm), 0.02, 0.35);
  const siltH = poolH * siltFrac;
  const netSign = balance.netCfs >= 0 ? '+' : '−';
  const netColor = balance.netCfs >= 0 ? 'var(--st-high)' : 'var(--st-watch)';
  const rateText = unit === 'metric'
    ? `${balance.levelRateFtDay >= 0 ? '+' : '−'}${(Math.abs(balance.levelRateFtDay) * FT_TO_M * 100).toFixed(1)} cm/day`
    : `${balance.levelRateFtDay >= 0 ? '+' : '−'}${Math.abs(balance.levelRateFtDay).toFixed(2)} ft/day`;

  return `
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${dam.name} complete hydrological mass balance">
      <!-- Column headers -->
      <text x="16" y="22" fill="var(--ink-dim)" class="mono" font-size="10" letter-spacing="1">ALL WATER INPUTS · Σ ${fmtFlow(balance.totalInCfs, unit)}</text>
      <text x="${poolX + poolW / 2}" y="22" text-anchor="middle" fill="var(--ink)" class="mono" font-size="10" font-weight="600">${dam.name.toUpperCase()} POOL (${balance.siltRegime.toUpperCase()})</text>
      <text x="804" y="22" text-anchor="end" fill="var(--ink-dim)" class="mono" font-size="10" letter-spacing="1">ALL WATER OUTPUTS · Σ ${fmtFlow(balance.totalOutCfs, unit)}</text>

      ${inNodes}
      ${outNodes}

      <!-- Central Reservoir Storage Tank -->
      <rect x="${poolX}" y="${poolY}" width="${poolW}" height="${poolH}" rx="12" fill="var(--bg-page)" stroke="var(--border-strong)" stroke-width="1.5" />
      <rect x="${poolX + 2}" y="${poolY + poolH - waterH}" width="${poolW - 4}" height="${waterH - 2}" rx="9" fill="url(#gradWaterDeep)" opacity="0.86" />
      <!-- Sediment Silt Wedge at tank floor -->
      <rect x="${poolX + 2}" y="${poolY + poolH - siltH}" width="${poolW - 4}" height="${siltH - 2}" rx="6" fill="url(#patSilt)" />
      <line x1="${poolX + 4}" y1="${poolY + poolH - siltH}" x2="${poolX + poolW - 4}" y2="${poolY + poolH - siltH}" stroke="var(--st-watch)" stroke-width="1.5" stroke-dasharray="3 2" />

      <rect x="${poolX + 10}" y="${poolY + 8}" width="${poolW - 20}" height="54" rx="8" fill="rgba(7,17,29,0.78)" stroke="rgba(56,189,248,0.28)" />
      <text x="${poolX + poolW / 2}" y="${poolY + 24}" text-anchor="middle" fill="#F8FAFC" class="mono" font-size="11" font-weight="700">${fmtElev(balance.eac.elevFt, unit, 1)}</text>
      <text x="${poolX + poolW / 2}" y="${poolY + 39}" text-anchor="middle" fill="#CBD5E1" class="mono" font-size="9.5">${fmtVol(balance.eac.activeMcm, unit)} ACTIVE</text>
      <text x="${poolX + poolW / 2}" y="${poolY + 53}" text-anchor="middle" fill="#38BDF8" class="mono" font-size="9.5">${balance.eac.areaKm2.toFixed(1)} km² AREA</text>

      <rect x="${poolX + 10}" y="${poolY + poolH / 2 - 20}" width="${poolW - 20}" height="46" rx="8" fill="rgba(7,17,29,0.82)" stroke="${netColor}" stroke-width="1.2" />
      <text x="${poolX + poolW / 2}" y="${poolY + poolH / 2 - 4}" text-anchor="middle" fill="var(--ink-dim)" class="mono" font-size="8.5">NET STORAGE dS/dt</text>
      <text x="${poolX + poolW / 2}" y="${poolY + poolH / 2 + 12}" text-anchor="middle" fill="${netColor}" class="mono" font-size="12" font-weight="700">${netSign}${fmtFlow(Math.abs(balance.netCfs), unit)}</text>
      <text x="${poolX + poolW / 2}" y="${poolY + poolH / 2 + 23}" text-anchor="middle" fill="var(--ink-muted)" class="mono" font-size="9">${rateText}</text>

      <text x="${poolX + poolW / 2}" y="${poolY + poolH - 8}" text-anchor="middle" fill="var(--st-watch)" class="mono" font-size="9" font-weight="600">SILT LOSS: ${fmtVol(balance.eac.siltLostMcm, unit)}</text>
      <text x="${poolX + poolW / 2}" y="${H - 14}" text-anchor="middle" fill="var(--ink-dim)" class="mono" font-size="9">EVAP ${balance.evap.mmDay.toFixed(1)} mm/d · SEEPAGE ${fmtFlow(balance.seepageCfs, unit)}</text>
    </svg>
  `;
}

/* ---------- 3. Bathymetric Sedimentation E-A-C Curve SVG ---------- */
export function renderEacSedimentSvg(dam, currentElevFt, siltRegime, unit) {
  const sci = DAM_SCIENCE[dam.id];
  const pts = sci.eacCurve;
  const W = 540;
  const H = 290;
  const pad = { l: 56, r: 22, t: 28, b: 38 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const minE = pts[0].elevFt;
  const maxE = pts[pts.length - 1].elevFt;
  const maxCap = Math.max(...pts.map((p) => p.designMcm));

  const xCap = (mcm) => pad.l + (mcm / maxCap) * pw;
  const yElev = (ft) => pad.t + (1 - (ft - minE) / Math.max(1, maxE - minE)) * ph;

  const designLine = pts.map((p) => `${xCap(p.designMcm).toFixed(1)},${yElev(p.elevFt).toFixed(1)}`).join(' ');
  const siltedLine = pts.map((p) => `${xCap(p.silted2026Mcm).toFixed(1)},${yElev(p.elevFt).toFixed(1)}`).join(' ');
  const revDesign = [...pts].reverse().map((p) => `${xCap(p.designMcm).toFixed(1)},${yElev(p.elevFt).toFixed(1)}`).join(' ');
  const siltPolygon = `${siltedLine} ${revDesign}`;

  const curEac = interpolateEAC(dam.id, currentElevFt, siltRegime);
  const cxDesign = xCap(curEac.designMcm);
  const cxSilted = xCap(curEac.silted2026Mcm);
  const cy = yElev(curEac.elevFt);
  const yFrl = yElev(dam.frlFt);

  return `
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${dam.name} Elevation Area Capacity sedimentation curve">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="var(--bg-page)" stroke="var(--border)" />
      <!-- Silt loss wedge -->
      <polygon points="${siltPolygon}" fill="rgba(245,158,11,0.22)" />
      <polygon points="${siltPolygon}" fill="url(#patSilt)" opacity="0.65" />

      <polyline points="${designLine}" fill="none" stroke="#38BDF8" stroke-width="2.2" />
      <polyline points="${siltedLine}" fill="none" stroke="#F59E0B" stroke-width="2.4" stroke-dasharray="6 3" />

      <!-- FRL line -->
      <line x1="${pad.l}" y1="${yFrl.toFixed(1)}" x2="${pad.l + pw}" y2="${yFrl.toFixed(1)}" stroke="var(--st-watch)" stroke-dasharray="3 3" stroke-width="1" />
      <text x="${pad.l + pw - 6}" y="${yFrl - 4}" text-anchor="end" fill="var(--st-watch)" class="mono" font-size="8.5">FRL ${fmtElev(dam.frlFt, unit, 0)}</text>

      <!-- Active operating level cross-hair -->
      <line x1="${pad.l}" y1="${cy.toFixed(1)}" x2="${Math.max(cxDesign, cxSilted).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="rgba(255,255,255,0.28)" stroke-width="1" />
      <line x1="${cxSilted.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${cxDesign.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#F59E0B" stroke-width="3" />
      <circle cx="${cxDesign.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="#38BDF8" stroke="var(--bg-page)" stroke-width="1.5" />
      <circle cx="${cxSilted.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="#F59E0B" stroke="var(--bg-page)" stroke-width="1.5" />

      <!-- Callout pill -->
      <rect x="${pad.l + 8}" y="${pad.t + 10}" width="214" height="46" rx="7" fill="rgba(7,17,29,0.85)" stroke="var(--border-strong)" />
      <text x="${pad.l + 16}" y="${pad.t + 25}" fill="#38BDF8" class="mono" font-size="9.5">ORIG DESIGN: ${fmtVol(curEac.designMcm, unit)}</text>
      <text x="${pad.l + 16}" y="${pad.t + 38}" fill="#F59E0B" class="mono" font-size="9.5">2026 SILTED: ${fmtVol(curEac.silted2026Mcm, unit)} (−${fmtVol(curEac.designMcm - curEac.silted2026Mcm, unit)})</text>
      <text x="${pad.l + 16}" y="${pad.t + 50}" fill="var(--ink-muted)" class="mono" font-size="8.5">WATER SPREAD: ${curEac.areaKm2.toFixed(1)} km² AT ${fmtElev(curEac.elevFt, unit, 0)}</text>

      <!-- Axes -->
      <text x="${pad.l - 6}" y="${pad.t + 10}" text-anchor="end" fill="var(--ink-dim)" class="mono" font-size="9">${fmtElev(maxE, unit, 0)}</text>
      <text x="${pad.l - 6}" y="${pad.t + ph}" text-anchor="end" fill="var(--ink-dim)" class="mono" font-size="9">${fmtElev(minE, unit, 0)}</text>
      <text x="${pad.l}" y="${H - 12}" fill="var(--ink-dim)" class="mono" font-size="9">0</text>
      <text x="${pad.l + pw / 2}" y="${H - 12}" text-anchor="middle" fill="var(--ink-muted)" class="mono" font-size="9">STORAGE CAPACITY (${unit === 'metric' ? 'BCM/MCM' : 'TMC'}) · SILT WEDGE LOSS</text>
      <text x="${pad.l + pw}" y="${H - 12}" text-anchor="end" fill="var(--ink-dim)" class="mono" font-size="9">${fmtVol(maxCap, unit)}</text>
    </svg>
  `;
}

/* ---------- 4. 7-Day Weather Rain + GloFAS + Flood-Wave Routing SVG ---------- */
export function renderWeatherAndFloodSvg(dam, floodSim, unit) {
  const days = floodSim?.days || [];
  const W = 780;
  const H = 290;
  const pad = { l: 56, r: 54, t: 26, b: 36 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  if (!days.length) return '';

  const maxFlow = Math.max(dam.frlFt ? 40000 : 10000, ...days.map((d) => Math.max(d.inflowCfs, d.outflowCfs))) * 1.12;
  const minEl = Math.min(dam.dslFt, ...days.map((d) => d.elevFt)) - 8;
  const maxEl = Math.max(dam.mwlFt + 4, ...days.map((d) => d.elevFt)) + 4;
  const maxRain = Math.max(25, ...days.map((d) => d.rainMm));

  const xDay = (i) => pad.l + ((i + 0.5) / days.length) * pw;
  const yFlow = (cfs) => pad.t + ph - (cfs / maxFlow) * (ph * 0.65);
  const yEl = (ft) => pad.t + (1 - (ft - minEl) / Math.max(1, maxEl - minEl)) * ph;

  const inPts = days.map((d, i) => `${xDay(i).toFixed(1)},${yFlow(d.inflowCfs).toFixed(1)}`).join(' ');
  const outPts = days.map((d, i) => `${xDay(i).toFixed(1)},${yFlow(d.outflowCfs).toFixed(1)}`).join(' ');
  const elPts = days.map((d, i) => `${xDay(i).toFixed(1)},${yEl(d.elevFt).toFixed(1)}`).join(' ');
  const yFrl = yEl(dam.frlFt);

  const rainBars = days.map((d, i) => {
    const bh = (d.rainMm / maxRain) * 52;
    const x = xDay(i) - 18;
    return `
      <rect x="${x.toFixed(1)}" y="${(pad.t + ph - bh).toFixed(1)}" width="36" height="${bh.toFixed(1)}" rx="3" fill="rgba(56,189,248,0.22)" stroke="rgba(56,189,248,0.5)" />
      <text x="${xDay(i).toFixed(1)}" y="${(pad.t + ph - bh - 4).toFixed(1)}" text-anchor="middle" fill="#38BDF8" class="mono" font-size="8.5">${d.rainMm.toFixed(0)}mm</text>
      <text x="${xDay(i).toFixed(1)}" y="${H - 14}" text-anchor="middle" fill="var(--ink-dim)" class="mono" font-size="9">${d.label}</text>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${dam.name} 7-day weather and flood routing simulation">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="var(--bg-page)" stroke="var(--border)" />
      ${rainBars}

      <!-- FRL Threshold -->
      <line x1="${pad.l}" y1="${yFrl.toFixed(1)}" x2="${pad.l + pw}" y2="${yFrl.toFixed(1)}" stroke="var(--st-low)" stroke-dasharray="5 3" stroke-width="1.3" />
      <text x="${pad.l + pw - 6}" y="${yFrl - 4}" text-anchor="end" fill="var(--st-low)" class="mono" font-size="9">FRL ${fmtElev(dam.frlFt, unit, 0)}</text>

      <!-- Inflow & Outflow Curves -->
      <polyline points="${inPts}" fill="none" stroke="#22D3EE" stroke-width="2.2" />
      <polyline points="${outPts}" fill="none" stroke="#10B981" stroke-width="2" stroke-dasharray="5 3" />

      <!-- Routed Pool Level Curve -->
      <polyline points="${elPts}" fill="none" stroke="#F59E0B" stroke-width="2.8" />
      ${days.map((d, i) => `
        <circle cx="${xDay(i).toFixed(1)}" cy="${yEl(d.elevFt).toFixed(1)}" r="3.6" fill="#F59E0B" stroke="var(--bg-page)" stroke-width="1.2" />
      `).join('')}

      <!-- Y Axes Labels -->
      <text x="${pad.l - 6}" y="${pad.t + 10}" text-anchor="end" fill="#F59E0B" class="mono" font-size="9">${fmtElev(maxEl, unit, 0)}</text>
      <text x="${pad.l - 6}" y="${pad.t + ph}" text-anchor="end" fill="#F59E0B" class="mono" font-size="9">${fmtElev(minEl, unit, 0)}</text>
      <text x="${pad.l + pw + 6}" y="${pad.t + ph * 0.35}" fill="#22D3EE" class="mono" font-size="9">${fmtFlowNum(maxFlow, unit)} ${flowUnit(unit)}</text>
      <text x="${pad.l + pw + 6}" y="${pad.t + ph}" fill="#22D3EE" class="mono" font-size="9">0</text>

      <!-- Top Legend -->
      <text x="${pad.l + 8}" y="${pad.t - 8}" fill="#22D3EE" class="mono" font-size="9.5">━ INFLOW</text>
      <text x="${pad.l + 86}" y="${pad.t - 8}" fill="#10B981" class="mono" font-size="9.5">╍ OUTFLOW/SPILL</text>
      <text x="${pad.l + 208}" y="${pad.t - 8}" fill="#F59E0B" class="mono" font-size="9.5">━ ROUTED LEVEL</text>
      <text x="${pad.l + pw}" y="${pad.t - 8}" text-anchor="end" fill="var(--ink-muted)" class="mono" font-size="9.5">PEAK: ${fmtElev(floodSim.peakElevFt, unit, 1)} · MIN BUFFER: ${fmtElev(Math.max(0, floodSim.minHeadroomFt), unit, 1)}</text>
    </svg>
  `;
}

/* ---------- 5. Newsroom / TV Anchor Briefing Overlay ---------- */
export function renderNewsroomBriefHtml(monthIdx, unit, weatherByDam) {
  const istNow = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const totalLive = BBMB_DAMS.reduce((acc, d) => acc + getDamSnapshot(d, monthIdx).liveStoredMcm, 0);
  const totalCap = BBMB_DAMS.reduce((acc, d) => acc + d.liveMcm, 0);
  const pctTotal = Math.round((totalLive / Math.max(1, totalCap)) * 100);
  const bhakraSnap = getDamSnapshot(BBMB_DAMS[0], monthIdx);
  const pongSnap = getDamSnapshot(BBMB_DAMS[1], monthIdx);
  const bhakraWeather = weatherByDam?.bhakra;

  const cards = BBMB_DAMS.map((d) => {
    const s = getDamSnapshot(d, monthIdx);
    const sci = DAM_SCIENCE[d.id];
    const eac = interpolateEAC(d.id, s.elevFt, 'silted2026');
    return `
      <div class="nr-dam-card">
        <div class="nr-dam-head">
          <span class="nr-code mono">${d.code}</span>
          <span class="nr-name">${d.name} (${d.river})</span>
          <span class="nr-status mono" style="color:${s.status.color}">${s.status.label}</span>
        </div>
        <div class="nr-big mono">${fmtElev(s.elevFt, unit, 1)} <small>/ FRL ${fmtElev(d.frlFt, unit, 0)}</small></div>
        <div class="nr-meta mono">
          <span>FILL <b>${s.fillPct.toFixed(1)}%</b></span>
          <span>IN <b>${fmtFlowNum(s.inflowCfs, unit)}</b> ${flowUnit(unit)}</span>
          <span>OUT <b>${fmtFlowNum(s.outflowCfs, unit)}</b> ${flowUnit(unit)}</span>
          <span>BUFFER <b>${fmtElev(s.headroomFt, unit, 1)}</b></span>
        </div>
        <div class="nr-sub mono">AREA ${eac.areaKm2.toFixed(1)} km² · SILT LOSS ${d.siltLossPct}% · FLOOD HUB DS ${sci.floodHub.travelHrs}h</div>
      </div>
    `;
  }).join('');

  const scriptText = `BBMB HYDRO-BULLETIN (${MONTHS[monthIdx]} 2026 · ${istNow} IST): Combined BBMB live storage stands at ${pctTotal}% (${fmtVol(totalLive, unit)}). Bhakra Dam (Gobind Sagar) is at ${fmtElev(bhakraSnap.elevFt, unit, 1)} (${bhakraSnap.fillPct.toFixed(1)}% fill, ${fmtElev(bhakraSnap.headroomFt, unit, 1)} below FRL), receiving ${fmtFlow(bhakraSnap.inflowCfs, unit)} and releasing ${fmtFlow(bhakraSnap.outflowCfs, unit)}. Pong Dam is at ${fmtElev(pongSnap.elevFt, unit, 1)} (${pongSnap.fillPct.toFixed(1)}% fill). Note: Cumulative reservoir sedimentation reduces active storage buffer by ~25% at Bhakra and ~16% at Pong per CWC bathymetric/Sentinel-2 surveys.`;

  return `
    <div class="nr-shell">
      <div class="nr-topbar">
        <div class="nr-live-pill mono"><span class="dot-live"></span> ON AIR · NEWSROOM BRIEFING BOARD</div>
        <div class="nr-time mono">${istNow} IST · CYCLE ${MONTHS[monthIdx]} 2026</div>
        <div class="nr-actions">
          <button class="chip active" id="btn-copy-script" data-script="${scriptText.replace(/"/g, '&quot;')}">COPY ANCHOR SCRIPT</button>
          <button class="chip" id="btn-close-newsroom">EXIT BRIEFING ✕</button>
        </div>
      </div>
      <div class="nr-headline">
        <div class="nr-kicker mono">BBMB SYSTEM STATUS · VERIFIED TELEMETRY + GOOGLE ELEVATION + FLOOD HUB + CWC BATHYMETRY</div>
        <h2>Combined Live Storage: <span class="mono">${pctTotal}%</span> (${fmtVol(totalLive, unit)}) · ${bhakraWeather?.current?.tempC != null ? `Bhakra Catchment ${bhakraWeather.current.tempC.toFixed(1)}°C, Wind ${bhakraWeather.current.windKmh?.toFixed(0) ?? '--'} km/h` : 'Catchment Watch Active'}</h2>
      </div>
      <div class="nr-grid">${cards}</div>
      <div class="nr-ticker mono">
        <span class="nr-ticker-tag">ANCHOR LOWER-THIRD:</span>
        <span>${scriptText}</span>
      </div>
    </div>
  `;
}
