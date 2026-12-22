/**
 * BBMB HydroAtlas — Hydrological Physics, Bathymetry (E-A-C),
 * Mass Balance & Flood-Wave Routing Simulation Engine
 */
import { BBMB_DAMS, DAM_SCIENCE, getDamSnapshot } from './data.js';

const CFS_PER_MCM_DAY = 1e6 / (86400 * 0.0283168); // ~408.73 cfs per 1 MCM/day

export function mcmDayToCfs(mcmDay) {
  return mcmDay * CFS_PER_MCM_DAY;
}

export function cfsToMcmDay(cfs) {
  return cfs / CFS_PER_MCM_DAY;
}

/**
 * Piecewise-linear interpolation along Elevation-Area-Capacity curve
 */
export function interpolateEAC(damId, elevFt, siltRegime = 'silted2026') {
  const sci = DAM_SCIENCE[damId];
  const dam = BBMB_DAMS.find((d) => d.id === damId);
  if (!sci || !dam) return null;
  const pts = sci.eacCurve;
  const clamped = Math.max(pts[0].elevFt, Math.min(pts[pts.length - 1].elevFt, elevFt));

  let lo = pts[0];
  let hi = pts[pts.length - 1];
  for (let i = 0; i < pts.length - 1; i++) {
    if (clamped >= pts[i].elevFt && clamped <= pts[i + 1].elevFt) {
      lo = pts[i];
      hi = pts[i + 1];
      break;
    }
  }
  const t = hi.elevFt === lo.elevFt ? 0 : (clamped - lo.elevFt) / (hi.elevFt - lo.elevFt);
  const areaKm2 = lo.areaKm2 + (hi.areaKm2 - lo.areaKm2) * t;
  const designMcm = lo.designMcm + (hi.designMcm - lo.designMcm) * t;
  const silted2026Mcm = lo.silted2026Mcm + (hi.silted2026Mcm - lo.silted2026Mcm) * t;

  let activeMcm = silted2026Mcm;
  if (siltRegime === 'design') activeMcm = designMcm;
  if (siltRegime === 'future2035') {
    const extraLoss = (designMcm - silted2026Mcm) * 0.22;
    activeMcm = Math.max(0.2 * designMcm, silted2026Mcm - extraLoss);
  }

  return {
    elevFt: clamped,
    areaKm2,
    designMcm,
    silted2026Mcm,
    activeMcm,
    siltLostMcm: Math.max(0, designMcm - activeMcm),
  };
}

/**
 * Inverse lookup: given Sentinel-2 / satellite water-spread area (km²), infer water elevation (ft)
 */
export function elevFromAreaKm2(damId, areaKm2) {
  const sci = DAM_SCIENCE[damId];
  if (!sci) return null;
  const pts = sci.eacCurve;
  const clamped = Math.max(pts[0].areaKm2, Math.min(pts[pts.length - 1].areaKm2, areaKm2));
  for (let i = 0; i < pts.length - 1; i++) {
    const a0 = pts[i].areaKm2;
    const a1 = pts[i + 1].areaKm2;
    if (clamped >= a0 && clamped <= a1) {
      const t = a1 === a0 ? 0 : (clamped - a0) / (a1 - a0);
      return pts[i].elevFt + (pts[i + 1].elevFt - pts[i].elevFt) * t;
    }
  }
  return pts[pts.length - 1].elevFt;
}

/**
 * Inverse lookup: given active reservoir storage (MCM), infer pool elevation (ft)
 */
export function elevFromStorageMcm(damId, storageMcm, siltRegime = 'silted2026') {
  const sci = DAM_SCIENCE[damId];
  if (!sci) return 0;
  const key = siltRegime === 'design' ? 'designMcm' : 'silted2026Mcm';
  const pts = sci.eacCurve;
  const factor = siltRegime === 'future2035' ? 0.94 : 1.0;
  const minS = pts[0][key] * factor;
  const maxS = pts[pts.length - 1][key] * factor;
  const s = Math.max(minS, Math.min(maxS, storageMcm));

  for (let i = 0; i < pts.length - 1; i++) {
    const s0 = pts[i][key] * factor;
    const s1 = pts[i + 1][key] * factor;
    if (s >= s0 && s <= s1) {
      const t = s1 === s0 ? 0 : (s - s0) / (s1 - s0);
      return pts[i].elevFt + (pts[i + 1].elevFt - pts[i].elevFt) * t;
    }
  }
  return pts[pts.length - 1].elevFt;
}

/**
 * Lake Surface Evaporation (mm/day -> MCM/day -> cfs) using bulk aerodynamic + radiative model
 */
export function computeEvaporation(areaKm2, weatherCurrent) {
  const tempC = weatherCurrent?.tempC ?? 18.0;
  const rhPct = weatherCurrent?.humidityPct ?? 62;
  const windKmh = weatherCurrent?.windKmh ?? 6.5;
  const et0MmDay = weatherCurrent?.et0MmDay ?? null;

  // Saturation vapor pressure (Tetens, hPa)
  const es = 6.112 * Math.exp((17.67 * tempC) / (tempC + 243.5));
  const ea = es * Math.min(1, Math.max(0.05, rhPct / 100));
  const windMs = Math.max(0.4, windKmh / 3.6);
  // Meyer/Penman open-water coefficient calibrated for NW India lakes (~1.12 × ET0 or vapor deficit)
  const rawMmDay = et0MmDay != null
    ? Math.max(0.6, et0MmDay * 1.15)
    : Math.max(0.7, 0.28 * (1 + 0.32 * windMs) * Math.max(0.5, es - ea));
  const mmDay = Math.min(11.5, rawMmDay);
  const mcmDay = areaKm2 * mmDay * 0.001; // 1 km² × 1 mm = 0.001 MCM
  return {
    mmDay,
    mcmDay,
    cfs: mcmDayToCfs(mcmDay),
  };
}

/**
 * SCS Curve Number direct rainfall-runoff (mm runoff from daily precip P mm)
 */
export function scsRunoffMm(precipMm, cn = 75) {
  if (precipMm <= 0.5) return 0;
  const S = 25400 / cn - 254;
  const Ia = 0.2 * S;
  if (precipMm <= Ia) return 0;
  return ((precipMm - Ia) ** 2) / (precipMm - Ia + S);
}

/**
 * Complete reservoir Mass Balance (all inputs vs all outputs)
 */
export function computeMassBalance(dam, monthIdx, weatherData, siltRegime = 'silted2026') {
  const snap = getDamSnapshot(dam, monthIdx);
  const sci = DAM_SCIENCE[dam.id];
  const eac = interpolateEAC(dam.id, snap.elevFt, siltRegime);
  const curW = weatherData?.current || {};
  const precipMmDay = Math.max(0, curW.precipMm ?? (monthIdx >= 6 && monthIdx <= 8 ? 14 : 1.5));

  // Direct rain onto reservoir surface + immediate rim runoff -> cfs
  const directRainMcm = eac.areaKm2 * precipMmDay * 0.001;
  const rimRunoffMm = scsRunoffMm(precipMmDay, sci.cnBase);
  const rimCatchKm2 = Math.min(dam.catchmentKm2 * 0.08, 650); // immediate flash catchment
  const rainInputCfs = mcmDayToCfs(directRainMcm + rimCatchKm2 * rimRunoffMm * 0.001);

  const baseInflowCfs = snap.inflowCfs;
  const inputs = sci.inputShares.map((s) => ({
    ...s,
    cfs: baseInflowCfs * s.pct,
  }));
  inputs.push({
    id: 'rain',
    label: 'Direct Rain & Rim Runoff',
    pct: rainInputCfs / Math.max(1, baseInflowCfs + rainInputCfs),
    color: '#A78BFA',
    cfs: rainInputCfs,
  });

  const totalInCfs = inputs.reduce((acc, item) => acc + item.cfs, 0);

  // Outputs
  const evap = computeEvaporation(eac.areaKm2, curW);
  const headRatio = Math.max(0.25, (snap.elevFt - dam.dslFt) / Math.max(1, dam.frlFt - dam.dslFt));
  const seepageCfs = Math.max(18, (dam.liveMcm * 0.0085 + 22) * headRatio);

  const isSpillMonth = snap.elevFt >= dam.frlFt - 5 || snap.outflowCfs > (dam.installedMw * 18 + 8000);
  const turbineCapCfs = dam.installedMw > 0 ? dam.installedMw * 19.5 : (dam.diversionCapacityCfs || 9000);
  const turbineCfs = Math.min(snap.outflowCfs, turbineCapCfs);
  const spillwayCfs = isSpillMonth ? Math.max(0, snap.outflowCfs - turbineCfs) : Math.max(0, snap.outflowCfs - turbineCfs - (dam.id === 'nangal' ? snap.outflowCfs * 0.85 : 0));
  const canalCfs = Math.max(0, snap.outflowCfs - turbineCfs - spillwayCfs);

  const outputs = [
    { id: 'turbine', label: dam.installedMw > 0 ? 'Turbines / Hydel Release' : 'Diversion / Headworks', cfs: turbineCfs, color: '#10B981' },
    { id: 'canal',   label: 'Irrigation Canals & Outfall', cfs: canalCfs, color: '#38BDF8' },
    { id: 'spill',   label: 'Spillway Gate Release',       cfs: spillwayCfs, color: '#F59E0B' },
    { id: 'evap',    label: 'Surface Evaporation',         cfs: evap.cfs, color: '#F472B6' },
    { id: 'seep',    label: 'Foundation & Bank Seepage',   cfs: seepageCfs, color: '#FB7185' },
  ].filter((o) => o.cfs > 0.5 || o.id === 'evap' || o.id === 'seep' || o.id === 'spill');

  const totalOutCfs = outputs.reduce((acc, item) => acc + item.cfs, 0);
  const netCfs = totalInCfs - totalOutCfs;
  const netMcmDay = cfsToMcmDay(netCfs);
  // dh/dt = dV / Area (1 MCM over 1 km² = 1 m = 3.28084 ft)
  const levelRateFtDay = eac.areaKm2 > 0 ? (netMcmDay / eac.areaKm2) * 3.28084 : 0;

  return {
    damId: dam.id,
    siltRegime,
    eac,
    evap,
    seepageCfs,
    rainInputCfs,
    inputs,
    outputs,
    totalInCfs,
    totalOutCfs,
    netCfs,
    netMcmDay,
    levelRateFtDay,
  };
}

/**
 * 7-Day Flood Wave & Sedimentation Routing Simulation
 * Combines live weather daily QPF + snowmelt + GloFAS river discharge + Modified Puls reservoir step routing
 */
export function simulateFloodRouting({
  dam,
  baseElevFt,
  monthIdx,
  dailyWeather = [],
  glofasDaily = [],
  siltRegime = 'silted2026',
  gateOpeningPct = 20,
  rainMultiplier = 1.0,
}) {
  const sci = DAM_SCIENCE[dam.id];
  const snap = getDamSnapshot(dam, monthIdx);
  let curEac = interpolateEAC(dam.id, baseElevFt, siltRegime);
  let curStorageMcm = curEac.activeMcm;
  let curElevFt = baseElevFt;

  const days = [];
  const effectiveCatchKm2 = Math.max(80, Math.min(dam.catchmentKm2 * 0.14, 2400));

  for (let i = 0; i < 7; i++) {
    const wDay = dailyWeather[i] || {};
    const gDay = glofasDaily[i] || {};
    const rainMm = Math.max(0, (wDay.precipMm ?? (i === 2 ? 22 : 4)) * rainMultiplier);
    const snowMm = wDay.snowfallMm ?? 0;
    const tMax = wDay.tempMaxC ?? 18;

    // Snowmelt contribution when high altitude warms above 4°C
    const snowmeltMcm = Math.max(0, (tMax - 4) * 0.08 * Math.min(8, snowMm + 2));
    const scsMm = scsRunoffMm(rainMm, sci.cnBase);
    const runoffMcm = (effectiveCatchKm2 * scsMm * 0.001) + snowmeltMcm;

    // Blend baseline dam seasonal inflow with GloFAS ensemble signal
    const glofasCfs = gDay.dischargeMeanM3s != null ? gDay.dischargeMeanM3s / 0.0283168 : snap.inflowCfs;
    const baseSignalCfs = Math.max(snap.inflowCfs * 0.65, Math.min(snap.inflowCfs * 2.2, glofasCfs * (dam.id === 'bhakra' ? 4.5 : 3.2)));
    const totalInCfs = baseSignalCfs + mcmDayToCfs(runoffMcm);
    const inMcm = cfsToMcmDay(totalInCfs);

    // Outflow: turbine release + gate spillway release based on gateOpeningPct & head above spillway crest
    const turbineCfs = dam.installedMw > 0 ? Math.min(dam.installedMw * 18, snap.outflowCfs * 1.15) : snap.outflowCfs;
    const spillHeadRatio = Math.max(0.15, (curElevFt - (dam.frlFt - 35)) / Math.max(10, dam.mwlFt - (dam.frlFt - 35)));
    const gateReleaseCfs = (gateOpeningPct / 100) * dam.spillwayMaxCfs * 0.42 * spillHeadRatio;
    const autoOvertopCfs = curElevFt > dam.frlFt ? (curElevFt - dam.frlFt) * dam.spillwayMaxCfs * 0.045 : 0;
    const evap = computeEvaporation(curEac.areaKm2, { tempC: tMax, et0MmDay: wDay.et0Mm });

    const totalOutCfs = turbineCfs + Math.max(gateReleaseCfs, autoOvertopCfs) + evap.cfs;
    const outMcm = cfsToMcmDay(totalOutCfs);

    curStorageMcm = Math.max(sci.eacCurve[0].silted2026Mcm * 0.5, curStorageMcm + inMcm - outMcm);
    curElevFt = elevFromStorageMcm(dam.id, curStorageMcm, siltRegime);
    curEac = interpolateEAC(dam.id, curElevFt, siltRegime);

    const headroomFt = dam.frlFt - curElevFt;
    days.push({
      dayIndex: i,
      label: wDay.date ? wDay.date.slice(5) : `D+${i + 1}`,
      rainMm,
      inflowCfs: totalInCfs,
      outflowCfs: totalOutCfs,
      spillCfs: Math.max(gateReleaseCfs, autoOvertopCfs),
      elevFt: curElevFt,
      areaKm2: curEac.areaKm2,
      storageMcm: curStorageMcm,
      headroomFt,
      siltLostMcm: curEac.siltLostMcm,
      glofasMaxM3s: gDay.dischargeMaxM3s ?? null,
    });
  }

  const peakElevFt = Math.max(...days.map((d) => d.elevFt));
  const peakInflowCfs = Math.max(...days.map((d) => d.inflowCfs));
  const peakSpillCfs = Math.max(...days.map((d) => d.spillCfs));
  const minHeadroomFt = Math.min(...days.map((d) => d.headroomFt));

  return {
    days,
    peakElevFt,
    peakInflowCfs,
    peakSpillCfs,
    minHeadroomFt,
    exceedsFrl: peakElevFt >= dam.frlFt,
    exceedsMwl: peakElevFt >= dam.mwlFt,
  };
}
