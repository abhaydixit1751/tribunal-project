// Local server that behaves like the Vercel deployment: public/ plus /api/tribunal.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import * as api from '../api/tribunal.js';

const PORT = Number(process.env.PORT ?? 3000);
const ROOT = join(process.cwd(), 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

async function handleApi(req, url) {
  const handler = api[req.method];
  if (!handler) return new Response('Method not allowed', { status: 405 });
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
  return handler(new Request(url, { method: req.method, body }));
}

async function handleStatic(url) {
  const path = normalize(join(ROOT, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  if (!path.startsWith(ROOT + sep)) return new Response('Not found', { status: 404 });
  try {
    return new Response(await readFile(path), { headers: { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

createServer(async (req, res) => {
  let response;
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    response = await (url.pathname === '/api/tribunal' ? handleApi(req, url) : handleStatic(url));
  } catch (error) {
    console.error(error);
    response = new Response('Server error', { status: 500 });
  }
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(PORT, '127.0.0.1', () => console.log(`Tribunal is at http://localhost:${PORT}`));
