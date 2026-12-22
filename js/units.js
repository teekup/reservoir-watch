/**
 * Unit conversion helpers for BBMB HydroAtlas
 * Modes:
 *   'imperial' -> ft, TMC, cusecs (BBMB native reporting!)
 *   'metric'   -> m,  BCM, m³/s   (CWC / SI standard!)
 */

export const FT_TO_M = 0.3048;
export const MCM_TO_TMC = 1 / 28.3168; // 1 TMC = 28.3168 MCM
export const CFS_TO_CUMEC = 0.0283168;

export function fmtElev(ft, mode, digits = 1) {
  if (mode === 'metric') return `${(ft * FT_TO_M).toFixed(digits)} m`;
  return `${ft.toFixed(digits)} ft`;
}

export function fmtElevNum(ft, mode, digits = 1) {
  return mode === 'metric' ? (ft * FT_TO_M).toFixed(digits) : ft.toFixed(digits);
}

export function elevUnit(mode) {
  return mode === 'metric' ? 'm' : 'ft';
}

export function fmtVol(mcm, mode) {
  if (mode === 'metric') {
    if (mcm >= 100) return `${(mcm / 1000).toFixed(2)} BCM`;
    return `${mcm.toFixed(1)} MCM`;
  }
  const tmc = mcm * MCM_TO_TMC;
  if (tmc >= 10) return `${tmc.toFixed(1)} TMC`;
  return `${tmc.toFixed(2)} TMC`;
}

export function fmtVolShort(mcm, mode) {
  if (mode === 'metric') {
    return mcm >= 100 ? (mcm / 1000).toFixed(2) : mcm.toFixed(1);
  }
  const tmc = mcm * MCM_TO_TMC;
  return tmc >= 10 ? tmc.toFixed(1) : tmc.toFixed(2);
}

export function volUnit(mcm, mode) {
  if (mode === 'metric') return mcm >= 100 ? 'BCM' : 'MCM';
  return 'TMC';
}

export function fmtFlow(cfs, mode) {
  if (mode === 'metric') {
    const cumec = cfs * CFS_TO_CUMEC;
    return `${Math.round(cumec).toLocaleString('en-IN')} m³/s`;
  }
  return `${Math.round(cfs).toLocaleString('en-IN')} cs`;
}

export function fmtFlowNum(cfs, mode) {
  if (mode === 'metric') return Math.round(cfs * CFS_TO_CUMEC).toLocaleString('en-IN');
  return Math.round(cfs).toLocaleString('en-IN');
}

export function flowUnit(mode) {
  return mode === 'metric' ? 'm³/s' : 'cs';
}

export function fmtMw(mw) {
  if (mw >= 1000) return `${(mw / 1000).toFixed(2)} GW`;
  return `${Math.round(mw).toLocaleString('en-IN')} MW`;
}

export function fmtDelta(val, suffix = '') {
  const sign = val > 0 ? '+' : val < 0 ? '−' : '';
  return `${sign}${Math.abs(val).toFixed(1)}${suffix}`;
}
