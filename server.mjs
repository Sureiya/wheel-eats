#!/usr/bin/env node
/**
 * Tiny zero-dependency static server for the production build in ./dist.
 * Listens on 127.0.0.1:4173 by default so it can sit behind Tailscale Funnel
 * (or any reverse proxy) without exposing anything else on the machine.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('./dist', import.meta.url)));
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    ...headers,
  });
  res.end(body);
}

async function resolveFile(pathname) {
  const decoded = decodeURIComponent(pathname);
  const candidate = resolve(join(ROOT, decoded === '/' ? '/index.html' : decoded));
  if (candidate !== ROOT && !candidate.startsWith(ROOT + sep)) return null;
  try {
    const info = await stat(candidate);
    if (info.isFile()) return { file: candidate, size: info.size };
    if (info.isDirectory()) {
      const index = join(candidate, 'index.html');
      const indexInfo = await stat(index);
      if (indexInfo.isFile()) return { file: index, size: indexInfo.size };
    }
  } catch {
    // Not found — fall through.
  }
  return null;
}

const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      send(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      return;
    }
    const url = new URL(req.url || '/', 'http://localhost');
    let resolved = await resolveFile(url.pathname);
    let spaFallback = false;

    // Single-page app fallback for extension-less paths that aren't real files.
    if (!resolved && !extname(url.pathname)) {
      resolved = await resolveFile('/index.html');
      spaFallback = true;
    }
    if (!resolved) {
      send(res, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
      return;
    }

    const data = await readFile(resolved.file);
    const ext = extname(resolved.file).toLowerCase();
    const isHashedAsset = url.pathname.startsWith('/assets/') && !spaFallback;
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': data.byteLength,
      'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    if (req.method === 'HEAD') {
      res.writeHead(200, { 'X-Content-Type-Options': 'nosniff', ...headers });
      res.end();
      return;
    }
    res.writeHead(200, { 'X-Content-Type-Options': 'nosniff', ...headers });
    res.end(data);
  } catch (error) {
    send(res, 500, 'Internal Server Error', { 'Content-Type': 'text/plain; charset=utf-8' });
    console.error('Request failed:', error);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Wheel of Eats is serving ${ROOT} at http://${HOST}:${PORT}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
