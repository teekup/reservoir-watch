/**
 * Radial SVG Telemetry Meters for the BBMB System Strip
 */
import { BBMB_DAMS, TOTAL_INSTALLED_MW, TOTAL_LIVE_MCM, getDamSnapshot } from './data.js';
import { fmtVol, fmtFlowNum, flowUnit, fmtMw, fmtDelta } from './units.js';

function arcPath(cx, cy, r, startDeg, endDeg) {
  const rad = (d) => ((d - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function ringGauge(pct, color, refPct = null, centerText = '') {
  const clamped = Math.max(0, Math.min(100, pct));
  const start = -135;
  const span = 270;
  const end = start + (span * clamped) / 100;
  let refTick = '';
  if (refPct !== null) {
    const a = ((start + (span * Math.max(0, Math.min(100, refPct))) / 100) - 90) * Math.PI / 180;
    const x1 = 36 + 21 * Math.cos(a);
    const y1 = 36 + 21 * Math.sin(a);
    const x2 = 36 + 31 * Math.cos(a);
    const y2 = 36 + 31 * Math.sin(a);
    refTick = `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>`;
  }
  return `
    <svg class="gauge-svg" viewBox="0 0 72 72" aria-hidden="true">
      <path d="${arcPath(36, 36, 26, start, start + span)}" fill="none" stroke="var(--border-strong)" stroke-width="6" stroke-linecap="round" opacity="0.45"/>
      ${clamped > 0 ? `<path d="${arcPath(36, 36, 26, start, end)}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"/>` : ''}
      ${refTick}
      <text x="36" y="39" text-anchor="middle" fill="var(--ink)" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="600">${centerText}</text>
      <circle cx="36" cy="59" r="1.5" fill="${color}" opacity="0.8"/>
    </svg>
  `;
}

function flowBalanceDial(inCfs, outCfs) {
  const maxF = Math.max(inCfs, outCfs, 1);
  const inDeg = Math.min(115, (inCfs / maxF) * 115);
  const outDeg = Math.min(115, (outCfs / maxF) * 115);
  const net = inCfs - outCfs;
  const col = net >= 0 ? 'var(--st-high)' : 'var(--st-watch)';
  return `
    <svg class="gauge-svg" viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="28" fill="none" stroke="var(--border)" stroke-width="1"/>
      <path d="${arcPath(36, 36, 23, -120, -120 + inDeg)}" fill="none" stroke="#22D3EE" stroke-width="5.5" stroke-linecap="round"/>
      <path d="${arcPath(36, 36, 15.5, -120, -120 + outDeg)}" fill="none" stroke="#F59E0B" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M36 28 L36 44 M31 ${net >= 0 ? 33 : 39} L36 ${net >= 0 ? 28 : 44} L41 ${net >= 0 ? 33 : 39}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

export function renderTelemetryStrip(monthIdx, unitMode) {
  const snaps = BBMB_DAMS.map((d) => ({ dam: d, s: getDamSnapshot(d, monthIdx) }));
  const totalStored = snaps.reduce((sum, x) => sum + x.s.liveStoredMcm, 0);
  const fillPct = (totalStored / TOTAL_LIVE_MCM) * 100;

  const total2025 = snaps.reduce((sum, x) => sum + (x.dam.monthly2025[monthIdx] / 100) * x.dam.liveMcm, 0);
  const pct2025 = (total2025 / TOTAL_LIVE_MCM) * 100;
  const avgMcm = snaps.reduce((sum, x) => sum + (x.dam.monthlyAvg[monthIdx] / 100) * x.dam.liveMcm, 0);
  const pctAvg = (avgMcm / TOTAL_LIVE_MCM) * 100;

  const totalMw = snaps.reduce((sum, x) => sum + x.s.mwActive, 0);
  const mwPct = (totalMw / TOTAL_INSTALLED_MW) * 100;

  // Major inflow = Bhakra + Pong (storage dams)
  const bkr = snaps[0].s;
  const png = snaps[1].s;
  const inCfs = bkr.inflowCfs + png.inflowCfs;
  const outCfs = bkr.outflowCfs + png.outflowCfs;
  const netCfs = inCfs - outCfs;

  const fillColor = fillPct >= 75 ? 'var(--st-high)' : fillPct >= 45 ? 'var(--st-normal)' : fillPct >= 30 ? 'var(--st-watch)' : 'var(--st-low)';
  const dYr = fillPct - pct2025;
  const dAvg = fillPct - pctAvg;

  return `
    <div class="gauge-card">
      ${ringGauge(fillPct, fillColor, pctAvg, `${Math.round(fillPct)}%`)}
      <div class="gauge-meta">
        <span class="gauge-label">LIVE STORAGE</span>
        <span class="gauge-val">${fmtVol(totalStored, unitMode)}</span>
        <span class="gauge-sub">/ ${fmtVol(TOTAL_LIVE_MCM, unitMode)}</span>
      </div>
    </div>

    <div class="gauge-card">
      ${ringGauge(Math.max(0, Math.min(100, 50 + dYr * 1.4)), dYr >= 0 ? 'var(--st-high)' : 'var(--st-watch)', 50, `${dYr >= 0 ? '+' : '−'}${Math.abs(dYr).toFixed(0)}`)}
      <div class="gauge-meta">
        <span class="gauge-label">VS 2025 / AVG</span>
        <span class="gauge-val ${dYr >= 0 ? 'delta-up' : 'delta-dn'}">${fmtDelta(dYr, ' pt')}</span>
        <span class="gauge-sub">AVG ${fmtDelta(dAvg, ' pt')}</span>
      </div>
    </div>

    <div class="gauge-card">
      ${ringGauge(mwPct, '#F59E0B', null, `${Math.round(mwPct)}%`)}
      <div class="gauge-meta">
        <span class="gauge-label">HYDRO OUTPUT</span>
        <span class="gauge-val">${fmtMw(totalMw)}</span>
        <span class="gauge-sub">/ ${fmtMw(TOTAL_INSTALLED_MW)} · 6 PH</span>
      </div>
    </div>

    <div class="gauge-card">
      ${flowBalanceDial(inCfs, outCfs)}
      <div class="gauge-meta">
        <span class="gauge-label">NET INFLOW</span>
        <span class="gauge-val ${netCfs >= 0 ? 'delta-up' : 'delta-dn'}">${netCfs >= 0 ? '+' : '−'}${fmtFlowNum(Math.abs(netCfs), unitMode)} <small style="font-size:11px;color:var(--ink-dim)">${flowUnit(unitMode)}</small></span>
        <span class="gauge-sub">IN ${fmtFlowNum(inCfs, unitMode)} · OUT ${fmtFlowNum(outCfs, unitMode)}</span>
      </div>
    </div>
  `;
}
