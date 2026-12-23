/**
 * BBMB HydroAtlas — Google Maps 3D Terrain, 2D Satellite, Static Maps,
 * Elevation DEM Gorge Transect & Weather/Flood Proxy Client
 */

let gmpLoaderReady = false;
let gmpConfigPromise = null;
let current3dMap = null;
let current2dMap = null;
const activeBlobUrls = new Map();

export async function bbmbAuthedFetch(url, options = {}) {
  let token = window.__BBMB_ID_TOKEN__ || '';
  if (typeof window.__BBMB_GET_TOKEN__ === 'function') {
    try {
      token = await window.__BBMB_GET_TOKEN__();
    } catch (_e) {
      // keep existing token fallback
    }
  }
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(url, { ...options, headers });
}

export async function fetchMapsConfig() {
  if (!gmpConfigPromise) {
    gmpConfigPromise = bbmbAuthedFetch('/api/maps-config').then(async (res) => {
      if (!res.ok) throw new Error(`Maps config unavailable (${res.status})`);
      return res.json();
    });
  }
  return gmpConfigPromise;
}

export async function fetchElevationProfile(damId) {
  const res = await bbmbAuthedFetch(`/api/elevation-profile?damId=${encodeURIComponent(damId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Elevation HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchWeatherAndFlood(damId) {
  const res = await bbmbAuthedFetch(`/api/weather?damId=${encodeURIComponent(damId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Weather HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchGoogleFlood(damId) {
  const res = await bbmbAuthedFetch(`/api/google-flood?damId=${encodeURIComponent(damId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Google Flood HTTP ${res.status}`);
  }
  return res.json();
}

export async function loadStaticSatelliteBlob(damId, maptype = 'hybrid', zoom = 14) {
  const res = await bbmbAuthedFetch(
    `/api/satellite-image?damId=${encodeURIComponent(damId)}&maptype=${encodeURIComponent(maptype)}&zoom=${zoom}`
  );
  if (!res.ok) {
    throw new Error(`Static satellite unavailable (${res.status})`);
  }
  const blob = await res.blob();
  const prev = activeBlobUrls.get(damId);
  if (prev) URL.revokeObjectURL(prev);
  const url = URL.createObjectURL(blob);
  activeBlobUrls.set(damId, url);
  return url;
}

function hasWebGL2() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && canvas.getContext('webgl2'));
  } catch (_e) {
    return false;
  }
}

async function ensureMapsLoader() {
  const cfg = await fetchMapsConfig();
  const loaderMod = await import('@googlemaps/js-api-loader');
  if (!gmpLoaderReady) {
    window.process = window.process || { env: { NODE_ENV: 'production' } };
    loaderMod.setOptions({
      key: cfg.apiKey,
      v: 'beta',
      solutionChannel: 'GMP_GCC_js_api_loader_v2',
    });
    gmpLoaderReady = true;
  }
  return loaderMod;
}

export function fly3DCameraPreset(dam, preset = 'overview') {
  if (!current3dMap) return;
  const presets = {
    overview:  { range: dam.id === 'pong' ? 9500 : 4200, tilt: 62, heading: 38, altitude: 680 },
    axis:      { range: 1350, tilt: 54, heading: 122, altitude: 450 },
    reservoir: { range: dam.id === 'pong' ? 16000 : 12000, tilt: 48, heading: 318, altitude: 900 },
  };
  const cam = presets[preset] || presets.overview;
  if (typeof current3dMap.flyCameraTo === 'function') {
    current3dMap.flyCameraTo({
      endCamera: {
        center: { lat: dam.coords.lat, lng: dam.coords.lon, altitude: cam.altitude },
        tilt: cam.tilt,
        range: cam.range,
        heading: cam.heading,
      },
      durationMillis: 1400,
    });
  } else {
    current3dMap.center = { lat: dam.coords.lat, lng: dam.coords.lon, altitude: cam.altitude };
    current3dMap.tilt = cam.tilt;
    current3dMap.range = cam.range;
    current3dMap.heading = cam.heading;
  }
}

export async function mountTerrainMap(containerEl, alertEl, dam, mode = '3d', onFallbackStatic) {
  if (!containerEl) return;
  if (alertEl) {
    alertEl.hidden = true;
    alertEl.textContent = '';
  }
  current3dMap = null;
  current2dMap = null;
  containerEl.innerHTML = '';

  if (mode === 'static') {
    await renderStaticFallbackInto(containerEl, dam, 'hybrid');
    return;
  }

  try {
    const { importLibrary } = await ensureMapsLoader();

    if (mode === '3d') {
      if (!hasWebGL2()) {
        throw new Error('WebGL2 unavailable in this browser context; switched to 2D/Static view.');
      }
      const { Map3DElement, Marker3DElement } = await importLibrary('maps3d');
      const map3d = new Map3DElement({
        center: { lat: dam.coords.lat, lng: dam.coords.lon, altitude: dam.id === 'pandoh' ? 920 : 560 },
        range: dam.id === 'pong' ? 9500 : 4200,
        tilt: 62,
        heading: 38,
        mode: 'SATELLITE',
      });
      map3d.style.width = '100%';
      map3d.style.height = '100%';
      map3d.style.display = 'block';
      containerEl.appendChild(map3d);
      current3dMap = map3d;

      if (Marker3DElement) {
        const marker = new Marker3DElement({
          position: { lat: dam.coords.lat, lng: dam.coords.lon, altitude: dam.id === 'pandoh' ? 900 : 520 },
          label: `${dam.code} · ${dam.name}`,
          altitudeMode: 'RELATIVE_TO_GROUND',
          extruded: true,
        });
        map3d.appendChild(marker);
      }
      return;
    }

    // 2D Satellite / Hybrid / Terrain Maps JS
    const { Map } = await importLibrary('maps');
    const { AdvancedMarkerElement } = await importLibrary('marker');
    const mapDiv = document.createElement('div');
    mapDiv.style.width = '100%';
    mapDiv.style.height = '100%';
    containerEl.appendChild(mapDiv);

    const map2d = new Map(mapDiv, {
      center: { lat: dam.coords.lat, lng: dam.coords.lon },
      zoom: dam.id === 'pong' ? 12 : 14,
      mapTypeId: mode === 'terrain2d' ? 'terrain' : 'hybrid',
      mapId: 'DEMO_MAP_ID',
      tilt: 45,
      mapTypeControl: true,
      streetViewControl: false,
      fullscreenControl: true,
    });
    current2dMap = map2d;

    const pin = document.createElement('div');
    pin.className = 'gmp-pin-badge mono';
    pin.textContent = `${dam.code} · ${dam.name.toUpperCase()}`;
    new AdvancedMarkerElement({
      map: map2d,
      position: { lat: dam.coords.lat, lng: dam.coords.lon },
      content: pin,
      title: `${dam.name} (${dam.reservoir})`,
    });
  } catch (err) {
    if (alertEl) {
      alertEl.hidden = false;
      alertEl.textContent = `3D/Interactive Maps notice: ${err?.message || 'Unable to load interactive Google Maps layer'}. Showing Google Static Satellite fallback.`;
    }
    await renderStaticFallbackInto(containerEl, dam, 'hybrid');
    if (typeof onFallbackStatic === 'function') onFallbackStatic();
  }
}

async function renderStaticFallbackInto(containerEl, dam, maptype = 'hybrid') {
  containerEl.innerHTML = `<div class="sat-loading mono">LOADING GOOGLE SATELLITE IMAGERY · ${dam.code}...</div>`;
  try {
    const imgUrl = await loadStaticSatelliteBlob(dam.id, maptype, dam.id === 'pong' ? 12 : 14);
    containerEl.innerHTML = `
      <div class="static-sat-wrap">
        <img src="${imgUrl}" alt="Google Satellite view of ${dam.name} Dam (${dam.reservoir})" class="static-sat-img" />
        <div class="static-sat-badge mono">GOOGLE MAPS STATIC SATELLITE · ${dam.coords.lat.toFixed(4)}°N ${dam.coords.lon.toFixed(4)}°E</div>
      </div>
    `;
  } catch (err) {
    containerEl.innerHTML = `<div class="sat-loading mono">MAP OFFLINE · ${err?.message || 'Auth token required'}</div>`;
  }
}
