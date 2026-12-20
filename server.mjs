import { ingest } from "./server/leads.mjs";
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleGeminiApi } from './server/gemini.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

async function sendFile(res, filePath, method) {
  const data = await readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const isHashedAsset = filePath.startsWith(path.join(DIST_DIR, 'assets') + path.sep);
  const headers = {
    'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
    'Content-Length': data.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': isHashedAsset
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  };
  res.writeHead(200, headers);
  res.end(method === 'HEAD' ? undefined : data);
}

function sendText(res, status, text) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

const server = http.createServer(async (req, res) => {
  try {
    if ((req.url ?? '').startsWith('/api/')) {
      if (req.url === "/api/leads") return await ingest(req, res);
      const handled = await handleGeminiApi(req, res);
      if (handled) return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD, POST' });
      res.end('Method Not Allowed');
      return;
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      sendText(res, 400, 'Bad Request');
      return;
    }

    const resolved = path.resolve(DIST_DIR, '.' + pathname);
    const inDist =
      resolved === DIST_DIR || resolved.startsWith(DIST_DIR + path.sep);

    if (!inDist) {
      sendText(res, 403, 'Forbidden');
      return;
    }

    let target = resolved;
    let info = null;
    try {
      info = await stat(target);
    } catch {
      info = null;
    }

    if (info?.isDirectory()) {
      target = path.join(target, 'index.html');
      info = null;
      try {
        info = await stat(target);
      } catch {
        info = null;
      }
    }

    if (info?.isFile()) {
      await sendFile(res, target, req.method);
      return;
    }

    // SPA fallback for non-asset paths.
    if (!path.extname(pathname)) {
      try {
        await sendFile(res, path.join(DIST_DIR, 'index.html'), req.method);
        return;
      } catch {
        // fall through to 404
      }
    }

    sendText(res, 404, 'Not Found');
  } catch (error) {
    if (!res.headersSent) {
      sendText(
        res,
        500,
        error instanceof Error ? error.message : 'Internal Server Error'
      );
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ShadowSpark RevOps Console listening on http://0.0.0.0:${PORT}`);
});
