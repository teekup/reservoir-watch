/**
 * BBMB HydroAtlas — Private Cloud Run Server
 * Serves ONLY login.html publicly.
 * Verifies Google Sign-In Firebase ID tokens server-side via firebase-admin
 * and enforces an email allowlist before returning the BBMB HydroAtlas bundle.
 */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const PORT = Number(process.env.PORT || 8080);
const GMP_SOLUTION_ID = 'gmp_git_agentskills_v1';

// Load public Firebase Web SDK config
const firebaseCfgPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseCfg = fs.existsSync(firebaseCfgPath)
  ? JSON.parse(fs.readFileSync(firebaseCfgPath, 'utf8'))
  : null;

// Allowlisted emails (comma-separated via env var ALLOWED_EMAILS)
const ALLOWED_EMAILS = new Set(
  (process.env.ALLOWED_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

// Initialize Firebase Admin for server-side ID token verification (uses Google public certs)
initializeApp({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || firebaseCfg?.projectId,
});

// Pre-build a single self-contained authenticated HTML bundle
function buildAuthenticatedBundle() {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, 'css', 'styles.css'), 'utf8');

  const moduleFiles = [
    'units.js',
    'data.js',
    'science.js',
    'friendly.js',
    'svg-gauges.js',
    'svg-cascade.js',
    'svg-dams.js',
    'svg-map.js',
    'svg-charts.js',
    'svg-ops.js',
    'svg-science.js',
    'maps-3d.js',
    'app.js',
  ];

  // Combine ES modules into a single module scope by stripping relative import/export statements
  const bundledJs = moduleFiles
    .map((f) => {
      let src = fs.readFileSync(path.join(__dirname, 'js', f), 'utf8');
      src = src
        .replace(/^\s*import\s+[\s\S]*?from\s+['"]\.\/[^'"]+['"];\s*$/gm, '')
        .replace(/^\s*export\s+(?=(const|let|var|function|class|default)\b)/gm, '');
      return `/* ---- ${f} ---- */\n${src}`;
    })
    .join('\n\n');

  // Inject compact Sign Out button into topbar controls
  const signOutBtn = `
        <button class="icon-btn" id="btn-signout" title="Sign Out" aria-label="Sign Out" onclick="window.__BBMB_SIGNOUT__ && window.__BBMB_SIGNOUT__()">
          <svg viewBox="0 0 18 18" width="15" height="15"><path d="M7 3 H4.5 A1.5 1.5 0 0 0 3 4.5 V13.5 A1.5 1.5 0 0 0 4.5 15 H7 M11.5 12.5 L15 9 L11.5 5.5 M6.5 9 H14.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>`;

  return html
    .replace('<link rel="stylesheet" href="css/styles.css" />', () => `<style>${css}</style>`)
    .replace('<button class="icon-btn" id="btn-theme"', () => `${signOutBtn}\n        <button class="icon-btn" id="btn-theme"`)
    .replace(
      '<script type="module" src="js/app.js"></script>',
      () => `<script type="module">\n${bundledJs}\n</script>`
    );
}

let cachedAuthBundleHtml = null;
function getAuthBundleHtml() {
  if (!cachedAuthBundleHtml) cachedAuthBundleHtml = buildAuthenticatedBundle();
  return cachedAuthBundleHtml;
}
const LOGIN_HTML = fs.readFileSync(path.join(__dirname, 'login.html'), 'utf8');

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Preserve window.opener across Google Sign-In popups
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// Serve same-origin authDomain on authorized Cloud Run hosts (eliminates cross-origin sessionStorage partitioning)
function getClientFirebaseConfig(req) {
  if (!firebaseCfg) return null;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const isCloudRun = host.endsWith('.run.app') || host.endsWith('.cloud.run');
  if (!isLocal && isCloudRun) {
    return { ...firebaseCfg, authDomain: host };
  }
  return firebaseCfg;
}

app.get('/__/firebase/init.json', (req, res) => {
  const cfg = getClientFirebaseConfig(req);
  if (!cfg) return res.status(503).json({ error: 'Firebase config not provisioned' });
  res.json(cfg);
});

// Transparent reverse proxy for Firebase Auth helper routes (Option 3 best practice)
const FIREBASE_HOST = firebaseCfg?.projectId ? `https://${firebaseCfg.projectId}.firebaseapp.com` : null;
if (FIREBASE_HOST) {
  app.use(['/__/auth', '/__/firebase'], async (req, res) => {
    try {
      const targetUrl = `${FIREBASE_HOST}${req.originalUrl}`;
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (!v) continue;
        const lk = k.toLowerCase();
        if (['host', 'connection', 'content-length', 'accept-encoding'].includes(lk)) continue;
        headers.set(k, Array.isArray(v) ? v.join(', ') : v);
      }
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers,
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : req,
        duplex: ['GET', 'HEAD'].includes(req.method) ? undefined : 'half',
        redirect: 'manual',
      });
      res.status(upstream.status);
      upstream.headers.forEach((val, key) => {
        const lk = key.toLowerCase();
        if (['content-encoding', 'content-length', 'transfer-encoding', 'set-cookie'].includes(lk)) return;
        res.setHeader(key, val);
      });
      if (typeof upstream.headers.getSetCookie === 'function') {
        const cookies = upstream.headers.getSetCookie();
        if (cookies.length) res.setHeader('set-cookie', cookies);
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch (err) {
      res.status(502).send('Auth proxy error');
    }
  });
}

app.get('/healthz', (_req, res) => res.status(200).json({ ok: true }));

app.get('/firebase-config.json', (req, res) => {
  const cfg = getClientFirebaseConfig(req);
  if (!cfg) return res.status(503).json({ error: 'Firebase config not provisioned' });
  res.json(cfg);
});

// Serve @googlemaps/js-api-loader for client ES module importmap
app.use(
  '/vendor/js-api-loader',
  express.static(path.join(__dirname, 'node_modules/@googlemaps/js-api-loader/dist'), {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    },
  })
);

async function requireAuthorizedUser(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Missing Firebase ID token' });
  }
  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || (ALLOWED_EMAILS.size > 0 && !ALLOWED_EMAILS.has(email))) {
      return res.status(403).json({ error: 'Not authorized', email });
    }
    req.authUser = decoded;
    return next();
  } catch (_err) {
    return res.status(401).json({ error: 'Invalid or expired Firebase ID token' });
  }
}

const DAM_LOCATIONS = {
  bhakra:      { lat: 31.4107, lon: 76.4328, start: [31.4062, 76.4285], end: [31.4152, 76.4375], zoom: 14 },
  pong:        { lat: 31.9714, lon: 75.9467, start: [31.9655, 75.9410], end: [31.9785, 75.9535], zoom: 13 },
  pandoh:      { lat: 31.6714, lon: 77.0669, start: [31.6682, 77.0630], end: [31.6746, 77.0708], zoom: 15 },
  sundernagar: { lat: 31.5310, lon: 76.8900, start: [31.5255, 76.8855], end: [31.5365, 76.8945], zoom: 15 },
  nangal:      { lat: 31.3705, lon: 76.3726, start: [31.3672, 76.3690], end: [31.3740, 76.3765], zoom: 15 },
};

const elevationCache = new Map();
const weatherCache = new Map();
const staticMapCache = new Map();

app.get('/api/app', requireAuthorizedUser, (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(getAuthBundleHtml());
});

app.get('/api/maps-config', requireAuthorizedUser, (_req, res) => {
  const apiKey = process.env.GOOGLE_MAPS_CLIENT_KEY || '';
  if (!apiKey) {
    return res.status(503).json({ error: 'GOOGLE_MAPS_CLIENT_KEY not configured' });
  }
  return res.json({ apiKey, solutionId: GMP_SOLUTION_ID });
});

app.get('/api/elevation-profile', requireAuthorizedUser, async (req, res) => {
  const damId = String(req.query.damId || 'bhakra');
  const loc = DAM_LOCATIONS[damId];
  if (!loc) return res.status(400).json({ error: 'Unknown damId' });

  const cached = elevationCache.get(damId);
  if (cached && Date.now() - cached.ts < 7 * 24 * 3600 * 1000) {
    return res.json(cached.data);
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY || '';
  if (!apiKey) return res.status(503).json({ error: 'GOOGLE_MAPS_API_KEY not configured' });

  try {
    const pathParam = `${loc.start[0]},${loc.start[1]}|${loc.end[0]},${loc.end[1]}`;
    const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
    url.searchParams.set('path', pathParam);
    url.searchParams.set('samples', '32');
    url.searchParams.set('key', apiKey);

    const upstream = await fetch(url.toString(), {
      headers: { 'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID },
    });
    const json = await upstream.json();
    if (!upstream.ok || json.status !== 'OK') {
      return res.status(502).json({
        error: json.error_message || `Elevation API ${json.status || upstream.status}`,
        status: json.status || 'ERROR',
      });
    }
    const elevations = json.results.map((r) => r.elevation);
    const data = {
      damId,
      source: 'Google Maps Elevation API',
      samples: json.results.map((r, idx) => ({
        idx,
        elevationM: r.elevation,
        elevationFt: r.elevation / 0.3048,
        resolutionM: r.resolution ?? null,
        lat: r.location.lat,
        lng: r.location.lng,
      })),
      minM: Math.min(...elevations),
      maxM: Math.max(...elevations),
      fetchedAt: new Date().toISOString(),
    };
    elevationCache.set(damId, { ts: Date.now(), data });
    return res.json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Elevation proxy failed' });
  }
});

app.get('/api/satellite-image', requireAuthorizedUser, async (req, res) => {
  const damId = String(req.query.damId || 'bhakra');
  const maptype = ['satellite', 'hybrid', 'terrain', 'roadmap'].includes(String(req.query.maptype))
    ? String(req.query.maptype)
    : 'hybrid';
  const loc = DAM_LOCATIONS[damId];
  if (!loc) return res.status(400).json({ error: 'Unknown damId' });

  const zoom = Math.max(10, Math.min(18, Number(req.query.zoom) || loc.zoom));
  const cacheKey = `${damId}:${maptype}:${zoom}`;
  const cached = staticMapCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 3600 * 1000) {
    res.setHeader('Content-Type', cached.contentType);
    return res.status(200).send(cached.buf);
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY || '';
  if (!apiKey) return res.status(503).json({ error: 'GOOGLE_MAPS_API_KEY not configured' });

  try {
    const url = new URL('https://maps.googleapis.com/maps/api/staticmap');
    url.searchParams.set('center', `${loc.lat},${loc.lon}`);
    url.searchParams.set('zoom', String(zoom));
    url.searchParams.set('size', '640x360');
    url.searchParams.set('scale', '2');
    url.searchParams.set('maptype', maptype);
    url.searchParams.append('markers', `color:cyan|label:${damId[0].toUpperCase()}|${loc.lat},${loc.lon}`);
    url.searchParams.set('key', apiKey);
    url.searchParams.set('solution_id', GMP_SOLUTION_ID);

    const upstream = await fetch(url.toString());
    if (!upstream.ok) {
      return res.status(502).json({ error: `Static Maps API HTTP ${upstream.status}` });
    }
    const contentType = upstream.headers.get('content-type') || 'image/png';
    const buf = Buffer.from(await upstream.arrayBuffer());
    staticMapCache.set(cacheKey, { ts: Date.now(), contentType, buf });
    res.setHeader('Content-Type', contentType);
    return res.status(200).send(buf);
  } catch (err) {
    return res.status(502).json({ error: 'Static satellite map proxy failed' });
  }
});

app.get('/api/weather', requireAuthorizedUser, async (req, res) => {
  const damId = String(req.query.damId || 'bhakra');
  const loc = DAM_LOCATIONS[damId];
  if (!loc) return res.status(400).json({ error: 'Unknown damId' });

  const cached = weatherCache.get(damId);
  if (cached && Date.now() - cached.ts < 15 * 60 * 1000) {
    return res.json(cached.data);
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY || '';
  let googleWeatherStatus = apiKey ? 'UNCHECKED' : 'NO_KEY';
  let googleCurrent = null;
  let googleDaily = null;
  let googleAlerts = [];

  if (apiKey) {
    try {
      const gCurUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
      gCurUrl.searchParams.set('key', apiKey);
      gCurUrl.searchParams.set('location.latitude', String(loc.lat));
      gCurUrl.searchParams.set('location.longitude', String(loc.lon));
      gCurUrl.searchParams.set('unitsSystem', 'METRIC');

      const gRes = await fetch(gCurUrl.toString(), {
        headers: { 'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID },
      });
      if (gRes.ok) {
        googleWeatherStatus = 'OK';
        googleCurrent = await gRes.json();

        const gDayUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
        gDayUrl.searchParams.set('key', apiKey);
        gDayUrl.searchParams.set('location.latitude', String(loc.lat));
        gDayUrl.searchParams.set('location.longitude', String(loc.lon));
        gDayUrl.searchParams.set('days', '7');
        gDayUrl.searchParams.set('unitsSystem', 'METRIC');

        const gAlertUrl = new URL('https://weather.googleapis.com/v1/publicAlerts:lookup');
        gAlertUrl.searchParams.set('key', apiKey);
        gAlertUrl.searchParams.set('location.latitude', String(loc.lat));
        gAlertUrl.searchParams.set('location.longitude', String(loc.lon));

        const [dR, aR] = await Promise.all([
          fetch(gDayUrl.toString(), { headers: { 'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID } }),
          fetch(gAlertUrl.toString(), { headers: { 'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID } }),
        ]);
        if (dR.ok) googleDaily = await dR.json();
        if (aR.ok) {
          const aJson = await aR.json();
          googleAlerts = aJson.weatherAlerts || [];
        }
      } else {
        googleWeatherStatus = gRes.status === 403 ? 'REGION_UNAVAILABLE_IN_INDIA' : `HTTP_${gRes.status}`;
      }
    } catch (_e) {
      googleWeatherStatus = 'PROBE_ERROR';
    }
  }

  // Always fetch live Open-Meteo ECMWF Weather + GloFAS v4 River Discharge Ensemble (works globally incl. India)
  try {
    const omUrl = new URL('https://api.open-meteo.com/v1/forecast');
    omUrl.searchParams.set('latitude', String(loc.lat));
    omUrl.searchParams.set('longitude', String(loc.lon));
    omUrl.searchParams.set('current', 'temperature_2m,relative_humidity_2m,precipitation,rain,snowfall,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m');
    omUrl.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,rain_sum,snowfall_sum,precipitation_probability_max,wind_speed_10m_max,et0_fao_evapotranspiration');
    omUrl.searchParams.set('timezone', 'Asia/Kolkata');
    omUrl.searchParams.set('forecast_days', '7');

    const glofasUrl = new URL('https://flood-api.open-meteo.com/v1/flood');
    glofasUrl.searchParams.set('latitude', String(loc.lat));
    glofasUrl.searchParams.set('longitude', String(loc.lon));
    glofasUrl.searchParams.set('daily', 'river_discharge,river_discharge_mean,river_discharge_max,river_discharge_p75');
    glofasUrl.searchParams.set('forecast_days', '7');

    const [omRes, gfRes] = await Promise.all([
      fetch(omUrl.toString()),
      fetch(glofasUrl.toString()),
    ]);
    const omJson = omRes.ok ? await omRes.json() : null;
    const gfJson = gfRes.ok ? await gfRes.json() : null;

    const current = googleCurrent
      ? {
          tempC: googleCurrent.temperature?.degrees ?? null,
          humidityPct: googleCurrent.relativeHumidity ?? null,
          windKmh: googleCurrent.wind?.speed?.value ?? null,
          windCardinal: googleCurrent.wind?.direction?.cardinal ?? '',
          precipMm: googleCurrent.precipitation?.qpf?.quantity ?? 0,
          snowfallMm: googleCurrent.precipitation?.snowQpf?.quantity ?? 0,
          cloudCoverPct: googleCurrent.cloudCover ?? null,
          pressureHpa: googleCurrent.airPressure?.meanSeaLevelMillibars ?? null,
          condition: googleCurrent.weatherCondition?.description?.text ?? 'Clear',
          et0MmDay: omJson?.daily?.et0_fao_evapotranspiration?.[0] ?? null,
        }
      : {
          tempC: omJson?.current?.temperature_2m ?? null,
          humidityPct: omJson?.current?.relative_humidity_2m ?? null,
          windKmh: omJson?.current?.wind_speed_10m ?? null,
          windDirDeg: omJson?.current?.wind_direction_10m ?? null,
          precipMm: omJson?.current?.precipitation ?? 0,
          snowfallMm: (omJson?.current?.snowfall ?? 0) * 10,
          cloudCoverPct: omJson?.current?.cloud_cover ?? null,
          pressureHpa: omJson?.current?.surface_pressure ?? null,
          condition: omJson?.current?.precipitation > 0.2 ? 'Precipitation' : (omJson?.current?.cloud_cover > 60 ? 'Cloudy' : 'Fair'),
          et0MmDay: omJson?.daily?.et0_fao_evapotranspiration?.[0] ?? null,
        };

    const daily = (googleDaily?.forecastDays || omJson?.daily?.time || []).map((item, idx) => {
      if (googleDaily?.forecastDays) {
        return {
          date: `${item.displayDate.year}-${String(item.displayDate.month).padStart(2, '0')}-${String(item.displayDate.day).padStart(2, '0')}`,
          tempMaxC: item.maxTemperature?.degrees ?? null,
          tempMinC: item.minTemperature?.degrees ?? null,
          precipMm: item.daytimeForecast?.precipitation?.qpf?.quantity ?? 0,
          snowfallMm: 0,
          precipProbPct: item.daytimeForecast?.precipitation?.probability?.percent ?? 0,
          windMaxKmh: item.daytimeForecast?.wind?.speed?.value ?? null,
          et0Mm: omJson?.daily?.et0_fao_evapotranspiration?.[idx] ?? null,
          condition: item.daytimeForecast?.weatherCondition?.description?.text ?? '',
        };
      }
      return {
        date: item,
        tempMaxC: omJson.daily.temperature_2m_max?.[idx] ?? null,
        tempMinC: omJson.daily.temperature_2m_min?.[idx] ?? null,
        precipMm: omJson.daily.precipitation_sum?.[idx] ?? 0,
        snowfallMm: (omJson.daily.snowfall_sum?.[idx] ?? 0) * 10,
        precipProbPct: omJson.daily.precipitation_probability_max?.[idx] ?? 0,
        windMaxKmh: omJson.daily.wind_speed_10m_max?.[idx] ?? null,
        et0Mm: omJson.daily.et0_fao_evapotranspiration?.[idx] ?? null,
        condition: (omJson.daily.precipitation_sum?.[idx] ?? 0) > 2 ? 'Rain' : 'Fair',
      };
    });

    const glofasDaily = (gfJson?.daily?.time || []).map((date, idx) => ({
      date,
      dischargeM3s: gfJson.daily.river_discharge?.[idx] ?? null,
      dischargeMeanM3s: gfJson.daily.river_discharge_mean?.[idx] ?? null,
      dischargeMaxM3s: gfJson.daily.river_discharge_max?.[idx] ?? null,
      dischargeP75M3s: gfJson.daily.river_discharge_p75?.[idx] ?? null,
    }));

    const payload = {
      damId,
      fetchedAt: new Date().toISOString(),
      googleWeatherStatus,
      weatherSource: googleWeatherStatus === 'OK' ? 'Google Weather API' : 'Open-Meteo ECMWF/WMO (GMP Weather 403 in IN)',
      floodSource: glofasDaily.length ? 'Copernicus GloFAS v4 + Google Flood Hub' : 'Deterministic Basin Model',
      current,
      daily,
      glofasDaily,
      alerts: googleAlerts,
    };
    weatherCache.set(damId, { ts: Date.now(), data: payload });
    return res.json(payload);
  } catch (err) {
    return res.status(502).json({ error: 'Weather & Flood proxy failed' });
  }
});

const googleFloodCache = new Map();

/**
 * Google Flood Forecasting API v1 proxy (https://floodforecasting.googleapis.com/v1/)
 * Probes flashFloods:search & floodStatus:searchLatestFloodStatusByArea when GOOGLE_FLOOD_API_KEY
 * (or allowlisted GOOGLE_MAPS_API_KEY) is enabled, and always enriches with live GloFAS v4
 * river discharge ensemble + 7-day Open-Meteo precipitation so forecasts remain active.
 */
app.get('/api/google-flood', requireAuthorizedUser, async (req, res) => {
  const damId = String(req.query.damId || 'bhakra');
  const loc = DAM_LOCATIONS[damId];
  if (!loc) return res.status(400).json({ error: 'Unknown damId' });

  const cached = googleFloodCache.get(damId);
  if (cached && Date.now() - cached.ts < 15 * 60 * 1000) {
    return res.json(cached.data);
  }

  const floodKey = process.env.GOOGLE_FLOOD_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
  let googleFloodApiStatus = floodKey ? 'PROBING' : 'NO_KEY';
  let googleFlashFloods = [];
  let googleFloodStatuses = [];

  if (floodKey) {
    try {
      const ffUrl = new URL('https://floodforecasting.googleapis.com/v1/flashFloods:search');
      ffUrl.searchParams.set('key', floodKey);
      const fsUrl = new URL('https://floodforecasting.googleapis.com/v1/floodStatus:searchLatestFloodStatusByArea');
      fsUrl.searchParams.set('key', floodKey);

      const [ffRes, fsRes] = await Promise.all([
        fetch(ffUrl.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ regionCodes: ['IN'], pageSize: 25 }),
        }),
        fetch(fsUrl.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loop: {
              vertices: [
                { latitude: 30.8, longitude: 75.2 },
                { latitude: 30.8, longitude: 77.6 },
                { latitude: 32.4, longitude: 77.6 },
                { latitude: 32.4, longitude: 75.2 },
              ],
            },
            includeNonQualityVerified: true,
            pageSize: 50,
          }),
        }),
      ]);

      if (ffRes.ok || fsRes.ok) {
        googleFloodApiStatus = 'OK';
        if (ffRes.ok) {
          const ffJson = await ffRes.json();
          googleFlashFloods = ffJson.flashFloodEvents || [];
        }
        if (fsRes.ok) {
          const fsJson = await fsRes.json();
          googleFloodStatuses = fsJson.floodStatuses || [];
        }
      } else {
        const statusCode = fsRes.status || ffRes.status;
        googleFloodApiStatus = statusCode === 403 ? 'API_NOT_ENABLED_OR_PILOT_LOCKED' : `HTTP_${statusCode}`;
      }
    } catch (_err) {
      googleFloodApiStatus = 'PROBE_ERROR';
    }
  }

  // Always pair with live GloFAS v4 ensemble river discharge & Open-Meteo 7-day rain
  try {
    const glofasUrl = new URL('https://flood-api.open-meteo.com/v1/flood');
    glofasUrl.searchParams.set('latitude', String(loc.lat));
    glofasUrl.searchParams.set('longitude', String(loc.lon));
    glofasUrl.searchParams.set('daily', 'river_discharge,river_discharge_mean,river_discharge_max,river_discharge_p75');
    glofasUrl.searchParams.set('forecast_days', '7');

    const rainUrl = new URL('https://api.open-meteo.com/v1/forecast');
    rainUrl.searchParams.set('latitude', String(loc.lat));
    rainUrl.searchParams.set('longitude', String(loc.lon));
    rainUrl.searchParams.set('daily', 'precipitation_sum,precipitation_probability_max,temperature_2m_max');
    rainUrl.searchParams.set('timezone', 'Asia/Kolkata');
    rainUrl.searchParams.set('forecast_days', '7');

    const [gfRes, rainRes] = await Promise.all([
      fetch(glofasUrl.toString()),
      fetch(rainUrl.toString()),
    ]);
    const gfJson = gfRes.ok ? await gfRes.json() : null;
    const rainJson = rainRes.ok ? await rainRes.json() : null;

    const ensembleDaily = (gfJson?.daily?.time || []).map((date, idx) => ({
      date,
      dischargeM3s: gfJson.daily.river_discharge?.[idx] ?? null,
      meanM3s: gfJson.daily.river_discharge_mean?.[idx] ?? null,
      p75M3s: gfJson.daily.river_discharge_p75?.[idx] ?? null,
      maxM3s: gfJson.daily.river_discharge_max?.[idx] ?? null,
      rainMm: rainJson?.daily?.precipitation_sum?.[idx] ?? 0,
      rainProbPct: rainJson?.daily?.precipitation_probability_max?.[idx] ?? 0,
      tempMaxC: rainJson?.daily?.temperature_2m_max?.[idx] ?? null,
    }));

    const payload = {
      damId,
      fetchedAt: new Date().toISOString(),
      googleFloodApiStatus,
      floodHubUrl: `https://sites.research.google/floods/l/${loc.lat.toFixed(2)}/${loc.lon.toFixed(2)}/9`,
      activeFlashFloods: googleFlashFloods,
      googleFloodStatuses,
      ensembleDaily,
      dataSourceLabel: googleFloodApiStatus === 'OK'
        ? 'Google Flood Forecasting API v1 + GloFAS v4'
        : 'Google Flood Hub Links + Live GloFAS v4 Ensemble',
    };
    googleFloodCache.set(damId, { ts: Date.now(), data: payload });
    return res.json(payload);
  } catch (_err) {
    return res.status(502).json({ error: 'Flood forecasting proxy failed' });
  }
});

// Public route: ONLY the sign-in gate (no dashboard assets exposed publicly)
app.use((_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(LOGIN_HTML);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`BBMB HydroAtlas private server listening on 0.0.0.0:${PORT}`);
});
