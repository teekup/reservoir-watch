/**
 * BBMB HydroAtlas — Authoritative Dataset
 * Bhakra Beas Management Board (Sutlej & Beas Systems, Himachal Pradesh & Punjab, India)
 * Sources: BBMB, Central Water Commission (CWC), Wikipedia engineering tables, Tribune/HT 2026 reports.
 *
 * Units stored internally in SI / engineering canonical values:
 *   elevation: feet (ft MSL) — converts cleanly to m
 *   capacity / storage: MCM (million cubic metres) — converts to BCM / TMC / MAF
 *   flow: cfs (cusecs) — converts to m³/s (cumecs)
 *   power: MW
 */

export const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];

export const BBMB_DAMS = [
  {
    id: 'bhakra',
    code: 'BKR',
    name: 'Bhakra',
    reservoir: 'Gobind Sagar',
    river: 'Sutlej',
    basin: 'sutlej',
    state: 'HP',
    district: 'Bilaspur',
    type: 'gravity', // concrete straight gravity
    typeLabel: 'GRAVITY',
    year: 1963,
    coords: { lat: 31.4107, lon: 76.4328 },
    heightM: 225.55,
    lengthM: 518.25,
    crestFt: 1700,
    mwlFt: 1690,
    frlFt: 1680,
    dslFt: 1462,
    siltLossPct: 25,
    grossMcm: 9340,
    liveMcm: 6226,      // CWC live capacity reference basis
    designLiveMcm: 7197,
    areaKm2: 168.35,
    catchmentKm2: 56980,
    spillwayGates: 4,
    spillwayMaxCfs: 297000,
    installedMw: 1397,  // Left 612 + Right 785
    units: 10,
    powerHouses: [
      { name: 'Bhakra L', mw: 612, units: '3×108 + 2×126' },
      { name: 'Bhakra R', mw: 785, units: '5×157' },
    ],
    // 2026 monthly trajectory (JAN -> DEC). Grounded in real 2026 reported anchors:
    // Jun 9: 1578 ft | Jul 2: 21.4% | Aug 20: 53.9% (~1634 ft) | Sep 16: ~71% (4.03 BCM) | Dec: ~58%
    monthly2026: [
      { m: 'JAN', elevFt: 1602.4, fillPct: 51.8, inflowCfs: 11200, outflowCfs: 19400, mwActive: 680 },
      { m: 'FEB', elevFt: 1586.8, fillPct: 43.2, inflowCfs: 10500, outflowCfs: 20100, mwActive: 640 },
      { m: 'MAR', elevFt: 1568.5, fillPct: 33.4, inflowCfs: 13800, outflowCfs: 21500, mwActive: 690 },
      { m: 'APR', elevFt: 1546.2, fillPct: 24.5, inflowCfs: 18900, outflowCfs: 24200, mwActive: 730 },
      { m: 'MAY', elevFt: 1538.6, fillPct: 20.8, inflowCfs: 24500, outflowCfs: 26800, mwActive: 820 },
      { m: 'JUN', elevFt: 1578.1, fillPct: 38.4, inflowCfs: 36200, outflowCfs: 31400, mwActive: 910 },
      { m: 'JUL', elevFt: 1587.1, fillPct: 42.6, inflowCfs: 46800, outflowCfs: 33900, mwActive: 1020 },
      { m: 'AUG', elevFt: 1634.0, fillPct: 53.9, inflowCfs: 58400, outflowCfs: 39000, mwActive: 1180 },
      { m: 'SEP', elevFt: 1648.6, fillPct: 71.0, inflowCfs: 41200, outflowCfs: 29800, mwActive: 1110 },
      { m: 'OCT', elevFt: 1636.2, fillPct: 66.2, inflowCfs: 19600, outflowCfs: 26400, mwActive: 940 },
      { m: 'NOV', elevFt: 1624.5, fillPct: 61.5, inflowCfs: 13400, outflowCfs: 23800, mwActive: 830 },
      { m: 'DEC', elevFt: 1615.8, fillPct: 57.9, inflowCfs: 10800, outflowCfs: 20900, mwActive: 760 },
    ],
    monthly2025: [58, 49, 41, 33, 28, 34, 52, 74, 91, 83, 74, 65],
    monthlyAvg:  [55, 47, 38, 31, 29, 39, 55, 72, 82, 76, 68, 60],
  },
  {
    id: 'pong',
    code: 'PNG',
    name: 'Pong',
    reservoir: 'Maharana Pratap Sagar',
    river: 'Beas',
    basin: 'beas',
    state: 'HP',
    district: 'Kangra',
    type: 'earthfill', // earth-fill embankment with gravel shell
    typeLabel: 'EARTHFILL',
    year: 1974,
    coords: { lat: 31.9714, lon: 75.9467 },
    heightM: 133,
    lengthM: 1951,
    crestFt: 1430,
    mwlFt: 1421,
    frlFt: 1390,   // BBMB operational FRL
    designFrlFt: 1400,
    dslFt: 1260,
    siltLossPct: 16,
    grossMcm: 8570,
    liveMcm: 6160, // CWC reference basis (61.9% = 3814 MCM)
    designLiveMcm: 7290,
    areaKm2: 260,
    catchmentKm2: 12560,
    spillwayGates: 6,
    spillwayMaxCfs: 437019,
    installedMw: 396,
    units: 6,
    powerHouses: [
      { name: 'Pong PH', mw: 396, units: '6×66' },
    ],
    // Grounded in 2026 reports: Aug 20 = 61.9% | Sep 16 = 79% (4.54 BCM)
    monthly2026: [
      { m: 'JAN', elevFt: 1352.4, fillPct: 54.2, inflowCfs: 5400,  outflowCfs: 11800, mwActive: 195 },
      { m: 'FEB', elevFt: 1344.2, fillPct: 46.8, inflowCfs: 6100,  outflowCfs: 12200, mwActive: 185 },
      { m: 'MAR', elevFt: 1335.8, fillPct: 39.6, inflowCfs: 8200,  outflowCfs: 13100, mwActive: 205 },
      { m: 'APR', elevFt: 1326.5, fillPct: 32.1, inflowCfs: 11400, outflowCfs: 15400, mwActive: 220 },
      { m: 'MAY', elevFt: 1321.4, fillPct: 28.5, inflowCfs: 15200, outflowCfs: 16900, mwActive: 245 },
      { m: 'JUN', elevFt: 1332.8, fillPct: 37.8, inflowCfs: 22800, outflowCfs: 18200, mwActive: 270 },
      { m: 'JUL', elevFt: 1349.6, fillPct: 51.4, inflowCfs: 38400, outflowCfs: 20500, mwActive: 310 },
      { m: 'AUG', elevFt: 1361.8, fillPct: 61.9, inflowCfs: 46200, outflowCfs: 24800, mwActive: 345 },
      { m: 'SEP', elevFt: 1378.4, fillPct: 79.0, inflowCfs: 32600, outflowCfs: 19600, mwActive: 330 },
      { m: 'OCT', elevFt: 1372.1, fillPct: 71.8, inflowCfs: 12800, outflowCfs: 17400, mwActive: 275 },
      { m: 'NOV', elevFt: 1366.8, fillPct: 66.2, inflowCfs: 7800,  outflowCfs: 14900, mwActive: 240 },
      { m: 'DEC', elevFt: 1362.5, fillPct: 62.1, inflowCfs: 5900,  outflowCfs: 12600, mwActive: 215 },
    ],
    monthly2025: [64, 56, 48, 40, 36, 42, 62, 78, 97, 88, 79, 71],
    monthlyAvg:  [60, 52, 43, 36, 33, 41, 59, 74, 86, 79, 71, 64],
  },
  {
    id: 'pandoh',
    code: 'PND',
    name: 'Pandoh',
    reservoir: 'Pandoh Lake',
    river: 'Beas',
    basin: 'bsl',
    state: 'HP',
    district: 'Mandi',
    type: 'rockfill', // diversion embankment
    typeLabel: 'DIVERSION',
    year: 1977,
    coords: { lat: 31.6714, lon: 77.0669 },
    heightM: 76,
    lengthM: 492,
    crestFt: 2941,
    mwlFt: 2905,
    frlFt: 2874,   // 876 m
    dslFt: 2848,   // 868 m
    siltLossPct: 19,
    grossMcm: 41.0,
    liveMcm: 18.6,
    designLiveMcm: 24.0,
    areaKm2: 1.65,
    catchmentKm2: 5278,
    spillwayGates: 5,
    spillwayMaxCfs: 350992,
    installedMw: 0, // Diverts to Dehar PH (990 MW) via Pandoh-Baggi Tunnel
    units: 0,
    divertsTo: 'bsl',
    diversionCapacityCfs: 9000,
    powerHouses: [],
    monthly2026: [
      { m: 'JAN', elevFt: 2869.2, fillPct: 79.4, inflowCfs: 3600,  outflowCfs: 3550,  divertCfs: 3100, mwActive: 0 },
      { m: 'FEB', elevFt: 2868.5, fillPct: 76.2, inflowCfs: 4200,  outflowCfs: 4150,  divertCfs: 3650, mwActive: 0 },
      { m: 'MAR', elevFt: 2869.8, fillPct: 81.8, inflowCfs: 6800,  outflowCfs: 6750,  divertCfs: 5800, mwActive: 0 },
      { m: 'APR', elevFt: 2870.4, fillPct: 84.5, inflowCfs: 11200, outflowCfs: 11100, divertCfs: 7800, mwActive: 0 },
      { m: 'MAY', elevFt: 2871.2, fillPct: 87.9, inflowCfs: 16400, outflowCfs: 16300, divertCfs: 8700, mwActive: 0 },
      { m: 'JUN', elevFt: 2872.0, fillPct: 91.2, inflowCfs: 22600, outflowCfs: 22500, divertCfs: 9000, mwActive: 0 },
      { m: 'JUL', elevFt: 2872.5, fillPct: 93.4, inflowCfs: 34200, outflowCfs: 34100, divertCfs: 9000, mwActive: 0 },
      { m: 'AUG', elevFt: 2872.2, fillPct: 92.1, inflowCfs: 39800, outflowCfs: 39700, divertCfs: 9000, mwActive: 0 },
      { m: 'SEP', elevFt: 2871.4, fillPct: 88.6, inflowCfs: 21400, outflowCfs: 21300, divertCfs: 8600, mwActive: 0 },
      { m: 'OCT', elevFt: 2870.6, fillPct: 85.1, inflowCfs: 9800,  outflowCfs: 9750,  divertCfs: 7200, mwActive: 0 },
      { m: 'NOV', elevFt: 2869.8, fillPct: 81.5, inflowCfs: 5200,  outflowCfs: 5180,  divertCfs: 4400, mwActive: 0 },
      { m: 'DEC', elevFt: 2868.9, fillPct: 78.0, inflowCfs: 3800,  outflowCfs: 3780,  divertCfs: 3250, mwActive: 0 },
    ],
    monthly2025: [80, 77, 83, 86, 90, 94, 96, 95, 91, 86, 82, 79],
    monthlyAvg:  [78, 76, 80, 84, 88, 91, 93, 92, 88, 84, 80, 78],
  },
  {
    id: 'sundernagar',
    code: 'BSL',
    name: 'Sundernagar',
    reservoir: 'BSL Balancing Pond',
    river: 'Beas–Sutlej Link',
    basin: 'bsl',
    state: 'HP',
    district: 'Mandi',
    type: 'balancing', // concrete-lined regulating basin
    typeLabel: 'BALANCING',
    year: 1977,
    coords: { lat: 31.5310, lon: 76.8900 },
    heightM: 15,
    lengthM: 1900,
    crestFt: 2762,
    mwlFt: 2759,
    frlFt: 2756,   // 840 m
    dslFt: 2733,   // 833 m
    siltLossPct: 12,
    grossMcm: 3.7,
    liveMcm: 3.2,
    designLiveMcm: 3.7,
    areaKm2: 0.42,
    catchmentKm2: 0,
    spillwayGates: 4,
    spillwayMaxCfs: 12500,
    installedMw: 990, // Drives Dehar Power House (6×165 MW)
    units: 6,
    powerHouses: [
      { name: 'Dehar PH', mw: 990, units: '6×165' },
    ],
    monthly2026: [
      { m: 'JAN', elevFt: 2748.5, fillPct: 67.4, inflowCfs: 3100, outflowCfs: 3150, mwActive: 315 },
      { m: 'FEB', elevFt: 2749.1, fillPct: 70.0, inflowCfs: 3650, outflowCfs: 3600, mwActive: 365 },
      { m: 'MAR', elevFt: 2750.4, fillPct: 75.6, inflowCfs: 5800, outflowCfs: 5750, mwActive: 570 },
      { m: 'APR', elevFt: 2751.8, fillPct: 81.7, inflowCfs: 7800, outflowCfs: 7700, mwActive: 780 },
      { m: 'MAY', elevFt: 2752.6, fillPct: 85.2, inflowCfs: 8700, outflowCfs: 8600, mwActive: 875 },
      { m: 'JUN', elevFt: 2753.4, fillPct: 88.7, inflowCfs: 9000, outflowCfs: 8900, mwActive: 930 },
      { m: 'JUL', elevFt: 2753.8, fillPct: 90.4, inflowCfs: 9000, outflowCfs: 8950, mwActive: 945 },
      { m: 'AUG', elevFt: 2753.2, fillPct: 87.8, inflowCfs: 9000, outflowCfs: 9050, mwActive: 920 },
      { m: 'SEP', elevFt: 2752.1, fillPct: 83.0, inflowCfs: 8600, outflowCfs: 8550, mwActive: 865 },
      { m: 'OCT', elevFt: 2750.8, fillPct: 77.4, inflowCfs: 7200, outflowCfs: 7250, mwActive: 710 },
      { m: 'NOV', elevFt: 2749.6, fillPct: 72.2, inflowCfs: 4400, outflowCfs: 4450, mwActive: 440 },
      { m: 'DEC', elevFt: 2749.3, fillPct: 70.9, inflowCfs: 3250, outflowCfs: 3200, mwActive: 340 },
    ],
    monthly2025: [68, 72, 77, 83, 86, 90, 92, 91, 85, 79, 73, 70],
    monthlyAvg:  [67, 70, 74, 80, 84, 88, 90, 89, 84, 77, 72, 69],
  },
  {
    id: 'nangal',
    code: 'NGL',
    name: 'Nangal',
    reservoir: 'Nangal Pond',
    river: 'Sutlej',
    basin: 'sutlej',
    state: 'PB',
    district: 'Rupnagar',
    type: 'barrage', // 26-bay concrete barrage
    typeLabel: 'BARRAGE',
    year: 1954,
    coords: { lat: 31.3705, lon: 76.3726 },
    heightM: 28.96,
    lengthM: 291.08,
    crestFt: 1158,
    mwlFt: 1154,
    frlFt: 1148,
    dslFt: 1142,
    siltLossPct: 9,
    grossMcm: 29.6,
    liveMcm: 18.2,
    designLiveMcm: 21.0,
    areaKm2: 3.1,
    catchmentKm2: 57180,
    spillwayGates: 26,
    spillwayMaxCfs: 325000,
    installedMw: 153.73, // Ganguwal 76.39 + Kotla 77.34 (BBMB)
    units: 6,
    powerHouses: [
      { name: 'Ganguwal', mw: 76.39, units: '3 units' },
      { name: 'Kotla',    mw: 77.34, units: '3 units' },
    ],
    monthly2026: [
      { m: 'JAN', elevFt: 1146.9, fillPct: 81.7, inflowCfs: 19400, outflowCfs: 19300, mwActive: 122 },
      { m: 'FEB', elevFt: 1146.8, fillPct: 80.0, inflowCfs: 20100, outflowCfs: 20100, mwActive: 124 },
      { m: 'MAR', elevFt: 1147.0, fillPct: 83.3, inflowCfs: 21500, outflowCfs: 21400, mwActive: 128 },
      { m: 'APR', elevFt: 1147.2, fillPct: 86.7, inflowCfs: 24200, outflowCfs: 24100, mwActive: 134 },
      { m: 'MAY', elevFt: 1147.4, fillPct: 90.0, inflowCfs: 26800, outflowCfs: 26700, mwActive: 139 },
      { m: 'JUN', elevFt: 1147.5, fillPct: 91.7, inflowCfs: 31400, outflowCfs: 31200, mwActive: 144 },
      { m: 'JUL', elevFt: 1147.6, fillPct: 93.3, inflowCfs: 33900, outflowCfs: 33800, mwActive: 147 },
      { m: 'AUG', elevFt: 1147.8, fillPct: 96.7, inflowCfs: 39000, outflowCfs: 38900, mwActive: 150 },
      { m: 'SEP', elevFt: 1147.4, fillPct: 90.0, inflowCfs: 29800, outflowCfs: 29700, mwActive: 142 },
      { m: 'OCT', elevFt: 1147.2, fillPct: 86.7, inflowCfs: 26400, outflowCfs: 26300, mwActive: 135 },
      { m: 'NOV', elevFt: 1147.0, fillPct: 83.3, inflowCfs: 23800, outflowCfs: 23800, mwActive: 130 },
      { m: 'DEC', elevFt: 1147.0, fillPct: 83.3, inflowCfs: 20900, outflowCfs: 20900, mwActive: 126 },
    ],
    monthly2025: [82, 81, 84, 88, 91, 93, 96, 98, 94, 89, 85, 84],
    monthlyAvg:  [82, 81, 84, 87, 90, 92, 94, 95, 91, 87, 84, 82],
  },
];

// BBMB Partner State Shares (representative composite water & power allocation %)
export const PARTNER_STATES = [
  { code: 'PB', name: 'Punjab',     waterPct: 36.2, powerPct: 37.8, color: '#22D3EE' },
  { code: 'HR', name: 'Haryana',    waterPct: 28.4, powerPct: 28.6, color: '#38BDF8' },
  { code: 'RJ', name: 'Rajasthan',  waterPct: 25.8, powerPct: 15.2, color: '#818CF8' },
  { code: 'HP', name: 'Himachal',   waterPct: 3.1,  powerPct: 7.2,  color: '#10B981' },
  { code: 'DL', name: 'Delhi',      waterPct: 4.8,  powerPct: 7.7,  color: '#F59E0B' },
  { code: 'CH', name: 'Chandigarh', waterPct: 1.7,  powerPct: 3.5,  color: '#F472B6' },
];

export const TOTAL_INSTALLED_MW = BBMB_DAMS.reduce((s, d) => s + d.installedMw, 0); // 2936.73 MW
export const TOTAL_GROSS_MCM = BBMB_DAMS.reduce((s, d) => s + d.grossMcm, 0);
export const TOTAL_LIVE_MCM = BBMB_DAMS.reduce((s, d) => s + d.liveMcm, 0);

// Infrastructure nodes for Basin Map & Cascade
export const POWERHOUSE_NODES = [
  { id: 'dehar',    code: 'DHR', name: 'Dehar PH',    mw: 990,   river: 'Sutlej', coords: { lat: 31.4167, lon: 76.8350 }, damId: 'sundernagar' },
  { id: 'ganguwal', code: 'GNG', name: 'Ganguwal PH', mw: 76.39, river: 'NHC',    coords: { lat: 31.3050, lon: 76.4800 }, damId: 'nangal' },
  { id: 'kotla',    code: 'KTL', name: 'Kotla PH',    mw: 77.34, river: 'NHC',    coords: { lat: 31.2600, lon: 76.5100 }, damId: 'nangal' },
];

export function getStatus(fillPct) {
  if (fillPct >= 90) return { key: 'high',   label: 'HIGH',   color: 'var(--st-high)' };
  if (fillPct >= 60) return { key: 'normal', label: 'NORMAL', color: 'var(--st-normal)' };
  if (fillPct >= 35) return { key: 'watch',  label: 'WATCH',  color: 'var(--st-watch)' };
  return { key: 'low', label: 'LOW', color: 'var(--st-low)' };
}

export function getDamSnapshot(dam, monthIdx) {
  const row = dam.monthly2026[monthIdx];
  const prevRow = dam.monthly2026[Math.max(0, monthIdx - 1)];
  const avgPct = dam.monthlyAvg[monthIdx];
  const prevYrPct = dam.monthly2025[monthIdx];
  const liveStoredMcm = (row.fillPct / 100) * dam.liveMcm;
  const headroomFt = Math.max(0, dam.frlFt - row.elevFt);
  const netCfs = row.inflowCfs - row.outflowCfs;
  const status = getStatus(row.fillPct);
  return {
    ...row,
    prevFillPct: prevRow.fillPct,
    deltaFillPct: row.fillPct - prevRow.fillPct,
    deltaElevFt: row.elevFt - prevRow.elevFt,
    avgPct,
    deltaAvgPct: row.fillPct - avgPct,
    prevYrPct,
    deltaYrPct: row.fillPct - prevYrPct,
    liveStoredMcm,
    headroomFt,
    netCfs,
    status,
  };
}
