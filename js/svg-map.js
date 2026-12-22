/**
 * Geographic Topographic Contour Map of the BBMB Basin (Himachal Pradesh & Punjab)
 * Real lat/lon bounding box projection: 31.10°–32.22° N, 75.65°–77.32° E
 */
import { BBMB_DAMS, POWERHOUSE_NODES, getDamSnapshot } from './data.js';
import { fmtElev } from './units.js';

const W = 760;
const H = 480;
const PAD = 34;
const MIN_LAT = 31.10;
const MAX_LAT = 32.22;
const MIN_LON = 75.65;
const MAX_LON = 77.32;

function proj(lat, lon) {
  const x = PAD + ((lon - MIN_LON) / (MAX_LON - MIN_LON)) * (W - PAD * 2);
  const y = H - PAD - ((lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * (H - PAD * 2);
  return [x, y];
}

function tracePath(coords) {
  return coords.map(([lat, lon], i) => {
    const [x, y] = proj(lat, lon);
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
}

export function renderBasinMapSvg(monthIdx, unitMode, selectedId) {
  // Subtle topographic ridge contours (Himalaya rising NE, Plains SW)
  const ridges = [
    [[32.25, 76.2], [32.02, 76.62], [31.78, 76.95], [31.52, 77.22], [31.25, 77.38]],
    [[32.28, 76.48], [32.08, 76.82], [31.86, 77.12], [31.64, 77.36]],
    [[32.16, 75.95], [31.90, 76.35], [31.62, 76.72], [31.32, 77.05], [31.08, 77.28]],
    [[32.05, 75.72], [31.78, 76.08], [31.48, 76.48], [31.18, 76.82]],
    [[31.88, 75.58], [31.62, 75.88], [31.34, 76.22], [31.06, 76.54]],
  ];

  // Simplified HP–Punjab state border trace across Shivalik crest
  const hpPbBorder = [
    [32.20, 75.82], [32.03, 75.86], [31.96, 75.95], [31.82, 76.04],
    [31.64, 76.19], [31.48, 76.31], [31.41, 76.38], [31.34, 76.46],
    [31.22, 76.64], [31.10, 76.76],
  ];

  // River courses (real approximate GPS polylines)
  const sutlejPath = [
    [31.38, 77.32], [31.41, 77.12], [31.41, 76.96], [31.42, 76.83],
    [31.38, 76.72], [31.35, 76.60], [31.41, 76.43], [31.37, 76.37],
    [31.24, 76.32], [31.14, 76.18], [31.08, 75.92],
  ];

  const beasPath = [
    [31.92, 77.26], [31.78, 77.16], [31.67, 77.07], [31.72, 76.91],
    [31.81, 76.72], [31.86, 76.50], [31.92, 76.25], [31.97, 75.95],
    [31.94, 75.78], [31.86, 75.65],
  ];

  const bslTunnelPath = [
    [31.6714, 77.0669], [31.595, 76.985], [31.5310, 76.8900], [31.4167, 76.8350],
  ];

  const nhcCanalPath = [
    [31.3705, 76.3726], [31.3050, 76.4800], [31.2600, 76.5100], [31.12, 76.52],
  ];

  // Graticule grid
  const lats = [31.2, 31.4, 31.6, 31.8, 32.0, 32.2];
  const lons = [75.8, 76.1, 76.4, 76.7, 77.0, 77.2];

  return `
    <svg viewBox="0 0 ${W} ${H}" class="map-svg" role="img" aria-label="BBMB Himachal Pradesh and Punjab topographic basin map">
      <rect x="0" y="0" width="${W}" height="${H}" fill="var(--map-land)" rx="10"/>

      <!-- Elevation tint bands (subtle Shivalik -> Himalaya) -->
      <path d="${tracePath(ridges[2])} L ${W} ${H} L ${W} 0 Z" fill="rgba(14,165,233,0.035)"/>
      <path d="${tracePath(ridges[0])} L ${W} ${H} L ${W} 0 Z" fill="rgba(45,212,191,0.045)"/>

      <!-- Graticule -->
      ${lats.map((lat) => {
        const [, y] = proj(lat, MIN_LON);
        return `<line x1="${PAD}" y1="${y.toFixed(1)}" x2="${W - PAD}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="0.6" stroke-dasharray="2 5"/>
                <text x="6" y="${(y + 3).toFixed(1)}" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8">${lat.toFixed(1)}°N</text>`;
      }).join('')}
      ${lons.map((lon) => {
        const [x] = proj(MIN_LAT, lon);
        return `<line x1="${x.toFixed(1)}" y1="${PAD}" x2="${x.toFixed(1)}" y2="${H - PAD}" stroke="var(--border)" stroke-width="0.6" stroke-dasharray="2 5"/>
                <text x="${x.toFixed(1)}" y="${H - 12}" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="8">${lon.toFixed(1)}°E</text>`;
      }).join('')}

      <!-- Topographic contour lines -->
      ${ridges.map((r, i) => `
        <path d="${tracePath(r)}" fill="none" stroke="var(--map-contour)" stroke-width="${1.2 + i * 0.15}"/>
      `).join('')}

      <!-- State border -->
      <path d="${tracePath(hpPbBorder)}" fill="none" stroke="var(--map-border)" stroke-width="1.3" stroke-dasharray="6 4"/>
      <text x="${(proj(31.88, 76.78)[0]).toFixed(1)}" y="${(proj(31.88, 76.78)[1]).toFixed(1)}" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="11" letter-spacing="4" opacity="0.55">HIMACHAL</text>
      <text x="${(proj(31.52, 75.88)[0]).toFixed(1)}" y="${(proj(31.52, 75.88)[1]).toFixed(1)}" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="11" letter-spacing="4" opacity="0.55">PUNJAB</text>

      <!-- Rivers -->
      <path d="${tracePath(beasPath)}" fill="none" stroke="rgba(14,165,233,0.22)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${tracePath(beasPath)}" fill="none" stroke="#38BDF8" stroke-width="2.4" stroke-dasharray="8 6" class="flow-anim" stroke-linecap="round" stroke-linejoin="round"/>

      <path d="${tracePath(sutlejPath)}" fill="none" stroke="rgba(14,165,233,0.22)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${tracePath(sutlejPath)}" fill="none" stroke="#0EA5E9" stroke-width="2.6" stroke-dasharray="8 6" class="flow-anim" stroke-linecap="round" stroke-linejoin="round"/>

      <!-- BSL Tunnel Link -->
      <path d="${tracePath(bslTunnelPath)}" fill="none" stroke="#2DD4BF" stroke-width="2.4" stroke-dasharray="4 4" class="flow-fast" stroke-linecap="round"/>

      <!-- Nangal Hydel Channel -->
      <path d="${tracePath(nhcCanalPath)}" fill="none" stroke="#60A5FA" stroke-width="2.2" stroke-dasharray="5 5" class="flow-anim" stroke-linecap="round"/>

      <!-- River labels -->
      <text x="${(proj(31.86, 76.42)[0]).toFixed(1)}" y="${(proj(31.86, 76.42)[1] - 10).toFixed(1)}" fill="#38BDF8" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="2">BEAS</text>
      <text x="${(proj(31.42, 76.95)[0]).toFixed(1)}" y="${(proj(31.42, 76.95)[1] + 18).toFixed(1)}" fill="#0EA5E9" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="2">SUTLEJ</text>
      <text x="${(proj(31.59, 77.01)[0] + 10).toFixed(1)}" y="${(proj(31.59, 77.01)[1]).toFixed(1)}" fill="#2DD4BF" font-family="IBM Plex Mono, monospace" font-size="8.2">BSL</text>

      <!-- Powerhouse secondary nodes -->
      ${POWERHOUSE_NODES.map((ph) => {
        const [x, y] = proj(ph.coords.lat, ph.coords.lon);
        const ly = ph.id === 'dehar' ? y - 10 : y + 3;
        const lx = ph.id === 'dehar' ? x - 10 : x + 11;
        const anchor = ph.id === 'dehar' ? 'end' : 'start';
        return `
          <g class="cascade-node" data-dam-id="${ph.damId}">
            <rect x="${(x - 5).toFixed(1)}" y="${(y - 5).toFixed(1)}" width="10" height="10" rx="2" transform="rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})" fill="#F59E0B" stroke="var(--bg-panel)" stroke-width="1.2"/>
            <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" fill="#FCD34D" font-family="IBM Plex Mono, monospace" font-size="8.2" font-weight="600">${ph.code} ${Math.round(ph.mw)}</text>
          </g>
        `;
      }).join('')}

      <!-- 5 BBMB Dam proportional ring markers -->
      ${BBMB_DAMS.map((dam) => {
        const snap = getDamSnapshot(dam, monthIdx);
        const [x, y] = proj(dam.coords.lat, dam.coords.lon);
        const r = dam.grossMcm > 1000 ? 15 : 10;
        const isSel = selectedId === dam.id;
        // Offset Nangal label left/down so it doesn't collide with Bhakra or Sutlej
        const lblDx = dam.id === 'nangal' ? -22 : dam.id === 'pong' ? -22 : 18;
        const lblDy = dam.id === 'nangal' ? 24 : dam.id === 'bhakra' ? -15 : -10;
        const anchor = dam.id === 'nangal' || dam.id === 'pong' ? 'end' : 'start';
        return `
          <g class="cascade-node" data-dam-id="${dam.id}" data-tip-type="dam">
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r + (isSel ? 11 : 6)}" fill="${snap.status.color}" opacity="${isSel ? 0.24 : 0.13}"/>
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="var(--bg-panel)" stroke="${snap.status.color}" stroke-width="${isSel ? 3 : 2.2}"/>
            <text x="${x.toFixed(1)}" y="${(y + 3.2).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-family="IBM Plex Mono, monospace" font-size="${r > 12 ? 9 : 7.5}" font-weight="700">${Math.round(snap.fillPct)}</text>
            <text x="${(x + lblDx).toFixed(1)}" y="${(y + lblDy).toFixed(1)}" text-anchor="${anchor}" fill="var(--ink)" font-family="Space Grotesk, sans-serif" font-size="11.5" font-weight="700">${dam.name}</text>
            <text x="${(x + lblDx).toFixed(1)}" y="${(y + lblDy + 11).toFixed(1)}" text-anchor="${anchor}" fill="var(--ink-muted)" font-family="IBM Plex Mono, monospace" font-size="8.5">${fmtElev(snap.elevFt, unitMode, 0)}</text>
          </g>
        `;
      }).join('')}

      <!-- Minimal compass rose -->
      <g transform="translate(${W - 44}, 42)">
        <circle cx="0" cy="0" r="14" fill="var(--bg-panel)" stroke="var(--border-strong)" stroke-width="0.9"/>
        <polygon points="0,-10 3.5,2 0,-1 -3.5,2" fill="var(--accent)"/>
        <polygon points="0,10 3.5,-2 0,1 -3.5,-2" fill="var(--ink-dim)" opacity="0.5"/>
        <text x="0" y="-18" text-anchor="middle" fill="var(--ink-dim)" font-family="IBM Plex Mono, monospace" font-size="7.5">N</text>
      </g>
    </svg>
  `;
}
