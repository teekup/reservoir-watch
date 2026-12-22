/**
 * Pure SVG Data Charts for BBMB HydroAtlas
 *   - 2026 Hydrograph vs 2025 vs 10Y Avg envelope
 *   - Inflow <-> Outflow monthly balance bars
 *   - Partner State Sankey Allocation Flow Ribbon
 *   - Powerhouse Installed vs Active Generation Bars (2,937 MW)
 */
import { BBMB_DAMS, MONTHS, PARTNER_STATES, TOTAL_INSTALLED_MW, getDamSnapshot } from './data.js';
import { fmtFlowNum, flowUnit, fmtMw } from './units.js';

function smoothPath(pts) {
  if (pts.length < 2) return '';
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

export function renderHydrographSvg(dam, monthIdx) {
  const W = 980;
  const H = 290;
  const L = 52;
  const R = 28;
  const T = 26;
  const B = 38;
  const pw = W - L - R;
  const ph = H - T - B;

  const xOf = (i) => L + (i / 11) * pw;
  const yOf = (pct) => T + ph - (Math.max(0, Math.min(100, pct)) / 100) * ph;

  const pts26 = dam.monthly2026.map((r, i) => [xOf(i), yOf(r.fillPct)]);
  const pts25 = dam.monthly2025.map((v, i) => [xOf(i), yOf(v)]);
  const ptsAvg = dam.monthlyAvg.map((v, i) => [xOf(i), yOf(v)]);
  const upper = dam.monthlyAvg.map((v, i) => [xOf(i), yOf(Math.min(100, v + 8))]);
  const lower = [...dam.monthlyAvg].reverse().map((v, ri) => [xOf(11 - ri), yOf(Math.max(0, v - 8))]);

  const d26 = smoothPath(pts26);
  const d25 = smoothPath(pts25);
  const dAvg = smoothPath(ptsAvg);
  const area26 = `${d26} L ${xOf(11).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(0).toFixed(1)} ${yOf(0).toFixed(1)} Z`;
  const envBand = [...upper, ...lower].map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ' Z';

  const selX = xOf(monthIdx);
  const selY = yOf(dam.monthly2026[monthIdx].fillPct);

  return `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${dam.name} 2026 storage cycle">
      <!-- Monsoon window highlight (JUL-SEP) -->
      <rect x="${xOf(6).toFixed(1)}" y="${T}" width="${(xOf(8) - xOf(6)).toFixed(1)}" height="${ph}" fill="rgba(34,211,238,0.06)"/>
      <text x="${((xOf(6) + xOf(8)) / 2).toFixed(1)}" y="${T + 12}" text-anchor="middle" fill="var(--accent)" font-family="IBM Plex Mono, monospace" font-size="8.5" letter-spacing="1.2" opacity="0.75">MONSOON FILL</text>

      <!-- Grid Y -->
      ${[0, 25, 50, 75, 100].map((p) => {
        const y = yOf(p);
        return `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" stroke="${p === 100 ? 'rgba(16,185,129,0.45)' : 'var(--border)'}" stroke-dasharray="${p === 100 ? '5 3' : '2 4'}"/>
                <text x="${L - 10}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="${p === 100 ? '#10B981' : 'var(--ink-dim)'}" font-family="IBM Plex Mono, monospace" font-size="9.5">${p}%</text>`;
      }).join('')}

      <!-- 10Y Avg Envelope -->
      <path d="${envBand}" fill="rgba(148,163,184,0.10)"/>
      <path d="${dAvg}" fill="none" stroke="var(--ink-dim)" stroke-width="1.4" stroke-dasharray="3 4"/>

      <!-- 2025 comparison -->
      <path d="${d25}" fill="none" stroke="#10B981" stroke-width="1.9" stroke-dasharray="6 4" opacity="0.85"/>

      <!-- 2026 area & curve -->
      <path d="${area26}" fill="url(#gradAreaCyan)"/>
      <path d="${d26}" fill="none" stroke="#22D3EE" stroke-width="2.8" stroke-linecap="round"/>

      <!-- Active month scrub line -->
      <line x1="${selX.toFixed(1)}" y1="${T}" x2="${selX.toFixed(1)}" y2="${T + ph}" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8"/>

      <!-- Interactive month nodes -->
      ${pts26.map(([x, y], i) => `
        <g class="cascade-node" data-month-jump="${i}" data-tip-type="month" data-dam-id="${dam.id}" data-month-idx="${i}">
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === monthIdx ? 6.5 : 4}" fill="${i === monthIdx ? '#22D3EE' : 'var(--bg-panel)'}" stroke="#22D3EE" stroke-width="2"/>
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16" fill="transparent"/>
          <text x="${x.toFixed(1)}" y="${H - 14}" text-anchor="middle" fill="${i === monthIdx ? 'var(--accent)' : 'var(--ink-dim)'}" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="${i === monthIdx ? 700 : 400}">${MONTHS[i]}</text>
        </g>
      `).join('')}

      <!-- Active readout badge -->
      <g transform="translate(${Math.min(W - 110, Math.max(L + 50, selX)).toFixed(1)}, ${Math.max(T + 18, selY - 18).toFixed(1)})">
        <rect x="-42" y="-13" width="84" height="20" rx="6" fill="var(--bg-elev)" stroke="var(--accent)" stroke-width="1.1"/>
        <text x="0" y="0.5" text-anchor="middle" fill="var(--ink)" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600">${MONTHS[monthIdx]} · ${dam.monthly2026[monthIdx].fillPct.toFixed(1)}%</text>
      </g>

      <!-- Mini legend -->
      <g transform="translate(${W - 295}, 13)" font-family="IBM Plex Mono, monospace" font-size="9.5">
        <line x1="0" y1="0" x2="16" y2="0" stroke="#22D3EE" stroke-width="2.5"/>
        <text x="21" y="3" fill="var(--ink)">2026</text>
        <line x1="68" y1="0" x2="84" y2="0" stroke="#10B981" stroke-width="2" stroke-dasharray="4 3"/>
        <text x="89" y="3" fill="var(--ink-muted)">2025</text>
        <line x1="138" y1="0" x2="154" y2="0" stroke="var(--ink-dim)" stroke-width="1.5" stroke-dasharray="3 3"/>
        <text x="159" y="3" fill="var(--ink-dim)">10Y AVG</text>
        <rect x="218" y="-5" width="12" height="10" fill="rgba(148,163,184,0.2)"/>
        <text x="235" y="3" fill="var(--ink-dim)">BAND</text>
      </g>
    </svg>
  `;
}

export function renderInflowOutflowSvg(dam, monthIdx, unitMode) {
  const W = 980;
  const H = 195;
  const L = 58;
  const R = 24;
  const T = 20;
  const B = 32;
  const pw = W - L - R;
  const ph = H - T - B;

  const maxF = Math.max(...dam.monthly2026.map((r) => Math.max(r.inflowCfs, r.outflowCfs)), 1000) * 1.12;
  const slotW = pw / 12;
  const barW = Math.min(18, slotW * 0.3);

  return `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${dam.name} inflow and outflow">
      ${[0, 0.5, 1].map((t) => {
        const y = T + ph - t * ph;
        return `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-dasharray="2 4"/>
                <text x="${L - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9">${fmtFlowNum(maxF * t, unitMode)}</text>`;
      }).join('')}

      ${dam.monthly2026.map((r, i) => {
        const cx = L + slotW * i + slotW / 2;
        const hIn = (r.inflowCfs / maxF) * ph;
        const hOut = (r.outflowCfs / maxF) * ph;
        const isSel = i === monthIdx;
        return `
          <g class="cascade-node" data-month-jump="${i}" opacity="${isSel ? 1 : 0.72}">
            ${isSel ? `<rect x="${(cx - barW - 5).toFixed(1)}" y="${T}" width="${(barW * 2 + 10).toFixed(1)}" height="${ph}" rx="4" fill="rgba(34,211,238,0.08)"/>` : ''}
            <rect x="${(cx - barW - 1.5).toFixed(1)}" y="${(T + ph - hIn).toFixed(1)}" width="${barW}" height="${Math.max(2, hIn).toFixed(1)}" rx="3" fill="#22D3EE"/>
            <rect x="${(cx + 1.5).toFixed(1)}" y="${(T + ph - hOut).toFixed(1)}" width="${barW}" height="${Math.max(2, hOut).toFixed(1)}" rx="3" fill="#F59E0B"/>
            <text x="${cx.toFixed(1)}" y="${H - 11}" text-anchor="middle" fill="${isSel ? 'var(--accent)' : 'var(--ink-dim)'}" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="${isSel ? 700 : 400}">${r.m}</text>
          </g>
        `;
      }).join('')}

      <g transform="translate(${W - 180}, 10)" font-family="IBM Plex Mono, monospace" font-size="9.5">
        <rect x="0" y="-6" width="10" height="8" rx="2" fill="#22D3EE"/>
        <text x="15" y="1" fill="var(--ink)">IN (${flowUnit(unitMode)})</text>
        <rect x="85" y="-6" width="10" height="8" rx="2" fill="#F59E0B"/>
        <text x="100" y="1" fill="var(--ink)">OUT</text>
      </g>
    </svg>
  `;
}

/**
 * Pure SVG Sankey Allocation Ribbon: Sutlej/Beas/BSL -> 6 Partner States
 */
export function renderSankeySvg(mode = 'water') {
  const W = 980;
  const H = 330;
  const srcX = 110;
  const dstX = 790;
  const totalH = 236;
  const topY = 46;
  const gap = 8;

  const sources = mode === 'water'
    ? [
        { label: 'SUTLEJ · BKR', pct: 50.4, color: '#0EA5E9' },
        { label: 'BEAS · PNG',   pct: 49.6, color: '#22D3EE' },
      ]
    : [
        { label: 'BHAKRA L+R', pct: 47.6, color: '#0EA5E9' },
        { label: 'DEHAR BSL',  pct: 33.7, color: '#2DD4BF' },
        { label: 'PONG PH',    pct: 13.5, color: '#22D3EE' },
        { label: 'GNG + KTL',  pct: 5.2,  color: '#60A5FA' },
      ];

  const srcUsable = totalH - gap * (sources.length - 1);
  let sy = topY;
  const srcBlocks = sources.map((s) => {
    const h = (s.pct / 100) * srcUsable;
    const out = { ...s, y: sy, h, cursor: sy };
    sy += h + gap;
    return out;
  });

  const dstGap = 7;
  const dstUsable = totalH - dstGap * (PARTNER_STATES.length - 1);
  let dy = topY;
  const dstBlocks = PARTNER_STATES.map((st) => {
    const pct = mode === 'water' ? st.waterPct : st.powerPct;
    const h = Math.max(12, (pct / 100) * dstUsable);
    const out = { ...st, pct, y: dy, h, cursor: dy };
    dy += h + dstGap;
    return out;
  });

  // Generate smooth proportional Sankey ribbons
  const ribbons = [];
  srcBlocks.forEach((sb) => {
    dstBlocks.forEach((db) => {
      const shareH = (sb.h * db.pct) / 100;
      const dstShareH = (db.h * sb.pct) / 100;
      const y1 = sb.cursor;
      const y2 = y1 + shareH;
      const y3 = db.cursor + dstShareH;
      const y4 = db.cursor;
      const mx1 = srcX + 185;
      const mx2 = dstX - 185;
      ribbons.push(`
        <path d="M ${srcX + 20} ${y1.toFixed(1)} C ${mx1} ${y1.toFixed(1)}, ${mx2} ${y4.toFixed(1)}, ${dstX - 20} ${y4.toFixed(1)}
                 L ${dstX - 20} ${y3.toFixed(1)} C ${mx2} ${y3.toFixed(1)}, ${mx1} ${y2.toFixed(1)}, ${srcX + 20} ${y2.toFixed(1)} Z"
              fill="${db.color}" opacity="0.28"/>
      `);
      sb.cursor += shareH;
      db.cursor += dstShareH;
    });
  });

  return `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="BBMB partner state allocation flow">
      <text x="${srcX + 10}" y="26" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9.5" letter-spacing="1.4">${mode === 'water' ? 'RESERVOIRS' : 'POWER HOUSES'}</text>
      <text x="${W / 2}" y="26" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9.5" letter-spacing="1.4">BBMB ALLOCATION · 6 PARTNER STATES</text>
      <text x="${dstX - 10}" y="26" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9.5" letter-spacing="1.4">SHARE %</text>

      ${ribbons.join('')}

      <!-- Source bars -->
      ${srcBlocks.map((s) => `
        <rect x="${srcX}" y="${s.y.toFixed(1)}" width="20" height="${s.h.toFixed(1)}" rx="4" fill="${s.color}"/>
        <text x="${srcX - 10}" y="${(s.y + s.h / 2 - 2).toFixed(1)}" text-anchor="end" fill="var(--ink)" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600">${s.label}</text>
        <text x="${srcX - 10}" y="${(s.y + s.h / 2 + 11).toFixed(1)}" text-anchor="end" fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="9">${s.pct.toFixed(1)}%</text>
      `).join('')}

      <!-- Destination state bars -->
      ${dstBlocks.map((d) => `
        <rect x="${dstX - 20}" y="${d.y.toFixed(1)}" width="20" height="${d.h.toFixed(1)}" rx="4" fill="${d.color}"/>
        <text x="${dstX + 12}" y="${(d.y + d.h / 2 + 4).toFixed(1)}" fill="var(--ink)" font-family="Space Grotesk, sans-serif" font-size="12.5" font-weight="600">${d.name.toUpperCase()} <tspan font-family="IBM Plex Mono, monospace" font-size="11" fill="${d.color}" dx="6">${d.pct.toFixed(1)}%</tspan></text>
      `).join('')}
    </svg>
  `;
}

export function renderPowerhouseSvg(monthIdx) {
  const bkr = getDamSnapshot(BBMB_DAMS[0], monthIdx);
  const png = getDamSnapshot(BBMB_DAMS[1], monthIdx);
  const bsl = getDamSnapshot(BBMB_DAMS[3], monthIdx);
  const ngl = getDamSnapshot(BBMB_DAMS[4], monthIdx);

  const plants = [
    { name: 'DEHAR (BSL)',  cap: 990,   act: bsl.mwActive,          units: '6×165', col: '#2DD4BF' },
    { name: 'BHAKRA RIGHT', cap: 785,   act: bkr.mwActive * 0.562,  units: '5×157', col: '#0EA5E9' },
    { name: 'BHAKRA LEFT',  cap: 612,   act: bkr.mwActive * 0.438,  units: '3×108+2×126', col: '#38BDF8' },
    { name: 'PONG PH',      cap: 396,   act: png.mwActive,          units: '6×66',  col: '#22D3EE' },
    { name: 'KOTLA PH',     cap: 77.34, act: ngl.mwActive * 0.503,  units: '3×25.8', col: '#60A5FA' },
    { name: 'GANGUWAL PH',  cap: 76.39, act: ngl.mwActive * 0.497,  units: '3×25.5', col: '#818CF8' },
  ];

  const W = 980;
  const H = 228;
  const rowH = 32;
  const barX = 185;
  const maxBarW = 640;
  const maxCap = 990;

  const totalAct = plants.reduce((s, p) => s + p.act, 0);

  return `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="BBMB 6 power houses generation">
      ${plants.map((p, i) => {
        const y = 18 + i * rowH;
        const wCap = (p.cap / maxCap) * maxBarW;
        const wAct = (p.act / maxCap) * maxBarW;
        return `
          <text x="${barX - 14}" y="${y + 15}" text-anchor="end" fill="var(--ink)" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600">${p.name}</text>
          <rect x="${barX}" y="${y + 3}" width="${wCap.toFixed(1)}" height="16" rx="4" fill="var(--bg-page)" stroke="var(--border-strong)" stroke-width="0.9"/>
          <rect x="${barX}" y="${y + 3}" width="${wAct.toFixed(1)}" height="16" rx="4" fill="${p.col}" opacity="0.88"/>
          <text x="${(barX + wCap + 12).toFixed(1)}" y="${y + 15}" fill="var(--ink)" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600">${Math.round(p.act)} <tspan fill="var(--ink-dim)" font-weight="400">/ ${Math.round(p.cap)} MW</tspan></text>
          <text x="${W - 14}" y="${y + 15}" text-anchor="end" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9.5">${p.units}</text>
        `;
      }).join('')}
      <line x1="16" y1="${H - 22}" x2="${W - 16}" y2="${H - 22}" stroke="var(--border)"/>
      <text x="16" y="${H - 6}" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9.5">ACTIVE ${fmtMw(totalAct)} · INSTALLED ${fmtMw(TOTAL_INSTALLED_MW)} (${((totalAct / TOTAL_INSTALLED_MW) * 100).toFixed(1)}% LOAD)</text>
    </svg>
  `;
}
