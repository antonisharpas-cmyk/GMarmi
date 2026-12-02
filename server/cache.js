// Small in memory cache for the public content API. Content only changes through the admin,
// so every admin change clears it; a short lifetime is kept as a safety net.
const store = new Map();
const TTL = 60 * 1000;
export function clearCache() { store.clear(); }
export function cached(req, res, next) {
  if (req.method !== 'GET') return next();
  const key = req.originalUrl;
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TTL) {
    res.set('Cache-Control', 'no-cache').set('X-Cache', 'HIT');
    return res.status(hit.status).json(hit.body);
  }
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200 && store.size < 500) store.set(key, { at: Date.now(), status: 200, body });
    return json(body);
  };
  next();
}
