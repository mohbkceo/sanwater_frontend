import process from 'node:process';
// Vercel's public article rewrite serves backend-rendered metadata and content.
// The ordinary Vite application and its static assets remain unchanged.
export default async function publicNews(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();
  const slug = req.query?.slug;
  const base = process.env.NEWS_API_ORIGIN || process.env.VITE_BACK_END_BASE_URL;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex,nofollow');
  if (typeof slug !== 'string' || !slug || slug.length > 250) return res.status(404).end();
  try {
    const target = new URL(`news/render/${encodeURIComponent(slug)}`, `${base.replace(/\/$/, '')}/`);
    if (!['http:', 'https:'].includes(target.protocol)) throw new Error();
    const upstream = await fetch(target, { signal: AbortSignal.timeout(12000), redirect: 'error' });
    const html = await upstream.text();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (upstream.ok) res.removeHeader('X-Robots-Tag');
    return res.status(upstream.status).send(html);
  } catch {
    return res.status(503).send('<!doctype html><title>News temporarily unavailable</title><main>News temporarily unavailable. Please retry.</main>');
  }
}
