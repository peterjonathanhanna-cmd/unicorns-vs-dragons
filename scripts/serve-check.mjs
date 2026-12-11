// One-shot check of the static server's file resolution and MIME types.
// The sandbox here blocks any real socket, so the request handling is
// exercised by calling fileFor-style logic directly against the URL paths.
import { access } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

let root = fileURLToPath(new URL('..', import.meta.url));
if (root.endsWith('/') || root.endsWith('\\')) root = root.slice(0, -1);

function fileFor(urlPath) {
  let pathname = decodeURIComponent(urlPath.split('?')[0]);
  if (pathname.includes('\0')) return null;
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(root, `.${pathname}`);
  const rootWithSep = root.endsWith(sep) ? root : root + sep;
  if (file !== root && !file.startsWith(rootWithSep)) return null;
  return file;
}

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glb': 'model/gltf-binary' };
const paths = [
  ['/', 200],
  ['/index.html', 200],
  ['/vendor/three.module.js', 200],
  ['/vendor/three.core.js', 200],
  ['/vendor/examples/jsm/controls/OrbitControls.js', 200],
  ['/vendor/examples/jsm/loaders/GLTFLoader.js', 200],
  ['/assets/models/unicorn/king.glb', 200],
  ['/src/ai.worker.js', 200],
  ['/../outside.txt', 403],
  ['/nope.js', 404],
];
let bad = 0;
for (const [p, want] of paths) {
  const file = fileFor(p);
  let status;
  if (!file) status = 403;
  else {
    try { await access(file); status = 200; } catch { status = 404; }
  }
  const ok = status === want;
  if (!ok) bad += 1;
  console.log(ok ? 'OK ' : 'BAD', p, status, file ? types[extname(file).toLowerCase()] || '?' : '');
}
console.log(bad ? `${bad} failures` : 'all good');
process.exit(bad ? 1 : 0);