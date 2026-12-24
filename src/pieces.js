import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { BOARD_SURFACE, squareCenter } from './board.js';
import { DRAGON_HEIGHT, MODEL_YAW, PIECE_MODELS, PIECE_TYPES, TARGET_HEIGHT, UNICORN_HEIGHT, isTouchDevice } from './config.js';

// Clips stay off the template object. Cloning it JSON-copies userData and
// would drop or explode the AnimationClips.
const clipSets = new WeakMap();
// Per template: clip name -> lift samples that keep a dipping pose's
// lowest vertex on the board. Sleep and the get-up clip are never sampled.
const groundSets = new WeakMap();
const GROUND_SAMPLES = 20;
// Unicorns stay standing. These clips lie the body down or get it back up.
const DROPPED_CLIPS = new Set(['sleep', 'wake']);

const FILES = 'abcdefgh';
const BACK_RANK = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
const MAX_FOOTPRINT = 0.94;
// The king may use a little more of the square. 0.96 is the spill check.
const KING_FOOTPRINT = 0.95;
// Clear of the self-check, which wants more than 0.04 between ranks.
const KING_GAP = 0.1;
const RANK_GAP = 0.06;
// Rigged unicorns are long nose-to-tail and narrow. Width keeps MAX_FOOTPRINT,
// length may reach a little into the neighbouring ranks.
const UNICORN_LENGTH = 1.12;
const SPILL_LENGTH = 1.14;

const BUILDERS = {
  white: {
    king: unicornKing,
    queen: unicornQueen,
    bishop: unicornBishop,
    knight: unicornKnight,
    rook: unicornRook,
    pawn: unicornPawn,
  },
  black: {
    king: dragonKing,
    queen: dragonQueen,
    bishop: dragonBishop,
    knight: dragonKnight,
    rook: dragonRook,
    pawn: dragonPawn,
  },
};

let wingGeometry = null;
let eyeGeometry = null;

export async function loadTemplates(onProgress) {
  const materials = {
    white: unicornMaterials(),
    black: dragonMaterials(),
  };
  const templates = {};
  const jobs = [];
  for (const side of ['white', 'black']) {
    for (const type of PIECE_TYPES) {
      jobs.push({ side, type, url: PIECE_MODELS[side][type] });
    }
  }

  let done = 0;
  for (const job of jobs) {
    const label = job.url
      ? 'Loading models'
      : (job.side === 'white' ? 'Shaping unicorns' : 'Shaping dragons');
    onProgress(done / jobs.length, label);
    let built;
    let fromGlb = false;
    let clips = null;
    if (job.url) {
      try {
        const gltf = await loadModel(job.url);
        const root = gltf.scene;
        if (job.side === 'black') warmDragon(root);
        built = prepareModel(root);
        fromGlb = true;
        // Sleep and wake lie down, so they never become actions.
        // Every rigged dragon, including queen and king, plays idle/rest/run/glide
        // and attack/roar/flare.
        if (gltf.animations && gltf.animations.length) {
          clips = gltf.animations.filter((clip) => !DROPPED_CLIPS.has(clip.name));
          if (!clips.length) clips = null;
        }
      } catch (error) {
        console.error(error);
        built = BUILDERS[job.side][job.type](materials[job.side]);
      }
    } else {
      built = BUILDERS[job.side][job.type](materials[job.side]);
      if (!new URLSearchParams(location.search).has('genex-shot')) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    }
    // Fit the bind pose. Mixers start later, on each piece, not on this template.
    const fitted = fitPiece(built, job.type, clips, job.side);
    if (fromGlb) fitted.userData.model = 'glb';
    if (clips && clips.length) clipSets.set(fitted, clips);
    templates[`${job.side}:${job.type}`] = fitted;
    done += 1;
    onProgress(done / jobs.length, label);
  }
  // A wide model (dragon wings) hits the square before its target height.
  // Pull the shorter ranks down so the king still wins if the GLBs change.
  enforceHeightOrder(templates, 'white');
  enforceHeightOrder(templates, 'black');
  return templates;
}

export function placeStartingPieces(scene, templates) {
  const pieces = [];
  for (let file = 0; file < 8; file += 1) {
    pieces.push(spawnPiece(scene, templates, BACK_RANK[file], 'white', file, 0));
    pieces.push(spawnPiece(scene, templates, 'pawn', 'white', file, 1));
    pieces.push(spawnPiece(scene, templates, 'pawn', 'black', file, 6));
    pieces.push(spawnPiece(scene, templates, BACK_RANK[file], 'black', file, 7));
  }
  return pieces;
}

const ICON_KEY = 'uvd-piece-icons';
const ICONS = {
  white: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
  black: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' },
};
const iconMaterials = new Map();

function iconsStored() {
  try {
    const value = localStorage.getItem(ICON_KEY);
    if (value == null) return true;
    return value === '1' || value === 'true';
  } catch (error) {
    return true;
  }
}

let iconsOn = iconsStored();

export function pieceIconsEnabled() {
  return iconsOn;
}

export function setPieceIcons(on, list) {
  iconsOn = !!on;
  try {
    localStorage.setItem(ICON_KEY, iconsOn ? '1' : '0');
  } catch (error) {
    // Private browsing can refuse storage. The button still toggles this game.
  }
  if (!list) return;
  for (const piece of list) {
    const icon = piece.mesh.getObjectByName('piece-icon');
    if (icon) icon.visible = iconsOn;
  }
}

export function spawnPiece(scene, templates, type, side, file, rank) {
  const template = templates[`${side}:${type}`];
  const clips = clipSets.get(template);
  // A plain clone leaves the skeleton pointing at the template's bones.
  const mesh = clips ? cloneSkeleton(template) : template.clone(true);
  const { x, z } = squareCenter(file, rank);
  const square = `${FILES[file]}${rank + 1}`;
  mesh.position.set(x, BOARD_SURFACE, z);
  mesh.userData = { type, side, file, rank, square, model: template.userData.model || 'procedural' };
  if (clips) attachMixer(mesh, clips, groundSets.get(template));
  faceOpponent(mesh, side);
  mesh.updateMatrixWorld(true);
  const top = pieceBounds(mesh, 4000).max.y - mesh.position.y;
  const parentScale = mesh.getWorldScale(new THREE.Vector3()).y || 1;
  const icon = new THREE.Sprite(pieceIconMaterial(side, type));
  icon.name = 'piece-icon';
  icon.position.y = (top + 0.28) / parentScale;
  // Constant screen size. Small enough that neighbours do not cover each other
  // in the full-board view, still readable when the camera zooms in.
  icon.scale.setScalar(0.034 / parentScale);
  icon.center.set(0.5, 0.5);
  icon.renderOrder = 6;
  icon.visible = iconsOn;
  mesh.add(icon);
  scene.add(mesh);
  return { type, side, file, rank, square, mesh };
}

function pieceIconMaterial(side, type) {
  const key = `${side}:${type}`;
  const cached = iconMaterials.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.beginPath();
  g.arc(64, 64, 56, 0, Math.PI * 2);
  g.fillStyle = side === 'white' ? '#f4c6de' : '#3a241c';
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = side === 'white' ? '#fff6fa' : '#e7a15a';
  g.stroke();
  g.font = '700 78px "Segoe UI Symbol", "DejaVu Sans", Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 7;
  g.strokeStyle = side === 'white' ? '#6a304c' : '#1a0c08';
  g.strokeText(ICONS[side][type], 64, 70);
  g.fillStyle = side === 'white' ? '#fff8fb' : '#f3c48a';
  g.fillText(ICONS[side][type], 64, 70);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    sizeAttenuation: false,
  });
  iconMaterials.set(key, material);
  return material;
}

const IDLE_MIX_STEP = 1 / 30;

export function tickPieces(list, delta) {
  if (!(delta > 0)) return;
  // Phones step idle herds at 30 Hz. A move, attack, or capture clip still
  // advances every frame, and desktop keeps every piece on the full rate.
  const throttleIdle = isTouchDevice();
  for (const piece of list) {
    const mesh = piece.mesh;
    const mixer = mesh.userData.mixer;
    if (!mixer) continue;
    const idle = mesh.userData.actions && mesh.userData.actions.idle;
    const moving = !!(mesh.userData.persona && mesh.userData.persona.mode === 'busy');
    const idleOnly = throttleIdle && !moving && mesh.userData.currentAction === idle && !!idle;
    if (!idleOnly) {
      mesh.userData._idleAcc = 0;
      mixer.update(delta);
      groundPiece(mesh);
      continue;
    }
    const acc = (mesh.userData._idleAcc || 0) + delta;
    if (acc < IDLE_MIX_STEP) {
      mesh.userData._idleAcc = acc;
      continue;
    }
    mesh.userData._idleAcc = 0;
    mixer.update(acc);
    groundPiece(mesh);
  }
}

// Blend each running clip's lift by its weight so cross-fades stay planted.
export function groundPiece(mesh) {
  const curves = mesh.userData.groundCurves;
  const body = mesh.userData.body;
  const actions = mesh.userData.actions;
  if (!curves || !body || !actions) return;
  let lift = 0;
  let total = 0;
  for (const name in actions) {
    const curve = curves[name];
    const action = actions[name];
    if (!curve || !action.enabled || !action.isScheduled()) continue;
    const weight = action.getEffectiveWeight();
    if (!(weight > 0)) continue;
    const duration = action.getClip().duration || 1;
    const f = Math.min(1, Math.max(0, (action.time % (duration + 1e-6)) / duration)) * (curve.length - 1);
    const i = Math.floor(f);
    const value = i >= curve.length - 1 ? curve[curve.length - 1] : curve[i] + (curve[i + 1] - curve[i]) * (f - i);
    lift += weight * value;
    total += weight;
  }
  body.position.y = mesh.userData.baseY + (total > 0 ? lift / total : 0);
}

// Models face local +Z (nose ahead of the hips). atan2(dx, dz) yaws that axis
// toward a destination. Opponent facing is the same formula: white looks -Z.
export function faceTravel(mesh, from, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (dx * dx + dz * dz < 1e-8) return;
  mesh.rotation.y = Math.atan2(dx, dz);
}

export function faceOpponent(mesh, side) {
  mesh.rotation.y = side === 'white' ? Math.PI : 0;
}

export function playPieceClip(mesh, name, { loop = true, fade = 0.2 } = {}) {
  if (DROPPED_CLIPS.has(name)) return null;
  const actions = mesh.userData.actions;
  const next = actions && actions[name];
  if (!next) return null;
  const prev = mesh.userData.currentAction;
  if (prev === next && next.isRunning()) return next;
  next.reset();
  next.enabled = true;
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  next.clampWhenFinished = !loop;
  if (loop && name === 'idle') next.time = Math.random() * next.getClip().duration;
  next.play();
  if (prev && prev !== next) {
    prev.fadeOut(fade);
    next.fadeIn(fade);
  }
  mesh.userData.currentAction = next;
  return next;
}

function attachMixer(mesh, clips, curves) {
  const mixer = new THREE.AnimationMixer(mesh);
  const actions = {};
  for (const clip of clips) {
    if (DROPPED_CLIPS.has(clip.name)) continue;
    actions[clip.name] = mixer.clipAction(clip);
  }
  mesh.userData.mixer = mixer;
  mesh.userData.actions = actions;
  mesh.traverse((child) => {
    if (child.isSkinnedMesh) child.frustumCulled = false;
  });
  const idle = actions.idle;
  if (!idle) return;
  idle.setLoop(THREE.LoopRepeat, Infinity);
  idle.play();
  // Neighbours start mid-clip so the herd does not breathe in step.
  idle.time = Math.random() * idle.getClip().duration;
  mixer.update(0);
  mesh.userData.currentAction = idle;
  if (curves) {
    mesh.userData.groundCurves = curves;
    mesh.userData.body = mesh.children[0];
    mesh.userData.baseY = mesh.children[0].position.y;
    groundPiece(mesh);
  }
}

export function verifySetup(pieces, camera, controls) {
  const errors = [];
  if (pieces.length !== 32) errors.push(`expected 32 pieces, found ${pieces.length}`);
  if (pieces[0]?.mesh?.parent) pieces[0].mesh.parent.updateMatrixWorld(true);

  const seen = new Set();
  const heights = { white: {}, black: {} };
  for (const piece of pieces) {
    if (seen.has(piece.square)) errors.push(`duplicate square ${piece.square}`);
    seen.add(piece.square);

    const { x, z } = squareCenter(piece.file, piece.rank);
    if (Math.abs(piece.mesh.position.x - x) > 0.001 || Math.abs(piece.mesh.position.z - z) > 0.001) {
      errors.push(`${piece.square} is off its square`);
    }
    if (Math.abs(piece.mesh.position.y - BOARD_SURFACE) > 0.001) {
      errors.push(`${piece.square} is not on the board`);
    }

    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(piece.mesh.quaternion);
    const toward = piece.side === 'white' ? -1 : 1;
    if (forward.dot(new THREE.Vector3(0, 0, toward)) < 0.95) {
      errors.push(`${piece.square} does not face the opponent`);
    }

    const box = pieceBounds(piece.mesh, 4000);
    const size = box.getSize(new THREE.Vector3());
    const long = isRigged(piece.mesh) ? SPILL_LENGTH : 0.96;
    if (Math.min(size.x, size.z) > 0.96 || Math.max(size.x, size.z) > long) {
      errors.push(`${piece.square} spills out of its square`);
    }
    if (Math.abs(box.min.y - BOARD_SURFACE) > 0.02) {
      errors.push(`${piece.square} is not sitting on the board`);
    }
    heights[piece.side][piece.type] = size.y;

    const onBack = piece.rank === 0 || piece.rank === 7;
    if (onBack && piece.type !== BACK_RANK[piece.file]) {
      errors.push(`${piece.square} is a ${piece.type}`);
    }
    if (!onBack && piece.type !== 'pawn') errors.push(`${piece.square} should be a pawn`);
    if (piece.rank <= 1 && piece.side !== 'white') errors.push(`${piece.square} should be white`);
    if (piece.rank >= 6 && piece.side !== 'black') errors.push(`${piece.square} should be black`);
  }

  for (let file = 0; file < 8; file += 1) {
    for (const rank of [1, 2, 7, 8]) {
      const square = `${FILES[file]}${rank}`;
      if (!seen.has(square)) errors.push(`missing ${square}`);
    }
  }

  for (const side of ['white', 'black']) {
    const h = heights[side];
    const pairs = [
      ['king', 'queen'],
      ['queen', 'bishop'],
      ['bishop', 'knight'],
      ['bishop', 'rook'],
      ['knight', 'pawn'],
      ['rook', 'pawn'],
    ];
    for (const [taller, shorter] of pairs) {
      if (!((h[taller] ?? 0) > (h[shorter] ?? 0) + 0.04)) {
        errors.push(`${side} ${taller} is not taller than ${shorter}`);
      }
    }
    if (h.knight != null && h.rook != null && Math.abs(h.knight - h.rook) > 0.04) {
      errors.push(`${side} knight and rook are not the same height`);
    }
  }

  if (camera.position.z <= 1 || camera.position.y <= 0) {
    errors.push('the view is not from the unicorn side');
  }
  if (controls.maxPolarAngle >= Math.PI / 2 - 0.01) {
    errors.push('the camera can go under the board');
  }

  if (errors.length) console.warn(`[chess] ${errors.join(' | ')}`);
  return errors;
}

function pieceHeight(holder) {
  holder.updateMatrixWorld(true);
  return pieceBounds(holder).getSize(new THREE.Vector3()).y;
}

function isRigged(object) {
  let found = false;
  object.traverse((child) => { if (child.isSkinnedMesh) found = true; });
  return found;
}

// Box3.setFromObject caches a skinned mesh's box in whatever pose it first saw
// (the bind pose here). Skin the vertices in the pose actually on screen.
const _vertex = new THREE.Vector3();
export function pieceBounds(object, maxSamples = Infinity) {
  if (!isRigged(object)) return new THREE.Box3().setFromObject(object);
  const box = new THREE.Box3();
  object.updateMatrixWorld(true);
  object.traverse((child) => {
    if (!child.isMesh) return;
    const pos = child.geometry && child.geometry.attributes.position;
    if (!pos) return;
    if (child.isSkinnedMesh) child.skeleton.update();
    const step = Math.max(1, Math.floor(pos.count / maxSamples));
    for (let i = 0; i < pos.count; i += step) {
      child.getVertexPosition(i, _vertex);
      box.expandByPoint(_vertex.applyMatrix4(child.matrixWorld));
    }
  });
  return box;
}

// Measure a rigged piece in the idle pose at t = 0, the pose it stands in.
function poseForFit(content, clips) {
  const clip = clips.find((item) => item.name === 'idle') || clips[0];
  const mixer = new THREE.AnimationMixer(content);
  mixer.clipAction(clip).play();
  mixer.update(0);
  content.updateMatrixWorld(true);
}

function capHeight(holder, maxHeight) {
  const current = pieceHeight(holder);
  if (!(current > maxHeight + 1e-4) || current < 1e-4) return current;
  holder.scale.multiplyScalar(maxHeight / current);
  holder.updateMatrixWorld(true);
  return maxHeight;
}

function enforceHeightOrder(templates, side) {
  const holder = (type) => templates[`${side}:${type}`];
  const kingH = pieceHeight(holder('king'));
  const queenH = capHeight(holder('queen'), kingH - KING_GAP);
  const bishopH = capHeight(holder('bishop'), queenH - RANK_GAP);
  const knightH = pieceHeight(holder('knight'));
  const rookH = pieceHeight(holder('rook'));
  const shared = Math.min(knightH, rookH, bishopH - RANK_GAP);
  capHeight(holder('knight'), shared);
  capHeight(holder('rook'), shared);
  const minorH = Math.min(pieceHeight(holder('knight')), pieceHeight(holder('rook')));
  capHeight(holder('pawn'), minorH - RANK_GAP);
}

function fitPiece(content, type, clips, side) {
  const holder = new THREE.Group();
  holder.add(content);
  markShadows(content);
  if (clips && clips.length && isRigged(content)) return fitRigged(holder, content, type, clips, side);
  content.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(content);
  const size = box.getSize(new THREE.Vector3());
  const footprint = type === 'king' ? KING_FOOTPRINT : MAX_FOOTPRINT;
  const scale = Math.min(
    TARGET_HEIGHT[type] / Math.max(size.y, 1e-4),
    footprint / Math.max(size.x, size.z, 1e-4),
  );
  content.scale.setScalar(scale);
  content.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(content);
  const center = box.getCenter(new THREE.Vector3());
  content.position.set(-center.x, -box.min.y, -center.z);
  return holder;
}

function fitRigged(holder, content, type, clips, side) {
  const heights = side === 'black' ? DRAGON_HEIGHT : UNICORN_HEIGHT;
  poseForFit(content, clips);
  let box = pieceBounds(holder);
  const size = box.getSize(new THREE.Vector3());
  const factor = Math.min(
    heights[type] / Math.max(size.y, 1e-4),
    MAX_FOOTPRINT / Math.max(Math.min(size.x, size.z), 1e-4),
    UNICORN_LENGTH / Math.max(size.x, size.z, 1e-4),
  );
  content.scale.multiplyScalar(factor);
  // Twice: the second pass only mops up float error.
  for (let pass = 0; pass < 2; pass += 1) {
    box = pieceBounds(holder);
    const center = box.getCenter(new THREE.Vector3());
    content.position.x -= center.x;
    content.position.z -= center.z;
    content.position.y -= box.min.y;
    content.updateMatrixWorld(true);
  }
  groundSets.set(holder, groundCurves(holder, content, clips));
  poseForFit(content, clips);
  holder.userData.rigged = true;
  return holder;
}

function groundCurves(holder, content, clips) {
  const mixer = new THREE.AnimationMixer(content);
  const curves = {};
  for (const clip of clips) {
    if (DROPPED_CLIPS.has(clip.name)) continue;
    const action = mixer.clipAction(clip);
    const samples = new Float32Array(GROUND_SAMPLES + 1);
    let any = false;
    for (let s = 0; s <= GROUND_SAMPLES; s += 1) {
      mixer.stopAllAction();
      action.reset();
      action.play();
      action.time = (s / GROUND_SAMPLES) * clip.duration * 0.9999;
      mixer.update(0);
      const low = pieceBounds(holder, 2500).min.y;
      // Only lift. A clip that leaves the ground (a kick) keeps its hop.
      samples[s] = low < -0.004 ? -low : 0;
      if (samples[s] > 0) any = true;
    }
    if (any) curves[clip.name] = samples;
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(content);
  return curves;
}

async function loadModel(url) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  return loader.loadAsync(url);
}

function prepareModel(root) {
  const wrapper = new THREE.Group();
  wrapper.add(root);
  if (MODEL_YAW) root.rotation.y = MODEL_YAW;
  markShadows(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;
  return wrapper;
}

function warmDragon(root) {
  root.traverse((child) => {
    const list = child.material
      ? (Array.isArray(child.material) ? child.material : [child.material])
      : [];
    for (const material of list) {
      if (!material?.emissive) continue;
      const glow = material.emissive.r + material.emissive.g + material.emissive.b;
      if (glow < 0.05 && !material.emissiveMap) continue;
      if (glow < 0.35 && material.emissiveMap) material.emissive.setRGB(1, 0.46, 0.16);
      material.emissiveIntensity = Math.min(4.2, Math.max(2.2, (material.emissiveIntensity ?? 1) * 2.6));
    }
  });
}

function markShadows(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = false;
    }
  });
}

function unicornMaterials() {
  return {
    body: physical(0xf4d4e4, { roughness: 0.24, metalness: 0.05, clearcoat: 0.85, sheen: 0.55, sheenColor: new THREE.Color(0xffe6f3) }),
    accent: physical(0xe0c17a, { roughness: 0.28, metalness: 0.84, clearcoat: 0.35 }),
    horn: physical(0xfff6ea, { roughness: 0.16, metalness: 0.04, clearcoat: 1, emissive: 0x443322, emissiveIntensity: 0.12 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x243044, emissive: 0x8eb4dd, emissiveIntensity: 0.45, roughness: 0.3 }),
  };
}

function dragonMaterials() {
  return {
    body: physical(0x221824, { roughness: 0.4, metalness: 0.52, clearcoat: 0.28, sheen: 0.25, sheenColor: new THREE.Color(0x6a3044) }),
    accent: physical(0xc4622a, { roughness: 0.38, metalness: 0.35, emissive: 0xff5a18, emissiveIntensity: 0.7 }),
    horn: physical(0x3a342c, { roughness: 0.34, metalness: 0.45 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x2a0c04, emissive: 0xff5a18, emissiveIntensity: 0.9, roughness: 0.35 }),
    wing: physical(0x6e283c, { roughness: 0.52, metalness: 0.16, side: THREE.DoubleSide }),
  };
}

function physical(color, extra) {
  return new THREE.MeshPhysicalMaterial({
    color,
    envMapIntensity: 0.62,
    ...extra,
  });
}

function lathe(points, material, segments = 18) {
  return new THREE.Mesh(
    new THREE.LatheGeometry(points.map(([radius, y]) => new THREE.Vector2(radius, y)), segments),
    material,
  );
}

function plinth(material, radius) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.05, 0.05, 18), material);
  mesh.position.y = 0.025;
  return mesh;
}

function horn(radius, height, material, tiltX = 0) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 8), material);
  mesh.position.y = height / 2;
  group.add(mesh);
  group.rotation.x = tiltX;
  return group;
}

function ring(radius, tube, material, y) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 16), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

function eyes(group, material, x, y, z, scale) {
  if (!eyeGeometry) eyeGeometry = new THREE.SphereGeometry(1, 8, 8);
  const left = new THREE.Mesh(eyeGeometry, material);
  left.scale.setScalar(scale);
  left.position.set(-x, y, z);
  const right = left.clone();
  right.position.x = x;
  group.add(left, right);
}

function addWings(group, material, y, scale, lift) {
  if (!wingGeometry) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.08, 0.07, 0.2, 0.16, 0.3, 0.05);
    shape.bezierCurveTo(0.24, 0.0, 0.26, -0.07, 0.12, -0.07);
    shape.lineTo(0, 0);
    wingGeometry = new THREE.ShapeGeometry(shape);
  }
  const left = new THREE.Mesh(wingGeometry, material);
  left.position.set(0.05, y, 0);
  left.scale.setScalar(scale);
  left.rotation.set(0.15, -0.45, lift);
  const right = new THREE.Mesh(wingGeometry, material);
  right.position.set(-0.05, y, 0);
  right.scale.set(-scale, scale, scale);
  right.rotation.set(0.15, 0.45, -lift);
  group.add(left, right);
}

function unicornPawn(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.accent, 0.2));
  group.add(lathe([
    [0.16, 0.05],
    [0.2, 0.09],
    [0.11, 0.14],
    [0.07, 0.24],
    [0.09, 0.32],
    [0.13, 0.38],
    [0.07, 0.43],
    [0.0, 0.45],
  ], mats.body));
  const spike = horn(0.02, 0.11, mats.horn, 0.15);
  spike.position.set(0, 0.42, 0.02);
  group.add(spike);
  return group;
}

function unicornRook(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.accent, 0.22));
  group.add(lathe([
    [0.18, 0.05],
    [0.2, 0.1],
    [0.15, 0.16],
    [0.13, 0.4],
    [0.17, 0.48],
    [0.15, 0.52],
  ], mats.body));
  group.add(ring(0.145, 0.012, mats.accent, 0.28));
  const merlon = new THREE.BoxGeometry(0.06, 0.07, 0.06);
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const block = new THREE.Mesh(merlon, mats.body);
    block.position.set(Math.cos(angle) * 0.11, 0.56, Math.sin(angle) * 0.11);
    group.add(block);
  }
  return group;
}

function unicornKnight(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.accent, 0.21));
  group.add(lathe([
    [0.16, 0.05],
    [0.19, 0.1],
    [0.12, 0.16],
    [0.1, 0.28],
  ], mats.body));
  const neck = lathe([
    [0.07, 0],
    [0.075, 0.08],
    [0.055, 0.16],
  ], mats.body, 12);
  neck.position.set(0, 0.26, 0.02);
  neck.rotation.x = 0.7;
  group.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), mats.body);
  head.scale.set(0.85, 0.8, 1.25);
  head.position.set(0, 0.42, 0.16);
  group.add(head);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), mats.body);
  snout.scale.set(0.8, 0.7, 1.3);
  snout.position.set(0, 0.39, 0.24);
  group.add(snout);
  const spike = horn(0.018, 0.16, mats.horn, 0.35);
  spike.position.set(0, 0.46, 0.16);
  group.add(spike);
  const ear = new THREE.ConeGeometry(0.018, 0.06, 6);
  for (const side of [-1, 1]) {
    const mesh = new THREE.Mesh(ear, mats.body);
    mesh.position.set(side * 0.04, 0.49, 0.12);
    mesh.rotation.z = side * -0.4;
    group.add(mesh);
  }
  eyes(group, mats.eye, 0.045, 0.43, 0.2, 0.012);
  return group;
}

function unicornBishop(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.accent, 0.2));
  group.add(lathe([
    [0.16, 0.05],
    [0.2, 0.1],
    [0.1, 0.18],
    [0.07, 0.34],
    [0.1, 0.46],
    [0.06, 0.58],
    [0.0, 0.66],
  ], mats.body));
  group.add(ring(0.09, 0.012, mats.accent, 0.4));
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.12, 0.02), mats.accent);
  slit.position.set(0, 0.5, 0.055);
  group.add(slit);
  return group;
}

function unicornQueen(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.accent, 0.22));
  group.add(lathe([
    [0.17, 0.05],
    [0.22, 0.1],
    [0.12, 0.18],
    [0.08, 0.36],
    [0.13, 0.5],
    [0.09, 0.6],
    [0.04, 0.64],
  ], mats.body));
  group.add(ring(0.1, 0.012, mats.accent, 0.52));
  const tine = new THREE.ConeGeometry(0.018, 0.09, 6);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const mesh = new THREE.Mesh(tine, mats.accent);
    mesh.position.set(Math.cos(angle) * 0.06, 0.7, Math.sin(angle) * 0.06);
    group.add(mesh);
  }
  const spike = horn(0.016, 0.12, mats.horn, 0.2);
  spike.position.set(0, 0.66, 0.02);
  group.add(spike);
  return group;
}

function unicornKing(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.accent, 0.24));
  group.add(lathe([
    [0.19, 0.05],
    [0.24, 0.11],
    [0.14, 0.2],
    [0.1, 0.4],
    [0.15, 0.56],
    [0.11, 0.68],
    [0.05, 0.74],
  ], mats.body));
  group.add(ring(0.12, 0.014, mats.accent, 0.58));
  const upright = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.03), mats.accent);
  upright.position.y = 0.86;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), mats.accent);
  bar.position.y = 0.9;
  group.add(upright, bar);
  const spike = horn(0.016, 0.1, mats.horn, 0.25);
  spike.position.set(0, 0.74, 0.06);
  group.add(spike);
  return group;
}

function dragonPawn(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.horn, 0.2));
  group.add(lathe([
    [0.15, 0.05],
    [0.19, 0.1],
    [0.12, 0.16],
    [0.1, 0.26],
    [0.12, 0.34],
    [0.04, 0.4],
  ], mats.body));
  addWings(group, mats.wing, 0.24, 0.55, 0.5);
  const spike = horn(0.02, 0.08, mats.horn, -0.4);
  spike.position.set(0, 0.34, -0.02);
  group.add(spike);
  eyes(group, mats.eye, 0.045, 0.32, 0.08, 0.012);
  group.add(tail(mats.body, [
    [0, 0.16, -0.05],
    [0.04, 0.24, -0.1],
    [0, 0.3, -0.02],
  ], 0.018));
  return group;
}

function dragonRook(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.horn, 0.22));
  group.add(lathe([
    [0.18, 0.05],
    [0.21, 0.11],
    [0.15, 0.18],
    [0.14, 0.4],
    [0.18, 0.48],
  ], mats.body));
  const spine = new THREE.ConeGeometry(0.02, 0.07, 5);
  for (let i = 0; i < 4; i += 1) {
    const mesh = new THREE.Mesh(spine, mats.accent);
    mesh.position.set(0, 0.32 + i * 0.06, 0.1);
    mesh.rotation.x = -0.4;
    group.add(mesh);
  }
  addWings(group, mats.wing, 0.3, 0.45, 0.7);
  const merlon = new THREE.BoxGeometry(0.05, 0.08, 0.05);
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2;
    const block = new THREE.Mesh(merlon, mats.horn);
    block.position.set(Math.cos(angle) * 0.12, 0.54, Math.sin(angle) * 0.12);
    group.add(block);
  }
  return group;
}

function dragonKnight(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.horn, 0.21));
  group.add(lathe([
    [0.16, 0.05],
    [0.2, 0.12],
    [0.13, 0.2],
    [0.1, 0.28],
  ], mats.body));
  const neck = lathe([
    [0.07, 0],
    [0.08, 0.1],
    [0.05, 0.16],
  ], mats.body, 12);
  neck.position.set(0, 0.24, 0.02);
  neck.rotation.x = 0.8;
  group.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), mats.body);
  head.scale.set(0.9, 0.75, 1.35);
  head.position.set(0, 0.4, 0.16);
  group.add(head);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mats.body);
  jaw.scale.set(0.7, 0.45, 1.4);
  jaw.position.set(0, 0.35, 0.24);
  group.add(jaw);
  for (const side of [-1, 1]) {
    const spike = horn(0.016, 0.12, mats.horn, -0.2);
    spike.position.set(side * 0.04, 0.44, 0.08);
    spike.rotation.z = side * 0.5;
    group.add(spike);
  }
  eyes(group, mats.eye, 0.05, 0.41, 0.2, 0.013);
  addWings(group, mats.wing, 0.28, 0.7, 0.45);
  group.add(tail(mats.body, [
    [0, 0.18, -0.04],
    [0.06, 0.28, -0.12],
    [-0.02, 0.34, -0.04],
  ], 0.02));
  return group;
}

function dragonBishop(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.horn, 0.2));
  group.add(lathe([
    [0.16, 0.05],
    [0.2, 0.12],
    [0.1, 0.22],
    [0.08, 0.4],
    [0.11, 0.52],
    [0.04, 0.62],
  ], mats.body));
  for (const side of [-1, 1]) {
    const spike = horn(0.018, 0.14, mats.horn, -0.35);
    spike.position.set(side * 0.04, 0.56, 0);
    spike.rotation.z = side * 0.35;
    group.add(spike);
  }
  addWings(group, mats.wing, 0.36, 0.62, 0.55);
  group.add(ring(0.09, 0.01, mats.accent, 0.34));
  eyes(group, mats.eye, 0.04, 0.5, 0.07, 0.012);
  return group;
}

function dragonQueen(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.horn, 0.22));
  group.add(lathe([
    [0.17, 0.05],
    [0.22, 0.12],
    [0.12, 0.2],
    [0.09, 0.4],
    [0.13, 0.54],
    [0.06, 0.66],
  ], mats.body));
  for (const side of [-1, 1]) {
    const spike = horn(0.02, 0.16, mats.horn, -0.3);
    spike.position.set(side * 0.05, 0.62, 0);
    spike.rotation.z = side * 0.4;
    group.add(spike);
  }
  addWings(group, mats.wing, 0.4, 0.85, 0.4);
  group.add(ring(0.11, 0.012, mats.accent, 0.5));
  group.add(tail(mats.body, [
    [0, 0.2, -0.04],
    [0.08, 0.36, -0.14],
    [0, 0.46, -0.02],
  ], 0.02));
  eyes(group, mats.eye, 0.045, 0.56, 0.08, 0.013);
  return group;
}

function dragonKing(mats) {
  const group = new THREE.Group();
  group.add(plinth(mats.horn, 0.24));
  group.add(lathe([
    [0.19, 0.05],
    [0.24, 0.12],
    [0.14, 0.22],
    [0.11, 0.46],
    [0.16, 0.62],
    [0.08, 0.76],
  ], mats.body));
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const spike = horn(0.02, 0.14, mats.horn, -0.45);
    spike.position.set(Math.cos(angle) * 0.07, 0.74, Math.sin(angle) * 0.07);
    group.add(spike);
  }
  const crown = ring(0.08, 0.012, mats.accent, 0.74);
  group.add(crown);
  addWings(group, mats.wing, 0.46, 0.95, 0.35);
  group.add(tail(mats.body, [
    [0, 0.22, -0.05],
    [0.1, 0.4, -0.16],
    [-0.02, 0.52, -0.04],
  ], 0.022));
  eyes(group, mats.eye, 0.05, 0.64, 0.09, 0.014);
  return group;
}

function tail(material, points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 8, radius, 5, false), material);
}
