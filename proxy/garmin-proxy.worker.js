// Valgfri CORS-proxy til Garmin Connect Personal API – kun nødvendig, hvis Garmin blokerer kald fra browseren.
//
// Deploy gratis på Cloudflare Workers (ca. 2 min.):
//   1. dash.cloudflare.com → Workers & Pages → Create → "Hello World" worker → navngiv fx "triquest-garmin".
//   2. "Edit code", erstat alt med denne fil, og tryk "Deploy".
//   3. Settings → Variables: tilføj ALLOWED_ORIGIN = https://sebastianbalslev.github.io  (din apps oprindelse).
//   4. Indsæt worker-adressen (fx https://triquest-garmin.<dit-navn>.workers.dev) som proxy-URL i TriQuest.
//
// Proxyen gemmer og logger intet. Din API-nøgle sendes fra din browser gennem proxyen til Garmin.
// Kun de stier, TriQuest bruger, videresendes.
const GARMIN = 'https://personal.connectapi.garmin.com';
const ALLOWED_PATHS = [
  /^\/personalapitoken-service\/personal-api\/personal-api-key\/token$/,
  /^\/activitylist-service\/activities\/search\/activities$/,
  /^\/activity-service\/activity\/[\w-]+$/,
  /^\/download-service\/files\/activity\/\d+$/,
];

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
    const okOrigin = allowed.length === 0 || allowed.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? origin || '*' : 'null',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Accept, Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!okOrigin) return new Response('Forbudt oprindelse', { status: 403, headers: cors });

    const url = new URL(request.url);
    if (!ALLOWED_PATHS.some((re) => re.test(url.pathname))) return new Response('Ikke tilladt', { status: 404, headers: cors });
    if (!['GET', 'POST'].includes(request.method)) return new Response('Metode ikke tilladt', { status: 405, headers: cors });

    const upstream = await fetch(GARMIN + url.pathname + url.search, {
      method: request.method,
      headers: {
        Authorization: request.headers.get('Authorization') || '',
        Accept: request.headers.get('Accept') || '*/*',
      },
    });
    const headers = new Headers(cors);
    headers.set('Content-Type', upstream.headers.get('Content-Type') || 'application/octet-stream');
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
