import * as THREE from 'three';
import { BOARD_SURFACE, squareCenter } from './board.js';
import { createEffects } from './effects.js';
import { createMusic } from './music.js';
import { faceOpponent, faceTravel, pieceIconsEnabled, playPieceClip, setPieceIcons, spawnPiece } from './pieces.js';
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
  victor,
} from './rules.js';

const FILES = 'abcdefgh';
const PROMO = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
const LETTER = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const ARC_MS = 420;
const ARC_HEIGHT = 0.42;
const RUN_MS = 760;
// Head dips lowest near 70% of the head-butt. The stomp lands as the body comes down.
const STRIKE_IMPACT = { attack: 0.7, stomp: 0.42 };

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
  const music = createMusic();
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
  let mode = storedMode();
  let wildOn = storedWild();
  let selected = null;
  let busy = false;
  let thinking = false;
  let anim = null;
  let pointerDown = null;
  let promoFrom = null;
  let promoTo = null;
  let muted = false;
  let outcomeText = '';
  let resigned = false;
  let wildWinner = null;
  let kingTaken = false;
  let wipe = null;
  let difficulty = storedLevel();
  let musicMode = storedMusic();
  let volume = storedVolume();
  effects.setVolume(volume / 100);
  music.setVolume(volume / 100);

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

  window.addEventListener('pointerdown', () => {
    effects.unlock();
    if (musicMode !== 'off') music.play(musicMode);
  }, { capture: true });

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
  bind('quit', () => quitGame());
  bind('wild', () => {
    toggleWild();
    paintWild();
  });
  const levels = document.getElementById('levels');
  if (levels) {
    levels.addEventListener('click', (event) => {
      const button = event.target.closest('[data-level]');
      if (!button) return;
      setDifficulty(button.dataset.level);
    });
  }
  bind('music-fun', () => toggleMusic('fun'));
  bind('music-calm', () => toggleMusic('calm'));
  bind('reset-view', () => aimCamera());
  bind('piece-icons', () => {
    setPieceIcons(!pieceIconsEnabled(), pieces);
    paintIconButton();
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.key !== 'r' && event.key !== 'R') return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    const tag = target && target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
    event.preventDefault();
    aimCamera();
  });
  bind('mute', () => {
    muted = !muted;
    effects.setMuted(muted);
    const button = document.getElementById('mute');
    if (!button) return;
    button.textContent = muted ? 'Muted' : 'Sound';
    button.setAttribute('aria-pressed', String(muted));
  });
  const volumeBar = document.getElementById('volume-bar');
  if (volumeBar) {
    volumeBar.value = String(volume);
    volumeBar.addEventListener('input', () => {
      const next = Number(volumeBar.value);
      if (!Number.isFinite(next)) return;
      volume = Math.min(100, Math.max(0, Math.round(next)));
      effects.setVolume(volume / 100);
      music.setVolume(volume / 100);
      try {
        localStorage.setItem('uvd-volume', String(volume));
      } catch (error) {
        // The level still applies for this visit.
      }
      paintVolume();
    });
  }
  paintVolume();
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
    tickWipe(now);
  };

  fitView = aimCamera;
  aimCamera();
  syncBoard();
  refresh();
  return api;

  function state() {
    return {
      fen: toFen(game),
      turn: game.turn === 'w' ? 'white' : 'black',
      status: gameOverKind(),
      difficulty,
      wild: wildOn,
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
    try {
      localStorage.setItem('uvd-mode', mode);
    } catch (error) {
      // The choice still applies for this visit.
    }
    newGame();
    return true;
  }

  // Wild Chess is a rules switch layered on top of any side or 2-player mode:
  // kings may walk into check or mate, and the game ends only when a king falls.
  function toggleWild() {
    wildOn = !wildOn;
    try {
      localStorage.setItem('uvd-wild', wildOn ? 'on' : 'off');
    } catch (error) {
      // The switch still applies for this visit.
    }
    newGame();
    return wildOn;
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
    stopWipe();
    game = createState(undefined, wildOn);
    resigned = false;
    wildWinner = null;
    kingTaken = false;
    outcomeText = '';
    rebuildPieces();
    aimCamera();
    refresh();
    if (aiTurn()) askAi();
  }

  function quitGame() {
    if (!ongoing()) return false;
    requestId += 1;
    epoch += 1;
    thinking = false;
    busy = false;
    anim = null;
    selected = null;
    clearMarkers();
    hidePromo();
    resigned = true;
    stopWipe();
    rebuildPieces();
    refresh();
    return true;
  }

  function setDifficulty(next) {
    if (next !== 'very-easy' && next !== 'easy' && next !== 'medium' && next !== 'hard') return false;
    if (next === difficulty) return true;
    difficulty = next;
    try {
      localStorage.setItem('uvd-difficulty', difficulty);
    } catch (error) {
      // The choice still applies for this visit.
    }
    if (thinking) {
      requestId += 1;
      thinking = false;
      busy = false;
      if (aiTurn()) askAi();
    }
    refresh();
    return true;
  }

  function toggleMusic(next) {
    musicMode = musicMode === next ? 'off' : next;
    try {
      localStorage.setItem('uvd-music', musicMode);
    } catch (error) {
      // The choice still applies for this visit.
    }
    music.play(musicMode);
    paintMusic();
  }

  function undo() {
    if (resigned || wildWinner || !plies.length) return false;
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
    if (busy || resigned || wildWinner) return false;
    const ended = status(game);
    if (ended === 'checkmate' || ended === 'stalemate' || ended === 'draw') return false;
    const options = allLegal(game);
    const result = applyAlg(game, from, to, promo);
    if (!result || result.needsPromo) return false;

    const san = toSan(options, result, wildResult(result) ? 'king' : status(game));
    history.push({ from, to, promo: result.promo || null, san });
    plies.push(result);
    clearMarkers();
    hidePromo();
    selected = null;
    busy = true;
    const token = epoch;
    refresh();
    anim = startArc(result, (taken) => {
      if (token !== epoch) return;
      anim = null;
      settle(result, taken);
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
    const limitMs = difficulty === 'very-easy' ? 40 : difficulty === 'easy' ? 400 : difficulty === 'hard' ? 2500 : 1500;
    worker.postMessage({
      id: requestId,
      fen: toFen(game),
      keyLog: game.keyLog,
      limitMs,
      difficulty,
      wild: wildOn,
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
    if (!mover) {
      console.error('[chess] the moving piece is not on its square');
      return () => done(false);
    }
    const rook = result.rookFrom == null ? null : pieceOn(sqToAlg(result.rookFrom));
    const fromPos = mover.mesh.position.clone();
    const toPos = worldPos(result.to);
    const rookFromPos = rook ? rook.mesh.position.clone() : null;
    const rookToPos = rook ? worldPos(result.rookTo) : null;
    const animated = Boolean(mover.mesh.userData.mixer);
    const strike = animated && result.captured ? strikeName(result) : null;
    const travelMs = animated ? RUN_MS : ARC_MS;
    if (animated) {
      faceTravel(mover.mesh, fromPos, toPos);
      playPieceClip(mover.mesh, 'run', { loop: true, fade: 0.2 });
    }
    if (rook && rook.mesh.userData.mixer) {
      faceTravel(rook.mesh, rookFromPos, rookToPos);
      playPieceClip(rook.mesh, 'run', { loop: true, fade: 0.2 });
    }
    const t0 = performance.now();
    let phase = 'travel';
    let strikeStart = 0;
    let strikeMs = 1000;
    let impactAt = Infinity;
    let taken = false;

    return (now) => {
      if (phase === 'travel') {
        const t = Math.min(1, (now - t0) / travelMs);
        const ease = t * t * (3 - 2 * t);
        mover.mesh.position.lerpVectors(fromPos, toPos, ease);
        const hop = animated ? (strike ? 0.16 : 0.08) : ARC_HEIGHT;
        mover.mesh.position.y = BOARD_SURFACE + Math.sin(Math.PI * ease) * hop;
        if (rook) {
          rook.mesh.position.lerpVectors(rookFromPos, rookToPos, ease);
          rook.mesh.position.y = BOARD_SURFACE;
        }
        if (t < 1) return;
        park(mover, toPos);
        if (rook) {
          park(rook, rookToPos);
          restPose(rook);
        }
        if (!strike) {
          if (!result.promo) restPose(mover);
          done(false);
          return;
        }
        phase = 'strike';
        strikeStart = now;
        const action = playPieceClip(mover.mesh, strike, { loop: false, fade: 0.18 });
        strikeMs = (action ? action.getClip().duration : 1) * 1000;
        impactAt = now + strikeMs * (STRIKE_IMPACT[strike] || 0.5);
        return;
      }
      park(mover, toPos);
      if (!taken && now >= impactAt) {
        taken = true;
        takeVictim(result);
      }
      if (now - strikeStart < strikeMs - 40) return;
      if (!result.promo) restPose(mover);
      done(taken);
    };
  }

  function strikeName(result) {
    const victim = (result.captured || '').toLowerCase();
    return victim === 'k' || victim === 'q' ? 'stomp' : 'attack';
  }

  function park(piece, pos) {
    piece.mesh.position.set(pos.x, BOARD_SURFACE, pos.z);
  }

  function restPose(piece) {
    if (!piece || !piece.mesh.userData.mixer) return;
    faceOpponent(piece.mesh, piece.side);
    playPieceClip(piece.mesh, 'idle', { loop: true, fade: 0.2 });
  }

  function settle(result, taken) {
    const mover = pieceOn(sqToAlg(result.from));
    if (result.captured && !taken) takeVictim(result);
    if (result.rookFrom != null) {
      const rook = pieceOn(sqToAlg(result.rookFrom));
      if (rook) remember(rook, result.rookTo);
    }
    if (result.promo && mover) {
      const file = result.to & 7;
      const rank = result.to >> 3;
      const side = mover.side;
      drop(mover);
      pieces.push(spawnPiece(scene, templates, PROMO[result.promo], side, file, rank));
    } else if (mover) {
      remember(mover, result.to);
    }
    syncBoard();
    if (wildResult(result)) {
      // Wild chess: the king fell, so the whole army behind it goes up.
      kingTaken = true;
      const won = victor(game.turn);
      wildWinner = won === 'w' ? 'Unicorns' : 'Dragons';
      startWipe();
      refresh();
    }
  }

  function takeVictim(result) {
    const victim = pieceOn(sqToAlg(result.captureSq));
    if (!victim) {
      console.error(`[chess] nothing to capture on ${sqToAlg(result.captureSq)}`);
      return;
    }
    const kind = victim.side === 'black' ? 'glitter' : 'explosion';
    const at = victim.mesh.position.clone();
    const index = pieces.indexOf(victim);
    if (index >= 0) pieces.splice(index, 1);
    const icon = victim.mesh.getObjectByName('piece-icon');
    if (icon) victim.mesh.remove(icon);
    const mixer = victim.mesh.userData.mixer;
    if (mixer) mixer.stopAllAction();
    if (effects.play(kind, at, victim.mesh)) api.lastEffect = kind;
  }

  function wildResult(result) {
    return wildOn && result.captured && result.captured.toLowerCase() === 'k';
  }

  function startWipe() {
    clearMarkers();
    hidePromo();
    selected = null;
    thinking = false;
    busy = false;
    requestId += 1;
    epoch += 1;
    wipe = { next: performance.now() + 350 };
  }

  function stopWipe() {
    wipe = null;
  }

  function tickWipe(now) {
    if (!wipe || now < wipe.next) return;
    // make() already passed the turn to the side whose king fell.
    const loser = game.turn;
    const victims = [];
    for (const piece of pieces) {
      if (piece.side === (loser === 'w' ? 'white' : 'black')) victims.push(piece);
    }
    if (!victims.length) {
      stopWipe();
      return;
    }
    const piece = victims.shift();
    if (victims.length) victims.push(piece); // keep going around for an even spread
    wipe.next = now + 170;
    const at = piece.mesh.position.clone();
    const kind = piece.side === 'black' ? 'glitter' : 'explosion';
    const index = pieces.indexOf(piece);
    if (index >= 0) pieces.splice(index, 1);
    const icon = piece.mesh.getObjectByName('piece-icon');
    if (icon) piece.mesh.remove(icon);
    effects.play(kind, at, piece.mesh);
    api.lastEffect = kind;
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
    const mixer = piece.mesh.userData.mixer;
    if (mixer) mixer.stopAllAction();
    scene.remove(piece.mesh);
    const index = pieces.indexOf(piece);
    if (index >= 0) pieces.splice(index, 1);
  }

  function rebuildPieces() {
    while (pieces.length) {
      const piece = pieces.pop();
      const mixer = piece.mesh.userData.mixer;
      if (mixer) mixer.stopAllAction();
      scene.remove(piece.mesh);
    }
    for (let index = 0; index < 64; index += 1) {
      const code = game.board[index];
      if (!code) continue;
      const side = code === code.toUpperCase() ? 'white' : 'black';
      pieces.push(spawnPiece(scene, templates, LETTER[code.toLowerCase()], side, index & 7, index >> 3));
    }
    syncBoard();
  }

  function syncBoard() {
    const problems = [];
    const bySquare = new Map();
    for (const piece of pieces) {
      if (bySquare.has(piece.square)) problems.push(`two pieces claim ${piece.square}`);
      bySquare.set(piece.square, piece);
      const center = squareCenter(piece.file, piece.rank);
      const mesh = piece.mesh;
      if (Math.abs(mesh.position.x - center.x) > 0.05 || Math.abs(mesh.position.z - center.z) > 0.05) {
        problems.push(`${piece.square} is off its square`);
      }
      if (mesh.userData.square !== piece.square || mesh.userData.type !== piece.type || mesh.userData.side !== piece.side) {
        problems.push(`${piece.square} mesh label does not match the piece`);
      }
    }
    for (let index = 0; index < 64; index += 1) {
      const code = game.board[index];
      const square = sqToAlg(index);
      const piece = bySquare.get(square) || null;
      bySquare.delete(square);
      if (!code && piece) problems.push(`${square} is empty but a ${piece.side} ${piece.type} stands there`);
      if (!code) continue;
      const side = code === code.toUpperCase() ? 'white' : 'black';
      const type = LETTER[code.toLowerCase()];
      if (!piece) problems.push(`${square} should be a ${side} ${type}`);
      else if (piece.side !== side || piece.type !== type) {
        problems.push(`${square} should be a ${side} ${type}, not a ${piece.side} ${piece.type}`);
      }
    }
    for (const piece of bySquare.values()) {
      problems.push(`${piece.side} ${piece.type} on ${piece.square} is not on the board`);
    }
    if (problems.length) console.error(`[chess] board mismatch: ${problems.join(' | ')}`);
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
    const board = scene.getObjectByName('board');
    const box = new THREE.Box3();
    if (board) box.setFromObject(board);
    else box.set(new THREE.Vector3(-5.7, -1.9, -5.7), new THREE.Vector3(5.7, 0.8, 5.7));
    // Headroom so the tallest piece is inside the same frame as the labels.
    box.max.y = Math.max(box.max.y, BOARD_SURFACE + 1.4);
    const target = box.getCenter(new THREE.Vector3());
    const side = mode === 'dragons' ? -1 : 1;
    const dir = new THREE.Vector3(0, 0.74, 0.9 * side).normalize();
    const distance = distanceForBox(box, target, dir);

    controls.enablePan = false;
    controls.minPolarAngle = 0.34;
    controls.maxPolarAngle = Math.PI / 2 - 0.18;
    controls.minDistance = Math.min(8, distance * 0.55);
    controls.maxDistance = Math.max(distance + 24, distance * 2.5);
    camera.far = Math.max(80, controls.maxDistance + 40);
    camera.updateProjectionMatrix();
    if (scene.fog) {
      scene.fog.near = distance + 10;
      scene.fog.far = distance + 40;
    }

    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(dir, distance);
    if (controls._sphericalDelta) controls._sphericalDelta.set(0, 0, 0);
    if (controls._panOffset) controls._panOffset.set(0, 0, 0);
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
  }

  function distanceForBox(box, target, dir) {
    const zAxis = dir.clone().normalize();
    const xAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), zAxis);
    if (xAxis.lengthSq() < 1e-8) xAxis.set(1, 0, 0);
    xAxis.normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const margin = 0.9;
    const tanV = Math.tan((camera.fov * Math.PI) / 360) * margin;
    const tanH = tanV * Math.max(camera.aspect, 0.25);
    let distance = 1;
    const corner = new THREE.Vector3();
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          corner.set(x, y, z).sub(target);
          const need = Math.max(Math.abs(corner.dot(xAxis)) / tanH, Math.abs(corner.dot(yAxis)) / tanV);
          distance = Math.max(distance, need + corner.dot(zAxis) + 0.05);
        }
      }
    }
    return distance;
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
    if (resigned || wildWinner) return false;
    const kind = status(game);
    return kind === 'playing' || kind === 'check';
  }

  // What the panel shows: game-over kind, including the wild king capture.
  function gameOverKind() {
    if (resigned) return 'resigned';
    if (wildWinner) return 'captured';
    return status(game);
  }

  function refresh() {
    paintPanel();
  }

  function paintPanel() {
    const kind = gameOverKind();
    const turnName = game.turn === 'w' ? 'Unicorns' : 'Dragons';
    let bannerText = '';
    if (kind === 'captured') bannerText = wildWinner ? `${wildWinner} win — the king fell!` : '';
    else if (kind === 'check') bannerText = 'Check';
    else if (kind === 'resigned') bannerText = quitBanner();
    else if (kind === 'checkmate') {
      const won = victor(game.turn);
      bannerText = won === 'w' ? 'Checkmate — unicorns win' : 'Checkmate — dragons win';
    }
    else if (kind === 'stalemate') bannerText = 'Stalemate';
    else if (kind === 'draw') bannerText = drawReason(game) === 'fifty' ? 'Draw — fifty moves' : 'Draw — repetition';

    const turnEl = document.getElementById('turn-line');
    const banner = document.getElementById('banner');
    const think = document.getElementById('thinking');
    const legacy = document.getElementById('status-line');
    const terminal = kind === 'captured' || kind === 'checkmate' || kind === 'stalemate' || kind === 'draw' || kind === 'resigned';
    if (turnEl) {
      turnEl.textContent = terminal ? 'Game over'
        : wildOn ? `${turnName} to move — kings may walk into anything`
          : `${turnName} to move`;
    }
    if (banner) {
      if (!terminal) {
        outcomeText = '';
        banner.hidden = kind !== 'check';
        banner.textContent = kind === 'check' ? 'Check' : '';
        if (kind === 'check') banner.dataset.kind = 'check';
        else delete banner.dataset.kind;
      } else if (outcomeText !== bannerText && bannerText) {
        // One announcement per finished game. New Game clears outcomeText.
        outcomeText = bannerText;
        banner.hidden = false;
        banner.textContent = bannerText;
        banner.dataset.kind = kind;
      }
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

    const quitBtn = document.getElementById('quit');
    if (quitBtn) quitBtn.disabled = !ongoing();
    for (const button of document.querySelectorAll('#modes button')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
    for (const button of document.querySelectorAll('#levels button')) {
      button.setAttribute('aria-pressed', String(button.dataset.level === difficulty));
    }
    paintWild();
    paintIconButton();
    paintMusic();
  }

  function paintWild() {
    const button = document.getElementById('wild');
    if (!button) return;
    button.setAttribute('aria-pressed', String(wildOn));
    button.textContent = wildOn ? 'Wild chess on' : 'Wild chess';
  }

  function quitBanner() {
    if (mode === 'dragons') return 'You quit — unicorns win';
    if (mode === 'unicorns') return 'You quit — dragons win';
    return game.turn === 'w' ? 'Unicorns quit — dragons win' : 'Dragons quit — unicorns win';
  }

  function paintMusic() {
    const fun = document.getElementById('music-fun');
    const calm = document.getElementById('music-calm');
    if (fun) fun.setAttribute('aria-pressed', String(musicMode === 'fun'));
    if (calm) calm.setAttribute('aria-pressed', String(musicMode === 'calm'));
  }

  function paintVolume() {
    const label = document.getElementById('volume-label');
    const bar = document.getElementById('volume-bar');
    if (label) label.textContent = `Volume ${volume}`;
    if (!bar) return;
    bar.value = String(volume);
    bar.style.setProperty('--fill', `${volume}%`);
  }

  function paintIconButton() {
    const button = document.getElementById('piece-icons');
    if (!button) return;
    const on = pieceIconsEnabled();
    button.textContent = on ? 'Icons on' : 'Icons off';
    button.setAttribute('aria-pressed', String(on));
  }
}

function storedMode() {
  try {
    const value = localStorage.getItem('uvd-mode');
    if (value === 'unicorns' || value === 'dragons' || value === 'two') return value;
  } catch (error) {
    // Keep the usual mode.
  }
  return 'unicorns';
}

function storedWild() {
  try {
    return localStorage.getItem('uvd-wild') === 'on';
  } catch (error) {
    // Keep regular chess until someone flips the switch.
  }
  return false;
}

function storedLevel() {
  try {
    const value = localStorage.getItem('uvd-difficulty');
    if (value === 'very-easy' || value === 'easy' || value === 'medium' || value === 'hard') return value;
  } catch (error) {
    // Keep the usual opponent.
  }
  return 'medium';
}

function storedVolume() {
  try {
    const raw = localStorage.getItem('uvd-volume');
    if (raw == null || raw === '') return 85;
    const value = Number(raw);
    if (Number.isFinite(value) && value >= 0 && value <= 100) return Math.round(value);
  } catch (error) {
    // Start loud enough to hear.
  }
  return 85;
}

function storedMusic() {
  try {
    const value = localStorage.getItem('uvd-music');
    if (value === 'fun' || value === 'calm' || value === 'off') return value;
  } catch (error) {
    // Music stays off until a button is pressed.
  }
  return 'off';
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
        item.from !== move.from && item.moved === move.moved && item.to === move.to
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
  if (kind === 'king') text += 'XK'; // wild chess: this move took a king
  else if (kind === 'checkmate') text += '#';
  else if (kind === 'check') text += '+';
  return text;
}
