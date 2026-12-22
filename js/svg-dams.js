/**
 * True Architectural Cross-Section Cutaway SVGs for ALL 5 BBMB Dams
 * Each dam uses its real structural silhouette:
 *   Bhakra       -> towering concrete straight gravity wall + radial gates
 *   Pong         -> broad zoned earth-fill embankment + clay core + chute spillway
 *   Pandoh       -> rockfill diversion dam + Pandoh-Baggi tunnel portal
 *   Nangal       -> multi-bay concrete barrage + canal regulator
 *   Sundernagar  -> concrete-lined balancing basin + twin surge conduits
 */
import { fmtElev, fmtVol, fmtFlow, fmtMw } from './units.js';

function waterGrad(key) {
  if (key === 'high') return 'url(#gradWaterHigh)';
  if (key === 'watch') return 'url(#gradWaterWatch)';
  if (key === 'low') return 'url(#gradWaterLow)';
  return 'url(#gradWaterDeep)';
}

/**
 * Compute y-coordinate inside water chamber for an elevation
 */
function elevToY(elev, minE, maxE, topY, botY) {
  const t = (elev - minE) / Math.max(1, maxE - minE);
  return botY - Math.max(0, Math.min(1, t)) * (botY - topY);
}

/**
 * Compact silhouette card SVG (for strip below Cascade)
 */
export function renderMiniDamSvg(dam, snap) {
  const topY = 12;
  const botY = 66;
  const yWater = elevToY(snap.elevFt, dam.dslFt, dam.crestFt, topY + 2, botY - 8);
  const yFrl = elevToY(dam.frlFt, dam.dslFt, dam.crestFt, topY + 2, botY - 8);
  const stCol = snap.status.color;
  const wGrad = waterGrad(snap.status.key);

  let wall = '';
  let clipShape = `M 4 ${yWater.toFixed(1)} L 122 ${yWater.toFixed(1)} L 122 ${botY} L 4 ${botY} Z`;

  if (dam.type === 'gravity') {
    wall = `<polygon points="104,10 116,10 132,68 98,68" fill="url(#gradConcrete)" stroke="var(--border-strong)" stroke-width="0.9"/>
            <line x1="106" y1="15" x2="115" y2="15" stroke="#22D3EE" stroke-width="1.2" opacity="0.6"/>`;
    clipShape = `M 6 ${topY} L 106 ${topY} L 98 ${botY} L 6 ${botY} Z`;
  } else if (dam.type === 'earthfill') {
    wall = `<polygon points="74,68 106,16 122,16 154,68" fill="url(#gradEarth)" stroke="var(--border-strong)" stroke-width="0.9"/>
            <polygon points="109,18 119,18 128,68 100,68" fill="url(#patClay)" opacity="0.6"/>`;
    clipShape = `M 6 ${topY} L 108 ${topY} L 74 ${botY} L 6 ${botY} Z`;
  } else if (dam.type === 'rockfill') {
    wall = `<polygon points="88,68 108,16 120,16 144,68" fill="url(#gradEarth)" stroke="var(--border-strong)" stroke-width="0.9"/>
            <path d="M 116 40 Q 134 42 154 50" fill="none" stroke="#2DD4BF" stroke-width="3" stroke-dasharray="4 3" class="flow-anim"/>`;
    clipShape = `M 6 ${topY} L 108 ${topY} L 88 ${botY} L 6 ${botY} Z`;
  } else if (dam.type === 'barrage') {
    wall = `<rect x="86" y="18" width="54" height="50" rx="2" fill="url(#gradConcrete)" stroke="var(--border-strong)" stroke-width="0.9"/>
            ${[0,1,2,3].map(i => `<rect x="${92 + i * 11}" y="28" width="7" height="22" fill="#0EA5E9" opacity="0.45"/>`).join('')}`;
    clipShape = `M 6 ${topY} L 86 ${topY} L 86 ${botY} L 6 ${botY} Z`;
  } else {
    wall = `<polygon points="6,66 20,16 140,16 154,66" fill="none" stroke="var(--border-strong)" stroke-width="1.4"/>`;
    clipShape = `M 20 18 L 140 18 L 152 66 L 8 66 Z`;
  }

  return `
    <svg class="mini-dam-svg" viewBox="0 0 160 74" aria-hidden="true">
      <defs>
        <clipPath id="mini-clip-${dam.id}"><path d="${clipShape}"/></clipPath>
      </defs>
      <!-- Bedrock base -->
      <rect x="0" y="${botY}" width="160" height="8" fill="url(#patBedrock)"/>
      <line x1="0" y1="${botY}" x2="160" y2="${botY}" stroke="var(--border-strong)" stroke-width="0.8"/>
      <!-- Water fill -->
      <g clip-path="url(#mini-clip-${dam.id})">
        <rect x="0" y="${yWater.toFixed(1)}" width="160" height="${(botY - yWater + 6).toFixed(1)}" fill="${wGrad}"/>
        <path class="wave-anim" d="M-8 ${yWater.toFixed(1)} Q40 ${(yWater - 2.5).toFixed(1)} 80 ${yWater.toFixed(1)} T168 ${yWater.toFixed(1)}" fill="none" stroke="${stCol}" stroke-width="1.6"/>
      </g>
      <!-- FRL line -->
      <line x1="6" y1="${yFrl.toFixed(1)}" x2="108" y2="${yFrl.toFixed(1)}" stroke="#10B981" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.75"/>
      ${wall}
    </svg>
  `;
}

/**
 * Full Detailed Engineering Cutaway SVG (for DAMS view & Inspector Drawer)
 */
export function renderCutawaySvg(dam, snap, unitMode, svgIdPrefix = 'cut') {
  const W = 560;
  const H = 250;
  const topY = 34;
  const botY = 202;
  const minE = dam.dslFt - (dam.frlFt - dam.dslFt) * 0.12;
  const maxE = dam.crestFt + (dam.crestFt - dam.dslFt) * 0.05;

  const yCrest = elevToY(dam.crestFt, minE, maxE, topY, botY);
  const yMwl   = elevToY(dam.mwlFt, minE, maxE, topY, botY);
  const yFrl   = elevToY(dam.frlFt, minE, maxE, topY, botY);
  const yDsl   = elevToY(dam.dslFt, minE, maxE, topY, botY);
  const yWater = elevToY(snap.elevFt, minE, maxE, topY, botY);
  const stCol  = snap.status.color;
  const wGrad  = waterGrad(snap.status.key);

  const rulerX = 68;
  let damBody = '';
  let waterClip = '';
  let spillwayFlow = '';
  const hasSpill = snap.elevFt >= dam.frlFt - 2;

  if (dam.type === 'gravity') {
    waterClip = `M ${rulerX} ${yCrest} L 348 ${yCrest} L 320 ${botY} L ${rulerX} ${botY} Z`;
    damBody = `
      <!-- Bhakra concrete straight gravity profile -->
      <polygon points="348,${yCrest.toFixed(1)} 372,${yCrest.toFixed(1)} 448,${botY} 320,${botY}" fill="url(#gradConcrete)" stroke="var(--border-strong)" stroke-width="1.4"/>
      <polygon points="348,${yCrest.toFixed(1)} 358,${yCrest.toFixed(1)} 365,${botY} 320,${botY}" fill="rgba(255,255,255,0.06)"/>
      <!-- Internal inspection galleries -->
      <circle cx="358" cy="112" r="3.5" fill="var(--bg-page)" stroke="var(--border-strong)" stroke-width="0.9"/>
      <circle cx="364" cy="152" r="3.5" fill="var(--bg-page)" stroke="var(--border-strong)" stroke-width="0.9"/>
      <circle cx="370" cy="182" r="3.5" fill="var(--bg-page)" stroke="var(--border-strong)" stroke-width="0.9"/>
      <!-- Radial spillway crest & gate -->
      <rect x="342" y="${(yFrl - 2).toFixed(1)}" width="14" height="${Math.max(8, yDsl - yFrl) * 0.0 + 16}" rx="2" fill="#334155" stroke="var(--accent)" stroke-width="1"/>
      <!-- Penstock to Powerhouse -->
      <path d="M 332 142 L 456 184" fill="none" stroke="rgba(245,158,11,0.35)" stroke-width="8"/>
      <path d="M 332 142 L 456 184" fill="none" stroke="#F59E0B" stroke-width="3" stroke-dasharray="6 5" class="flow-anim"/>
      <!-- Powerhouse L/R block -->
      <rect x="444" y="168" width="54" height="34" rx="4" fill="var(--bg-elev)" stroke="#F59E0B" stroke-width="1.2"/>
      <text x="471" y="189" text-anchor="middle" fill="#FCD34D" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="600">${Math.round(snap.mwActive)} MW</text>
      <!-- Tailwater -->
      <rect x="498" y="192" width="56" height="10" fill="url(#gradWaterDeep)" opacity="0.8"/>
    `;
  } else if (dam.type === 'earthfill') {
    waterClip = `M ${rulerX} ${yCrest} L 310 ${yCrest} L 210 ${botY} L ${rulerX} ${botY} Z`;
    damBody = `
      <!-- Earth-fill embankment shell -->
      <polygon points="210,${botY} 310,${yCrest.toFixed(1)} 360,${yCrest.toFixed(1)} 478,${botY}" fill="url(#gradEarth)" stroke="var(--border-strong)" stroke-width="1.4"/>
      <!-- Impervious central clay core -->
      <polygon points="300,${botY} 325,${(yCrest + 4).toFixed(1)} 345,${(yCrest + 4).toFixed(1)} 372,${botY}" fill="url(#patClay)" stroke="rgba(245,158,11,0.35)" stroke-width="1"/>
      <!-- Rock riprap upstream slope -->
      <line x1="210" y1="${botY}" x2="310" y2="${yCrest.toFixed(1)}" stroke="#94A3B8" stroke-width="3" stroke-dasharray="4 4"/>
      <!-- Powerhouse penstock -->
      <path d="M 278 164 L 468 188" fill="none" stroke="rgba(245,158,11,0.3)" stroke-width="7"/>
      <path d="M 278 164 L 468 188" fill="none" stroke="#F59E0B" stroke-width="2.6" stroke-dasharray="6 5" class="flow-anim"/>
      <rect x="466" y="170" width="54" height="32" rx="4" fill="var(--bg-elev)" stroke="#F59E0B" stroke-width="1.2"/>
      <text x="493" y="190" text-anchor="middle" fill="#FCD34D" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="600">${Math.round(snap.mwActive)} MW</text>
    `;
  } else if (dam.type === 'rockfill') {
    waterClip = `M ${rulerX} ${yCrest} L 316 ${yCrest} L 260 ${botY} L ${rulerX} ${botY} Z`;
    damBody = `
      <polygon points="260,${botY} 316,${yCrest.toFixed(1)} 354,${yCrest.toFixed(1)} 422,${botY}" fill="url(#gradEarth)" stroke="var(--border-strong)" stroke-width="1.4"/>
      <!-- Concrete diversion spillway chute -->
      <path d="M 352 ${yFrl.toFixed(1)} Q 388 158 430 198" fill="none" stroke="url(#gradConcreteLight)" stroke-width="6"/>
      <!-- Pandoh-Baggi Tunnel Portal -->
      <path d="M 304 128 L 542 128" fill="none" stroke="rgba(45,212,191,0.22)" stroke-width="11"/>
      <path d="M 304 128 L 542 128" fill="none" stroke="#2DD4BF" stroke-width="4" stroke-dasharray="7 5" class="flow-anim"/>
      <rect x="434" y="103" width="102" height="18" rx="4" fill="var(--bg-elev)" stroke="#2DD4BF" stroke-width="0.9"/>
      <text x="485" y="115" text-anchor="middle" fill="#2DD4BF" font-family="IBM Plex Mono, monospace" font-size="8.2" font-weight="600">PBT → BSL 13.1 km</text>
      <rect x="422" y="192" width="128" height="10" fill="url(#gradWaterDeep)" opacity="0.7"/>
    `;
  } else if (dam.type === 'barrage') {
    waterClip = `M ${rulerX} ${yCrest} L 268 ${yCrest} L 268 ${botY} L ${rulerX} ${botY} Z`;
    damBody = `
      <!-- 26-bay concrete barrage deck & piers -->
      <rect x="268" y="${yCrest.toFixed(1)}" width="160" height="${(botY - yCrest).toFixed(1)}" rx="3" fill="url(#gradConcrete)" stroke="var(--border-strong)" stroke-width="1.4"/>
      <rect x="260" y="${(yCrest - 5).toFixed(1)}" width="176" height="9" rx="2" fill="url(#gradConcreteLight)"/>
      ${[0,1,2,3,4,5].map(i => `
        <rect x="${278 + i * 24}" y="${(yFrl + 4).toFixed(1)}" width="15" height="${Math.max(18, botY - yFrl - 28).toFixed(1)}" rx="1.5" fill="var(--bg-page)" stroke="var(--border-strong)" stroke-width="0.8"/>
        <rect x="${278 + i * 24}" y="${(yWater + 2).toFixed(1)}" width="15" height="${Math.max(6, botY - yWater - 26).toFixed(1)}" fill="#0EA5E9" opacity="0.65"/>
      `).join('')}
      <!-- Nangal Hydel Channel takeout -->
      <path d="M 428 164 L 548 164" fill="none" stroke="rgba(96,165,250,0.28)" stroke-width="11"/>
      <path d="M 428 164 L 548 164" fill="none" stroke="#60A5FA" stroke-width="3.6" stroke-dasharray="8 6" class="flow-anim"/>
      <rect x="440" y="139" width="104" height="18" rx="4" fill="var(--bg-elev)" stroke="#60A5FA" stroke-width="0.9"/>
      <text x="492" y="151" text-anchor="middle" fill="#60A5FA" font-family="IBM Plex Mono, monospace" font-size="8.2" font-weight="600">NHC · GNG + KTL</text>
      <text x="348" y="192" text-anchor="middle" fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="8.5">26 BAYS · ${Math.round(snap.mwActive)} MW</text>
    `;
  } else {
    // Sundernagar Balancing Reservoir (lined trapezoidal basin)
    waterClip = `M 110 ${yCrest} L 430 ${yCrest} L 398 ${botY} L 142 ${botY} Z`;
    damBody = `
      <polygon points="98,${yCrest.toFixed(1)} 110,${yCrest.toFixed(1)} 142,${botY} 398,${botY} 430,${yCrest.toFixed(1)} 442,${yCrest.toFixed(1)} 406,${botY + 8} 134,${botY + 8}" fill="url(#gradConcrete)" stroke="var(--border-strong)" stroke-width="1.2"/>
      <!-- Inlet from Sundernagar Hydel Channel -->
      <path d="M 52 94 L 116 94" fill="none" stroke="#2DD4BF" stroke-width="4" stroke-dasharray="6 4" class="flow-anim"/>
      <!-- Outlet to SST -> Dehar PH -->
      <path d="M 418 162 L 548 162" fill="none" stroke="rgba(245,158,11,0.28)" stroke-width="9"/>
      <path d="M 418 162 L 548 162" fill="none" stroke="#F59E0B" stroke-width="3.2" stroke-dasharray="6 5" class="flow-anim"/>
      <rect x="442" y="138" width="102" height="18" rx="4" fill="var(--bg-elev)" stroke="#F59E0B" stroke-width="0.9"/>
      <text x="493" y="150" text-anchor="middle" fill="#FCD34D" font-family="IBM Plex Mono, monospace" font-size="8.2" font-weight="600">SST → DHR ${Math.round(snap.mwActive)} MW</text>
    `;
  }

  if (hasSpill && (dam.type === 'gravity' || dam.type === 'earthfill' || dam.type === 'rockfill')) {
    spillwayFlow = `<path d="M 355 ${yWater.toFixed(1)} Q 395 ${(yWater + 44).toFixed(1)} 452 198" fill="none" stroke="#E0F2FE" stroke-width="4" stroke-dasharray="10 6" opacity="0.82" class="flow-fast"/>`;
  }

  return `
    <svg viewBox="0 0 ${W} ${H}" data-dam-svg="${dam.id}" role="img" aria-label="${dam.name} Dam cross-section">
      <defs>
        <clipPath id="${svgIdPrefix}-clip-${dam.id}">
          <path d="${waterClip}"/>
        </clipPath>
      </defs>

      <!-- Sky / measurement backdrop -->
      <rect x="0" y="0" width="${W}" height="${botY}" fill="transparent"/>

      <!-- Bedrock foundation -->
      <rect x="0" y="${botY}" width="${W}" height="${H - botY}" fill="url(#patBedrock)"/>
      <line x1="0" y1="${botY}" x2="${W}" y2="${botY}" stroke="var(--border-strong)" stroke-width="1.3"/>

      <!-- Siltation zone hatched at bottom of reservoir -->
      <g clip-path="url(#${svgIdPrefix}-clip-${dam.id})">
        <rect x="0" y="${yWater.toFixed(1)}" width="${W}" height="${(botY - yWater + 6).toFixed(1)}" fill="${wGrad}"/>
        <rect x="0" y="${yDsl.toFixed(1)}" width="${W}" height="${(botY - yDsl + 4).toFixed(1)}" fill="url(#patSilt)" opacity="0.85"/>
        <path class="wave-anim" d="M-12 ${yWater.toFixed(1)} Q140 ${(yWater - 4).toFixed(1)} 280 ${yWater.toFixed(1)} T572 ${yWater.toFixed(1)}" fill="none" stroke="${stCol}" stroke-width="2.2"/>
      </g>

      <!-- Threshold reference lines -->
      <line x1="${rulerX - 6}" y1="${yCrest.toFixed(1)}" x2="365" y2="${yCrest.toFixed(1)}" stroke="var(--ink-dim)" stroke-width="0.9" stroke-dasharray="2 4"/>
      <line x1="${rulerX - 6}" y1="${yMwl.toFixed(1)}" x2="355" y2="${yMwl.toFixed(1)}" stroke="#F43F5E" stroke-width="0.9" stroke-dasharray="3 4" opacity="0.7"/>
      <line x1="${rulerX - 6}" y1="${yFrl.toFixed(1)}" x2="355" y2="${yFrl.toFixed(1)}" stroke="#10B981" stroke-width="1.1" stroke-dasharray="5 3"/>
      <line x1="${rulerX - 6}" y1="${yDsl.toFixed(1)}" x2="345" y2="${yDsl.toFixed(1)}" stroke="#F59E0B" stroke-width="1" stroke-dasharray="4 4"/>

      <!-- Vertical Elevation Ruler -->
      <line x1="${rulerX - 2}" y1="${topY - 6}" x2="${rulerX - 2}" y2="${botY}" stroke="var(--border-strong)" stroke-width="1"/>
      <text x="${rulerX - 10}" y="${(yCrest + 3).toFixed(1)}" text-anchor="end" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8.5">CR ${fmtElev(dam.crestFt, unitMode, 0)}</text>
      <text x="${rulerX - 10}" y="${(yFrl + 3).toFixed(1)}" text-anchor="end" fill="#10B981" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="600">FRL ${fmtElev(dam.frlFt, unitMode, 0)}</text>
      <text x="${rulerX - 10}" y="${(yDsl + 3).toFixed(1)}" text-anchor="end" fill="#F59E0B" font-family="IBM Plex Mono, monospace" font-size="8.5">DSL ${fmtElev(dam.dslFt, unitMode, 0)}</text>

      <!-- Structural Dam Body -->
      ${damBody}
      ${spillwayFlow}

      <!-- Live level pointer callout -->
      <g transform="translate(185, ${Math.max(44, Math.min(botY - 30, yWater)).toFixed(1)})">
        <rect x="-56" y="-22" width="112" height="20" rx="6" fill="var(--bg-panel)" stroke="${stCol}" stroke-width="1.2"/>
        <text x="0" y="-8.5" text-anchor="middle" fill="${stCol}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600">${fmtElev(snap.elevFt, unitMode, 1)} · ${Math.round(snap.fillPct)}%</text>
        <polygon points="-4,-2 4,-2 0,3" fill="${stCol}"/>
      </g>

      <!-- Headroom badge (FRL -> Water) in open top-right sky -->
      ${snap.headroomFt > 0.4 ? `
        <g transform="translate(${W - 14}, 14)">
          <rect x="-82" y="0" width="82" height="19" rx="5" fill="var(--bg-panel)" stroke="var(--border-strong)" stroke-width="0.9"/>
          <text x="-41" y="12.5" text-anchor="middle" fill="var(--accent)" font-family="IBM Plex Mono, monospace" font-size="8.6" font-weight="600">Δ ${fmtElev(snap.headroomFt, unitMode, 0)} FRL</text>
        </g>
      ` : ''}

      <!-- Bottom caption bar (pure numbers) -->
      <text x="16" y="${H - 14}" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9">H ${dam.heightM}m · L ${dam.lengthM}m · SILT −${dam.siltLossPct}%</text>
      <text x="${W - 16}" y="${H - 14}" text-anchor="end" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="9">SPILL ${dam.spillwayGates} GATES · ${fmtFlow(dam.spillwayMaxCfs, unitMode)} MAX</text>
    </svg>
  `;
}

export function renderCutawayCard(dam, snap, unitMode, featured = false) {
  return `
    <article class="cutaway-card ${featured ? 'featured' : ''}" data-dam-id="${dam.id}">
      <div class="cutaway-card-head">
        <div class="cutaway-id">
          <span class="code-badge">${dam.code}</span>
          <div class="cutaway-title">
            <h3>${dam.name}</h3>
            <span>${dam.reservoir} · ${dam.river} · ${dam.year}</span>
          </div>
        </div>
        <span class="status-pill" style="color:${snap.status.color}">${snap.status.label} · ${Math.round(snap.fillPct)}%</span>
      </div>
      <div class="cutaway-svg-wrap">
        ${renderCutawaySvg(dam, snap, unitMode, 'grid')}
      </div>
      <div class="cutaway-stats">
        <div class="cstat"><span class="cstat-k">ELEVATION</span><span class="cstat-v">${fmtElev(snap.elevFt, unitMode, 1)}</span></div>
        <div class="cstat"><span class="cstat-k">STORAGE</span><span class="cstat-v">${fmtVol(snap.liveStoredMcm, unitMode)}</span></div>
        <div class="cstat"><span class="cstat-k">IN / OUT</span><span class="cstat-v">${fmtFlow(snap.inflowCfs, unitMode).replace(' cs','').replace(' m³/s','')} / ${fmtFlow(snap.outflowCfs, unitMode)}</span></div>
        <div class="cstat"><span class="cstat-k">POWER</span><span class="cstat-v" style="color:${dam.installedMw ? '#F59E0B' : 'var(--ink-dim)'}">${dam.installedMw ? `${Math.round(snap.mwActive)} / ${fmtMw(dam.installedMw)}` : 'DIVERT'}</span></div>
      </div>
    </article>
  `;
}
