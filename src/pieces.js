import * as THREE from 'three';
import { BOARD_SURFACE, squareCenter } from './board.js';
import { MODEL_YAW, PIECE_MODELS, PIECE_TYPES, TARGET_HEIGHT } from './config.js';

const FILES = 'abcdefgh';
const BACK_RANK = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
const MAX_FOOTPRINT = 0.9;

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
    if (job.url) {
      try {
        const root = await loadModel(job.url);
        built = prepareModel(root);
        fromGlb = true;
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
    const fitted = fitPiece(built, job.type);
    if (fromGlb) fitted.userData.model = 'glb';
    templates[`${job.side}:${job.type}`] = fitted;
    done += 1;
    onProgress(done / jobs.length, label);
  }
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

export function spawnPiece(scene, templates, type, side, file, rank) {
  const mesh = templates[`${side}:${type}`].clone(true);
  const { x, z } = squareCenter(file, rank);
  const square = `${FILES[file]}${rank + 1}`;
  mesh.position.set(x, BOARD_SURFACE, z);
  mesh.rotation.y = side === 'white' ? Math.PI : 0;
  mesh.userData = { type, side, file, rank, square, model: mesh.userData.model || 'procedural' };
  scene.add(mesh);
  return { type, side, file, rank, square, mesh };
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

    const box = new THREE.Box3().setFromObject(piece.mesh);
    const size = box.getSize(new THREE.Vector3());
    if (size.x > 0.96 || size.z > 0.96) {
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

  if (errors.length) console.error(`[chess] ${errors.join(' | ')}`);
  return errors;
}

function fitPiece(content, type) {
  const holder = new THREE.Group();
  holder.add(content);
  markShadows(content);
  content.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(content);
  const size = box.getSize(new THREE.Vector3());
  const scale = Math.min(
    TARGET_HEIGHT[type] / Math.max(size.y, 1e-4),
    MAX_FOOTPRINT / Math.max(size.x, size.z, 1e-4),
  );
  content.scale.setScalar(scale);
  content.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(content);
  const center = box.getCenter(new THREE.Vector3());
  content.position.set(-center.x, -box.min.y, -center.z);
  return holder;
}

async function loadModel(url) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  return gltf.scene;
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

function markShadows(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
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
    accent: physical(0xc4622a, { roughness: 0.38, metalness: 0.35, emissive: 0x7a2a10, emissiveIntensity: 0.35 }),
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
