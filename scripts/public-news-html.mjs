import { loadEnv } from 'vite';
import publicNews from '../api/public-news.js';
export default function publicNewsHTML() {
  return { name: 'public-news-html', configureServer(server) {
    const config = loadEnv(server.config.mode, server.config.root, '');
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, 'http://vite.local');
      const match = url.pathname.match(/^\/news\/([^/]+)\/?$/);
      if (!match || !req.headers.accept?.includes('text/html')) return next();
      process.env.NEWS_API_ORIGIN ||= config.NEWS_API_ORIGIN || config.VITE_BACK_END_BASE_URL;
      req.query = { slug: decodeURIComponent(match[1]) };
      res.status = code => { res.statusCode = code; return res; };
      res.send = body => res.end(body);
      await publicNews(req, res);
    });
  }};
}
