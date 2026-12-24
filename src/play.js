import * as THREE from 'three';
import { BOARD_SURFACE, squareCenter } from './board.js';
import { DRAGON_HEIGHT, UNICORN_HEIGHT } from './config.js';
import { createWallet, earnsCapture } from './chess-points.js';
import { createEffects } from './effects.js';
import { createEnvironments } from './environments.js';
import { createMusic } from './music.js';
import { createOnline } from './online.js';
import { createProfiles } from './profiles.js';
import { attachMeta } from './shop.js';
import { faceOpponent, faceTravel, pieceIconsEnabled, playPieceClip, setPieceIcons, spawnPiece, verifySetup } from './pieces.js';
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
import {
  ARCADE_MODES,
  ODDS_OPTIONS,
  PAWN_WARS_CONFIG,
  PRAISE_LINES,
  PROGRESSIVE_STAGES,
  SINGLE_DRILLS,
  buildCustomDrillConfig,
  buildFamilyConfig,
  buildFriendlyConfig,
  deleteCustomDrill as removeCustomDrill,
  fenToBoardArray,
  loadCustomDrills,
  loadTeachProgress,
  teachApplyAlg,
  teachLegalAlgebraic,
  teachLegalMoves,
  teachStatus,
  unlockNextStage,
  upsertCustomDrill as storeCustomDrill,
  validateCustomDrill,
} from './teach.js';

const FILES = 'abcdefgh';
const PROMO = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
const PICK_HALF = 0.40;
const tmpBox = new THREE.Box3();
const tmpHit = new THREE.Vector3();
const LETTER = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const GLYPH = {
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};
const ARC_MS = 420;
const ARC_HEIGHT = 0.42;
const RUN_MS = 760;
// Head dips lowest near 70% of the head-butt. The stomp lands as the body comes down.
const STRIKE_IMPACT = { attack: 0.7, kick: 0.55, stomp: 0.42, roar: 0.5, flare: 0.45 };
// Unicorns: captures cycle Head Butt -> Kick -> Rear, moves cycle Run -> Trot.
// Dragons, queen and king included: captures cycle Lunge -> Roar -> Wing Flare,
// moves cycle Run -> Glide. Idle swaps with Rest. A few unicorns eat. Nobody lies down.
const UNI_CAPTURE = ['attack', 'kick', 'stomp'];
const UNI_MOVE = ['run', 'trot'];
const DRA_CAPTURE = ['attack', 'roar', 'flare'];
const DRA_MOVE = ['run', 'glide'];
const MAX_EATERS = 2;
const EAT_CHANCE = 0.45;
const PRAISE_MINOR = ['Nice!', 'Amazing!', 'Awesome!', 'Fantastic!'];
const PRAISE_ROOK = ['Brilliant!', 'Great Move!', 'Crushed It!', 'Epic Capture!'];
const PRAISE_QUEEN = ['Legendary!', 'Unstoppable!', 'Epic Capture!', 'Brilliant!'];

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
  const profiles = createProfiles();
  const wallet = createWallet();
  music.onEnded(() => {
    if (!wallet.snapshot().equippedMusic) return;
    wallet.useDefaultPlaylist();
  });
  const environments = createEnvironments(scene);
  let appliedMusic;
  let appliedEffect;
  let appliedSetting = null;
  window.__uvdMusic = music.debug;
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
  const teachQuietMat = new THREE.MeshBasicMaterial({
    color: 0x3dffe0,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const teachCaptureMat = new THREE.MeshBasicMaterial({
    color: 0xffb020,
    transparent: true,
    opacity: 0.97,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const teachRingMat = new THREE.MeshBasicMaterial({
    color: 0xf4fff8,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const teachDiscGeo = new THREE.CircleGeometry(0.38, 28);
  teachDiscGeo.rotateX(-Math.PI / 2);
  const teachRingGeo = new THREE.RingGeometry(0.42, 0.58, 40);
  teachRingGeo.rotateX(-Math.PI / 2);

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
  let onlineSide = null;
  let resignedSide = null;
  let difficulty = storedLevel();
  let musicMode = storedMusic();
  let volume = profiles.active().volume;
  let goldAwarded = false;
  let teachCfg = null;
  let teachResult = null;
  let teachUnlocked = loadTeachProgress();
  let teachMoves = 0;
  let teachPraiseIdx = 0;
  let teachShowAllStages = false;
  let teachKidMode = true;
  let teachTimerId = 0;
  let teachSecondsLeft = 0;
  let teachTimerStamp = 0;
  let builderCells = Array(64).fill(null);
  let builderTurn = 'w';
  let builderGoal = 'king';
  let builderOpponent = 'ai';
  let builderTool = 'P';
  let builderEditingId = null;
  let builderReady = false;
  let uniCapture = 0;
  let uniMove = 0;
  let draCapture = 0;
  let draMove = 0;
  let lastPraise = '';
  const animLog = [];
  const meta = attachMeta({
    profiles,
    wallet,
    music,
    effects,
    onSync: syncProfile,
    onLoadout: applyLoadout,
    onEquipped: equipBought,
  });

  // Online 1v1 (published build only). The board below stays the single source of truth;
  // online.js only decides whose turn it may be and carries moves between the two browsers.
  const online = createOnline({
    begin: ({ side, wild }) => startOnlineGame(side, wild),
    move: (from, to, promo) => move(from, to, promo, true),
    idle: () => !busy && !thinking && !anim,
    turn: () => game.turn,
    over: () => !ongoing(),
    wild: () => wildOn,
    resigned: (side) => finishResign(side),
    left: () => exitOnline(),
    changed: () => paintPanel(),
  }, document.getElementById('online'));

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
      return activeLegalAlg(game, square);
    },
    teach: {
      active: () => Boolean(teachCfg),
      config: () => teachCfg,
      status: () => teachResult,
      unlocked: () => teachUnlocked,
      start: (idOrCfg) => startTeachById(idOrCfg),
      exit: () => exitTeachToStored(),
      customDrills: () => loadCustomDrills(),
      saveCustomDrill: (drill) => {
        const saved = storeCustomDrill(drill);
        renderCustomLists();
        return saved;
      },
      deleteCustomDrill: (id) => {
        const list = removeCustomDrill(id);
        renderCustomLists();
        return list;
      },
      openSheet: () => openTeachSheet(),
      openBuilder: () => openTeachBuilder(),
      timerLeft: () => (teachCfg && teachCfg.timerSeconds ? teachSecondsLeft : 0),
    },
    online,
    herd: {
      state: () => herdState(),
      log: animLog,
      poke: (square, patch) => herdPoke(square, patch),
    },
    verify: () => verifySetup(pieces, camera, controls),
    wallet,
    theme: () => environments.id,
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
    music.unlock();
    if (musicMode === 'on') music.play('on');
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

  bind('new-game', () => {
    if (mode === 'online') online.rematch();
    else newGame();
  });
  bind('quit', () => quitGame());
  bind('wild', () => {
    if (mode === 'online') online.setWild(!wildOn);
    else toggleWild();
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
  bind('music-toggle', () => toggleMusic());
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
  const modes = document.getElementById('modes');
  if (modes) {
    modes.addEventListener('click', (event) => {
      const button = event.target.closest('[data-mode]');
      if (!button) return;
      if (button.dataset.mode === 'online') {
        if (teachCfg || mode === 'teach') {
          exitTeachFlags();
          mode = storedMode();
          newGame();
        }
        online.toggle();
        refresh();
        return;
      }
      if (mode === 'online') online.leave();
      setMode(button.dataset.mode);
    });
  }
  bind('teach-open', () => openTeachSheet());
  bind('teach-close', () => closeTeachSheet());
  bind('teach-undo', () => undo());
  bind('teach-restart', () => {
    if (teachCfg) startTeach(teachCfg);
  });
  bind('teach-menu', () => openTeachSheet());
  bind('teach-all-toggle', () => {
    teachShowAllStages = !teachShowAllStages;
    renderTeachStages();
  });
  bind('teach-family-start', () => startTeach(buildFamilyConfig(teachKidMode)));
  bind('teach-kid-mode', () => {
    teachKidMode = !teachKidMode;
    paintKidMode();
  });
  bind('teach-builder-open', () => openTeachBuilder());
  bind('teach-builder-back', () => {
    closeTeachBuilder();
    openTeachSheet();
  });
  bind('teach-builder-close', () => closeTeachBuilder());
  const teachSheet = document.getElementById('teach-sheet');
  if (teachSheet) {
    teachSheet.addEventListener('click', (event) => {
      const customPlay = event.target.closest('[data-custom-play]');
      if (customPlay) {
        startTeachById(`custom-${customPlay.dataset.customPlay}`);
        return;
      }
      const customDelete = event.target.closest('[data-custom-delete]');
      if (customDelete) {
        removeCustomDrill(customDelete.dataset.customDelete);
        renderCustomLists();
        return;
      }
      const button = event.target.closest('[data-teach-start]');
      if (!button || button.disabled) return;
      startTeachById(button.dataset.teachStart);
    });
  }
  bindBuilder();
  document.addEventListener('click', (event) => {
    const node = event.target;
    const el = node instanceof Element ? node : node && node.parentElement;
    if (!el || !el.closest('#profile-open, #shop-open')) return;
    closeTeachSheet();
    closeTeachBuilder();
  }, true);
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const builder = document.getElementById('teach-builder-sheet');
    if (builder && !builder.hidden) {
      closeTeachBuilder();
      return;
    }
    const sheet = document.getElementById('teach-sheet');
    if (!sheet || sheet.hidden) return;
    closeTeachSheet();
  });
  renderTeachStages();
  renderTeachCatalog();
  paintKidMode();
  renderCustomLists();

  tick = (now) => {
    const wave = 1 + Math.sin(now * 0.006) * 0.08;
    for (const child of markerRoot.children) child.scale.setScalar(wave);
    effects.tick(now);
    environments.tick(now);
    if (anim) anim(now);
    tickHerd(now);
    tickWipe(now);
  };

  fitView = aimCamera;
  aimCamera();
  syncBoard();
  refresh();
  online.autoJoin();
  return api;

  function state() {
    return {
      fen: toFen(game),
      turn: game.turn === 'w' ? 'white' : 'black',
      status: gameOverKind(),
      difficulty,
      wild: wildOn,
      online: mode === 'online' ? { side: onlineSide, code: online.code } : null,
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
    const fromTeach = Boolean(teachCfg) || mode === 'teach';
    if (next === mode && !fromTeach) return true;
    if (fromTeach) exitTeachFlags();
    mode = next;
    try {
      localStorage.setItem('uvd-mode', mode);
    } catch (error) {
      // The choice still applies for this visit.
    }
    newGame();
    return true;
  }

  // Online games are never saved as the usual mode or Wild setting, so leaving restores both.
  function startOnlineGame(side, wild) {
    exitTeachFlags();
    mode = 'online';
    onlineSide = side;
    wildOn = wild;
    resignedSide = null;
    newGame();
  }

  function exitOnline() {
    exitTeachFlags();
    mode = storedMode();
    wildOn = storedWild();
    onlineSide = null;
    resignedSide = null;
    newGame();
  }

  // Wild Chess is a rules switch layered on top of any side or 2-player mode:
  // kings may walk into check or mate, and the game ends only when a king falls.
  function toggleWild() {
    if (teachCfg || mode === 'teach') {
      exitTeachFlags();
      mode = storedMode();
    }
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
    if (teachCfg) {
      startTeach(teachCfg);
      return;
    }
    requestId += 1;
    epoch += 1;
    thinking = false;
    busy = false;
    anim = null;
    selected = null;
    plies.length = 0;
    history.length = 0;
    uniCapture = 0;
    uniMove = 0;
    draCapture = 0;
    draMove = 0;
    clearMarkers();
    hidePromo();
    stopWipe();
    game = createState(undefined, wildOn);
    resigned = false;
    resignedSide = null;
    wildWinner = null;
    kingTaken = false;
    outcomeText = '';
    goldAwarded = false;
    wallet.reset();
    clearCapturePraise();
    if (musicMode === 'on') music.playDefault({ restart: true });
    else {
      music.selectPlaylist({ restart: true });
      music.silence();
    }
    effects.unfollow();
    rebuildPieces();
    aimCamera();
    refresh();
    if (aiTurn()) askAi();
  }

  function quitGame() {
    if (!ongoing()) return false;
    if (mode === 'online') {
      if (!online.resign()) return false;
      return finishResign(onlineSide);
    }
    return finishResign(null);
  }

  // A player quit. Online, side says who (this player or the opponent).
  function finishResign(side) {
    if (!ongoing()) return false;
    resignedSide = side;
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
    effects.unfollow();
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

  function toggleMusic() {
    musicMode = musicMode === 'on' ? 'off' : 'on';
    try {
      localStorage.setItem('uvd-music', musicMode);
    } catch (error) {
      // The choice still applies for this visit.
    }
    music.play(musicMode);
    paintMusic();
  }

  function undo() {
    if (teachCfg) return teachUndo();
    if (mode === 'online') return false;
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
      const item = history.pop();
      if (item && item.cp) wallet.refund(item.cp);
    }
    rebuildPieces();
    busy = false;
    refresh();
    return true;
  }

  function move(from, to, promo, remote) {
    if (teachCfg) return teachMove(from, to, promo);
    if (busy || resigned || wildWinner) return false;
    if (mode === 'online' && !remote && !humanTurn()) return false;
    const ended = status(game);
    if (ended === 'checkmate' || ended === 'stalemate' || ended === 'draw') return false;
    const options = allLegal(game);
    const result = applyAlg(game, from, to, promo);
    if (!result || result.needsPromo) return false;

    // Wild chess never writes a check or mate mark. A captured king is "XK".
    const sanKind = wildResult(result) ? 'king' : (wildOn ? 'playing' : status(game));
    const san = toSan(options, result, sanKind);
    history.push({ from, to, promo: result.promo || null, san });
    plies.push(result);
    if (mode === 'online' && !remote) online.sendMove({ from, to, promo: result.promo || null });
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
      if (mode === 'online') online.pump();
    });
    return true;
  }

  function askAi() {
    thinking = true;
    busy = true;
    requestId += 1;
    refresh();
    if (teachCfg) {
      worker.postMessage({
        id: requestId,
        fen: toFen(game),
        keyLog: game.keyLog,
        teach: teachCfg,
      });
      return;
    }
    const limitMs = difficulty === 'very-easy' ? 40 : difficulty === 'easy' ? 90 : difficulty === 'hard' ? 700 : 280;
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
    const promoArg = teachCfg ? (chosen.promo || undefined) : (chosen.promo ? 'q' : undefined);
    const ok = move(chosen.from, chosen.to, promoArg);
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
      const options = activeLegalAlg(game, selected.square).filter((item) => item.to === square.square);
      if (options.length) {
        const needsPromo = options.some((item) => item.promo);
        if (needsPromo && teachCfg && (teachCfg.autoPromote || teachCfg.winOnFarRank)) {
          move(selected.square, square.square, teachCfg.autoPromote || 'q');
          return;
        }
        if (needsPromo) {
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
    if (teachCfg) {
      if (teachCfg.opponent === 'solo' || teachCfg.solo) return game.turn === 'w';
      if (teachCfg.opponent === 'two' || teachCfg.opponent === 'human') return true;
      return game.turn === 'w';
    }
    if (mode === 'online') return online.canMove() && game.turn === onlineSide;
    if (mode === 'two') return true;
    if (mode === 'unicorns') return game.turn === 'w';
    return game.turn === 'b';
  }

  function aiTurn() {
    if (teachCfg) {
      if (teachCfg.solo || teachCfg.opponent === 'solo') return false;
      return Boolean(ongoing() && teachCfg.opponent === 'ai' && game.turn === 'b');
    }
    if (mode === 'two' || mode === 'online' || !ongoing()) return false;
    return !humanTurn();
  }

  function showMoves(piece) {
    selected = piece;
    clearMarkers();
    if (teachCfg) {
      addMarker(teachRingGeo, teachRingMat, piece.file, piece.rank, 0.06);
      const seen = new Set();
      for (const option of teachLegalAlgebraic(game, teachCfg, piece.square)) {
        if (seen.has(option.to)) continue;
        seen.add(option.to);
        const file = FILES.indexOf(option.to[0]);
        const rank = Number(option.to[1]) - 1;
        addMarker(teachDiscGeo, option.capture ? teachCaptureMat : teachQuietMat, file, rank, 0.05);
      }
      return;
    }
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

  function addMarker(geometry, material, file, rank, lift = 0.03) {
    const marker = new THREE.Mesh(geometry, material);
    const center = squareCenter(file, rank);
    marker.position.set(center.x, BOARD_SURFACE + lift, center.z);
    marker.renderOrder = lift > 0.04 ? 4 : 2;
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
    const strike = animated && result.captured ? strikeName(mover) : null;
    const travelMs = animated ? RUN_MS : ARC_MS;
    const gait = animated ? nextGait(mover) : 'run';
    if (animated) {
      engage(mover);
      faceTravel(mover.mesh, fromPos, toPos);
      playClip(mover, gait, { loop: true, fade: 0.2 });
    }
    if (rook && rook.mesh.userData.mixer) {
      engage(rook);
      faceTravel(rook.mesh, rookFromPos, rookToPos);
      playClip(rook, gait, { loop: true, fade: 0.2 });
    }
    const t0 = performance.now();
    let phase = 'travel';
    let strikeStart = 0;
    let strikeMs = 1000;
    let impactAt = Infinity;
    let taken = false;
    let trailed = false;

    return (now) => {
      if (phase === 'travel') {
        if (!trailed) {
          trailed = true;
          effects.follow(mover.mesh);
        }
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
        effects.unfollow();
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
        const action = playClip(mover, strike, { loop: false, fade: 0.18 });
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

  // ---- Unicorn personality: capture/move cycles, idle<->rest, eating ----
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function persona(piece) {
    const data = piece && piece.mesh.userData;
    if (!data || !data.actions) return null;
    if (!data.persona) {
      const now = performance.now();
      data.persona = {
        mode: 'awake',
        pose: 'idle',
        until: 0,
        nextSwap: now + rand(5000, 9000),
        nextEat: now + rand(18000, 35000),
      };
    }
    return data.persona;
  }

  function playClip(piece, name, opts) {
    const action = playPieceClip(piece.mesh, name, opts);
    if (action) {
      animLog.push({ t: Math.round(performance.now()), square: piece.square, type: piece.type, clip: name });
      if (animLog.length > 300) animLog.splice(0, animLog.length - 300);
    }
    return action;
  }

  function clipMs(action, fallback) {
    return action ? action.getClip().duration * 1000 : fallback;
  }

  function nextGait(piece) {
    if (piece && piece.side === 'black') {
      const gait = DRA_MOVE[draMove % DRA_MOVE.length];
      draMove += 1;
      return gait;
    }
    const gait = UNI_MOVE[uniMove % UNI_MOVE.length];
    uniMove += 1;
    return gait;
  }

  // A moving unicorn is busy, so idle and eating wait until the arc finishes.
  function engage(piece) {
    const p = persona(piece);
    if (!p) return;
    p.mode = 'busy';
  }

  function tickHerd(now) {
    if (wipe) return;
    let eating = 0;
    for (const piece of pieces) {
      const p = piece.mesh.userData.persona;
      if (p && p.mode === 'eating') eating += 1;
    }
    for (const piece of pieces) {
      const p = persona(piece);
      if (!p || p.mode === 'busy') continue;
      if (p.mode === 'eating') {
        if (now < p.until) continue;
        eating -= 1;
        p.mode = 'awake';
        p.nextSwap = now + rand(5000, 9000);
        playClip(piece, p.pose, { loop: true, fade: 0.35 });
        continue;
      }
      if (now >= p.nextEat) {
        p.nextEat = now + rand(18000, 35000);
        if (eating < MAX_EATERS && piece.mesh.userData.actions.eat && Math.random() < EAT_CHANCE) {
          eating += 1;
          p.mode = 'eating';
          const action = playClip(piece, 'eat', { loop: false, fade: 0.3 });
          p.until = now + clipMs(action, 2000) - 150;
          continue;
        }
      }
      if (now >= p.nextSwap) {
        p.pose = p.pose === 'idle' ? 'rest' : 'idle';
        p.nextSwap = now + rand(5000, 9000);
        playClip(piece, p.pose, { loop: true, fade: 0.6 });
      }
    }
  }

  function herdState() {
    return pieces
      .filter((piece) => piece.mesh.userData.actions)
      .map((piece) => {
        const p = persona(piece);
        const action = piece.mesh.userData.currentAction;
        return {
          square: piece.square,
          type: piece.type,
          side: piece.side,
          mode: p.mode,
          pose: p.pose,
          clip: action ? action.getClip().name : null,
          clips: Object.keys(piece.mesh.userData.actions).sort(),
        };
      });
  }

  function herdPoke(square, patch) {
    const p = persona(pieceOn(square));
    if (!p) return false;
    Object.assign(p, patch);
    return true;
  }

  function strikeName(piece) {
    if (piece && piece.side === 'black') {
      const strike = DRA_CAPTURE[draCapture % DRA_CAPTURE.length];
      draCapture += 1;
      return strike;
    }
    const strike = UNI_CAPTURE[uniCapture % UNI_CAPTURE.length];
    uniCapture += 1;
    return strike;
  }

  function park(piece, pos) {
    piece.mesh.position.set(pos.x, BOARD_SURFACE, pos.z);
  }

  function restPose(piece) {
    if (!piece || !piece.mesh.userData.mixer) return;
    faceOpponent(piece.mesh, piece.side);
    const p = persona(piece);
    if (!p) return;
    p.mode = 'awake';
    p.nextSwap = performance.now() + rand(5000, 9000);
    playClip(piece, p.pose, { loop: true, fade: 0.25 });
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
    awardFor(result);
  }

  function awardFor(result) {
    if (!result || !result.captured) return;
    if (teachCfg) {
      showCapturePraise(result.captured);
      return;
    }
    if (!earnsCapture({ mode, onlineSide, moved: result.moved })) return;
    showCapturePraise(result.captured);
    const gained = wallet.award(result.captured);
    if (!gained) return;
    if (history.length) {
      const item = history[history.length - 1];
      item.cp = (item.cp || 0) + gained;
    }
    meta.gainPoints(gained);
  }

  // Local captures only. earnsCapture already skips the opponent's takes.
  function showCapturePraise(piece) {
    const el = document.getElementById('capture-praise');
    if (!el) return;
    const key = String(piece || '').toLowerCase();
    let text;
    if (teachCfg) {
      text = PRAISE_LINES[teachPraiseIdx % PRAISE_LINES.length];
      teachPraiseIdx += 1;
    } else {
      const pool = key === 'q' || key === 'k' ? PRAISE_QUEEN : key === 'r' ? PRAISE_ROOK : PRAISE_MINOR;
      text = pool[Math.floor(Math.random() * pool.length)];
      if (pool.length > 1 && text === lastPraise) text = pool[(pool.indexOf(text) + 1) % pool.length];
    }
    lastPraise = text;
    el.textContent = text;
    el.classList.remove('show', 'praise-major', 'praise-epic');
    if (!teachCfg && (key === 'q' || key === 'k')) el.classList.add('praise-epic');
    else if (!teachCfg && key === 'r') el.classList.add('praise-major');
    void el.offsetWidth;
    el.classList.add('show');
  }

  function clearCapturePraise() {
    const el = document.getElementById('capture-praise');
    if (!el) return;
    el.classList.remove('show', 'praise-major', 'praise-epic');
    el.textContent = '';
  }

  function wildResult(result) {
    if (teachCfg) return false;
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
    const origin = raycaster.ray.origin;
    let closest = null;
    let closestDistSq = Infinity;
    for (const piece of pieces) {
      if (!piece || !piece.mesh || !piece.mesh.visible) continue;
      const heights = piece.side === 'black' ? DRAGON_HEIGHT : UNICORN_HEIGHT;
      const pieceHeight = heights[piece.type] || UNICORN_HEIGHT.pawn;
      const x = piece.mesh.position.x;
      const z = piece.mesh.position.z;
      tmpBox.min.set(x - PICK_HALF, BOARD_SURFACE, z - PICK_HALF);
      tmpBox.max.set(x + PICK_HALF, BOARD_SURFACE + pieceHeight, z + PICK_HALF);
      if (!raycaster.ray.intersectBox(tmpBox, tmpHit)) continue;
      const distSq = tmpHit.distanceToSquared(origin);
      if (distSq < closestDistSq) {
        closestDistSq = distSq;
        closest = piece;
      }
    }
    return closest;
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
    const side = mode === 'dragons' || (mode === 'online' && onlineSide === 'b') ? -1 : 1;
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
    if (teachCfg) return !teachResult || !teachResult.over;
    const kind = status(game);
    return kind === 'playing' || kind === 'check';
  }

  // What the panel shows: game-over kind, including the wild king capture.
  function gameOverKind() {
    if (resigned) return 'resigned';
    if (wildWinner) return 'captured';
    if (teachCfg && teachResult && teachResult.over) return 'teach';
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
    else if (kind === 'teach') bannerText = (teachResult && teachResult.message) || 'Yay! Unicorns win!';

    const turnEl = document.getElementById('turn-line');
    const banner = document.getElementById('banner');
    const think = document.getElementById('thinking');
    const legacy = document.getElementById('status-line');
    const terminal = kind === 'captured' || kind === 'checkmate' || kind === 'stalemate' || kind === 'draw' || kind === 'resigned' || kind === 'teach';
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
    if (teachCfg && turnEl) {
      if (terminal) turnEl.textContent = 'Game over';
      else if (thinking) turnEl.textContent = 'Dragons are thinking...';
      else if (teachCfg.opponent === 'two') {
        turnEl.textContent = game.turn === 'w'
          ? 'Unicorns to move — tap a piece!'
          : 'Dragons to move — tap a piece!';
      } else if (game.turn === 'w') turnEl.textContent = 'Your turn — tap a piece!';
      else turnEl.textContent = 'Dragons to move';
    }
    if (mode === 'online' && turnEl && !terminal) {
      const line = online.statusLine();
      const mine = game.turn === onlineSide ? ' — your move' : '';
      turnEl.textContent = !online.canMove() && line ? line : turnEl.textContent + mine;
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
    for (const button of document.querySelectorAll('#modes button[data-mode]')) {
      const lit = button.dataset.mode === mode || (button.dataset.mode === 'online' && online.panelOpen);
      button.setAttribute('aria-pressed', String(lit));
    }
    const levelBar = document.getElementById('levels');
    if (levelBar) levelBar.hidden = mode === 'online';
    online.paint();
    for (const button of document.querySelectorAll('#levels button')) {
      button.setAttribute('aria-pressed', String(button.dataset.level === difficulty));
    }
    paintWild();
    paintIconButton();
    paintMusic();
    paintTeachBar();
    paintTeachPressed();
    maybeAwardGold();
  }

  function playerWon() {
    if (mode === 'two') return false;
    const kind = gameOverKind();
    if (kind !== 'checkmate' && kind !== 'captured' && kind !== 'resigned') return false;
    const mySide = mode === 'online' ? onlineSide : (mode === 'dragons' ? 'b' : 'w');
    if (!mySide) return false;
    let winner = null;
    if (kind === 'checkmate') winner = victor(game.turn);
    else if (kind === 'captured') winner = wildWinner === 'Unicorns' ? 'w' : 'b';
    else if (kind === 'resigned') {
      if (mode !== 'online' || !resignedSide) return false;
      winner = resignedSide === 'w' ? 'b' : 'w';
    }
    return winner === mySide;
  }

  function maybeAwardGold() {
    if (teachCfg) return;
    if (goldAwarded || !playerWon()) return;
    goldAwarded = true;
    profiles.awardWin();
    meta.celebrate();
  }

  function applyAudio() {
    const p = profiles.active();
    const master = (p.volume ?? volume) / 100;
    music.setVolume(master * ((p.musicVolume ?? 100) / 100));
    effects.setVolume(master * ((p.effectsVolume ?? 100) / 100));
  }

  function syncProfile(p) {
    volume = p.volume;
    applyAudio();
  }

  function applyLoadout(snap) {
    const loadout = snap || wallet.snapshot();
    const musicId = loadout.equippedMusic || null;
    const effectId = loadout.equippedEffect || null;
    const settingId = loadout.equippedSetting || null;
    if (musicId !== appliedMusic) {
      const previous = appliedMusic;
      appliedMusic = musicId;
      if (musicMode !== 'on') {
        if (musicId) music.setTrack(musicId);
        else music.selectPlaylist({ restart: previous !== undefined });
        music.silence();
      } else if (musicId) {
        music.setTrack(musicId);
        music.play('on');
      } else {
        music.playDefault({ restart: previous !== undefined });
      }
    }
    if (effectId !== appliedEffect) {
      appliedEffect = effectId;
      effects.setStyle(effectId || 'plain');
    }
    if (settingId !== appliedSetting) {
      appliedSetting = settingId;
      environments.apply(settingId);
    }
    paintMusic();
  }

  function equipBought(kind, id) {
    if (kind === 'setting') {
      appliedSetting = id || null;
      environments.apply(id);
      return;
    }
    if (kind === 'music' || kind === 'playlist') {
      musicMode = 'on';
      try {
        localStorage.setItem('uvd-music', musicMode);
      } catch (error) {
        // The song still plays for this visit.
      }
      if (kind === 'playlist') music.playDefault({ restart: false });
      else {
        music.setTrack(id);
        music.play('on');
      }
      appliedMusic = kind === 'playlist' ? null : id;
      paintMusic();
      return;
    }
    effects.setStyle(id);
    appliedEffect = id;
    effect(id === 'fire' || id === 'lightning' ? 'explosion' : 'glitter');
  }

  function paintWild() {
    const button = document.getElementById('wild');
    if (!button) return;
    button.setAttribute('aria-pressed', String(wildOn));
    button.textContent = wildOn ? 'Wild chess on' : 'Wild chess';
  }

  function quitBanner() {
    if (mode === 'online') {
      const quitter = resignedSide === 'w' ? 'Unicorns' : 'Dragons';
      const winner = resignedSide === 'w' ? 'dragons' : 'unicorns';
      return `${resignedSide === onlineSide ? 'You' : quitter} quit — ${winner} win`;
    }
    if (mode === 'dragons') return 'You quit — unicorns win';
    if (mode === 'unicorns') return 'You quit — dragons win';
    return game.turn === 'w' ? 'Unicorns quit — dragons win' : 'Dragons quit — unicorns win';
  }

  function paintMusic() {
    const button = document.getElementById('music-toggle');
    if (!button) return;
    const on = musicMode === 'on';
    const snap = wallet.snapshot();
    const song = on && snap.equippedMusic;
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? 'Music on' : 'Music';
    if (!on) button.title = 'Turn music on';
    else if (song) button.title = 'Your song is playing. Turn music off';
    else button.title = 'The free playlist is playing. Turn music off';
  }

  function activeLegalMoves(st) {
    return teachCfg ? teachLegalMoves(st, teachCfg) : allLegal(st);
  }

  function activeLegalAlg(st, sq) {
    return teachCfg ? teachLegalAlgebraic(st, teachCfg, sq) : legalAlgebraic(st, sq);
  }

  function teachMeta() {
    let capturesW = 0;
    let capturesB = 0;
    let whiteMoves = 0;
    for (const move of plies) {
      if (move && move.prev && move.prev.turn === 'w') whiteMoves += 1;
      if (!move || !move.captured) continue;
      if (move.captured === move.captured.toUpperCase()) capturesB += 1;
      else capturesW += 1;
    }
    let targetsLeft = 0;
    const board = game.board;
    for (let i = 0; i < 64; i += 1) {
      const piece = board[i];
      if (piece && piece === piece.toLowerCase()) targetsLeft += 1;
    }
    return {
      plies: plies.length,
      capturesW,
      capturesB,
      whiteMoves,
      targetsLeft,
      humanSide: 'w',
    };
  }

  function startTeach(cfg) {
    if (!cfg || !cfg.fen) return false;
    stopTeachClock();
    const wasOnline = mode === 'online' || (online && online.active);
    const panelWasOpen = online && online.panelOpen;
    teachCfg = null;
    teachResult = null;
    if (wasOnline) online.leave();
    else if (panelWasOpen) online.toggle();
    teachCfg = cfg;
    teachResult = null;
    teachMoves = 0;
    teachSecondsLeft = Number(cfg.timerSeconds) || 0;
    mode = 'teach';
    requestId += 1;
    epoch += 1;
    thinking = false;
    busy = false;
    anim = null;
    selected = null;
    plies.length = 0;
    history.length = 0;
    uniCapture = 0;
    uniMove = 0;
    draCapture = 0;
    draMove = 0;
    clearMarkers();
    hidePromo();
    stopWipe();
    game = createState(cfg.fen, !cfg.enforceCheck);
    resigned = false;
    resignedSide = null;
    wildWinner = null;
    kingTaken = false;
    outcomeText = '';
    clearCapturePraise();
    effects.unfollow();
    rebuildPieces();
    closeTeachSheet();
    closeTeachBuilder();
    const bar = document.getElementById('teach-bar');
    if (bar) bar.hidden = false;
    aimCamera();
    refresh();
    if (cfg.timerSeconds) ensureTeachClock();
    if (aiTurn()) askAi();
    return true;
  }

  function startTeachById(idOrCfg) {
    if (idOrCfg && typeof idOrCfg === 'object') return startTeach(idOrCfg);
    const id = String(idOrCfg || '');
    if (id === 'pawn-wars' || id === PAWN_WARS_CONFIG.id) return startTeach(PAWN_WARS_CONFIG);
    const stage = PROGRESSIVE_STAGES.find((item) => item.id === id);
    if (stage) {
      const index = PROGRESSIVE_STAGES.indexOf(stage);
      if (!teachShowAllStages && index > teachUnlocked) return false;
      return startTeach(stage);
    }
    const drill = SINGLE_DRILLS.find((item) => item.id === id);
    if (drill) return startTeach(drill);
    const arcade = ARCADE_MODES.find((item) => item.id === id);
    if (arcade) return startTeach(arcade);
    if (id.startsWith('friendly-')) return startTeach(buildFriendlyConfig(id.slice('friendly-'.length)));
    const odds = ODDS_OPTIONS.find((item) => item.id === id);
    if (odds) return startTeach(buildFriendlyConfig(odds.id));
    if (id === 'family-pass') return startTeach(buildFamilyConfig(teachKidMode));
    if (id.startsWith('custom-')) {
      const customId = id.slice('custom-'.length);
      const saved = loadCustomDrills().find((item) => item && String(item.id) === customId);
      if (!saved) return false;
      const cfg = buildCustomDrillConfig(saved);
      return cfg ? startTeach(cfg) : false;
    }
    return false;
  }

  function exitTeachFlags() {
    stopTeachClock();
    teachSecondsLeft = 0;
    teachCfg = null;
    teachResult = null;
    teachMoves = 0;
    const bar = document.getElementById('teach-bar');
    if (bar) bar.hidden = true;
    closeTeachSheet();
    closeTeachBuilder();
  }

  function exitTeachToStored() {
    if (!teachCfg && mode !== 'teach') return false;
    exitTeachFlags();
    mode = storedMode();
    newGame();
    return true;
  }

  function teachMove(from, to, promo) {
    if (!teachCfg || busy || resigned) return false;
    if (teachResult && teachResult.over) return false;
    const options = activeLegalMoves(game);
    const result = teachApplyAlg(game, teachCfg, from, to, teachCfg.autoPromote || promo);
    if (!result || result.needsPromo) return false;
    const san = toSan(options, result, 'playing');
    history.push({
      from,
      to,
      promo: result.promo || null,
      san,
      captured: result.captured || null,
    });
    plies.push(result);
    teachMoves = plies.length;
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
      finishTeachPly();
    });
    return true;
  }

  function finishTeachPly() {
    if (!teachCfg) {
      refresh();
      return;
    }
    teachMoves = plies.length;
    teachResult = teachStatus(game, teachCfg, teachMeta());
    if (teachResult.over) {
      stopTeachClock();
      if (String(teachCfg.id || '').startsWith('prog-') && teachResult.winner === 'w') {
        const stageIndex = PROGRESSIVE_STAGES.findIndex((stage) => stage.id === teachCfg.id);
        if (stageIndex >= 0) {
          teachUnlocked = unlockNextStage(stageIndex);
          renderTeachStages();
        }
      }
      outcomeText = '';
      celebrateTeach();
      refresh();
      return;
    }
    refresh();
    if (aiTurn()) askAi();
  }

  function teachUndo() {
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
    stopWipe();
    const humanToMove = game.turn === 'w';
    let count = 1;
    // One tap undoes one ply in pass-and-play and solo drills. Versus the AI, undo the reply too.
    if (teachCfg && teachCfg.opponent === 'ai' && !teachCfg.solo && humanToMove && plies.length >= 2) count = 2;
    for (let i = 0; i < count && plies.length; i += 1) {
      unmake(game, plies.pop());
      history.pop();
    }
    teachResult = null;
    teachMoves = plies.length;
    outcomeText = '';
    resigned = false;
    resignedSide = null;
    kingTaken = false;
    wildWinner = null;
    rebuildPieces();
    clearMarkers();
    busy = false;
    if (teachCfg && teachCfg.timerSeconds && teachSecondsLeft > 0) ensureTeachClock();
    refresh();
    return true;
  }

  function celebrateTeach() {
    const center = squareCenter(3, 3);
    const position = new THREE.Vector3(center.x, BOARD_SURFACE + 0.35, center.z);
    if (effects.play('glitter', position, null)) api.lastEffect = effects.last;
  }

  function openTeachSheet() {
    if (meta && meta.closeSheets) meta.closeSheets();
    closeTeachBuilder();
    teachTimerStamp = Date.now();
    const sheet = document.getElementById('teach-sheet');
    if (sheet) sheet.hidden = false;
    renderTeachStages();
    renderCustomLists();
    paintKidMode();
    paintTeachPressed();
  }

  function closeTeachSheet() {
    const sheet = document.getElementById('teach-sheet');
    if (sheet) sheet.hidden = true;
    teachTimerStamp = Date.now();
    paintTeachPressed();
  }

  function openTeachBuilder() {
    if (meta && meta.closeSheets) meta.closeSheets();
    closeTeachSheet();
    teachTimerStamp = Date.now();
    bindBuilder();
    const sheet = document.getElementById('teach-builder-sheet');
    if (sheet) sheet.hidden = false;
    if (!builderReady) {
      builderReady = true;
      setBuilderFromFen(ODDS_OPTIONS[0].fen);
    }
    paintBuilder();
    renderCustomLists();
    paintTeachPressed();
  }

  function closeTeachBuilder() {
    const sheet = document.getElementById('teach-builder-sheet');
    if (sheet) sheet.hidden = true;
    teachTimerStamp = Date.now();
    paintTeachPressed();
  }

  function paintTeachPressed() {
    const open = document.getElementById('teach-open');
    if (!open) return;
    const sheet = document.getElementById('teach-sheet');
    const builder = document.getElementById('teach-builder-sheet');
    const openSheet = Boolean(sheet && !sheet.hidden) || Boolean(builder && !builder.hidden);
    open.setAttribute('aria-pressed', String(Boolean(teachCfg) || openSheet));
  }

  function paintTeachBar() {
    const bar = document.getElementById('teach-bar');
    if (!bar) return;
    bar.hidden = !teachCfg;
    if (!teachCfg) return;
    const title = document.getElementById('teach-title');
    const goal = document.getElementById('teach-goal');
    const metaEl = document.getElementById('teach-meta');
    if (title) title.textContent = teachCfg.title || teachCfg.label || 'Learn';
    if (goal) {
      goal.textContent = teachResult && teachResult.over && teachResult.message
        ? teachResult.message
        : (teachCfg.goal || '');
    }
    if (!metaEl) return;
    const info = teachMeta();
    const modeName = teachCfg.metaMode || '';
    if (modeName === 'timer') {
      metaEl.textContent = `${formatTeachClock(teachSecondsLeft)} · U ${info.capturesW} · D ${info.capturesB}`;
    } else if (modeName === 'captures') {
      const target = teachCfg.captureTarget || 3;
      metaEl.textContent = `U: ${info.capturesW}/${target} · D: ${info.capturesB}/${target}`;
    } else if (modeName === 'targets-left') {
      metaEl.textContent = `Left ${info.targetsLeft}`;
    } else if (modeName === 'survive') {
      const need = teachCfg.surviveMoves || 0;
      const done = teachCfg.surviveMovesCounts === 'white' ? info.whiteMoves : info.plies;
      metaEl.textContent = `Safe ${Math.min(done, need)}/${need}`;
    } else {
      metaEl.textContent = `Move ${teachMoves}`;
    }
  }

  function renderTeachStages() {
    const grid = document.getElementById('teach-stages');
    const toggle = document.getElementById('teach-all-toggle');
    if (toggle) toggle.setAttribute('aria-pressed', String(teachShowAllStages));
    if (!grid) return;
    grid.replaceChildren();
    PROGRESSIVE_STAGES.forEach((stage, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'teach-card';
      button.dataset.teachStart = stage.id;
      const allowed = teachShowAllStages || index <= teachUnlocked;
      button.disabled = !allowed;
      let badge = 'Locked';
      if (!allowed) badge = 'Locked';
      else if (index < teachUnlocked) badge = '✓';
      else if (index === teachUnlocked) badge = index === 0 ? 'Unlocked' : 'Next';
      else badge = 'Unlocked';
      const strong = document.createElement('strong');
      strong.textContent = stage.label;
      const span = document.createElement('span');
      span.textContent = `${stage.short} · ${badge}`;
      button.append(strong, span);
      grid.append(button);
    });
  }

  function renderTeachCatalog() {
    fillTeachButtons(document.getElementById('teach-drills'), SINGLE_DRILLS);
    const odds = document.getElementById('teach-odds');
    if (odds) {
      odds.replaceChildren();
      for (const item of ODDS_OPTIONS) {
        const cfg = buildFriendlyConfig(item.id);
        odds.append(teachLaunchButton({ ...cfg, short: item.label, goal: 'Friendly Match' }, cfg.id));
      }
    }
    fillTeachButtons(document.getElementById('teach-arcade'), ARCADE_MODES);
  }

  function fillTeachButtons(container, list) {
    if (!container) return;
    container.replaceChildren();
    for (const cfg of list) container.append(teachLaunchButton(cfg, cfg.id));
  }

  function teachLaunchButton(cfg, id) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'teach-big-btn';
    button.dataset.teachStart = id;
    const strong = document.createElement('strong');
    strong.textContent = cfg.short || cfg.title || cfg.label || 'Learn';
    const span = document.createElement('span');
    span.textContent = cfg.goal || '';
    button.append(strong, span);
    return button;
  }

  function paintKidMode() {
    const button = document.getElementById('teach-kid-mode');
    const blurb = document.getElementById('teach-family-blurb');
    const cfg = buildFamilyConfig(teachKidMode);
    if (button) {
      button.setAttribute('aria-pressed', String(teachKidMode));
      button.textContent = teachKidMode ? 'Kid Mode ON' : 'Kid Mode OFF';
    }
    if (blurb) blurb.textContent = cfg.goal;
  }

  function renderCustomLists() {
    const drills = loadCustomDrills();
    renderDrillRows(document.getElementById('teach-custom-list'), drills, 'menu');
    renderDrillRows(document.getElementById('builder-saved'), drills, 'builder');
  }

  function renderDrillRows(container, drills, modeName) {
    if (!container) return;
    container.replaceChildren();
    if (!drills.length) {
      container.hidden = modeName === 'menu';
      if (modeName === 'builder') {
        const empty = document.createElement('p');
        empty.className = 'muted';
        empty.textContent = 'No saved drills yet.';
        container.append(empty);
        container.hidden = false;
      }
      return;
    }
    container.hidden = false;
    for (const drill of drills) {
      const row = document.createElement('div');
      row.className = 'sheet-row';
      const body = document.createElement('div');
      body.className = 'sheet-row-body';
      const strong = document.createElement('strong');
      strong.textContent = drill.name || 'Drill';
      body.append(strong);
      const actions = document.createElement('div');
      actions.className = 'row-actions';
      if (modeName === 'builder') {
        const load = document.createElement('button');
        load.type = 'button';
        load.textContent = 'Load';
        load.dataset.customLoad = drill.id;
        actions.append(load);
      }
      const play = document.createElement('button');
      play.type = 'button';
      play.textContent = 'Play';
      play.dataset.customPlay = drill.id;
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = 'Delete';
      del.dataset.customDelete = drill.id;
      actions.append(play, del);
      row.append(body, actions);
      container.append(row);
    }
  }

  function stopTeachClock() {
    if (teachTimerId) {
      clearInterval(teachTimerId);
      teachTimerId = 0;
    }
  }

  function ensureTeachClock() {
    if (teachTimerId || !teachCfg || !teachCfg.timerSeconds) return;
    teachTimerStamp = Date.now();
    teachTimerId = setInterval(onTeachClock, 200);
  }

  function teachClockPaused() {
    if (!teachCfg || !teachCfg.timerSeconds) return true;
    if (teachResult && teachResult.over) return true;
    const sheet = document.getElementById('teach-sheet');
    const builder = document.getElementById('teach-builder-sheet');
    if (sheet && !sheet.hidden) return true;
    if (builder && !builder.hidden) return true;
    return false;
  }

  function onTeachClock() {
    if (!teachCfg || !teachCfg.timerSeconds) {
      stopTeachClock();
      return;
    }
    const now = Date.now();
    if (teachClockPaused()) {
      teachTimerStamp = now;
      return;
    }
    const delta = (now - teachTimerStamp) / 1000;
    teachTimerStamp = now;
    teachSecondsLeft = Math.max(0, teachSecondsLeft - delta);
    if (teachSecondsLeft <= 0) {
      teachSecondsLeft = 0;
      stopTeachClock();
      finishTeachTimeUp();
      return;
    }
    paintTeachBar();
  }

  function finishTeachTimeUp() {
    if (!teachCfg || (teachResult && teachResult.over)) return;
    requestId += 1;
    const wasMoving = Boolean(anim);
    thinking = false;
    busy = false;
    epoch += 1;
    anim = null;
    clearMarkers();
    hidePromo();
    selected = null;
    stopTeachClock();
    if (wasMoving) rebuildPieces();
    const info = teachMeta();
    info.timeUp = true;
    teachResult = teachStatus(game, teachCfg, info);
    teachMoves = plies.length;
    outcomeText = '';
    celebrateTeach();
    refresh();
  }

  function bindBuilder() {
    const sheet = document.getElementById('teach-builder-sheet');
    if (!sheet || sheet.dataset.bound === '1') return;
    sheet.dataset.bound = '1';
    initBuilderBoard();
    sheet.addEventListener('click', onBuilderClick);
  }

  function initBuilderBoard() {
    const board = document.getElementById('builder-board');
    if (!board || board.childElementCount) return;
    for (let rank = 7; rank >= 0; rank -= 1) {
      const rankLabel = document.createElement('span');
      rankLabel.className = 'builder-label';
      rankLabel.textContent = String(rank + 1);
      board.append(rankLabel);
      for (let file = 0; file < 8; file += 1) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `builder-sq ${(file + rank) % 2 === 0 ? 'dark' : 'light'}`;
        button.dataset.index = String(rank * 8 + file);
        board.append(button);
      }
    }
    const corner = document.createElement('span');
    corner.className = 'builder-label';
    board.append(corner);
    for (let file = 0; file < 8; file += 1) {
      const fileLabel = document.createElement('span');
      fileLabel.className = 'builder-label';
      fileLabel.textContent = 'abcdefgh'[file];
      board.append(fileLabel);
    }
  }

  function onBuilderClick(event) {
    const square = event.target.closest('#builder-board [data-index]');
    if (square) {
      placeBuilderPiece(Number(square.dataset.index));
      return;
    }
    const tool = event.target.closest('[data-builder-tool]');
    if (tool) {
      builderTool = tool.dataset.builderTool;
      paintBuilderTools();
      return;
    }
    const turn = event.target.closest('[data-builder-turn]');
    if (turn) {
      builderTurn = turn.dataset.builderTurn === 'b' ? 'b' : 'w';
      paintBuilderChoices();
      return;
    }
    const goal = event.target.closest('[data-builder-goal]');
    if (goal) {
      builderGoal = goal.dataset.builderGoal;
      paintBuilderChoices();
      return;
    }
    const opponent = event.target.closest('[data-builder-opponent]');
    if (opponent) {
      builderOpponent = opponent.dataset.builderOpponent;
      paintBuilderChoices();
      return;
    }
    if (event.target.closest('#builder-clear')) {
      builderCells = Array(64).fill(null);
      paintBuilderSquares();
      setBuilderNote('');
      return;
    }
    if (event.target.closest('#builder-starter')) {
      setBuilderFromFen(ODDS_OPTIONS[0].fen);
      setBuilderNote('');
      return;
    }
    if (event.target.closest('#builder-pawns')) {
      setBuilderFromFen(PAWN_WARS_CONFIG.fen);
      setBuilderNote('');
      return;
    }
    if (event.target.closest('#builder-save')) {
      saveBuilderDrill();
      return;
    }
    if (event.target.closest('#builder-play')) {
      playBuilderDrill();
      return;
    }
    const load = event.target.closest('[data-custom-load]');
    if (load) {
      const drill = loadCustomDrills().find((item) => item && String(item.id) === load.dataset.customLoad);
      if (drill) loadDrillIntoBuilder(drill);
      return;
    }
    const play = event.target.closest('[data-custom-play]');
    if (play) {
      startTeachById(`custom-${play.dataset.customPlay}`);
      return;
    }
    const del = event.target.closest('[data-custom-delete]');
    if (del) {
      const id = del.dataset.customDelete;
      removeCustomDrill(id);
      if (builderEditingId === id) builderEditingId = null;
      renderCustomLists();
    }
  }

  function placeBuilderPiece(index) {
    if (!Number.isInteger(index) || index < 0 || index > 63) return;
    const current = builderCells[index];
    if (builderTool === 'erase' || current === builderTool) builderCells[index] = null;
    else builderCells[index] = builderTool;
    paintBuilderSquares();
  }

  function setBuilderFromFen(fen) {
    const parsed = fenToBoardArray(fen);
    builderCells = parsed.cells.slice();
    builderTurn = parsed.turn;
    paintBuilder();
  }

  function builderDrillFromForm() {
    const nameEl = document.getElementById('builder-name');
    const surviveEl = document.getElementById('builder-survive');
    return {
      id: builderEditingId || `d${Date.now().toString(36)}`,
      name: nameEl ? nameEl.value : '',
      cells: builderCells.slice(),
      turn: builderTurn,
      goal: builderGoal,
      surviveMoves: surviveEl ? Number(surviveEl.value) : 8,
      opponent: builderOpponent,
    };
  }

  function saveBuilderDrill() {
    const drill = builderDrillFromForm();
    const check = validateCustomDrill(drill);
    if (!check.ok) {
      setBuilderNote(check.error);
      return;
    }
    const saved = storeCustomDrill({
      ...drill,
      name: check.name,
      surviveMoves: drill.goal === 'survive' ? check.surviveMoves : drill.surviveMoves,
    });
    builderEditingId = saved.id;
    setBuilderNote('Saved.');
    renderCustomLists();
  }

  function playBuilderDrill() {
    const drill = builderDrillFromForm();
    const check = validateCustomDrill(drill);
    if (!check.ok) {
      setBuilderNote(check.error);
      return;
    }
    const cfg = buildCustomDrillConfig({ ...drill, name: check.name });
    if (!cfg) {
      setBuilderNote('Could not start that drill.');
      return;
    }
    setBuilderNote('');
    startTeach(cfg);
  }

  function loadDrillIntoBuilder(drill) {
    const parsed = Array.isArray(drill.cells) ? drill.cells : [];
    builderCells = Array(64).fill(null);
    for (let i = 0; i < 64; i += 1) builderCells[i] = parsed[i] || null;
    builderTurn = drill.turn === 'b' ? 'b' : 'w';
    builderGoal = ['king', 'promote', 'capture-all', 'survive'].includes(drill.goal) ? drill.goal : 'king';
    builderOpponent = ['ai', 'solo', 'two'].includes(drill.opponent) ? drill.opponent : 'ai';
    builderEditingId = drill.id || null;
    const nameEl = document.getElementById('builder-name');
    if (nameEl) nameEl.value = drill.name || '';
    const surviveEl = document.getElementById('builder-survive');
    if (surviveEl && drill.surviveMoves) surviveEl.value = String(drill.surviveMoves);
    setBuilderNote('');
    paintBuilder();
  }

  function paintBuilder() {
    paintBuilderTools();
    paintBuilderChoices();
    paintBuilderSquares();
  }

  function paintBuilderTools() {
    for (const button of document.querySelectorAll('#builder-palette [data-builder-tool]')) {
      button.setAttribute('aria-pressed', String(button.dataset.builderTool === builderTool));
    }
  }

  function paintBuilderChoices() {
    for (const button of document.querySelectorAll('#builder-turn [data-builder-turn]')) {
      button.setAttribute('aria-pressed', String(button.dataset.builderTurn === builderTurn));
    }
    for (const button of document.querySelectorAll('#builder-goals [data-builder-goal]')) {
      button.setAttribute('aria-pressed', String(button.dataset.builderGoal === builderGoal));
    }
    for (const button of document.querySelectorAll('#builder-opponents [data-builder-opponent]')) {
      button.setAttribute('aria-pressed', String(button.dataset.builderOpponent === builderOpponent));
    }
    const surviveWrap = document.getElementById('builder-survive-wrap');
    if (surviveWrap) surviveWrap.hidden = builderGoal !== 'survive';
  }

  function paintBuilderSquares() {
    const board = document.getElementById('builder-board');
    if (!board) return;
    for (const button of board.querySelectorAll('[data-index]')) {
      const piece = builderCells[Number(button.dataset.index)] || null;
      button.textContent = piece && GLYPH[piece] ? GLYPH[piece] : '';
      button.classList.toggle('piece-w', Boolean(piece && piece === piece.toUpperCase()));
      button.classList.toggle('piece-b', Boolean(piece && piece !== piece.toUpperCase()));
    }
  }

  function setBuilderNote(text) {
    const note = document.getElementById('builder-note');
    if (note) note.textContent = text || '';
  }

  function paintIconButton() {
    const button = document.getElementById('piece-icons');
    if (!button) return;
    const on = pieceIconsEnabled();
    button.textContent = on ? 'Icons on' : 'Icons off';
    button.setAttribute('aria-pressed', String(on));
  }
}

function formatTeachClock(seconds) {
  if (seconds <= 0) return '00:00';
  const total = Math.ceil(seconds - 1e-6);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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
    // Older visits stored 'fun' or 'relaxing' song choices; those now mean music is on.
    if (value === 'on' || value === 'fun' || value === 'calm') return 'on';
    if (value === 'off') return 'off';
  } catch (error) {
    // The free playlist still starts.
  }
  return 'on';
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
