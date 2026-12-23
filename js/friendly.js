/**
 * BBMB HydroAtlas — User-Friendly Plain-Language Summaries
 * & Dedicated Google Flood Forecasting Hub Renderers
 */
import { BBMB_DAMS, DAM_SCIENCE, MONTHS, getDamSnapshot } from './data.js';
import { fmtElev, fmtVol, fmtFlow, fmtFlowNum, flowUnit, FT_TO_M } from './units.js';
import { simulateFloodRouting } from './science.js';

export function getFriendlyStatus(fillPct) {
  if (fillPct >= 92) {
    return {
      key: 'high',
      badge: 'NEAR FULL · WATCH GATES',
      tone: 'warn',
      color: '#F59E0B',
      advice: 'Reservoir is close to maximum normal level. Controlled spillway releases may occur during heavy rain.',
    };
  }
  if (fillPct >= 60) {
    return {
      key: 'normal',
      badge: 'HEALTHY · SAFE',
      tone: 'ok',
      color: '#10B981',
      advice: 'Water levels are comfortable with good room to absorb rain and steady supply for power and farming.',
    };
  }
  if (fillPct >= 35) {
    return {
      key: 'watch',
      badge: 'MODERATE · BELOW AVERAGE',
      tone: 'info',
      color: '#38BDF8',
      advice: 'Reservoir is safely below full capacity. Plenty of flood cushion is available; operators conserve supply.',
    };
  }
  return {
    key: 'low',
    badge: 'LOW STORAGE',
    tone: 'low',
    color: '#FB7185',
    advice: 'Storage is seasonally low. Focus is on drinking water and essential irrigation conservation.',
  };
}

export function renderHomeHeroBanner(monthIdx, unit) {
  const snaps = BBMB_DAMS.map((d) => ({ dam: d, snap: getDamSnapshot(d, monthIdx) }));
  const totalLive = snaps.reduce((acc, x) => acc + x.snap.liveStoredMcm, 0);
  const totalCap = BBMB_DAMS.reduce((acc, d) => acc + d.liveMcm, 0);
  const pct = Math.round((totalLive / Math.max(1, totalCap)) * 100);
  const nearFull = snaps.filter((x) => x.snap.fillPct >= 90);
  const totalMw = snaps.reduce((acc, x) => acc + (x.snap.mwActive || 0), 0);
  const bhakra = snaps[0];
  const pong = snaps[1];

  let headline = 'All 5 BBMB dams are operating safely with ample flood cushion.';
  let sub = `As of ${MONTHS[monthIdx]} 2026, combined usable water storage is ${pct}% (${fmtVol(totalLive, unit)}) and dams are generating ${Math.round(totalMw).toLocaleString('en-IN')} MW of clean electricity.`;
  let tone = 'safe';

  if (nearFull.length > 0) {
    headline = `Watch: ${nearFull.map((x) => x.dam.name).join(' & ')} ${nearFull.length === 1 ? 'is' : 'are'} near full capacity (${nearFull[0].snap.fillPct.toFixed(0)}%).`;
    sub = `Check the Flood Forecast tab for 7-day river flow predictions and downstream gate release arrival times.`;
    tone = 'watch';
  } else if (pct < 38) {
    headline = `Seasonal low water: Combined storage is at ${pct}%.`;
    sub = `Flood risk is very low. Bhakra has ${fmtElev(bhakra.snap.headroomFt, unit, 0)} of empty space below its full level, and Pong has ${fmtElev(pong.snap.headroomFt, unit, 0)}.`;
    tone = 'low';
  }

  return `
    <div class="hero-safety-banner hero-${tone}">
      <div class="hero-safety-left">
        <div class="hero-pill mono">${tone === 'watch' ? '● FLOOD WATCH' : tone === 'low' ? '● LOW STORAGE' : '● ALL CLEAR · SAFE'}</div>
        <h2>${headline}</h2>
        <p>${sub}</p>
      </div>
      <div class="hero-safety-stats">
        <div class="hs-stat">
          <span class="hs-label">Combined Water</span>
          <strong class="mono">${pct}%</strong>
          <small>${fmtVol(totalLive, unit)} stored</small>
        </div>
        <div class="hs-stat">
          <span class="hs-label">Bhakra Room to Full</span>
          <strong class="mono">${fmtElev(bhakra.snap.headroomFt, unit, 0)}</strong>
          <small>Below full level</small>
        </div>
        <div class="hs-stat">
          <span class="hs-label">Live Power</span>
          <strong class="mono">${(totalMw / 1000).toFixed(2)} GW</strong>
          <small>Hydropower output</small>
        </div>
      </div>
    </div>
  `;
}

export function renderFriendlyDamCards(monthIdx, unit, selectedDamId) {
  return BBMB_DAMS.map((d) => {
    const s = getDamSnapshot(d, monthIdx);
    const sci = DAM_SCIENCE[d.id];
    const st = getFriendlyStatus(s.fillPct);
    const netIn = s.inflowCfs - s.outflowCfs;
    const trendTxt = netIn > 400
      ? `Rising (+${fmtFlowNum(netIn, unit)} ${flowUnit(unit)})`
      : netIn < -400
        ? `Drawing down (−${fmtFlowNum(Math.abs(netIn), unit)} ${flowUnit(unit)})`
        : 'Steady flow';

    return `
      <article class="friendly-dam-card ${selectedDamId === d.id ? 'selected' : ''}" data-fdam="${d.id}">
        <div class="fdc-photo-wrap">
          <img src="${sci.photo.url}" alt="${d.name} Dam" loading="lazy" referrerpolicy="no-referrer" />
          <span class="fdc-badge" style="background:${st.color}">${st.badge}</span>
          <span class="fdc-river">${d.river} River · ${d.state}</span>
        </div>
        <div class="fdc-body">
          <div class="fdc-title-row">
            <div>
              <h3>${d.name} Dam</h3>
              <p class="fdc-res">${d.reservoir}</p>
            </div>
            <div class="fdc-pct mono" style="color:${st.color}">${Math.round(s.fillPct)}%</div>
          </div>

          <div class="fdc-bar-track" aria-label="${d.name} ${Math.round(s.fillPct)}% full">
            <div class="fdc-bar-fill" style="width:${Math.min(100, Math.max(4, s.fillPct)).toFixed(1)}%; background:${st.color}"></div>
          </div>

          <div class="fdc-metrics">
            <div>
              <span>Water Height</span>
              <strong class="mono">${fmtElev(s.elevFt, unit, 1)}</strong>
              <small>Full: ${fmtElev(d.frlFt, unit, 0)}</small>
            </div>
            <div>
              <span>Flow Coming In</span>
              <strong class="mono">${fmtFlowNum(s.inflowCfs, unit)} ${flowUnit(unit)}</strong>
              <small>Rivers &amp; rain</small>
            </div>
            <div>
              <span>Flow Going Out</span>
              <strong class="mono">${fmtFlowNum(s.outflowCfs, unit)} ${flowUnit(unit)}</strong>
              <small>${d.installedMw > 0 ? 'Turbines &amp; gates' : 'Canal &amp; spillway'}</small>
            </div>
          </div>

          <div class="fdc-trend">${trendTxt} · Space to full: <strong>${fmtElev(s.headroomFt, unit, 1)}</strong></div>

          <div class="fdc-actions">
            <button class="fdc-btn fdc-btn-primary" data-jump-flood="${d.id}">Flood Forecast</button>
            <button class="fdc-btn" data-jump-3d="${d.id}">3D View</button>
            <button class="fdc-btn" data-open-drawer="${d.id}">Details</button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

/**
 * 7-Day Google Flood Hub + GloFAS v4 Ensemble Uncertainty Band SVG
 */
export function renderFloodEnsembleSvg(dam, floodData, unit) {
  const days = floodData?.ensembleDaily || [];
  const W = 760;
  const H = 265;
  const pad = { l: 58, r: 24, t: 30, b: 36 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  if (!days.length) {
    return `<div class="ff-empty">Loading 7-day river discharge forecast for ${dam.name}...</div>`;
  }

  const sci = DAM_SCIENCE[dam.id];
  const safeM3s = Math.round(sci.floodHub.channelSafeCfs * 0.0283168);
  const maxVal = Math.max(
    safeM3s * 0.35,
    ...days.map((d) => Math.max(d.maxM3s || 0, d.p75M3s || 0, d.meanM3s || 0))
  ) * 1.18;

  const toDisp = (m3s) => (unit === 'metric' ? m3s : m3s / 0.0283168);
  const xPos = (i) => pad.l + (i / Math.max(1, days.length - 1)) * pw;
  const yPos = (m3s) => pad.t + ph - (Math.max(0, m3s) / Math.max(1, maxVal)) * ph;

  // Uncertainty polygon between discharge (low/baseline) and maxM3s
  const upperPts = days.map((d, i) => `${xPos(i).toFixed(1)},${yPos(d.maxM3s ?? d.meanM3s ?? 0).toFixed(1)}`).join(' ');
  const lowerPts = [...days].reverse().map((d, i) => {
    const revIdx = days.length - 1 - i;
    return `${xPos(revIdx).toFixed(1)},${yPos(Math.min(d.dischargeM3s ?? 0, d.meanM3s ?? 0)).toFixed(1)}`;
  }).join(' ');

  const meanLine = days.map((d, i) => `${xPos(i).toFixed(1)},${yPos(d.meanM3s ?? d.dischargeM3s ?? 0).toFixed(1)}`).join(' ');
  const p75Line = days.map((d, i) => `${xPos(i).toFixed(1)},${yPos(d.p75M3s ?? d.meanM3s ?? 0).toFixed(1)}`).join(' ');

  const showSafeLine = safeM3s <= maxVal * 1.05;
  const ySafe = yPos(safeM3s);

  return `
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="7-day river flood discharge ensemble forecast for ${dam.name}">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" rx="6" fill="var(--bg-page)" stroke="var(--border)" />

      <!-- Ensemble max-to-min uncertainty band -->
      <polygon points="${upperPts} ${lowerPts}" fill="rgba(56,189,248,0.18)" />
      <!-- P75 upper-likely line -->
      <polyline points="${p75Line}" fill="none" stroke="#F59E0B" stroke-width="1.8" stroke-dasharray="5 3" />
      <!-- Mean expected river flow -->
      <polyline points="${meanLine}" fill="none" stroke="#22D3EE" stroke-width="2.8" />

      ${showSafeLine ? `
        <line x1="${pad.l}" y1="${ySafe.toFixed(1)}" x2="${pad.l + pw}" y2="${ySafe.toFixed(1)}" stroke="#FB7185" stroke-width="1.5" stroke-dasharray="6 3" />
        <text x="${pad.l + pw - 8}" y="${ySafe - 5}" text-anchor="end" fill="#FB7185" font-size="10" font-weight="600">Downstream safe channel limit (${Math.round(toDisp(safeM3s)).toLocaleString('en-IN')} ${flowUnit(unit)})</text>
      ` : ''}

      ${days.map((d, i) => {
        const cx = xPos(i);
        const cy = yPos(d.meanM3s ?? 0);
        const dateLbl = d.date ? d.date.slice(5) : `Day ${i + 1}`;
        return `
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#22D3EE" stroke="var(--bg-page)" stroke-width="1.5" />
          <text x="${cx.toFixed(1)}" y="${H - 13}" text-anchor="middle" fill="var(--ink-muted)" font-size="10.5">${dateLbl}</text>
          ${d.rainMm > 0.2 ? `<text x="${cx.toFixed(1)}" y="${pad.t + 14}" text-anchor="middle" fill="#60A5FA" font-size="9.5">${d.rainMm.toFixed(0)}mm rain</text>` : ''}
        `;
      }).join('')}

      <text x="${pad.l - 8}" y="${pad.t + 10}" text-anchor="end" fill="var(--ink-dim)" font-size="10">${Math.round(toDisp(maxVal)).toLocaleString('en-IN')}</text>
      <text x="${pad.l - 8}" y="${pad.t + ph}" text-anchor="end" fill="var(--ink-dim)" font-size="10">0</text>

      <!-- Legend -->
      <text x="${pad.l}" y="17" fill="#22D3EE" font-size="10.5" font-weight="600">━ Expected River Flow</text>
      <text x="${pad.l + 150}" y="17" fill="#F59E0B" font-size="10.5">╍ Upper Likely (75%)</text>
      <text x="${pad.l + 295}" y="17" fill="var(--ink-muted)" font-size="10.5">░ Possible Peak Range (${flowUnit(unit)})</text>
    </svg>
  `;
}

export function renderGoogleFloodHubCorridors(selectedDamId, unit) {
  return BBMB_DAMS.map((d) => {
    const sci = DAM_SCIENCE[d.id];
    const active = d.id === selectedDamId;
    return `
      <div class="gfh-card ${active ? 'active' : ''}" data-gfh-dam="${d.id}">
        <div class="gfh-top">
          <div>
            <strong>${d.name} Corridor</strong>
            <span>${sci.floodHub.stationName}</span>
          </div>
          <span class="gfh-travel mono">~${sci.floodHub.travelHrs}h downstream</span>
        </div>
        <div class="gfh-mid">
          <span>Key Gauge: <b>${sci.floodHub.riverGauge}</b></span>
          <span>Safe Channel: <b>${fmtFlow(sci.floodHub.channelSafeCfs, unit)}</b></span>
        </div>
        <div class="gfh-actions">
          <button class="fdc-btn" data-select-flood-dam="${d.id}">Inspect Forecast</button>
          <a class="fdc-btn fdc-btn-primary" href="${sci.floodHub.url}" target="_blank" rel="noopener">Open in Google Flood Hub ↗</a>
        </div>
      </div>
    `;
  }).join('');
}

export function computeFloodRiskLevel(dam, snap, floodData, rainMult) {
  const peakMaxM3s = (floodData?.ensembleDaily || []).reduce((m, d) => Math.max(m, d.maxM3s || 0), 0);
  const sci = DAM_SCIENCE[dam.id];
  const safeM3s = sci.floodHub.channelSafeCfs * 0.0283168;
  const ratio = safeM3s > 0 ? (peakMaxM3s * Math.max(1, rainMult * 0.75)) / safeM3s : 0;

  if (snap.fillPct >= 93 || ratio >= 0.9 || (rainMult >= 2.75 && snap.fillPct >= 75)) {
    return { level: 'HIGH RISK', color: '#FB7185', desc: 'Heavy inflow or high reservoir level — monitor Google Flood Hub & official BBMB gate advisories closely.' };
  }
  if (snap.fillPct >= 78 || ratio >= 0.5 || rainMult >= 2.0) {
    return { level: 'MODERATE WATCH', color: '#F59E0B', desc: 'Rising flow possible under forecast or storm scenario. Downstream towns should stay alert to updates.' };
  }
  return { level: 'LOW RISK', color: '#10B981', desc: 'Ample storage space above current water level and calm river flow forecast over the next 7 days.' };
}
