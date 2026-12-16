// Run with Node 24. The local server never persists accounts or calls live AI.
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

if (process.env.VERCEL) throw new Error('Run only on localhost.');
process.env.FOLIO_DEV_MEMORY = '1';
process.env.FOLIO_LIVE_AI = '0';

const root = await realpath(new URL('../', import.meta.url));
const port = Number(process.env.PORT || 4188);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
const origin = 'http://localhost:' + port;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp':'image/webp',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};
const files = /^(?:index\.html|folio\.svg|(?:landing|studio|story)\.(?:css|js)|(?:profile|account|export)\.js|images\/[a-z0-9_-]+\.webp|images\/ai\/[a-z0-9_-]+\.svg|fonts\/[a-z0-9_-]+\.(?:woff2|txt))$/i;

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status = code => { res.statusCode = code; return res };
  res.json = value => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(value));
  };
  try {
    if (!['localhost:' + port, '127.0.0.1:' + port].includes(req.headers.host)) return res.status(403).end();
    const url = new URL(req.url, origin);
    const api = url.pathname.match(/^\/api\/(import|insights|account|creator)$/);
    const asset = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!api && !files.test(asset)) return res.status(404).end();
    const path = await realpath(resolve(root, api ? 'api/' + api[1] + '.js' : asset));
    if (!path.startsWith(root + sep)) return res.status(404).end();
    if (api) {
      req.query = Object.fromEntries(url.searchParams);
      if (req.method === 'POST') {
        let buffer = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          buffer += chunk;
          if (buffer.length > 640 * 1024) return res.status(413).json({error:'Request too large'});
        }
        try { req.body = JSON.parse(buffer || '{}') }
        catch { return res.status(400).json({error:'Invalid JSON'}) }
      }
      const {default: handler} = await import(pathToFileURL(path));
      return await handler(req, res);
    }
    if (!['GET','HEAD'].includes(req.method)) return res.status(405).end();
    res.setHeader('Content-Type', types[extname(path).toLowerCase()]);
    res.end(await readFile(path));
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).end();
    console.error('Local preview error',error.name,error.code);
    if (!res.headersSent) res.status(500).json({error:'Local preview failed.'});
    else res.end();
  }
}).listen(port,'127.0.0.1',() => console.log('Folio dev server ready at ' + origin + '/'));
