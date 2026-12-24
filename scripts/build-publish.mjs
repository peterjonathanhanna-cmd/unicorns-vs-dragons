// Builds the hosted copy of the game into dist/ (what "npx genex preview" uploads).
//   npm run build
//
// dist/ gets ONLY what the live game loads: index.html, one bundled script
// (game + Genex sign-in + online play), the AI worker, vendor/ (three.js),
// the unicorn_anim and dragon models, and the music (shop tracks and
// assets/audio/default_playlist/). The unused
// assets/models/source/ and assets/models/unicorn/ folders stay out.
// The local play button (Play Unicorns vs Dragons.bat) never uses any of this.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

console.error('build-publish start');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Studio copies this folder without node_modules, and npm install there is
// killed before it finishes, so the hosted build never starts. The same
// packages live in build-deps and travel with the game.
const dist = join(root, 'dist');
const MARK = '.uvd-build';
const MAX_FILE = 95 * 1024 * 1024;
const MAX_TOTAL = 500 * 1024 * 1024;

// dist/ is output only. Clear it only if an earlier build of ours made it.
if (existsSync(dist)) {
  const ours = existsSync(join(dist, MARK));
  if (!ours && readdirSync(dist).length) {
    console.error('dist/ already has files that this build did not make. Move them away first.');
    process.exit(1);
  }
  rmSync(dist, { recursive: true, force: true });
}
mkdirSync(join(dist, 'src'), { recursive: true });
writeFileSync(join(dist, MARK), 'made by scripts/build-publish.mjs\n');

// src/genex.config.ts is written by "genex init". Until then, build with a local-test stub so
// the page can still be checked; the build says so loudly.
const hasConfig = existsSync(join(root, 'src', 'genex.config.ts')) || existsSync(join(root, 'src', 'genex.config.js'));
const stub = {
  name: 'genex-config-stub',
  setup(b) {
    if (hasConfig) return;
    b.onResolve({ filter: /genex\.config$/ }, () => ({ path: 'genex-config-stub', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
      loader: 'js',
      contents: "export const GENEX = { slug: 'unicorns-vs-dragons', apiUrl: 'https://api.genex.games', dashboardOrigins: ['https://genex.games'] };",
    }));
  },
};
if (!hasConfig) console.warn('NOTE: src/genex.config.ts not found - run "npx genex init" first. Built with a local-test stub.');

// Esbuild walks parent folders looking for node_modules. A locked-down
// folder above this game denies that read and the bundle never starts.
// Resolve here, inside the project, and do not ask the parent folders.
function resolveSource(abs) {
  if (existsSync(abs) && statSync(abs).isFile()) return abs;
  for (const ext of ['.ts', '.tsx', '.mjs', '.js', '.cjs', '.json']) {
    if (existsSync(abs + ext) && statSync(abs + ext).isFile()) return abs + ext;
  }
  for (const ext of ['.ts', '.mjs', '.js', '.cjs']) {
    const index = join(abs, 'index' + ext);
    if (existsSync(index)) return index;
  }
  return null;
}

const CONDITIONS = ['browser', 'import', 'module', 'default', 'require'];

function pickTarget(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  for (const cond of CONDITIONS) {
    if (value[cond] == null) continue;
    const found = pickTarget(value[cond]);
    if (found) return found;
  }
  return null;
}

function findPackageDir(spec, fromDir) {
  const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
  const sub = spec.slice(name.length).replace(/^\//, '');
  const bases = [];
  let dir = fromDir || root;
  while (true) {
    bases.push(join(dir, 'node_modules'));
    if (dir === root) break;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  bases.push(join(root, 'build-deps'));
  for (const base of bases) {
    const pkgDir = join(base, name);
    if (existsSync(join(pkgDir, 'package.json'))) return { pkgDir, sub: sub ? `./${sub}` : '.' };
  }
  return null;
}

function resolvePackage(spec, fromDir) {
  const found = findPackageDir(spec, fromDir);
  if (!found) return null;
  const pkg = JSON.parse(readFileSync(join(found.pkgDir, 'package.json'), 'utf8'));
  let rel = null;
  if (pkg.exports) {
    rel = pickTarget(pkg.exports[found.sub]);
    if (!rel) {
      for (const key of Object.keys(pkg.exports)) {
        if (!key.includes('*')) continue;
        const star = key.indexOf('*');
        const pre = key.slice(0, star);
        const post = key.slice(star + 1);
        if (!found.sub.startsWith(pre) || !found.sub.endsWith(post)) continue;
        const mid = found.sub.slice(pre.length, found.sub.length - post.length);
        const target = pickTarget(pkg.exports[key]);
        if (target) {
          rel = target.replace('*', mid);
          break;
        }
      }
    }
  }
  if (!rel && found.sub === '.') rel = (pkg.browser && typeof pkg.browser === 'string' && pkg.browser) || pkg.module || pkg.main;
  if (!rel) return null;
  return resolveSource(join(found.pkgDir, rel));
}

const NODE_BUILTIN = /^(node:)?(assert|buffer|child_process|cluster|console|constants|crypto|dgram|dns|domain|events|fs|http|http2|https|module|net|os|path|perf_hooks|process|punycode|querystring|readline|repl|stream|string_decoder|sys|timers|tls|tty|url|util|v8|vm|wasi|worker_threads|zlib)$/;

const localResolve = {
  name: 'local-resolve',
  setup(b) {
    b.onResolve({ filter: /.*/ }, (args) => {
      // The hosted page cannot rely on an absolute /vendor import map.
      // A host that answers that path leaves the module hanging and the
      // board stays on the loading screen. Bundle the game's own three.
      if (args.path === 'three' || args.path.startsWith('three/addons/')) {
        const rel = args.path === 'three'
          ? join(root, 'vendor', 'three.module.js')
          : join(root, 'vendor', 'jsm', args.path.slice('three/addons/'.length));
        const file = resolveSource(rel);
        if (!file) return { errors: [{ text: 'Cannot find ' + args.path }] };
        return { path: file };
      }
      if (NODE_BUILTIN.test(args.path)) return { path: args.path, external: true };
      if (args.path.startsWith('.') || isAbsolute(args.path)) {
        const abs = isAbsolute(args.path) ? args.path : resolve(args.resolveDir || root, args.path);
        const file = resolveSource(abs);
        if (!file) return { errors: [{ text: 'Cannot find ' + args.path }] };
        return { path: file };
      }
      const file = resolvePackage(args.path, args.resolveDir || root);
      if (!file) return { errors: [{ text: 'Cannot find package ' + args.path }] };
      return { path: file };
    });
  },
};

function firstFile(paths) {
  return paths.find((file) => existsSync(file)) || null;
}

const esbuildJs = firstFile([
  join(root, 'node_modules', 'esbuild', 'lib', 'main.js'),
  join(root, 'build-deps', 'esbuild', 'lib', 'main.js'),
]);
const esbuildExe = firstFile([
  join(root, 'node_modules', '@esbuild', 'win32-x64', 'esbuild.exe'),
  join(root, 'build-deps', '@esbuild', 'win32-x64', 'esbuild.exe'),
]);
if (!esbuildJs || !esbuildExe) {
  console.error('Could not load esbuild. build-deps is missing.');
  process.exit(1);
}
process.env.ESBUILD_BINARY_PATH = esbuildExe;

let build;
try {
  ({ build } = await import(pathToFileURL(esbuildJs).href));
} catch (error) {
  console.error('Could not load esbuild.');
  console.error(error && error.stack || error);
  process.exit(1);
}

try {
await build({
  entryPoints: [join(root, 'src', 'publish-entry.js')],
  outfile: join(dist, 'src', 'app.js'),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  plugins: [stub, localResolve],
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
});
} catch (error) {
  console.error('Bundle failed.');
  console.error(error && error.stack || error);
  process.exit(1);
}

// The page: same index.html, started from the bundle.
let html = readFileSync(join(root, 'index.html'), 'utf8');
const from = '<script type="module" src="/src/main.js"><\/script>';
if (!html.includes(from)) throw new Error('index.html no longer has the main.js script tag this build rewrites');
html = html.replace(from, '<script type="module" src="./src/app.js"><\/script>');
html = html.replace(/\s*<script type="module">\s*\/\/ This preview fetches the game[\s\S]*?<\/script>/, '');
html = html.replace(
  /<script>\s*\(function \(\) \{\s*var root = '\/vendor\/';[\s\S]*?<\/script>/,
  '',
);
writeFileSync(join(dist, 'index.html'), html);

// Files the game loads at run time that are not in the bundle.
const copy = (rel) => cpSync(join(root, rel), join(dist, rel), { recursive: true });
for (const rel of [
  'src/ai.worker.js',
  'src/rules.js',
  'src/teach.js',
  'vendor',
  'assets/models/unicorn_anim',
  'assets/models/dragon',
  'assets/audio',
]) copy(rel);
if (existsSync(join(root, 'cover.jpg'))) copy('cover.jpg');
if (existsSync(join(root, 'cover.ico'))) copy('cover.ico');

// The free hall playlist is part of assets/audio, copied above. Fail the build
// if a manifest entry did not land in dist, so the preview never ships a gap.
const playlistManifest = join(dist, 'assets', 'audio', 'default_playlist', 'manifest.json');
if (!existsSync(playlistManifest)) {
  console.error('MISSING default playlist manifest in dist/assets/audio/default_playlist/');
  process.exit(1);
}
const playlist = JSON.parse(readFileSync(playlistManifest, 'utf8'));
const playlistTracks = Array.isArray(playlist) ? playlist : playlist.tracks;
if (!playlistTracks || !playlistTracks.length) {
  console.error('Default playlist manifest has no tracks');
  process.exit(1);
}
const playlistMissing = playlistTracks.filter((entry) => !entry || !entry.file || !existsSync(join(dist, 'assets', 'audio', 'default_playlist', entry.file)));
if (playlistMissing.length) {
  console.error('MISSING playlist tracks: ' + playlistMissing.map((entry) => entry && entry.file).join(', '));
  process.exit(1);
}
console.log('default playlist: ' + playlistTracks.length + ' tracks');

// Check: every model the game names is there, nothing is too big for Genex.
const config = readFileSync(join(root, 'src', 'config.js'), 'utf8').split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');
const missing = [...config.matchAll(/'(assets\/[^']+)'/g)].map((m) => m[1]).filter((p) => !existsSync(join(dist, p)));
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else files.push({ path: relative(dist, full).replaceAll('\\', '/'), size: statSync(full).size });
  }
})(dist);
const total = files.reduce((sum, f) => sum + f.size, 0);
const big = files.filter((f) => f.size > MAX_FILE);
const mb = (n) => (n / 1024 / 1024).toFixed(1) + ' MB';
console.log('dist/: ' + files.length + ' files, ' + mb(total));
for (const dir of ['assets/models/unicorn_anim', 'assets/models/dragon', 'assets/audio', 'vendor', 'src']) {
  const sum = files.filter((f) => f.path.startsWith(dir + '/')).reduce((s, f) => s + f.size, 0);
  console.log('  ' + dir + ': ' + mb(sum));
}
if (missing.length) { console.error('MISSING model files: ' + missing.join(', ')); process.exit(1); }
if (big.length) { console.error('Files over the 95 MB limit: ' + big.map((f) => f.path).join(', ')); process.exit(1); }
if (total > MAX_TOTAL) { console.error('dist/ is over the 500 MB limit'); process.exit(1); }
console.log('build ok');
