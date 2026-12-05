import * as THREE from 'three';
import { BOARD_SURFACE, squareCenter } from './board.js';
import { spawnPiece } from './pieces.js';
import {
  applyAlg,
  createState,
  drawReason,
  legalAlgebraic,
  sqToAlg,
  status,
  toFen,
} from './rules.js';

const FILES = 'abcdefgh';
const PROMO = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
const ARC_MS = 420;
const ARC_HEIGHT = 0.42;

let tick = () => {};

export function tickPlay(now) {
  tick(now);
}

export function attachPlay({ scene, camera, dom, pieces, templates }) {
  const game = createState();
  const history = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_SURFACE);
  const hitPoint = new THREE.Vector3();
  const markerRoot = new THREE.Group();
  markerRoot.name = 'move-markers';
  scene.add(markerRoot);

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
  let selected = null;
  let busy = false;
  let thinking = false;
  let anim = null;
  let pointerDown = null;
  let promoFrom = null;
  let promoTo = null;

  worker.onmessage = (event) => onAi(event.data || {});
  worker.onerror = (event) => {
    console.error(event.message || event);
    thinking = false;
    busy = false;
    refresh();
  };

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

  tick = (now) => {
    const wave = 1 + Math.sin(now * 0.006) * 0.08;
    for (const child of markerRoot.children) child.scale.setScalar(wave);
    if (anim) anim(now);
  };

  refresh();

  return {
    scene,
    camera,
    pieces,
    state,
    move,
    legalMoves(square) {
      return legalAlgebraic(game, square);
    },
  };

  function state() {
    return {
      fen: toFen(game),
      turn: game.turn === 'w' ? 'white' : 'black',
      status: status(game),
      history: history.map((item) => ({ ...item })),
    };
  }

  function move(from, to, promo) {
    if (busy) return false;
    const ended = status(game);
    if (ended === 'checkmate' || ended === 'stalemate' || ended === 'draw') return false;
    const result = applyAlg(game, from, to, promo);
    if (!result || result.needsPromo) return false;

    history.push({ from, to, promo: result.promo || null });
    clearMarkers();
    hidePromo();
    selected = null;
    busy = true;
    const whiteMoved = result.moved === result.moved.toUpperCase();
    refresh();
    anim = startArc(result, () => {
      anim = null;
      settle(result);
      busy = false;
      refresh();
      if (whiteMoved && game.turn === 'b' && ongoing()) askAi();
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
    if (!chosen) {
      refresh();
      return;
    }
    const ok = move(chosen.from, chosen.to, chosen.promo ? 'q' : undefined);
    if (!ok) refresh();
  }

  function onBoardClick(event) {
    if (busy) return;
    hidePromo();
    if (game.turn !== 'w' || !ongoing()) return;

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

    if (piece && piece.side === 'white') {
      showMoves(piece);
      return;
    }
    selected = null;
    clearMarkers();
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
      if (victim) drop(victim);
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
    const el = document.getElementById('status-line');
    if (el) el.textContent = label();
  }

  function label() {
    const kind = status(game);
    const side = game.turn === 'w' ? 'Unicorns' : 'Dragons';
    if (kind === 'checkmate') return game.turn === 'w' ? 'Checkmate — dragons win' : 'Checkmate — unicorns win';
    if (kind === 'stalemate') return 'Stalemate';
    if (kind === 'draw') return drawReason(game) === 'fifty' ? 'Draw — fifty moves' : 'Draw — repetition';
    if (thinking) return 'Dragons are choosing';
    if (kind === 'check') return `Check — ${side} to move`;
    return `${side} to move`;
  }
}
