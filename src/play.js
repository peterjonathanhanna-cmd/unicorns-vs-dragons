import * as THREE from 'three';
import { BOARD_SURFACE, squareCenter } from './board.js';
import { createEffects } from './effects.js';
import { spawnPiece } from './pieces.js';
import {
  applyAlg,
  createState,
  drawReason,
  legalAlgebraic,
  legalMoves as allLegal,
  sqToAlg,
  status,
  toFen,
  unmake,
} from './rules.js';

const FILES = 'abcdefgh';
const PROMO = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
const LETTER = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const ARC_MS = 420;
const ARC_HEIGHT = 0.42;

let tick = () => {};
let restoreCamera = () => {};
let shakeCamera = () => {};
let fitView = () => {};

export function refit() {
  fitView();
}

export function tickPlay(now) {
  tick(now);
}

export function prepareFrame(camera) {
  restoreCamera(camera);
}

export function finishFrame(camera, now) {
  shakeCamera(camera, now);
}

export function attachPlay({ scene, camera, controls, dom, pieces, templates }) {
  let game = createState();
  const history = [];
  const plies = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_SURFACE);
  const hitPoint = new THREE.Vector3();
  const markerRoot = new THREE.Group();
  markerRoot.name = 'move-markers';
  scene.add(markerRoot);

  const effects = createEffects(scene);
  restoreCamera = effects.restoreCamera;
  shakeCamera = (cam, now) => effects.shakeCamera(cam, now);

  const quietMat = new THREE.MeshBasicMaterial({
    color: 0xffe2a8,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const captureMat = new THREE.MeshBasicMaterial({
    color: 0xd42828,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const discGeo = new THREE.CircleGeometry(0.26, 28);
  discGeo.rotateX(-Math.PI / 2);
  const ringGeo = new THREE.RingGeometry(0.36, 0.44, 40);
  ringGeo.rotateX(-Math.PI / 2);

  const worker = new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' });
  let requestId = 0;
  let epoch = 0;
  let mode = 'unicorns';
  let selected = null;
  let busy = false;
  let thinking = false;
  let anim = null;
  let pointerDown = null;
  let promoFrom = null;
  let promoTo = null;
  let muted = false;

  const api = {
    scene,
    camera,
    pieces,
    state,
    move,
    undo,
    newGame,
    setMode,
    effect,
    lastEffect: null,
    legalMoves(square) {
      return legalAlgebraic(game, square);
    },
  };

  worker.onmessage = (event) => onAi(event.data || {});
  worker.onerror = (event) => {
    console.error(event.message || event);
    thinking = false;
    busy = false;
    refresh();
  };

  window.addEventListener('pointerdown', () => effects.unlock(), { capture: true });

  dom.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    pointerDown = { x: event.clientX, y: event.clientY };
  });
  dom.addEventListener('pointerup', (event) => {
    if (!pointerDown || event.button !== 0) return;
    const dx = event.clientX - pointerDown.x;
    const dy = event.clientY - pointerDown.y;
    pointerDown = null;
    if (dx * dx + dy * dy > 36) return;
    onBoardClick(event);
  });

  const promoEl = document.getElementById('promo');
  if (promoEl) {
    promoEl.addEventListener('click', (event) => {
      const button = event.target.closest('[data-piece]');
      if (!button || !promoFrom) return;
      const from = promoFrom;
      const to = promoTo;
      const letter = button.dataset.piece;
      hidePromo();
      move(from, to, letter);
    });
  }

  bind('new-game', () => newGame());
  bind('undo', () => undo());
  bind('mute', () => {
    muted = !muted;
    effects.setMuted(muted);
    const button = document.getElementById('mute');
    if (!button) return;
    button.textContent = muted ? 'Muted' : 'Sound';
    button.setAttribute('aria-pressed', String(muted));
  });
  const modes = document.getElementById('modes');
  if (modes) {
    modes.addEventListener('click', (event) => {
      const button = event.target.closest('[data-mode]');
      if (!button) return;
      setMode(button.dataset.mode);
    });
  }

  tick = (now) => {
    const wave = 1 + Math.sin(now * 0.006) * 0.08;
    for (const child of markerRoot.children) child.scale.setScalar(wave);
    effects.tick(now);
    if (anim) anim(now);
  };

  fitView = aimCamera;
  aimCamera();
  refresh();
  return api;

  function state() {
    return {
      fen: toFen(game),
      turn: game.turn === 'w' ? 'white' : 'black',
      status: status(game),
      history: history.map((item) => ({ ...item })),
    };
  }

  function effect(type) {
    const center = squareCenter(4, 3);
    const position = new THREE.Vector3(center.x, BOARD_SURFACE, center.z);
    const ok = effects.play(type, position, null);
    if (ok) api.lastEffect = effects.last;
    return ok;
  }

  function setMode(next) {
    if (next !== 'unicorns' && next !== 'dragons' && next !== 'two') return false;
    if (next === mode) return true;
    mode = next;
    newGame();
    return true;
  }

  function newGame() {
    requestId += 1;
    epoch += 1;
    thinking = false;
    busy = false;
    anim = null;
    selected = null;
    plies.length = 0;
    history.length = 0;
    clearMarkers();
    hidePromo();
    game = createState();
    rebuildPieces();
    aimCamera();
    refresh();
    if (aiTurn()) askAi();
  }

  function undo() {
    if (!plies.length) return false;
    if (busy && !thinking) return false;
    if (thinking) {
      requestId += 1;
      thinking = false;
      busy = false;
    }
    epoch += 1;
    anim = null;
    clearMarkers();
    hidePromo();
    selected = null;
    const human = mode === 'dragons' ? 'b' : 'w';
    let count = 1;
    if (mode !== 'two' && game.turn === human && plies.length >= 2) count = 2;
    for (let i = 0; i < count; i += 1) {
      unmake(game, plies.pop());
      history.pop();
    }
    rebuildPieces();
    busy = false;
    refresh();
    return true;
  }

  function move(from, to, promo) {
    if (busy) return false;
    const ended = status(game);
    if (ended === 'checkmate' || ended === 'stalemate' || ended === 'draw') return false;
    const options = allLegal(game);
    const result = applyAlg(game, from, to, promo);
    if (!result || result.needsPromo) return false;

    const san = toSan(options, result, status(game));
    history.push({ from, to, promo: result.promo || null, san });
    plies.push(result);
    clearMarkers();
    hidePromo();
    selected = null;
    busy = true;
    const token = epoch;
    refresh();
    anim = startArc(result, () => {
      if (token !== epoch) return;
      anim = null;
      settle(result);
      busy = false;
      refresh();
      if (aiTurn()) askAi();
    });
    return true;
  }

  function askAi() {
    thinking = true;
    busy = true;
    requestId += 1;
    refresh();
    worker.postMessage({
      id: requestId,
      fen: toFen(game),
      keyLog: game.keyLog,
      limitMs: 1500,
    });
  }

  function onAi(data) {
    if (data.id !== requestId) return;
    thinking = false;
    busy = false;
    if (data.error) console.error(data.error);
    const chosen = data.move;
    if (!chosen || !aiTurn()) {
      refresh();
      return;
    }
    const ok = move(chosen.from, chosen.to, chosen.promo ? 'q' : undefined);
    if (!ok) refresh();
  }

  function onBoardClick(event) {
    if (busy || !humanTurn()) return;
    hidePromo();

    const piece = pieceUnderPointer(event);
    const square = piece
      ? { file: piece.file, rank: piece.rank, square: piece.square }
      : squareUnderPointer(event);

    if (selected && square) {
      const options = legalAlgebraic(game, selected.square).filter((item) => item.to === square.square);
      if (options.length) {
        if (options.some((item) => item.promo)) {
          promoFrom = selected.square;
          promoTo = square.square;
          const el = document.getElementById('promo');
          if (el) el.hidden = false;
          return;
        }
        move(selected.square, square.square);
        return;
      }
    }

    const side = game.turn === 'w' ? 'white' : 'black';
    if (piece && piece.side === side) {
      showMoves(piece);
      return;
    }
    selected = null;
    clearMarkers();
  }

  function humanTurn() {
    if (!ongoing()) return false;
    if (mode === 'two') return true;
    if (mode === 'unicorns') return game.turn === 'w';
    return game.turn === 'b';
  }

  function aiTurn() {
    if (mode === 'two' || !ongoing()) return false;
    return !humanTurn();
  }

  function showMoves(piece) {
    selected = piece;
    clearMarkers();
    addMarker(ringGeo, quietMat, piece.file, piece.rank);
    const seen = new Set();
    for (const option of legalAlgebraic(game, piece.square)) {
      if (seen.has(option.to)) continue;
      seen.add(option.to);
      const file = FILES.indexOf(option.to[0]);
      const rank = Number(option.to[1]) - 1;
      addMarker(discGeo, option.capture ? captureMat : quietMat, file, rank);
    }
  }

  function addMarker(geometry, material, file, rank) {
    const marker = new THREE.Mesh(geometry, material);
    const center = squareCenter(file, rank);
    marker.position.set(center.x, BOARD_SURFACE + 0.03, center.z);
    marker.renderOrder = 2;
    markerRoot.add(marker);
  }

  function startArc(result, done) {
    const mover = pieceOn(sqToAlg(result.from));
    const rook = result.rookFrom == null ? null : pieceOn(sqToAlg(result.rookFrom));
    const fromPos = mover.mesh.position.clone();
    const toPos = worldPos(result.to);
    const rookFrom = rook ? rook.mesh.position.clone() : null;
    const rookTo = rook ? worldPos(result.rookTo) : null;
    const t0 = performance.now();
    return (now) => {
      const t = Math.min(1, (now - t0) / ARC_MS);
      const ease = t * t * (3 - 2 * t);
      mover.mesh.position.lerpVectors(fromPos, toPos, ease);
      mover.mesh.position.y = BOARD_SURFACE + Math.sin(Math.PI * ease) * ARC_HEIGHT;
      if (rook) {
        rook.mesh.position.lerpVectors(rookFrom, rookTo, ease);
        rook.mesh.position.y = BOARD_SURFACE;
      }
      if (t < 1) return;
      mover.mesh.position.set(toPos.x, BOARD_SURFACE, toPos.z);
      if (rook) rook.mesh.position.set(rookTo.x, BOARD_SURFACE, rookTo.z);
      done();
    };
  }

  function settle(result) {
    const mover = pieceOn(sqToAlg(result.from));
    if (result.captured) {
      const victim = pieceOn(sqToAlg(result.captureSq));
      if (victim) {
        const kind = victim.side === 'black' ? 'glitter' : 'explosion';
        const at = victim.mesh.position.clone();
        const index = pieces.indexOf(victim);
        if (index >= 0) pieces.splice(index, 1);
        if (effects.play(kind, at, victim.mesh)) api.lastEffect = kind;
      }
    }
    if (result.rookFrom != null) remember(pieceOn(sqToAlg(result.rookFrom)), result.rookTo);
    if (result.promo) {
      const file = result.to & 7;
      const rank = result.to >> 3;
      const side = mover.side;
      drop(mover);
      pieces.push(spawnPiece(scene, templates, PROMO[result.promo], side, file, rank));
      return;
    }
    remember(mover, result.to);
  }

  function remember(piece, index) {
    piece.file = index & 7;
    piece.rank = index >> 3;
    piece.square = `${FILES[piece.file]}${piece.rank + 1}`;
    piece.mesh.userData.file = piece.file;
    piece.mesh.userData.rank = piece.rank;
    piece.mesh.userData.square = piece.square;
    piece.mesh.userData.type = piece.type;
    piece.mesh.userData.side = piece.side;
  }

  function drop(piece) {
    scene.remove(piece.mesh);
    const index = pieces.indexOf(piece);
    if (index >= 0) pieces.splice(index, 1);
  }

  function rebuildPieces() {
    while (pieces.length) scene.remove(pieces.pop().mesh);
    for (let index = 0; index < 64; index += 1) {
      const code = game.board[index];
      if (!code) continue;
      const side = code === code.toUpperCase() ? 'white' : 'black';
      pieces.push(spawnPiece(scene, templates, LETTER[code.toLowerCase()], side, index & 7, index >> 3));
    }
  }

  function pieceOn(square) {
    return pieces.find((piece) => piece.square === square) || null;
  }

  function worldPos(index) {
    const center = squareCenter(index & 7, index >> 3);
    return new THREE.Vector3(center.x, BOARD_SURFACE, center.z);
  }

  function pieceUnderPointer(event) {
    aim(event);
    const meshes = [];
    for (const piece of pieces) {
      piece.mesh.traverse((child) => {
        if (child.isMesh) meshes.push(child);
      });
    }
    const hits = raycaster.intersectObjects(meshes, false);
    if (!hits.length) return null;
    let node = hits[0].object;
    while (node && !node.userData.square) node = node.parent;
    if (!node) return null;
    return pieces.find((piece) => piece.mesh === node) || null;
  }

  // Inverse of squareCenter: x = file - 3.5, z = 3.5 - rank.
  function squareUnderPointer(event) {
    aim(event);
    if (!raycaster.ray.intersectPlane(boardPlane, hitPoint)) return null;
    const file = Math.round(hitPoint.x + 3.5);
    const rank = Math.round(3.5 - hitPoint.z);
    if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
    const center = squareCenter(file, rank);
    const dx = hitPoint.x - center.x;
    const dz = hitPoint.z - center.z;
    if (dx * dx + dz * dz > 0.55 * 0.55) return null;
    return { file, rank, square: `${FILES[file]}${rank + 1}` };
  }

  function aim(event) {
    const rect = dom.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
  }

  function aimCamera() {
    // Vertical fov stays 40. A narrower canvas (the panel takes the side)
    // sees less width, so step back until the frame fits. Wide windows stay close.
    const distance = Math.min(15.5, Math.max(9.6, 13.8 / Math.max(camera.aspect, 0.75)));
    const z = mode === 'dragons' ? -distance : distance;
    camera.position.set(0, 7.6 * (distance / 9.6), z);
    controls.target.set(0, 0.15, 0);
    controls.update();
  }

  function clearMarkers() {
    while (markerRoot.children.length) markerRoot.remove(markerRoot.children[0]);
  }

  function hidePromo() {
    const el = document.getElementById('promo');
    if (el) el.hidden = true;
    promoFrom = null;
    promoTo = null;
  }

  function ongoing() {
    const kind = status(game);
    return kind === 'playing' || kind === 'check';
  }

  function refresh() {
    paintPanel();
  }

  function paintPanel() {
    const kind = status(game);
    const turnName = game.turn === 'w' ? 'Unicorns' : 'Dragons';
    let bannerText = '';
    if (kind === 'check') bannerText = 'Check';
    else if (kind === 'checkmate') bannerText = game.turn === 'w' ? 'Checkmate — dragons win' : 'Checkmate — unicorns win';
    else if (kind === 'stalemate') bannerText = 'Stalemate';
    else if (kind === 'draw') bannerText = drawReason(game) === 'fifty' ? 'Draw — fifty moves' : 'Draw — repetition';

    const turnEl = document.getElementById('turn-line');
    const banner = document.getElementById('banner');
    const think = document.getElementById('thinking');
    const legacy = document.getElementById('status-line');
    if (turnEl) {
      turnEl.textContent = bannerText && kind !== 'check'
        ? bannerText
        : `${turnName} to move`;
    }
    if (banner) {
      banner.hidden = !bannerText;
      banner.textContent = bannerText;
      banner.dataset.kind = kind;
    }
    if (think) think.hidden = !thinking;
    if (legacy) legacy.textContent = turnEl ? turnEl.textContent : '';

    const list = document.getElementById('moves');
    if (list) {
      list.replaceChildren();
      if (!history.length) {
        const empty = document.createElement('p');
        empty.className = 'empty';
        empty.textContent = 'No moves yet';
        list.append(empty);
      } else {
        for (let i = 0; i < history.length; i += 2) {
          const row = document.createElement('div');
          row.className = 'move-row';
          const num = document.createElement('span');
          num.textContent = `${i / 2 + 1}.`;
          const white = document.createElement('span');
          white.textContent = history[i].san;
          const black = document.createElement('span');
          black.textContent = history[i + 1] ? history[i + 1].san : '';
          row.append(num, white, black);
          list.append(row);
        }
      }
    }

    const undoBtn = document.getElementById('undo');
    if (undoBtn) undoBtn.disabled = plies.length === 0 || (busy && !thinking);
    for (const button of document.querySelectorAll('#modes button')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
  }
}

function bind(id, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', fn);
}

function toSan(options, move, kind) {
  let text;
  if (move.rookFrom != null) {
    text = (move.to & 7) > (move.from & 7) ? 'O-O' : 'O-O-O';
  } else {
    const piece = move.moved.toUpperCase();
    const dest = sqToAlg(move.to);
    const capture = move.captured ? 'x' : '';
    if (piece === 'P') {
      text = (capture ? `${FILES[move.from & 7]}x` : '') + dest;
    } else {
      const rivals = options.filter((item) => (
        item !== move && item.moved === move.moved && item.to === move.to
      ));
      let dis = '';
      if (rivals.length) {
        const file = move.from & 7;
        const rank = move.from >> 3;
        const fileClash = rivals.some((item) => (item.from & 7) === file);
        const rankClash = rivals.some((item) => (item.from >> 3) === rank);
        if (!fileClash) dis = FILES[file];
        else if (!rankClash) dis = String(rank + 1);
        else dis = FILES[file] + (rank + 1);
      }
      text = piece + dis + capture + dest;
    }
    if (move.promo) text += `=${move.promo.toUpperCase()}`;
  }
  if (kind === 'checkmate') text += '#';
  else if (kind === 'check') text += '+';
  return text;
}
