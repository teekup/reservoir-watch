/**
 * Hero Interactive SVG: BBMB Sutlej · Beas · BSL Hydraulic Cascade Schematic
 * Shows live animated river flows, underground Pandoh-Baggi & Sundernagar-Sutlej tunnels,
 * all 5 BBMB dams/ponds with live water-level tanks, and all 6 power houses.
 */
import { BBMB_DAMS, getDamSnapshot } from './data.js';
import { fmtElev, fmtFlowNum, flowUnit } from './units.js';

function flowSpeedClass(cfs) {
  if (cfs >= 32000) return 'flow-fast';
  if (cfs >= 14000) return 'flow-anim';
  return 'flow-slow';
}

function fillGrad(key) {
  if (key === 'high') return 'url(#gradWaterHigh)';
  if (key === 'watch') return 'url(#gradWaterWatch)';
  if (key === 'low') return 'url(#gradWaterLow)';
  return 'url(#gradWaterDeep)';
}

function damNodeSvg(dam, snap, x, y, w, h, unitMode, selectedId) {
  const isSel = selectedId === dam.id;
  const fillH = Math.max(4, (snap.fillPct / 100) * (h - 32));
  const fillY = y + h - 10 - fillH;
  const stCol = snap.status.color;
  return `
    <g class="cascade-node" data-dam-id="${dam.id}" data-tip-type="dam">
      ${isSel ? `<rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="15" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.85"/>` : ''}
      <rect class="node-frame" x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="var(--bg-panel)" stroke="${isSel ? 'var(--accent)' : 'var(--border-strong)'}" stroke-width="${isSel ? 1.8 : 1.1}"/>
      <!-- Tank interior -->
      <clipPath id="clip-node-${dam.id}">
        <rect x="${x + 7}" y="${y + 24}" width="${w - 14}" height="${h - 32}" rx="6"/>
      </clipPath>
      <rect x="${x + 7}" y="${y + 24}" width="${w - 14}" height="${h - 32}" rx="6" fill="var(--bg-page)" stroke="var(--border)" stroke-width="0.9"/>
      <g clip-path="url(#clip-node-${dam.id})">
        <rect x="${x + 7}" y="${fillY.toFixed(1)}" width="${w - 14}" height="${(fillH + 4).toFixed(1)}" fill="${fillGrad(snap.status.key)}"/>
        <path class="wave-anim" d="M${x - 6} ${fillY.toFixed(1)} Q${x + w * 0.25} ${(fillY - 3).toFixed(1)}, ${x + w * 0.5} ${fillY.toFixed(1)} T${x + w + 6} ${fillY.toFixed(1)}" fill="none" stroke="${stCol}" stroke-width="1.8" opacity="0.95"/>
      </g>
      <!-- Header code + status dot -->
      <circle cx="${x + 14}" cy="${y + 13}" r="3.2" fill="${stCol}"/>
      <text x="${x + 22}" y="${y + 16.5}" fill="var(--ink)" font-family="Space Grotesk, sans-serif" font-size="11.5" font-weight="700">${dam.name.toUpperCase()}</text>
      <text x="${x + w - 10}" y="${y + 16}" text-anchor="end" fill="${stCol}" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600">${Math.round(snap.fillPct)}%</text>
      <!-- Inside tank readouts -->
      <text x="${x + w / 2}" y="${y + h - 25}" text-anchor="middle" fill="#FFFFFF" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="600" style="text-shadow:0 1px 4px rgba(0,0,0,0.85)">${fmtElev(snap.elevFt, unitMode, 0)}</text>
      <text x="${x + w / 2}" y="${y + h - 13}" text-anchor="middle" fill="rgba(255,255,255,0.82)" font-family="IBM Plex Mono, monospace" font-size="8.5" style="text-shadow:0 1px 3px rgba(0,0,0,0.9)">${dam.code} · ${dam.typeLabel}</text>
      ${dam.installedMw > 0 && dam.id !== 'sundernagar' && dam.id !== 'nangal' ? `
        <g transform="translate(${x + w - 16}, ${y + h - 8})">
          <rect x="-34" y="10" width="52" height="17" rx="8.5" fill="var(--bg-elev)" stroke="rgba(245,158,11,0.55)" stroke-width="1"/>
          <circle cx="-25" cy="18.5" r="2.6" fill="#F59E0B"/>
          <text x="-19" y="21.5" fill="#FCD34D" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="600">${Math.round(snap.mwActive)} MW</text>
        </g>
      ` : ''}
    </g>
  `;
}

function phBadge(x, y, code, mwActive, mwCap) {
  const pct = mwCap > 0 ? Math.min(100, (mwActive / mwCap) * 100) : 0;
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="-46" y="-17" width="92" height="34" rx="8" fill="var(--bg-elev)" stroke="rgba(245,158,11,0.5)" stroke-width="1.1"/>
      <rect x="-40" y="9" width="80" height="3" rx="1.5" fill="rgba(245,158,11,0.2)"/>
      <rect x="-40" y="9" width="${(0.8 * pct).toFixed(1)}" height="3" rx="1.5" fill="#F59E0B"/>
      <circle cx="-35" cy="-4" r="3" fill="#F59E0B"/>
      <text x="-28" y="-1" fill="var(--ink)" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">${code}</text>
      <text x="40" y="-1" text-anchor="end" fill="#F59E0B" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">${Math.round(mwActive)} MW</text>
    </g>
  `;
}

export function renderCascadeSvg(monthIdx, unitMode, selectedId) {
  const map = Object.fromEntries(BBMB_DAMS.map((d) => [d.id, { dam: d, s: getDamSnapshot(d, monthIdx) }]));
  const pnd = map.pandoh.s;
  const png = map.pong.s;
  const bsl = map.sundernagar.s;
  const bkr = map.bhakra.s;
  const ngl = map.nangal.s;
  const divert = pnd.divertCfs || 3250;
  const uF = flowUnit(unitMode);

  // Flow stroke widths respond dynamically to live discharge
  const wPnd = Math.max(3, Math.min(9, pnd.inflowCfs / 5500));
  const wDiv = Math.max(2.5, Math.min(6, divert / 1800));
  const wBkr = Math.max(4, Math.min(11, bkr.inflowCfs / 6000));
  const wNgl = Math.max(3.5, Math.min(9.5, ngl.outflowCfs / 5000));
  const wPng = Math.max(3, Math.min(9, png.outflowCfs / 4000));

  return `
    <svg class="cascade-svg" viewBox="0 0 1160 456" role="img" aria-label="BBMB Sutlej Beas BSL Hydraulic Cascade">
      <!-- Subtle elevation altitude bands -->
      <rect x="0" y="0" width="1160" height="456" fill="transparent"/>
      <line x1="940" y1="20" x2="940" y2="438" stroke="var(--border)" stroke-dasharray="3 6"/>
      <line x1="650" y1="20" x2="650" y2="438" stroke="var(--border)" stroke-dasharray="3 6"/>
      <line x1="340" y1="20" x2="340" y2="438" stroke="var(--border)" stroke-dasharray="3 6"/>
      <text x="1048" y="34" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="1.4">HIMALAYA · &gt;850 m</text>
      <text x="795" y="34" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="1.4">FOOTHILLS · 500–850 m</text>
      <text x="495" y="34" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="1.4">SHIVALIK · 350–500 m</text>
      <text x="170" y="34" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="1.4">PUNJAB PLAINS · &lt;350 m</text>

      <!-- ======== WATERWAYS ======== -->
      <!-- BEAS headwater -> Pandoh -->
      <path d="M 1140 110 L 990 110" fill="none" stroke="rgba(14,165,233,0.28)" stroke-width="${wPnd + 5}" stroke-linecap="round"/>
      <path class="${flowSpeedClass(pnd.inflowCfs)}" d="M 1140 110 L 990 110" fill="none" stroke="#38BDF8" stroke-width="${wPnd}" stroke-dasharray="10 8" stroke-linecap="round"/>
      <text x="1068" y="96" text-anchor="middle" fill="#38BDF8" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">BEAS · ${fmtFlowNum(pnd.inflowCfs, unitMode)} ${uF}</text>

      <!-- BEAS main river: Pandoh -> Pong -->
      <path d="M 855 100 L 420 100" fill="none" stroke="rgba(14,165,233,0.24)" stroke-width="${Math.max(4, wPng + 4)}" stroke-linecap="round"/>
      <path class="${flowSpeedClass(pnd.outflowCfs - divert)}" d="M 855 100 L 420 100" fill="none" stroke="#0EA5E9" stroke-width="${Math.max(2.8, wPng * 0.75)}" stroke-dasharray="10 8" stroke-linecap="round"/>
      <text x="640" y="88" text-anchor="middle" fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="9">BEAS → ${fmtFlowNum(Math.max(0, pnd.outflowCfs - divert), unitMode)} ${uF}</text>

      <!-- Pong -> Downstream Harike -->
      <path d="M 275 112 L 50 112" fill="none" stroke="rgba(14,165,233,0.24)" stroke-width="${wPng + 4}" stroke-linecap="round"/>
      <path class="${flowSpeedClass(png.outflowCfs)}" d="M 275 112 L 50 112" fill="none" stroke="#22D3EE" stroke-width="${wPng}" stroke-dasharray="10 8" stroke-linecap="round"/>
      <text x="160" y="99" text-anchor="middle" fill="#22D3EE" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">↓ HARIKE · ${fmtFlowNum(png.outflowCfs, unitMode)} ${uF}</text>

      <!-- BSL TUNNEL 1: Pandoh -> Sundernagar (13.1 km) -->
      <path d="M 920 154 C 920 198, 865 210, 825 210" fill="none" stroke="rgba(45,212,191,0.22)" stroke-width="${wDiv + 7}" stroke-linecap="round"/>
      <path class="${flowSpeedClass(divert * 2.5)}" d="M 920 154 C 920 198, 865 210, 825 210" fill="none" stroke="#2DD4BF" stroke-width="${wDiv}" stroke-dasharray="6 6" stroke-linecap="round"/>
      <text x="935" y="192" fill="#2DD4BF" font-family="IBM Plex Mono, monospace" font-size="9" font-weight="600">PBT · 13.1 km</text>
      <text x="935" y="204" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.5">${fmtFlowNum(divert, unitMode)} ${uF}</text>

      <!-- BSL TUNNEL 2: Sundernagar -> Dehar PH -> Sutlej (12.3 km) -->
      <path d="M 685 210 C 655 210, 645 268, 635 288" fill="none" stroke="rgba(45,212,191,0.22)" stroke-width="${wDiv + 7}" stroke-linecap="round"/>
      <path class="${flowSpeedClass(divert * 2.5)}" d="M 685 210 C 655 210, 645 268, 635 288" fill="none" stroke="#2DD4BF" stroke-width="${wDiv}" stroke-dasharray="6 6" stroke-linecap="round"/>
      <text x="646" y="232" text-anchor="end" fill="#2DD4BF" font-family="IBM Plex Mono, monospace" font-size="8.5">SST · 12.3 km</text>

      <!-- Dehar PH outfall -> Sutlej confluence -->
      <path d="M 635 304 C 635 325, 620 330, 595 330" fill="none" stroke="#2DD4BF" stroke-width="3" stroke-dasharray="6 5" class="flow-anim"/>

      <!-- SUTLEJ headwater -> Bhakra -->
      <path d="M 1140 330 L 570 330" fill="none" stroke="rgba(14,165,233,0.26)" stroke-width="${wBkr + 5}" stroke-linecap="round"/>
      <path class="${flowSpeedClass(bkr.inflowCfs)}" d="M 1140 330 L 570 330" fill="none" stroke="#38BDF8" stroke-width="${wBkr}" stroke-dasharray="10 8" stroke-linecap="round"/>
      <text x="955" y="315" text-anchor="middle" fill="#38BDF8" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="600">SUTLEJ · ${fmtFlowNum(bkr.inflowCfs, unitMode)} ${uF}</text>

      <!-- Bhakra -> Nangal -->
      <path d="M 410 330 L 352 330" fill="none" stroke="rgba(14,165,233,0.26)" stroke-width="${wNgl + 5}" stroke-linecap="round"/>
      <path class="${flowSpeedClass(bkr.outflowCfs)}" d="M 410 330 L 352 330" fill="none" stroke="#22D3EE" stroke-width="${wNgl}" stroke-dasharray="8 6" stroke-linecap="round"/>
      <text x="381" y="314" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.2">10 km</text>

      <!-- Nangal -> Sutlej Plains -->
      <path d="M 225 320 L 50 320" fill="none" stroke="rgba(14,165,233,0.24)" stroke-width="${wNgl * 0.7 + 4}" stroke-linecap="round"/>
      <path class="${flowSpeedClass(ngl.outflowCfs)}" d="M 225 320 L 50 320" fill="none" stroke="#0EA5E9" stroke-width="${wNgl * 0.65}" stroke-dasharray="10 8" stroke-linecap="round"/>
      <text x="135" y="307" text-anchor="middle" fill="#38BDF8" font-family="IBM Plex Mono, monospace" font-size="9">ROPAR · ${fmtFlowNum(ngl.outflowCfs * 0.56, unitMode)} ${uF}</text>

      <!-- Nangal Hydel Channel (61 km) -> Ganguwal -> Kotla -> PB/HR/RJ/DL -->
      <path d="M 285 376 C 285 404, 240 406, 50 406" fill="none" stroke="rgba(96,165,250,0.22)" stroke-width="7" stroke-linecap="round"/>
      <path class="flow-anim" d="M 285 376 C 285 404, 240 406, 50 406" fill="none" stroke="#60A5FA" stroke-width="3.2" stroke-dasharray="8 6" stroke-linecap="round"/>
      <text x="186" y="440" text-anchor="middle" fill="#60A5FA" font-family="IBM Plex Mono, monospace" font-size="9" font-weight="600" letter-spacing="0.6">NHC · 61 km → PB · HR · RJ · DL</text>

      <!-- Downstream terminal labels -->
      <g transform="translate(36, 112)">
        <polygon points="8,-6 -4,0 8,6" fill="#22D3EE"/>
      </g>
      <g transform="translate(36, 320)">
        <polygon points="8,-6 -4,0 8,6" fill="#0EA5E9"/>
      </g>
      <g transform="translate(36, 406)">
        <polygon points="8,-6 -4,0 8,6" fill="#60A5FA"/>
      </g>

      <!-- Confluence pulse dot -->
      <circle cx="595" cy="330" r="6" fill="#2DD4BF" opacity="0.25"/>
      <circle cx="595" cy="330" r="3.2" fill="#2DD4BF"/>

      <!-- ======== POWERHOUSE BADGES ======== -->
      ${phBadge(635, 290, 'DEHAR', bsl.mwActive, 990)}
      ${phBadge(256, 406, 'GNG', ngl.mwActive * 0.497, 76.39)}
      ${phBadge(144, 406, 'KTL', ngl.mwActive * 0.503, 77.34)}

      <!-- ======== 5 BBMB DAM NODES ======== -->
      ${damNodeSvg(map.pandoh.dam,      pnd, 855, 62,  135, 92,  unitMode, selectedId)}
      ${damNodeSvg(map.pong.dam,        png, 275, 58,  146, 108, unitMode, selectedId)}
      ${damNodeSvg(map.sundernagar.dam, bsl, 685, 168, 140, 84,  unitMode, selectedId)}
      ${damNodeSvg(map.bhakra.dam,      bkr, 410, 268, 160, 118, unitMode, selectedId)}
      ${damNodeSvg(map.nangal.dam,      ngl, 225, 286, 128, 90,  unitMode, selectedId)}
    </svg>
  `;
}
