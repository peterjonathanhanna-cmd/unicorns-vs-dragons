# Unicorns vs Dragons

A 3D chess game (unicorns vs dragons) built for Genex. It includes local play against the
dragon AI, online play, a music shop and playlist, and a Learn (teaching) mode for young beginners.

## Requirements

- Node.js (LTS) or, for playing only, Python 3.
- A modern browser with WebGL.

## Play locally

- **Windows:** double-click `Play Unicorns vs Dragons.bat`. It starts a small local server
  (minimized) and opens the game in your browser. See `HOW-TO-PLAY.md`.
- **Any OS:** from this folder run

  ```
  node scripts/static-server.mjs
  ```

  (or `python3 scripts/static-server.py`) and open http://127.0.0.1:8765/ in a browser.
  Do not open `index.html` directly from the file system; the browser blocks the game modules.

## Install dependencies and build the hosted copy

```
npm install
npm run build      # writes the hosted copy into dist/
```

`build-deps/` holds a copy of the build and runtime packages (esbuild, the Genex SDK and
multiplayer libraries) so the build also works where `npm install` is unavailable. The
bundled esbuild binary in `build-deps/` is for Windows x64; on other systems run `npm install`.

## Tests

```
node scripts/perft.mjs          # chess rules
node scripts/teach-test.mjs     # teaching mode
node scripts/chess-points-test.mjs
node scripts/online-test.mjs
```

## Layout

- `index.html` - the game page
- `src/` - game code (rules, AI worker, board, pieces, play, online, shop, music, teach)
- `assets/models/` - 3D piece models (.glb); `assets/models/source/` holds the originals
- `assets/audio/` - music tracks and the default playlist
- `vendor/` - three.js
- `scripts/` - local server, build, model optimization and tests
- `AGENTS.md` - notes for AI coding agents working on this game

All assets are stored directly in the repository (no Git LFS needed), even though
`.gitattributes` lists LFS rules.
