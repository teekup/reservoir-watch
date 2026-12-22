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
const PORT = Number(process.env.PORT || 8080);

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

// Pre-build a single self-contained authenticated HTML bundle in memory at startup
function buildAuthenticatedBundle() {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, 'css', 'styles.css'), 'utf8');

  const moduleFiles = [
    'units.js',
    'data.js',
    'svg-gauges.js',
    'svg-cascade.js',
    'svg-dams.js',
    'svg-map.js',
    'svg-charts.js',
    'svg-ops.js',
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

const AUTH_BUNDLE_HTML = buildAuthenticatedBundle();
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

app.get('/api/app', async (req, res) => {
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
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(AUTH_BUNDLE_HTML);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired Firebase ID token' });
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
