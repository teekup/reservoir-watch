/**
 * BBMB Operations Suite (Pure SVG, Minimal Words)
 *   1. Dynamic Alert Engine (threshold-driven across all 5 dams)
 *   2. Interactive Radial Tainter Gate Control Simulator SVG
 *      ("HOW & WHY BBMB OPENS GATES" + live animated spillway & turbines)
 *   3. Downstream District & Partner State Impact Ripple SVG
 *   4. BBMB Internal Office Working Apparatus & Decision Pipeline SVG
 */
import { BBMB_DAMS, getDamSnapshot } from './data.js';
import { fmtElev, fmtFlowNum, flowUnit } from './units.js';

/**
 * Derive live operational alerts from active month telemetry
 */
export function computeAlerts(monthIdx, unitMode) {
  const alerts = [];
  const bkr = getDamSnapshot(BBMB_DAMS[0], monthIdx);
  const png = getDamSnapshot(BBMB_DAMS[1], monthIdx);
  const pnd = getDamSnapshot(BBMB_DAMS[2], monthIdx);
  const ngl = getDamSnapshot(BBMB_DAMS[4], monthIdx);

  // Bhakra flood / FRL proximity
  if (bkr.elevFt >= 1675) {
    alerts.push({ damId: 'bhakra', sev: 'crit', code: 'BKR · SPILL', val: fmtElev(bkr.elevFt, unitMode, 1), act: 'OPEN RADIAL GATES +1–3 ft' });
  } else if (bkr.fillPct < 35) {
    alerts.push({ damId: 'bhakra', sev: 'watch', code: 'BKR · QUOTA', val: `${bkr.fillPct.toFixed(0)}% LIVE`, act: 'CUT PB · HR · RJ INDENT' });
  } else if (bkr.deltaYrPct <= -12) {
    alerts.push({ damId: 'bhakra', sev: 'watch', code: 'BKR · DEFICIT', val: `${bkr.deltaYrPct.toFixed(0)} pt YoY`, act: 'CONSERVE DRY-SEASON BUFFER' });
  } else {
    alerts.push({ damId: 'bhakra', sev: 'ok', code: 'BKR · NORMAL', val: fmtElev(bkr.elevFt, unitMode, 1), act: 'HEADROOM ' + fmtElev(bkr.headroomFt, unitMode, 0) });
  }

  // Bhakra structural deflection & siltation watch (reported 2026 NDSA review)
  alerts.push({
    damId: 'bhakra',
    sev: bkr.elevFt > 1600 ? 'watch' : 'info',
    code: 'BKR · DEFL/NDSA',
    val: bkr.elevFt > 1600 ? 'HIGH LOAD' : 'ELASTIC OK',
    act: bkr.elevFt > 1600 ? 'TARGET 1510 ft SUMMER' : 'SILT −25% MONITORED',
  });

  // Pong flood / Ramsar drawdown
  if (png.elevFt >= 1384) {
    alerts.push({ damId: 'pong', sev: 'crit', code: 'PNG · FLOOD', val: fmtElev(png.elevFt, unitMode, 1), act: 'ALERT KANGRA · HOSHIARPUR' });
  } else if (png.fillPct < 35) {
    alerts.push({ damId: 'pong', sev: 'watch', code: 'PNG · LOW', val: `${png.fillPct.toFixed(0)}% LIVE`, act: 'PROTECT RABI STORAGE' });
  } else if (png.deltaYrPct <= -10) {
    alerts.push({ damId: 'pong', sev: 'info', code: 'PNG · YoY GAP', val: `${png.deltaYrPct.toFixed(0)} pt YoY`, act: 'BEAS INFLOW ' + fmtFlowNum(png.inflowCfs, unitMode) });
  } else {
    alerts.push({ damId: 'pong', sev: 'ok', code: 'PNG · NORMAL', val: fmtElev(png.elevFt, unitMode, 1), act: '6 GATES STANDBY' });
  }

  // Pandoh BSL silt/inflow surge
  if (pnd.inflowCfs >= 30000) {
    alerts.push({ damId: 'pandoh', sev: 'crit', code: 'PND · SURGE', val: fmtFlowNum(pnd.inflowCfs, unitMode) + ' ' + flowUnit(unitMode), act: 'FLUSH SPILL · CAP PBT 9k' });
  } else {
    alerts.push({ damId: 'nangal', sev: ngl.fillPct >= 95 ? 'watch' : 'ok', code: 'NGL · 26 BAYS', val: fmtElev(ngl.elevFt, unitMode, 1), act: 'NHC STEADY · GNG + KTL' });
  }

  return alerts;
}

export function renderAlertsGrid(alerts) {
  const sevColors = {
    crit: 'var(--st-low)',
    watch: 'var(--st-watch)',
    info: 'var(--st-normal)',
    ok: 'var(--st-high)',
  };
  const sevIcons = {
    crit: '<path d="M9 2.5 L15.5 14 H2.5 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><line x1="9" y1="6.8" x2="9" y2="10.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="12.3" r="0.9" fill="currentColor"/>',
    watch: '<circle cx="9" cy="9" r="6.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 5.8 V9.4 L11.4 10.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    info: '<circle cx="9" cy="9" r="6.2" fill="none" stroke="currentColor" stroke-width="1.7"/><line x1="9" y1="8.2" x2="9" y2="12.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="5.8" r="0.9" fill="currentColor"/>',
    ok: '<circle cx="9" cy="9" r="6.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6.2 9.2 L8.1 11.1 L12 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  return alerts.map((a) => `
    <div class="alert-card sev-${a.sev}" data-dam-id="${a.damId}">
      <span class="alert-icon-wrap" style="color:${sevColors[a.sev]};background:rgba(255,255,255,0.04)">
        <svg viewBox="0 0 18 18" width="16" height="16">${sevIcons[a.sev]}</svg>
      </span>
      <div class="alert-body">
        <span class="alert-code" style="color:${sevColors[a.sev]}">${a.code}</span>
        <span class="alert-val">${a.val}</span>
        <span class="alert-act">${a.act}</span>
      </div>
    </div>
  `).join('');
}

/**
 * Hydraulic computation for the Gate Control Simulator
 */
export function computeGatePhysics(dam, elevFt, inflowCfs, gateFt) {
  const headNorm = Math.max(0.1, (elevFt - dam.dslFt) / Math.max(1, dam.frlFt - dam.dslFt));
  const turbineMaxCfs = dam.id === 'bhakra' ? 38000 : dam.id === 'pong' ? 22000 : dam.id === 'nangal' ? 12500 : 9000;
  const turbineCfs = Math.round(Math.min(turbineMaxCfs, Math.max(2500, inflowCfs * 0.72 + headNorm * 8500)));

  // Orifice spillway discharge scaled by gate lift (ft) × √head × gates
  const maxSpill = dam.spillwayMaxCfs;
  const gateFrac = Math.min(1, gateFt / 20);
  const spillCfs = gateFt > 0
    ? Math.round(Math.min(maxSpill, maxSpill * Math.pow(gateFrac, 0.85) * Math.max(0.35, Math.min(1.1, headNorm))))
    : 0;

  const totalOutCfs = turbineCfs + spillCfs;
  const netCfs = inflowCfs - totalOutCfs;

  // Approximate 24h elevation change (ft/day) scaled by surface area
  const surfaceFactor = dam.id === 'bhakra' ? 42000 : dam.id === 'pong' ? 54000 : dam.id === 'pandoh' ? 3500 : 5000;
  const deltaFtDay = Math.max(-18, Math.min(18, netCfs / surfaceFactor));

  const mwGen = dam.installedMw > 0
    ? Math.round(Math.min(dam.installedMw, dam.installedMw * Math.min(1, (turbineCfs / turbineMaxCfs) * (0.55 + 0.45 * headNorm))))
    : 0;

  // BBMB phased protocol determination
  const phase = gateFt === 0 ? 0 : gateFt <= 1.5 ? 1 : gateFt <= 3.5 ? 2 : gateFt <= 8 ? 3 : 4;

  // Downstream Flood Risk Rating
  let floodSev = 'ok', floodLbl = 'SAFE';
  if (totalOutCfs >= 110000 || gateFt >= 8) { floodSev = 'crit'; floodLbl = 'EVAC'; }
  else if (totalOutCfs >= 65000 || gateFt >= 3.5) { floodSev = 'watch'; floodLbl = 'ALERT'; }
  else if (totalOutCfs >= 38000 || gateFt > 0) { floodSev = 'info'; floodLbl = 'WATCH'; }

  // Irrigation quota % met for PB/HR/RJ
  const irrigPct = Math.min(100, Math.round((totalOutCfs / Math.max(12000, turbineMaxCfs * 0.72)) * 100));

  // Dam structural stress % (0 -> 100 based on level vs MWL)
  const stressPct = Math.max(5, Math.min(100, Math.round(headNorm * 92 + (elevFt >= dam.frlFt ? 12 : 0))));

  // Recommended gate opening (BBMB rule curve)
  let recGateFt = 0;
  if (elevFt >= dam.frlFt) recGateFt = Math.min(20, Math.round(((elevFt - dam.frlFt) * 1.4 + Math.max(0, netCfs) / 14000) * 2) / 2);
  else if (elevFt >= dam.frlFt - 10 && inflowCfs > 55000) recGateFt = 1.5;

  const districts = dam.basin === 'beas'
    ? ['KANGRA', 'TALWARA', 'HOSHIARPUR', 'HARIKE']
    : dam.id === 'pandoh'
      ? ['MANDI', 'AUT', 'PANDOH', 'BEAS']
      : ['BILASPUR', 'NANGAL', 'ROPAR', 'LUDHIANA'];

  return { turbineCfs, spillCfs, totalOutCfs, netCfs, deltaFtDay, mwGen, phase, floodSev, floodLbl, irrigPct, stressPct, recGateFt, districts };
}

/**
 * Interactive Animated SVG Radial Gate / Spillway Cross-Section
 */
export function renderGateSimulatorSvg(dam, elevFt, inflowCfs, gateFt, unitMode) {
  const phys = computeGatePhysics(dam, elevFt, inflowCfs, gateFt);
  const W = 640;
  const H = 290;
  const crestY = 66;
  const ogeeY = 128; // spillway sill
  const baseY = 236;

  // Water elevation mapped inside upstream reservoir chamber
  const tLvl = Math.max(0, Math.min(1.06, (elevFt - dam.dslFt) / Math.max(1, dam.mwlFt - dam.dslFt)));
  const waterY = 208 - tLvl * (208 - 72);
  const frlT = (dam.frlFt - dam.dslFt) / Math.max(1, dam.mwlFt - dam.dslFt);
  const frlY = 208 - frlT * (208 - 72);

  // Radial Tainter Gate lift animation (0..20 ft -> 0..42 px vertical arc!)
  const liftPx = (gateFt / 20) * 44;
  const gateBotY = ogeeY - liftPx;
  const gateTopY = gateBotY - 38;
  const spillThick = Math.min(28, 3 + (gateFt / 20) * 24);
  const tailRise = Math.min(48, 8 + (phys.totalOutCfs / 180000) * 44);
  const tailY = baseY - tailRise;

  const isFlood = phys.floodSev === 'crit';
  const statusCol = isFlood ? 'var(--st-low)' : phys.floodSev === 'watch' ? 'var(--st-watch)' : phys.floodSev === 'info' ? 'var(--st-normal)' : 'var(--st-high)';
  const uF = flowUnit(unitMode);

  // Phased BBMB protocol timeline steps
  const phases = [
    { p: 0, lbl: 'CLOSED', ft: '0 ft' },
    { p: 1, lbl: 'PHASE 1', ft: '+1 ft' },
    { p: 2, lbl: 'PHASE 2', ft: '+2 ft' },
    { p: 3, lbl: 'PHASE 3', ft: '+3–8 ft' },
    { p: 4, lbl: 'MAX SPILL', ft: '>8 ft' },
  ];

  return `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Interactive BBMB radial spillway gate simulator">
      <defs>
        <clipPath id="gate-water-clip">
          <path d="M 16 60 L 296 60 L 296 128 L 260 236 L 16 236 Z"/>
        </clipPath>
      </defs>

      <!-- Upstream Headwater -->
      <rect x="0" y="${baseY}" width="${W}" height="${H - baseY}" fill="url(#patBedrock)"/>
      <g clip-path="url(#gate-water-clip)">
        <rect x="16" y="${waterY.toFixed(1)}" width="286" height="${(baseY - waterY).toFixed(1)}" fill="${elevFt >= dam.frlFt ? 'url(#gradWaterWatch)' : 'url(#gradWaterDeep)'}"/>
        <path class="wave-anim" d="M 0 ${waterY.toFixed(1)} Q 140 ${(waterY - 4).toFixed(1)} 280 ${waterY.toFixed(1)} T 320 ${waterY.toFixed(1)}" fill="none" stroke="${elevFt >= dam.frlFt ? '#FCD34D' : '#22D3EE'}" stroke-width="2.4"/>
      </g>

      <!-- Inflow arrow + high-contrast backdrop pill -->
      <path d="M 28 ${(waterY + 26).toFixed(1)} L 128 ${(waterY + 26).toFixed(1)}" stroke="#22D3EE" stroke-width="${Math.max(2, Math.min(8, inflowCfs / 22000))}" stroke-dasharray="10 7" class="flow-fast" stroke-linecap="round"/>
      <rect x="24" y="${(waterY + 6).toFixed(1)}" width="124" height="15" rx="4" fill="rgba(6,14,22,0.82)"/>
      <text x="29" y="${(waterY + 17).toFixed(1)}" fill="#22D3EE" font-family="IBM Plex Mono, monospace" font-size="9" font-weight="600">IN ${fmtFlowNum(inflowCfs, unitMode)} ${uF}</text>

      <!-- FRL line -->
      <line x1="16" y1="${frlY.toFixed(1)}" x2="296" y2="${frlY.toFixed(1)}" stroke="#10B981" stroke-width="1.2" stroke-dasharray="5 3"/>
      <text x="24" y="${(frlY - 5).toFixed(1)}" fill="#10B981" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="600">FRL ${fmtElev(dam.frlFt, unitMode, 0)}</text>

      <!-- Concrete Dam & Ogee Spillway Chute -->
      <path d="M 260 ${baseY} L 288 128 L 318 128 C 344 128, 360 154, 386 196 C 402 222, 418 228, 446 228 L 446 ${baseY} Z" fill="url(#gradConcrete)" stroke="var(--border-strong)" stroke-width="1.4"/>
      <!-- Pier tower & hoist gantry -->
      <rect x="292" y="${crestY}" width="44" height="62" rx="3" fill="var(--bg-elev)" stroke="var(--border-strong)" stroke-width="1.2" opacity="0.5"/>
      <rect x="282" y="54" width="64" height="12" rx="2" fill="url(#gradConcreteLight)"/>
      <!-- Hydraulic hoist cables -->
      <line x1="303" y1="66" x2="303" y2="${gateTopY.toFixed(1)}" stroke="#94A3B8" stroke-width="1.6" stroke-dasharray="3 2"/>
      <line x1="325" y1="66" x2="325" y2="${gateTopY.toFixed(1)}" stroke="#94A3B8" stroke-width="1.6" stroke-dasharray="3 2"/>

      <!-- Radial Tainter Gate pivot arm + curved steel leaf -->
      <line x1="342" y1="${(ogeeY - 12).toFixed(1)}" x2="296" y2="${(gateBotY - 10).toFixed(1)}" stroke="#F59E0B" stroke-width="2.4"/>
      <line x1="342" y1="${(ogeeY - 12).toFixed(1)}" x2="296" y2="${(gateTopY + 8).toFixed(1)}" stroke="#F59E0B" stroke-width="2"/>
      <circle cx="342" cy="${(ogeeY - 12).toFixed(1)}" r="4.5" fill="#F59E0B"/>
      <path d="M 300 ${gateTopY.toFixed(1)} Q 290 ${((gateTopY + gateBotY) / 2).toFixed(1)} 300 ${gateBotY.toFixed(1)}" fill="none" stroke="#FCD34D" stroke-width="6.5" stroke-linecap="round"/>

      <!-- Spillway Animated White-Water Jet -->
      ${gateFt > 0 ? `
        <path d="M 294 ${(ogeeY - spillThick * 0.45).toFixed(1)} C 336 ${(ogeeY - spillThick * 0.35).toFixed(1)}, 358 152, 392 198 C 412 222, 434 ${tailY.toFixed(1)}, 540 ${tailY.toFixed(1)}"
              fill="none" stroke="rgba(56,189,248,0.45)" stroke-width="${spillThick + 5}" stroke-linecap="round"/>
        <path class="flow-fast" d="M 294 ${(ogeeY - spillThick * 0.45).toFixed(1)} C 336 ${(ogeeY - spillThick * 0.35).toFixed(1)}, 358 152, 392 198 C 412 222, 434 ${tailY.toFixed(1)}, 540 ${tailY.toFixed(1)}"
              fill="none" stroke="#E0F2FE" stroke-width="${spillThick * 0.65}" stroke-dasharray="14 8" stroke-linecap="round"/>
        <text x="380" y="138" fill="#E0F2FE" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">SPILL ${fmtFlowNum(phys.spillCfs, unitMode)} ${uF}</text>
      ` : `
        <text x="380" y="138" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9">SPILL CLOSED</text>
      `}

      <!-- Downstream Tailwater Surge (rendered BEFORE powerhouse box so MW badge stays crisp!) -->
      <rect x="446" y="${tailY.toFixed(1)}" width="178" height="${(baseY - tailY).toFixed(1)}" fill="url(#gradWaterDeep)" opacity="0.88"/>
      <path class="wave-anim" d="M 442 ${tailY.toFixed(1)} Q 520 ${(tailY - 3).toFixed(1)} 630 ${tailY.toFixed(1)}" fill="none" stroke="${statusCol}" stroke-width="2.2"/>
      <text x="564" y="${(tailY - 9).toFixed(1)}" text-anchor="middle" fill="${statusCol}" font-family="IBM Plex Mono, monospace" font-size="9.2" font-weight="700">OUT ${fmtFlowNum(phys.totalOutCfs, unitMode)} ${uF}</text>

      <!-- Turbine Penstock Bypass + Powerhouse Box (top layer) -->
      <path d="M 240 202 L 456 218" fill="none" stroke="rgba(245,158,11,0.28)" stroke-width="9"/>
      <path d="M 240 202 L 456 218" fill="none" stroke="#F59E0B" stroke-width="3.2" stroke-dasharray="7 5" class="flow-anim"/>
      <rect x="444" y="196" width="58" height="32" rx="5" fill="var(--bg-panel)" stroke="#F59E0B" stroke-width="1.5"/>
      <text x="473" y="216" text-anchor="middle" fill="#FCD34D" font-family="IBM Plex Mono, monospace" font-size="9" font-weight="700">${phys.mwGen} MW</text>

      <!-- Headroom / Recommended Rule Curve Badge -->
      <g transform="translate(18, 18)">
        <rect x="0" y="0" width="212" height="24" rx="6" fill="var(--bg-panel)" stroke="${phys.recGateFt > 0 ? 'var(--st-watch)' : 'var(--st-high)'}" stroke-width="1.1"/>
        <text x="10" y="15.5" fill="var(--ink)" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">RULE REC: <tspan fill="${phys.recGateFt > 0 ? 'var(--st-watch)' : 'var(--st-high)'}">${phys.recGateFt.toFixed(1)} ft</tspan> · Δ ${phys.deltaFtDay >= 0 ? '+' : '−'}${Math.abs(phys.deltaFtDay).toFixed(1)} ft/d</text>
      </g>

      <!-- Live Gate Lift Pill -->
      <g transform="translate(260, 18)">
        <rect x="0" y="0" width="110" height="24" rx="6" fill="var(--bg-panel)" stroke="${statusCol}" stroke-width="1.1"/>
        <text x="55" y="15.5" text-anchor="middle" fill="${statusCol}" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="700">GATE ${gateFt.toFixed(1)} ft</text>
      </g>

      <!-- Phased Gate Opening Protocol Strip (bottom) -->
      <line x1="28" y1="264" x2="${W - 28}" y2="264" stroke="var(--border-strong)" stroke-width="1.4"/>
      ${phases.map((ph, i) => {
        const px = 68 + i * 126;
        const active = phys.phase === ph.p;
        const passed = phys.phase > ph.p;
        const c = active ? statusCol : passed ? 'var(--accent)' : 'var(--ink-dim)';
        return `
          <circle cx="${px}" cy="264" r="${active ? 6.5 : 4.2}" fill="${active || passed ? c : 'var(--bg-panel)'}" stroke="${c}" stroke-width="1.6"/>
          <text x="${px}" y="253" text-anchor="middle" fill="${active ? c : 'var(--ink-dim)'}" font-family="IBM Plex Mono, monospace" font-size="8" font-weight="${active ? 700 : 500}">${ph.lbl}</text>
          <text x="${px}" y="280" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="7.8">${ph.ft}</text>
        `;
      }).join('')}
    </svg>
  `;
}

/**
 * Downstream District & Partner State Ripple Impact SVG
 */
export function renderGateImpactSvg(dam, elevFt, inflowCfs, gateFt) {
  const phys = computeGatePhysics(dam, elevFt, inflowCfs, gateFt);
  const W = 420;
  const H = 204;
  const statusCol = phys.floodSev === 'crit' ? 'var(--st-low)' : phys.floodSev === 'watch' ? 'var(--st-watch)' : phys.floodSev === 'info' ? 'var(--st-normal)' : 'var(--st-high)';

  // Three compact impact bars: Flood Risk, Canal Quota, Structural Load
  const meters = [
    { label: 'DOWNSTREAM', val: `${phys.floodLbl}`, pct: Math.min(100, (phys.totalOutCfs / 140000) * 100), col: statusCol },
    { label: 'PB·HR·RJ QUOTA', val: `${phys.irrigPct}%`, pct: phys.irrigPct, col: '#22D3EE' },
    { label: 'DAM LOAD', val: `${phys.stressPct}%`, pct: phys.stressPct, col: phys.stressPct > 85 ? 'var(--st-low)' : phys.stressPct > 70 ? 'var(--st-watch)' : 'var(--st-normal)' },
  ];

  return `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Downstream flood, irrigation, and dam safety impact">
      <text x="14" y="20" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9.5" letter-spacing="1.2">CASCADE IMPACT</text>

      ${meters.map((m, i) => {
        const y = 34 + i * 32;
        return `
          <text x="14" y="${y + 12}" fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="9.5">${m.label}</text>
          <rect x="128" y="${y + 2}" width="210" height="12" rx="4" fill="var(--bg-elev)" stroke="var(--border)" stroke-width="0.8"/>
          <rect x="128" y="${y + 2}" width="${(m.pct * 2.1).toFixed(1)}" height="12" rx="4" fill="${m.col}" opacity="0.9"/>
          <text x="406" y="${y + 12}" text-anchor="end" fill="${m.col}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700">${m.val}</text>
        `;
      }).join('')}

      <!-- Downstream District Flood Wave Chain -->
      <line x1="56" y1="158" x2="364" y2="158" stroke="var(--border-strong)" stroke-width="2.2"/>
      <line x1="56" y1="158" x2="364" y2="158" stroke="${statusCol}" stroke-width="2.2" stroke-dasharray="8 6" class="${phys.floodSev === 'crit' ? 'flow-fast' : 'flow-anim'}"/>
      ${phys.districts.map((dist, i) => {
        const x = 56 + i * 102.6;
        // Flood wave attenuates slightly downstream
        const r = Math.max(6, 12 - i * 1.4);
        return `
          <circle cx="${x.toFixed(1)}" cy="158" r="${(r + (phys.floodSev === 'crit' ? 6 : 2)).toFixed(1)}" fill="${statusCol}" opacity="0.2"/>
          <circle cx="${x.toFixed(1)}" cy="158" r="${r.toFixed(1)}" fill="var(--bg-panel)" stroke="${statusCol}" stroke-width="2"/>
          <text x="${x.toFixed(1)}" y="185" text-anchor="middle" fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="600">${dist}</text>
        `;
      }).join('')}
      <text x="14" y="138" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.8" letter-spacing="1">DISTRICT RIPPLE</text>
    </svg>
  `;
}

/**
 * BBMB Internal Office Working Apparatus & Decision Pipeline (Pure SVG)
 * Visualizes: GoI -> Board -> Technical Committee -> Water Reg Cell -> Chief Engineers -> Control Room -> States/Districts
 */
export function renderOrgApparatusSvg() {
  const W = 1160;
  const H = 352;

  function box(x, y, w, h, title, sub, accent, badge = '') {
    return `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="var(--bg-panel)" stroke="${accent}" stroke-width="1.3"/>
        <rect x="${x}" y="${y}" width="5" height="${h}" rx="2.5" fill="${accent}"/>
        <text x="${x + 15}" y="${y + 21}" fill="var(--ink)" font-family="Space Grotesk, sans-serif" font-size="10.8" font-weight="700">${title}</text>
        <text x="${x + 15}" y="${y + 37}" fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="8.6">${sub}</text>
        ${badge ? `<rect x="${x + w - 52}" y="${y + 10}" width="43" height="16" rx="8" fill="rgba(255,255,255,0.06)" stroke="${accent}" stroke-width="0.9"/><text x="${x + w - 30.5}" y="${y + 21}" text-anchor="middle" fill="${accent}" font-family="IBM Plex Mono, monospace" font-size="7.4" font-weight="700">${badge}</text>` : ''}
      </g>
    `;
  }

  return `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="BBMB internal governance and water regulation pipeline">
      <!-- Column tier labels -->
      <text x="112" y="24" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.5" letter-spacing="1.4">01 · MANDATE</text>
      <text x="346" y="24" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.5" letter-spacing="1.4">02 · INDENT</text>
      <text x="580" y="24" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.5" letter-spacing="1.4">03 · 3 WINGS</text>
      <text x="822" y="24" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.5" letter-spacing="1.4">04 · EXECUTE</text>
      <text x="1052" y="24" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.5" letter-spacing="1.4">05 · IMPACT</text>

      <!-- Connecting Animated Pipelines -->
      <!-- Policy flows -->
      <path d="M 206 108 L 248 108" stroke="#0EA5E9" stroke-width="2.2" stroke-dasharray="6 5" class="flow-anim"/>
      <path d="M 206 218 L 248 218" stroke="#2DD4BF" stroke-width="2" stroke-dasharray="5 5" class="flow-anim"/>
      <path d="M 346 140 L 346 184" stroke="#22D3EE" stroke-width="2" stroke-dasharray="5 4" class="flow-anim"/>

      <!-- TC -> 3 Chief Engineers -->
      <path d="M 444 218 C 466 218, 466 78, 488 78" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="6 5" class="flow-anim"/>
      <path d="M 444 218 C 466 218, 466 152, 488 152" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="6 5" class="flow-anim"/>
      <path d="M 444 218 C 466 218, 466 226, 488 226" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="6 5" class="flow-anim"/>

      <!-- 3 Wings -> Control Room -->
      <path d="M 672 78 C 700 78, 700 128, 728 128" fill="none" stroke="#22D3EE" stroke-width="2" stroke-dasharray="6 5" class="flow-anim"/>
      <path d="M 672 152 C 700 152, 700 144, 728 144" fill="none" stroke="#22D3EE" stroke-width="2" stroke-dasharray="6 5" class="flow-anim"/>
      <path d="M 672 226 C 700 226, 700 160, 728 160" fill="none" stroke="#22D3EE" stroke-width="2" stroke-dasharray="6 5" class="flow-anim"/>

      <!-- NDSA feedback -> Control Room / Safety -->
      <path d="M 672 287 C 700 287, 700 232, 728 232" fill="none" stroke="#F43F5E" stroke-width="1.8" stroke-dasharray="4 4" class="flow-slow"/>

      <!-- Control Room -> States & District Alerts -->
      <path d="M 916 128 L 964 98" stroke="#10B981" stroke-width="2.2" stroke-dasharray="6 5" class="flow-anim"/>
      <path d="M 916 156 L 964 182" stroke="#F59E0B" stroke-width="2.2" stroke-dasharray="6 5" class="flow-anim"/>
      <path d="M 916 232 L 964 252" stroke="#F43F5E" stroke-width="2" stroke-dasharray="5 5" class="flow-slow"/>

      <!-- Telemetry return loop cleanly below all nodes -->
      <path d="M 822 260 L 822 326 L 346 326 L 346 254" fill="none" stroke="#2DD4BF" stroke-width="1.5" stroke-dasharray="4 6" class="flow-slow" opacity="0.72"/>
      <text x="584" y="343" text-anchor="middle" fill="#2DD4BF" font-family="IBM Plex Mono, monospace" font-size="8.4" letter-spacing="1.1">HOURLY GAUGE · SEEPAGE · DEFLECTION FEEDBACK LOOP</text>

      <!-- Tier 1: Mandate -->
      ${box(18,  76, 188, 62, 'POWER MINISTRY', 'GoI · Act 1966 / 1976', '#0EA5E9', 'GOV')}
      ${box(18, 188, 188, 60, '6 STATES / UTs', 'PB · HR · RJ · HP · DL · CH', '#2DD4BF', 'SHARE')}

      <!-- Tier 2: Board & Water Regulation Cell -->
      ${box(248,  76, 196, 64, 'BBMB BOARD HQ', 'Chandigarh · Chair + 2 Mbr', '#22D3EE', 'EXEC')}
      ${box(248, 184, 196, 68, 'TECH COMMITTEE', '10-Day Indent · Nangal Cell', '#F59E0B', 'INDNT')}

      <!-- Tier 3: 3 Chief Engineer Wings + Dam Safety -->
      ${box(488,  48, 184, 58, 'CE BHAKRA DAM', 'Nangal · Gobind Sagar', '#0EA5E9', '1.4GW')}
      ${box(488, 122, 184, 58, 'CE BEAS (PONG)', 'Talwara · MP Sagar', '#22D3EE', '396MW')}
      ${box(488, 196, 184, 58, 'CE BSL PROJECT', 'Sundernagar · Pandoh/DHR', '#2DD4BF', '990MW')}
      ${box(488, 264, 184, 48, 'NDSA / SAFETY', 'Tilt · Seepage · Stress', '#F43F5E', '')}

      <!-- Tier 4: Gate Control Room & Dispatch -->
      ${box(728,  98, 188, 86, 'SDE WATER REG', 'Radial Gates + Turbines', '#F59E0B', '24×7')}
      ${box(728, 200, 188, 60, 'RLDC / NRLDC', 'Northern Grid Dispatch', '#818CF8', 'GRID')}

      <!-- Tier 5: Public Impact -->
      ${box(964,  62, 176, 64, 'CANALS & SUPPLY', 'Bhakra · Sirhind · Indira', '#10B981', '10M AC')}
      ${box(964, 146, 176, 64, 'FLOOD ALERTS', 'DC · Kangra · Ropar · Ldh', '#F59E0B', 'SIREN')}
      ${box(964, 226, 176, 52, 'INDUS BASIN', 'Harike · Sutlej Outfall', '#38BDF8', 'DOWN')}
    </svg>
  `;
}
