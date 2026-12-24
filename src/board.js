import * as THREE from 'three';
import { isTouchDevice } from './config.js';

export const BOARD_SURFACE = 0.16;

const FILES = 'abcdefgh';

export function squareCenter(file, rank) {
  return {
    x: file - 3.5,
    z: 3.5 - rank,
  };
}

export function addBoard(scene, renderer) {
  const board = new THREE.Group();
  board.name = 'board';

  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const marbleMap = makeTexture(marblePixel, anisotropy);
  const obsidianMap = makeTexture(obsidianPixel, anisotropy);
  const woodMap = makeTexture(woodPixel, anisotropy);
  woodMap.wrapS = THREE.RepeatWrapping;
  woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.repeat.set(2, 2);

  const marble = tileMaterial({
    map: marbleMap,
    color: 0xfff8f1,
    roughness: 0.22,
    metalness: 0.04,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.7,
  });
  const obsidian = tileMaterial({
    map: obsidianMap,
    color: 0xb9c0cc,
    roughness: 0.16,
    metalness: 0.42,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.85,
  });
  const under = new THREE.MeshStandardMaterial({
    color: 0x14110f,
    roughness: 0.7,
    metalness: 0.12,
  });
  const stone = new THREE.MeshStandardMaterial({
    color: 0x4a453f,
    roughness: 0.48,
    metalness: 0.14,
    envMapIntensity: 0.4,
  });
  const stoneDark = new THREE.MeshStandardMaterial({
    color: 0x2a2624,
    roughness: 0.62,
    metalness: 0.1,
  });
  const wood = new THREE.MeshStandardMaterial({
    map: woodMap,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.06,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd4b483,
    roughness: 0.28,
    metalness: 0.86,
    envMapIntensity: 0.8,
  });
  rememberThemeMaterial(marble);
  rememberThemeMaterial(obsidian);
  rememberThemeMaterial(under);
  rememberThemeMaterial(stone);
  rememberThemeMaterial(stoneDark);
  rememberThemeMaterial(wood);
  rememberThemeMaterial(gold);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(8.04, 0.08, 8.04), under);
  bed.position.y = 0.08;
  bed.receiveShadow = true;
  board.add(bed);

  const square = new THREE.BoxGeometry(0.92, 0.08, 0.92);
  for (let rank = 0; rank < 8; rank += 1) {
    for (let file = 0; file < 8; file += 1) {
      const dark = (file + rank) % 2 === 0;
      const tile = new THREE.Mesh(square, dark ? obsidian : marble);
      const { x, z } = squareCenter(file, rank);
      tile.position.set(x, 0.12, z);
      tile.receiveShadow = true;
      tile.castShadow = true;
      board.add(tile);
    }
  }

  addRing(board, 4.05, 4.28, 0.08, 0.17, stoneDark);
  addRing(board, 4.28, 4.78, 0.08, 0.3, stone);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.05, 0.1, 10.05), stoneDark);
  plinth.position.y = 0.05;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  board.add(plinth);

  addFinials(board, gold, stone);

  const dais = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.42, 11.4), wood);
  dais.position.y = -0.16;
  dais.receiveShadow = true;
  dais.castShadow = true;
  board.add(dais);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.8, 1.25, 24), wood);
  stem.position.y = -0.98;
  stem.castShadow = true;
  stem.receiveShadow = true;
  board.add(stem);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 4.15, 0.3, 32), wood);
  foot.position.y = -1.74;
  foot.castShadow = true;
  foot.receiveShadow = true;
  board.add(foot);

  const inlay = new THREE.Mesh(new THREE.TorusGeometry(5.55, 0.025, 8, 80), gold);
  inlay.rotation.x = Math.PI / 2;
  inlay.position.y = 0.06;
  board.add(inlay);

  addLabels(board);
  board.userData.materials = {
    light: marble,
    dark: obsidian,
    under,
    stone,
    stoneDark,
    wood,
    gold,
  };
  scene.add(board);
  return board;
}

function tileMaterial(look) {
  const shared = {
    map: look.map,
    color: look.color,
    roughness: look.roughness,
    metalness: look.metalness,
    envMapIntensity: look.envMapIntensity,
  };
  if (isTouchDevice()) return new THREE.MeshStandardMaterial(shared);
  return new THREE.MeshPhysicalMaterial({
    ...shared,
    clearcoat: look.clearcoat,
    clearcoatRoughness: look.clearcoatRoughness,
  });
}

function rememberThemeMaterial(mat) {
  mat.userData.themeDefault = {
    color: mat.color.clone(),
    roughness: mat.roughness,
    metalness: mat.metalness,
    map: mat.map || null,
    emissive: mat.emissive.clone(),
    emissiveIntensity: mat.emissiveIntensity || 0,
  };
}

function addRing(group, innerHalf, outerHalf, y0, y1, material) {
  const height = y1 - y0;
  const y = (y0 + y1) / 2;
  const thickness = outerHalf - innerHalf;
  const outerSpan = outerHalf * 2;
  const innerSpan = innerHalf * 2;
  const parts = [
    [outerSpan, thickness, 0, outerHalf - thickness / 2],
    [outerSpan, thickness, 0, -(outerHalf - thickness / 2)],
    [thickness, innerSpan, outerHalf - thickness / 2, 0],
    [thickness, innerSpan, -(outerHalf - thickness / 2), 0],
  ];
  for (const [width, depth, x, z] of parts) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function addFinials(group, gold, stone) {
  const corners = [
    [4.55, 4.55],
    [4.55, -4.55],
    [-4.55, 4.55],
    [-4.55, -4.55],
  ];
  const footGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.1, 8);
  const neckGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.22, 8);
  const capGeo = new THREE.SphereGeometry(0.09, 12, 10);
  for (const [x, z] of corners) {
    const post = new THREE.Group();
    const foot = new THREE.Mesh(footGeo, stone);
    foot.position.y = 0.32;
    const neck = new THREE.Mesh(neckGeo, stone);
    neck.position.y = 0.46;
    const cap = new THREE.Mesh(capGeo, gold);
    cap.position.y = 0.62;
    post.add(foot, neck, cap);
    post.position.set(x, 0, z);
    post.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    group.add(post);
  }
}

function addLabels(group) {
  for (let i = 0; i < 8; i += 1) {
    const file = FILES[i];
    const rank = String(i + 1);
    const along = i - 3.5;

    group.add(placeLabel(file, along, 4.52, 0));
    group.add(placeLabel(file, along, -4.52, Math.PI));
    group.add(placeLabel(rank, -4.52, -along, -Math.PI / 2));
    group.add(placeLabel(rank, 4.52, -along, Math.PI / 2));
  }
}

function placeLabel(text, x, z, yaw) {
  const label = makeLabel(text);
  label.rotation.x = -Math.PI / 2;
  const pivot = new THREE.Group();
  pivot.position.set(x, 0.32, z);
  pivot.rotation.y = yaw;
  pivot.add(label);
  return pivot;
}

function makeLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#f0ddb0';
  g.font = '600 168px Palatino Linotype, Palatino, Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 138);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), material);
}

function makeTexture(pixel, anisotropy) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  const image = g.createImageData(size, size);
  const data = image.data;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [r, b, bl] = pixel(x, y);
      const i = (y * size + x) * 4;
      data[i] = r;
      data[i + 1] = b;
      data[i + 2] = bl;
      data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function marblePixel(x, y) {
  const n = Math.sin(x * 0.045 + Math.sin(y * 0.031) * 2.4);
  const vein = Math.pow(1 - Math.abs(n), 10);
  const base = 232 + Math.sin(x * 0.02 + y * 0.015) * 8;
  return [
    base - vein * 28,
    base - vein * 18 + 2,
    base - vein * 12 + 4,
  ];
}

function obsidianPixel(x, y) {
  const sheen = Math.max(0, Math.sin((x + y * 0.6) * 0.05));
  const spark = Math.sin(x * 0.47) * Math.sin(y * 0.41);
  const v = 14 + sheen * 22 + (spark > 0.95 ? 50 : 0);
  return [v * 0.9, v * 0.95, v + 8];
}

function woodPixel(x, y) {
  const ring = Math.sin(y * 0.11 + Math.sin(x * 0.02) * 3.2);
  const grain = 78 + ring * 16;
  return [grain + 36, grain * 0.58 + 8, grain * 0.28];
}
