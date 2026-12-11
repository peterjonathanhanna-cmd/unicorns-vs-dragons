import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Strip a trailing OS separator: fileURLToPath of a directory URL ends in "\"
// on Windows, which would otherwise make rootWithSep a double separator.
let root = fileURLToPath(new URL('..', import.meta.url));
if (root.endsWith('/') || root.endsWith('\\')) root = root.slice(0, -1);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.glsl': 'text/plain; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.ktx2': 'image/ktx2',
  '.hdr': 'image/vnd.radiance',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function fileFor(urlPath) {
  let pathname = decodeURIComponent(urlPath.split('?')[0]);
  if (pathname.includes('\0')) return null;
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(root, `.${pathname}`);
  const rootWithSep = root.endsWith(sep) ? root : root + sep;
  if (file !== root && !file.startsWith(rootWithSep)) return null;
  return file;
}

// The port file and port come from the environment. A path on the command
// line is split on spaces (this folder is "AI Games"), and the server then
// never starts.
const portFile = process.env.UVD_PORTFILE || '';
const preferredPort = Number(process.env.UVD_PORT || 8765);

const onRequest = async (req, res) => {
  try {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end();
      return;
    }
    const file = fileFor(req.url || '/');
    if (!file) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    const data = await readFile(file);
    const type = types[extname(file).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': data.length,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache',
    });
    if (method === 'HEAD') res.end();
    else res.end(data);
  } catch (error) {
    const missing = error && error.code === 'ENOENT';
    res.writeHead(missing ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(missing ? 'Not found' : 'Error');
  }
};

function listen(port, fallback) {
  const server = createServer(onRequest);
  server.on('error', (error) => {
    if (error && error.code === 'EADDRINUSE' && fallback) {
      console.error(`Port ${port} is busy. Trying another.`);
      listen(0, false);
      return;
    }
    console.error(error && error.stack ? error.stack : error);
    process.exit(1);
  });
  // 127.0.0.1, not "localhost": on many PCs localhost is IPv6 (::1) and a
  // browser opened to localhost never reaches a server bound only to IPv4.
  server.listen(port, '127.0.0.1', () => {
    const actual = server.address().port;
    console.log(`http://127.0.0.1:${actual}/`);
    if (portFile) {
      try { writeFileSync(portFile, String(actual)); } catch (error) { console.error(error); }
    }
  });
}

listen(Number.isInteger(preferredPort) && preferredPort > 0 ? preferredPort : 8765, true);
