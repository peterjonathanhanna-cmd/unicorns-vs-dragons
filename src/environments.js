// Procedural board themes. Scenery stays outside the play slab (±4.15, y 0.02–2.6)
// and off the sight lines from (0, 7.6, ±9.6), so pieces, highlights, and square
// picks stay clear. Hero landmarks sit about 5.5–9.5 from center, inside the
// fitted camera on desktop and portrait. Switching disposes the previous theme.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SETTING_IDS = ['christmas', 'forest', 'island', 'volcano', 'neon', 'oasis', 'cosmic', 'sakura', 'atlantis', 'gothic', 'candy', 'steampunk', 'egypt', 'arctic', 'cloud', 'halloween_pumpkin_patch', 'easter_spring_garden', 'autumn_golden_forest'];

const GROUND_Y = -0.5;

const LOOKS = {
  christmas: {
    light: { color: 0xf4f8fc, roughness: 0.2, metalness: 0.05, map: null },
    dark: { color: 0x8ec8ea, roughness: 0.2, metalness: 0.16, map: null },
    gold: { color: 0xf0c14b, roughness: 0.26, metalness: 0.8, emissive: 0x6a4010, emissiveIntensity: 0.35 },
    stone: { color: 0xc6a15a, roughness: 0.4, metalness: 0.35 },
    stoneDark: { color: 0x8a6a38, roughness: 0.48, metalness: 0.22 },
    wood: { color: 0xd5e3ef, roughness: 0.55, metalness: 0.04, map: null },
    under: { color: 0xc5d6e6, roughness: 0.62, metalness: 0.04 },
  },
  forest: {
    light: { color: 0xf0e2c4, roughness: 0.62, metalness: 0.02, map: null },
    dark: { color: 0x2f6b45, roughness: 0.74, metalness: 0.02, map: null },
    gold: { color: 0xc6a15a, roughness: 0.38, metalness: 0.62, emissive: 0x3a280c, emissiveIntensity: 0.12 },
    stone: { color: 0x6b4e32, roughness: 0.7, metalness: 0.06 },
    stoneDark: { color: 0x3e3428, roughness: 0.78, metalness: 0.04 },
    wood: { color: 0x6a4528, roughness: 0.72, metalness: 0.04, map: null },
    under: { color: 0x2a2118, roughness: 0.8, metalness: 0.02 },
  },
  island: {
    light: { color: 0xf6e2b8, roughness: 0.58, metalness: 0.03, map: null },
    dark: { color: 0x1f8f93, roughness: 0.32, metalness: 0.12, map: null },
    gold: { color: 0xd7b07a, roughness: 0.4, metalness: 0.55, emissive: 0x4a3010, emissiveIntensity: 0.12 },
    stone: { color: 0xb08968, roughness: 0.62, metalness: 0.08 },
    stoneDark: { color: 0x8a6848, roughness: 0.7, metalness: 0.06 },
    wood: { color: 0xc4925c, roughness: 0.68, metalness: 0.05, map: null },
    under: { color: 0xc4a06a, roughness: 0.7, metalness: 0.04 },
  },
  volcano: {
    light: { color: 0x2a2428, roughness: 0.42, metalness: 0.28, map: null },
    dark: { color: 0x5a2414, roughness: 0.38, metalness: 0.22, map: null },
    gold: { color: 0xffb020, roughness: 0.22, metalness: 0.86, emissive: 0xff5a10, emissiveIntensity: 0.55 },
    stone: { color: 0x3a2a24, roughness: 0.7, metalness: 0.12 },
    stoneDark: { color: 0x1a1210, roughness: 0.78, metalness: 0.08 },
    wood: { color: 0x4a3024, roughness: 0.72, metalness: 0.06, map: null },
    under: { color: 0x1c0e0c, roughness: 0.8, metalness: 0.04 },
  },
  neon: {
    light: { color: 0x1c2430, roughness: 0.28, metalness: 0.55, map: null },
    dark: { color: 0x7a1a6a, roughness: 0.22, metalness: 0.48, map: null },
    gold: { color: 0x39f3ff, roughness: 0.18, metalness: 0.9, emissive: 0x18a0c8, emissiveIntensity: 0.7 },
    stone: { color: 0x16141e, roughness: 0.45, metalness: 0.4 },
    stoneDark: { color: 0x0a0812, roughness: 0.5, metalness: 0.35 },
    wood: { color: 0x121018, roughness: 0.48, metalness: 0.32, map: null },
    under: { color: 0x080610, roughness: 0.55, metalness: 0.28 },
  },
  oasis: {
    light: { color: 0xe8c992, roughness: 0.62, metalness: 0.04, map: null },
    dark: { color: 0xc4893a, roughness: 0.58, metalness: 0.08, map: null },
    gold: { color: 0xc9a227, roughness: 0.32, metalness: 0.78, emissive: 0x6a4808, emissiveIntensity: 0.22 },
    stone: { color: 0xb08958, roughness: 0.68, metalness: 0.08 },
    stoneDark: { color: 0x8a6840, roughness: 0.74, metalness: 0.06 },
    wood: { color: 0xd2a468, roughness: 0.7, metalness: 0.05, map: null },
    under: { color: 0xc4a06a, roughness: 0.76, metalness: 0.04 },
  },
  cosmic: {
    light: { color: 0x1a1648, roughness: 0.3, metalness: 0.42, map: null },
    dark: { color: 0xc5cde8, roughness: 0.22, metalness: 0.55, map: null },
    gold: { color: 0xf0d060, roughness: 0.24, metalness: 0.88, emissive: 0x8a6010, emissiveIntensity: 0.4 },
    stone: { color: 0x2a2460, roughness: 0.48, metalness: 0.28 },
    stoneDark: { color: 0x12102a, roughness: 0.55, metalness: 0.22 },
    wood: { color: 0x1c1840, roughness: 0.5, metalness: 0.2, map: null },
    under: { color: 0x0c0a1c, roughness: 0.6, metalness: 0.16 },
  },
  sakura: {
    light: { color: 0xf4c6d4, roughness: 0.48, metalness: 0.06, map: null },
    dark: { color: 0x7a4a2a, roughness: 0.62, metalness: 0.08, map: null },
    gold: { color: 0xd4a017, roughness: 0.3, metalness: 0.72, emissive: 0x6a3808, emissiveIntensity: 0.18 },
    stone: { color: 0x8a7a68, roughness: 0.7, metalness: 0.08 },
    stoneDark: { color: 0x5a4a3a, roughness: 0.76, metalness: 0.06 },
    wood: { color: 0x8a5a38, roughness: 0.68, metalness: 0.05, map: null },
    under: { color: 0xe8d4c8, roughness: 0.78, metalness: 0.04 },
  },
  atlantis: {
    light: { color: 0xe8c4b8, roughness: 0.36, metalness: 0.18, map: null },
    dark: { color: 0x0d5c68, roughness: 0.28, metalness: 0.22, map: null },
    gold: { color: 0xc4a050, roughness: 0.28, metalness: 0.82, emissive: 0x5a4010, emissiveIntensity: 0.28 },
    stone: { color: 0x3a6a72, roughness: 0.55, metalness: 0.16 },
    stoneDark: { color: 0x1a3a44, roughness: 0.62, metalness: 0.12 },
    wood: { color: 0x2a5860, roughness: 0.58, metalness: 0.1, map: null },
    under: { color: 0x0a3040, roughness: 0.7, metalness: 0.08 },
  },
  gothic: {
    light: { color: 0xc8c2d4, roughness: 0.38, metalness: 0.14, map: null },
    dark: { color: 0x3a2456, roughness: 0.42, metalness: 0.18, map: null },
    gold: { color: 0xc4b0e0, roughness: 0.28, metalness: 0.72, emissive: 0x4a2868, emissiveIntensity: 0.38 },
    stone: { color: 0x4a4458, roughness: 0.72, metalness: 0.1 },
    stoneDark: { color: 0x241c30, roughness: 0.8, metalness: 0.08 },
    wood: { color: 0x3a3048, roughness: 0.7, metalness: 0.1, map: null },
    under: { color: 0x120c18, roughness: 0.82, metalness: 0.05 },
  },
  candy: {
    light: { color: 0xfff4f8, roughness: 0.32, metalness: 0.08, map: null },
    dark: { color: 0xe45b86, roughness: 0.3, metalness: 0.16, map: null },
    gold: { color: 0xff8ec4, roughness: 0.22, metalness: 0.58, emissive: 0xc04070, emissiveIntensity: 0.3 },
    stone: { color: 0xffb0c8, roughness: 0.42, metalness: 0.12 },
    stoneDark: { color: 0xd07098, roughness: 0.48, metalness: 0.1 },
    wood: { color: 0xc48a58, roughness: 0.55, metalness: 0.08, map: null },
    under: { color: 0xffd0e4, roughness: 0.52, metalness: 0.05 },
  },
  steampunk: {
    light: { color: 0xd8c4a0, roughness: 0.42, metalness: 0.32, map: null },
    dark: { color: 0x6a3418, roughness: 0.4, metalness: 0.34, map: null },
    gold: { color: 0xe0a84a, roughness: 0.26, metalness: 0.86, emissive: 0x8a5010, emissiveIntensity: 0.42 },
    stone: { color: 0x5a5048, roughness: 0.52, metalness: 0.48 },
    stoneDark: { color: 0x2a2420, roughness: 0.58, metalness: 0.42 },
    wood: { color: 0x4a3828, roughness: 0.56, metalness: 0.22, map: null },
    under: { color: 0x1a1410, roughness: 0.7, metalness: 0.28 },
  },
  egypt: {
    light: { color: 0xf3e2c0, roughness: 0.55, metalness: 0.08, map: null },
    dark: { color: 0x1a3d78, roughness: 0.42, metalness: 0.16, map: null },
    gold: { color: 0xf0c040, roughness: 0.28, metalness: 0.84, emissive: 0x8a6010, emissiveIntensity: 0.34 },
    stone: { color: 0xc4a06a, roughness: 0.72, metalness: 0.1 },
    stoneDark: { color: 0x8a6840, roughness: 0.78, metalness: 0.08 },
    wood: { color: 0xb89060, roughness: 0.7, metalness: 0.06, map: null },
    under: { color: 0xc4a878, roughness: 0.8, metalness: 0.05 },
  },
  arctic: {
    light: { color: 0xf4fbff, roughness: 0.14, metalness: 0.2, map: null },
    dark: { color: 0x7eb8d4, roughness: 0.16, metalness: 0.24, map: null },
    gold: { color: 0xb8fff0, roughness: 0.16, metalness: 0.5, emissive: 0x208888, emissiveIntensity: 0.38 },
    stone: { color: 0xd0e8f4, roughness: 0.24, metalness: 0.22 },
    stoneDark: { color: 0x88b0c8, roughness: 0.3, metalness: 0.18 },
    wood: { color: 0xc5dce8, roughness: 0.32, metalness: 0.14, map: null },
    under: { color: 0xb8d0dc, roughness: 0.42, metalness: 0.1 },
  },
  cloud: {
    light: { color: 0xfffaf2, roughness: 0.38, metalness: 0.1, map: null },
    dark: { color: 0xb7a4e0, roughness: 0.34, metalness: 0.18, map: null },
    gold: { color: 0xf0d060, roughness: 0.24, metalness: 0.82, emissive: 0x8a6810, emissiveIntensity: 0.4 },
    stone: { color: 0xf4f0ea, roughness: 0.42, metalness: 0.2 },
    stoneDark: { color: 0xd8d0e4, roughness: 0.46, metalness: 0.16 },
    wood: { color: 0xf0e8dc, roughness: 0.48, metalness: 0.12, map: null },
    under: { color: 0xe8e0f0, roughness: 0.55, metalness: 0.1 },
  },
};

const LIGHTS = {
  christmas: {
    'light-hemi': { color: 0xb9cdee, ground: 0x243044, intensity: 0.7 },
    'light-key': { color: 0xd7e6ff, intensity: 1.7 },
    'light-rim': { color: 0x8eb6ff, intensity: 1.15 },
    'light-fill': { color: 0xffc98a, intensity: 0.48 },
    'light-dragon-rim': { color: 0xffc2a2, intensity: 1.05 },
    'light-dragon-fill': { color: 0xffb07a, intensity: 40 },
  },
  forest: {
    'light-hemi': { color: 0x8eae72, ground: 0x1c140c, intensity: 0.62 },
    'light-key': { color: 0xffe0a4, intensity: 1.55 },
    'light-rim': { color: 0x6d8a58, intensity: 0.85 },
    'light-fill': { color: 0xffd7a1, intensity: 0.4 },
    'light-dragon-rim': { color: 0xffb48a, intensity: 1 },
    'light-dragon-fill': { color: 0xff9a55, intensity: 42 },
  },
  island: {
    'light-hemi': { color: 0xffc49a, ground: 0x3a6e78, intensity: 0.78 },
    'light-key': { color: 0xffb06a, intensity: 2.15 },
    'light-rim': { color: 0xff8a5a, intensity: 1.05 },
    'light-fill': { color: 0xffe0b0, intensity: 0.5 },
    'light-dragon-rim': { color: 0xffc48a, intensity: 1.1 },
    'light-dragon-fill': { color: 0xff9a55, intensity: 40 },
  },
  volcano: {
    'light-hemi': { color: 0xff8a4a, ground: 0x2a1008, intensity: 0.72 },
    'light-key': { color: 0xff6a28, intensity: 2.05 },
    'light-rim': { color: 0xff4020, intensity: 1.2 },
    'light-fill': { color: 0xffb060, intensity: 0.55 },
    'light-dragon-rim': { color: 0xff7040, intensity: 1.2 },
    'light-dragon-fill': { color: 0xff5520, intensity: 48 },
  },
  neon: {
    'light-hemi': { color: 0x6a3a9a, ground: 0x120818, intensity: 0.58 },
    'light-key': { color: 0x48e0ff, intensity: 1.65 },
    'light-rim': { color: 0xff40c8, intensity: 1.25 },
    'light-fill': { color: 0x8a60ff, intensity: 0.52 },
    'light-dragon-rim': { color: 0xff68d0, intensity: 1.15 },
    'light-dragon-fill': { color: 0xff40a8, intensity: 44 },
  },
  oasis: {
    'light-hemi': { color: 0xffc49a, ground: 0x6a4a28, intensity: 0.8 },
    'light-key': { color: 0xffb060, intensity: 2.2 },
    'light-rim': { color: 0xff8a48, intensity: 1.1 },
    'light-fill': { color: 0xffe0a8, intensity: 0.52 },
    'light-dragon-rim': { color: 0xffc080, intensity: 1.12 },
    'light-dragon-fill': { color: 0xff9a48, intensity: 42 },
  },
  cosmic: {
    'light-hemi': { color: 0x8a70d8, ground: 0x100818, intensity: 0.62 },
    'light-key': { color: 0xc8b0ff, intensity: 1.7 },
    'light-rim': { color: 0x60a0ff, intensity: 1.15 },
    'light-fill': { color: 0xffd080, intensity: 0.42 },
    'light-dragon-rim': { color: 0xffa0d0, intensity: 1.08 },
    'light-dragon-fill': { color: 0xff80b0, intensity: 42 },
  },
  sakura: {
    'light-hemi': { color: 0xffd4dc, ground: 0x6a5040, intensity: 0.78 },
    'light-key': { color: 0xffe8c8, intensity: 1.85 },
    'light-rim': { color: 0xffb0c4, intensity: 0.95 },
    'light-fill': { color: 0xfff0d8, intensity: 0.5 },
    'light-dragon-rim': { color: 0xffc0a0, intensity: 1.05 },
    'light-dragon-fill': { color: 0xffa070, intensity: 40 },
  },
  atlantis: {
    'light-hemi': { color: 0x48c8d8, ground: 0x082838, intensity: 0.74 },
    'light-key': { color: 0x70e0d8, intensity: 1.75 },
    'light-rim': { color: 0x38a0c8, intensity: 1.12 },
    'light-fill': { color: 0xa0ffe8, intensity: 0.48 },
    'light-dragon-rim': { color: 0x80d0c8, intensity: 1.1 },
    'light-dragon-fill': { color: 0x40b0a8, intensity: 42 },
  },
  gothic: {
    'light-hemi': { color: 0x6a5a98, ground: 0x140c18, intensity: 0.52 },
    'light-key': { color: 0xc8d0ff, intensity: 1.35 },
    'light-rim': { color: 0x8060c8, intensity: 1.05 },
    'light-fill': { color: 0xffb060, intensity: 0.42 },
    'light-dragon-rim': { color: 0xffc090, intensity: 0.95 },
    'light-dragon-fill': { color: 0xffa060, intensity: 36 },
  },
  candy: {
    'light-hemi': { color: 0xffd0e8, ground: 0xffb0c8, intensity: 0.86 },
    'light-key': { color: 0xfff0c8, intensity: 1.95 },
    'light-rim': { color: 0xff90c0, intensity: 1.05 },
    'light-fill': { color: 0xc8ffe8, intensity: 0.55 },
    'light-dragon-rim': { color: 0xffc0d8, intensity: 1.05 },
    'light-dragon-fill': { color: 0xff90b0, intensity: 38 },
  },
  steampunk: {
    'light-hemi': { color: 0xe0a060, ground: 0x2a1810, intensity: 0.66 },
    'light-key': { color: 0xffc070, intensity: 1.9 },
    'light-rim': { color: 0xff8840, intensity: 1.1 },
    'light-fill': { color: 0xffe0a0, intensity: 0.5 },
    'light-dragon-rim': { color: 0xffb070, intensity: 1.12 },
    'light-dragon-fill': { color: 0xff9030, intensity: 44 },
  },
  egypt: {
    'light-hemi': { color: 0xffc890, ground: 0x8a6030, intensity: 0.84 },
    'light-key': { color: 0xffb050, intensity: 2.25 },
    'light-rim': { color: 0xff8040, intensity: 1.15 },
    'light-fill': { color: 0xffe0a8, intensity: 0.55 },
    'light-dragon-rim': { color: 0xffc080, intensity: 1.15 },
    'light-dragon-fill': { color: 0xffa040, intensity: 44 },
  },
  arctic: {
    'light-hemi': { color: 0xb8fff0, ground: 0x102838, intensity: 0.7 },
    'light-key': { color: 0xd8f4ff, intensity: 1.65 },
    'light-rim': { color: 0x70ffc0, intensity: 1.05 },
    'light-fill': { color: 0xc0a0ff, intensity: 0.48 },
    'light-dragon-rim': { color: 0xa0ffe8, intensity: 1.08 },
    'light-dragon-fill': { color: 0x80d0ff, intensity: 40 },
  },
  cloud: {
    'light-hemi': { color: 0xfff4d8, ground: 0xc8d8f0, intensity: 0.9 },
    'light-key': { color: 0xfff0c0, intensity: 2.15 },
    'light-rim': { color: 0xffe090, intensity: 1.05 },
    'light-fill': { color: 0xfff8e8, intensity: 0.58 },
    'light-dragon-rim': { color: 0xffe0b0, intensity: 1.1 },
    'light-dragon-fill': { color: 0xffd090, intensity: 40 },
  },
};

const SKY = {
  christmas: { background: 0x07101c, fog: 0x16263f, env: 0.32 },
  forest: { background: 0x12160f, fog: 0x1c2a18, env: 0.36 },
  island: { background: 0xffb07a, fog: 0xf0a06a, env: 0.5 },
  volcano: { background: 0x1a0806, fog: 0x3a120c, env: 0.4 },
  neon: { background: 0x080614, fog: 0x1a1028, env: 0.38 },
  oasis: { background: 0xffb070, fog: 0xe89858, env: 0.52 },
  cosmic: { background: 0x080614, fog: 0x1a1440, env: 0.44 },
  sakura: { background: 0xc8d8f0, fog: 0xd8c8d4, env: 0.48 },
  atlantis: { background: 0x062838, fog: 0x0a3a4a, env: 0.42 },
  gothic: { background: 0x0c0818, fog: 0x1a1030, env: 0.28 },
  candy: { background: 0xffc8e0, fog: 0xffd4ea, env: 0.55 },
  steampunk: { background: 0x2a160e, fog: 0x3a2418, env: 0.4 },
  egypt: { background: 0xffb060, fog: 0xe89850, env: 0.55 },
  arctic: { background: 0x071828, fog: 0x123044, env: 0.46 },
  cloud: { background: 0x8ec8f0, fog: 0xc5e4ff, env: 0.58 },
};

const BUILDS = {
  christmas: buildChristmas,
  forest: buildForest,
  island: buildIsland,
  volcano: buildVolcano,
  neon: buildNeon,
  oasis: buildOasis,
  cosmic: buildCosmic,
  sakura: buildSakura,
  atlantis: buildAtlantis,
  gothic: buildGothic,
  candy: buildCandy,
  steampunk: buildSteampunk,
  egypt: buildEgypt,
  arctic: buildArctic,
  cloud: buildCloud,
};

const sharedTexturePool = new Map();

function sharedTexture(key, create) {
  const cached = sharedTexturePool.get(key);
  if (cached) return cached;
  const texture = create();
  if (texture.userData == null) texture.userData = {};
  texture.userData.shared = true;
  sharedTexturePool.set(key, texture);
  return texture;
}

function themeNodeSkipped(obj, skip) {
  for (let node = obj; node; node = node.parent) {
    if (skip.has(node)) return true;
    if (node.userData && node.userData.dynamic === true) return true;
  }
  return false;
}

// The theme test rejects a scenery mesh whose box crosses the play slab
// (±4.15, y 0.02–2.6). Batch only meshes that already sit entirely on one
// side of that volume, so the merged box cannot enter it.
const BATCH_EDGE = 4.2;

function batchRegion(mesh, worldBox) {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  if (!geometry.boundingBox) return null;
  worldBox.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
  if (worldBox.max.x < -BATCH_EDGE) return 'xn';
  if (worldBox.min.x > BATCH_EDGE) return 'xp';
  if (worldBox.max.z < -BATCH_EDGE) return 'zn';
  if (worldBox.min.z > BATCH_EDGE) return 'zp';
  if (worldBox.max.y <= 0) return 'low';
  if (worldBox.min.y >= 2.65) return 'high';
  return null;
}

function isBatchableMesh(obj, skip) {
  if (!obj || !obj.isMesh) return false;
  if (obj.isInstancedMesh || obj.isSkinnedMesh || obj.isLine || obj.isPoints || obj.isSprite) return false;
  if (!obj.geometry || !obj.geometry.isBufferGeometry || !obj.geometry.getAttribute('position')) return false;
  if (!obj.material || Array.isArray(obj.material)) return false;
  return !themeNodeSkipped(obj, skip);
}

function cloneForMerge(geometry) {
  const cloned = geometry.clone();
  if (cloned.index === null) return cloned;
  const flat = cloned.toNonIndexed();
  cloned.dispose();
  return flat;
}

function prepareMergeGeometries(clones) {
  for (const geo of clones) {
    if (!geo.getAttribute('normal') && geo.getAttribute('position')) geo.computeVertexNormals();
  }
  let names = Object.keys(clones[0].attributes);
  for (const geo of clones) names = names.filter((name) => geo.getAttribute(name));
  names = names.filter((name) => {
    const first = clones[0].getAttribute(name);
    return clones.every((geo) => {
      const attr = geo.getAttribute(name);
      return attr
        && attr.itemSize === first.itemSize
        && attr.normalized === first.normalized
        && attr.array.constructor === first.array.constructor;
    });
  });
  if (!names.includes('position')) return false;
  const keep = new Set(names);
  for (const geo of clones) {
    for (const name of Object.keys(geo.attributes)) {
      if (!keep.has(name)) geo.deleteAttribute(name);
    }
    geo.morphAttributes = {};
    geo.morphTargetsRelative = false;
    geo.setIndex(null);
    geo.clearGroups();
  }
  return true;
}

// Bake static scenery that shares a material into one mesh under root.
// skipSet (and userData.dynamic) keeps animated nodes on their own transforms.
function mergeStaticMeshes(root, skipSet, liveRoot) {
  if (!root) return;
  const skip = skipSet instanceof Set ? skipSet : new Set();
  root.updateMatrixWorld(true);
  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const scope = liveRoot || root;
  const buckets = new Map();
  const bake = new THREE.Matrix4();
  const worldBox = new THREE.Box3();

  root.traverse((obj) => {
    if (!isBatchableMesh(obj, skip)) return;
    const region = batchRegion(obj, worldBox);
    if (!region) return;
    const key = `${obj.material.id}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${region}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: obj.material,
        castShadow: !!obj.castShadow,
        receiveShadow: !!obj.receiveShadow,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(obj);
  });

  const retired = new Set();
  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;
    const clones = [];
    for (const mesh of bucket.meshes) {
      const geo = cloneForMerge(mesh.geometry);
      bake.copy(rootInverse).multiply(mesh.matrixWorld);
      geo.applyMatrix4(bake);
      clones.push(geo);
    }
    const mergedGeo = prepareMergeGeometries(clones) ? mergeGeometries(clones, false) : null;
    for (const geo of clones) geo.dispose();
    if (!mergedGeo) continue;
    const merged = new THREE.Mesh(mergedGeo, bucket.material);
    merged.castShadow = bucket.castShadow;
    merged.receiveShadow = bucket.receiveShadow;
    merged.userData.role = bucket.meshes[0].userData.role || 'scenery';
    root.add(merged);
    for (const mesh of bucket.meshes) {
      retired.add(mesh.geometry);
      if (mesh.parent) mesh.parent.remove(mesh);
    }
  }

  if (!retired.size) return;
  const live = new Set();
  scope.traverse((obj) => {
    if (obj.geometry) live.add(obj.geometry);
  });
  for (const geo of retired) {
    if (!live.has(geo)) geo.dispose();
  }
}

export function createEnvironments(scene) {
  ensureBoardDefaults(scene);
  const lights = snapshotLights(scene);
  const hadColorBg = !!(scene.background && scene.background.isColor);
  const background = hadColorBg ? scene.background.clone() : new THREE.Color(0x110c16);
  const fogColor = scene.fog && scene.fog.color ? scene.fog.color.clone() : new THREE.Color(0x110c16);
  const envIntensity = scene.environmentIntensity;
  let root = null;
  let jobs = [];
  let id = 'default';
  let disposedGeometries = 0;
  let disposedMaterials = 0;

  function apply(next) {
    const name = BUILDS[next] ? next : 'default';
    if (name === id) return id;
    teardown();
    id = name;
    const hall = scene.getObjectByName('hall');
    if (name === 'default') {
      if (hall) hall.visible = true;
      paintBoard(scene, null);
      paintLights(lights, null);
      if (hadColorBg && scene.background && scene.background.isColor) scene.background.copy(background);
      if (scene.fog && scene.fog.color) scene.fog.color.copy(fogColor);
      if ('environmentIntensity' in scene && envIntensity != null) scene.environmentIntensity = envIntensity;
      return id;
    }
    if (hall) hall.visible = false;
    paintBoard(scene, LOOKS[name]);
    paintLights(lights, LIGHTS[name]);
    if (scene.background && scene.background.isColor) scene.background.set(SKY[name].background);
    if (scene.fog && scene.fog.color) scene.fog.color.set(SKY[name].fog);
    if ('environmentIntensity' in scene) scene.environmentIntensity = SKY[name].env;
    root = new THREE.Group();
    root.name = 'theme';
    jobs = [];
    BUILDS[name](root, jobs);
    root.traverse((child) => {
      child.raycast = () => {};
    });
    scene.add(root);
    return id;
  }

  function teardown() {
    jobs = [];
    if (!root) return;
    scene.remove(root);
    const geos = new Set();
    const mats = new Set();
    const textures = new Set();
    root.traverse((obj) => {
      if (obj.geometry) geos.add(obj.geometry);
      const list = obj.material == null ? [] : (Array.isArray(obj.material) ? obj.material : [obj.material]);
      for (const mat of list) {
        mats.add(mat);
        for (const key of ['map', 'alphaMap', 'normalMap', 'emissiveMap']) {
          if (mat[key] && mat[key].isTexture) textures.add(mat[key]);
        }
      }
    });
    for (const tex of textures) {
      if (tex.userData && tex.userData.shared) continue;
      tex.dispose();
    }
    for (const mat of mats) mat.dispose();
    for (const geo of geos) geo.dispose();
    disposedGeometries += geos.size;
    disposedMaterials += mats.size;
    root = null;
  }

  return {
    get id() { return id; },
    apply,
    tick(nowMs) {
      if (!jobs.length) return;
      const t = nowMs * 0.001;
      for (const job of jobs) job(t);
    },
    debug() {
      return {
        id,
        disposedGeometries,
        disposedMaterials,
        liveGeometries: countGeometries(root),
        particles: countPoints(root),
      };
    },
    dispose() {
      if (id !== 'default') apply('default');
      else teardown();
    },
  };
}

function buildChristmas(root, jobs) {
  addGround(root, 0xf3f7fb);
  addSky(root, 'christmas');
  const geos = {
    trunk: new THREE.CylinderGeometry(0.1, 0.14, 0.55, 6),
    coneA: new THREE.ConeGeometry(0.92, 1.02, 7),
    coneB: new THREE.ConeGeometry(0.7, 0.88, 7),
    coneC: new THREE.ConeGeometry(0.48, 0.72, 7),
    coneD: new THREE.ConeGeometry(0.28, 0.52, 6),
    snow: new THREE.ConeGeometry(0.16, 0.26, 6),
    bulb: new THREE.SphereGeometry(0.065, 7, 5),
    star: new THREE.OctahedronGeometry(0.11, 0),
    cane: new THREE.CylinderGeometry(0.045, 0.045, 0.15, 6),
    gift: new THREE.BoxGeometry(0.4, 0.3, 0.4),
    ribbon: new THREE.BoxGeometry(0.07, 0.32, 0.42),
    ball: new THREE.SphereGeometry(0.34, 10, 8),
    coal: new THREE.SphereGeometry(0.032, 6, 4),
    nose: new THREE.ConeGeometry(0.035, 0.2, 6),
    hat: new THREE.CylinderGeometry(0.15, 0.15, 0.22, 8),
    brim: new THREE.CylinderGeometry(0.26, 0.26, 0.045, 8),
    scarf: new THREE.BoxGeometry(0.5, 0.07, 0.1),
    post: new THREE.CylinderGeometry(0.045, 0.06, 1.35, 6),
    lamp: new THREE.SphereGeometry(0.11, 8, 6),
    arm: new THREE.CylinderGeometry(0.025, 0.025, 0.38, 5),
    wall: new THREE.BoxGeometry(1.12, 0.7, 0.8),
    roof: new THREE.BoxGeometry(0.72, 0.08, 0.62),
    win: new THREE.BoxGeometry(0.2, 0.18, 0.04),
    door: new THREE.BoxGeometry(0.18, 0.32, 0.04),
    chim: new THREE.BoxGeometry(0.16, 0.28, 0.16),
    beam: new THREE.BoxGeometry(1.05, 0.06, 0.04),
  };
  const mats = {
    trunk: stdMat(0x5c4030, { roughness: 0.82 }),
    leafA: stdMat(0x1a5a40, { roughness: 0.72 }),
    leafB: stdMat(0x2e7a52, { roughness: 0.66 }),
    snow: stdMat(0xf7fbff, { roughness: 0.4 }),
    post: stdMat(0x4a3a2c, { roughness: 0.72 }),
    glow: glowMat(0xffd7a2),
    wall: stdMat(0x8d3d38, { roughness: 0.64 }),
    timber: stdMat(0x6b4a32, { roughness: 0.76 }),
    door: stdMat(0x3e2a22, { roughness: 0.7 }),
    caneR: stdMat(0xd4282c, { roughness: 0.35 }),
    caneW: stdMat(0xfff7f4, { roughness: 0.32 }),
    giftR: stdMat(0xc43048, { roughness: 0.46 }),
    giftG: stdMat(0x2f8a62, { roughness: 0.46 }),
    giftB: stdMat(0x3a68d0, { roughness: 0.46 }),
    giftGold: stdMat(0xf0c14b, { roughness: 0.32, metalness: 0.62, emissive: 0x6a4010, emissiveIntensity: 0.2 }),
    coal: stdMat(0x16161a, { roughness: 0.5 }),
    carrot: stdMat(0xf08a28, { roughness: 0.48 }),
    hat: stdMat(0x1c1c22, { roughness: 0.55 }),
    scarf: stdMat(0xc42828, { roughness: 0.5 }),
  };
  const bulbMats = [0xff4458, 0xffd152, 0x3ddc78, 0x6bbcff].map((color) => glowMat(color));
  const bulbBase = bulbMats.map((mat) => mat.color.clone());
  const starMat = glowMat(0xffe28a);
  const pines = [];
  [[-6.35, -6.55], [-1.7, -6.75], [2.15, -6.6], [6.2, -6.3], [-6.45, -2.55], [6.45, -2.25], [6.4, 2.15], [-6.35, 3.15], [6.2, 6.4]].forEach((spot, index) => {
    pines.push(addDressedPine(root, spot[0], spot[1], geos, mats, bulbMats, starMat, 0.94 + hash(index, 4) * 0.14, index));
  });
  const cottages = [[-3.55, -7.5], [0.3, -7.8], [3.75, -7.4], [-6.45, 0.55]];
  const smokeAt = cottages.map((spot, index) => addCottage(root, spot[0], spot[1], geos, mats, index));
  addSnowman(root, -5.6, 6.1, geos, mats);
  [[4.95, 5.75, 0, 0.9], [5.95, 5.3, 1, 1.15], [-6.2, 5.4, 2, 0.8], [6.6, -5.4, 0, 1]].forEach((gift) => {
    addGift(root, gift[0], gift[1], geos, mats, gift[2], gift[3]);
  });
  [[5.4, 6.5, 0.2], [-5.2, 6.4, 2.4], [6.4, 4.35, 1.1], [-6.4, -5.35, 0.5]].forEach((cane) => {
    addCane(root, cane[0], cane[1], cane[2], geos, mats);
  });
  const lamps = [[6.3, 4.95], [-6.5, 4.6], [6.5, -5.2], [-6.3, -4.75]].map((spot, index) => addStreetLamp(root, spot[0], spot[1], geos, mats, index));
  addDrift(root, jobs, {
    count: 180, spread: 16, span: 7.2, y0: 0.15, mode: 'fall', color: 0xf7fbff, size: 0.17, opacity: 0.9, sprite: 'snow',
  });
  addSmoke(root, jobs, smokeAt, 0xd5dee6, 0.16);
  jobs.push((t) => {
    pines.forEach((tree) => {
      const wave = Math.sin(t * 0.7 + tree.userData.phase);
      tree.rotation.z = tree.userData.leanZ + wave * 0.016;
      tree.rotation.x = tree.userData.leanX + Math.cos(t * 0.55 + tree.userData.phase) * 0.01;
    });
    bulbMats.forEach((mat, index) => {
      mat.color.copy(bulbBase[index]).multiplyScalar(0.62 + Math.sin(t * 3.1 + index * 1.5) * 0.38);
    });
    const star = 0.82 + Math.sin(t * 2.2) * 0.14;
    starMat.color.setRGB(1, star, 0.42);
    lamps.forEach((lamp) => {
      lamp.userData.lamp.intensity = 0.55 + Math.sin(t * 2.2 + lamp.userData.phase) * 0.16;
    });
  });
}

function buildForest(root, jobs) {
  addGround(root, 0x1a3324);
  addSky(root, 'forest');
  const geos = {
    trunk: new THREE.CylinderGeometry(0.09, 0.14, 0.62, 6),
    branch: new THREE.CylinderGeometry(0.03, 0.05, 0.7, 5),
    puff: new THREE.SphereGeometry(0.36, 8, 6),
    root: new THREE.ConeGeometry(0.16, 0.45, 5),
    coneA: new THREE.ConeGeometry(0.78, 1.05, 7),
    coneB: new THREE.ConeGeometry(0.58, 0.86, 7),
    coneC: new THREE.ConeGeometry(0.36, 0.68, 6),
    stem: new THREE.CylinderGeometry(0.07, 0.1, 0.7, 6),
    cap: new THREE.SphereGeometry(0.48, 9, 7),
    gill: new THREE.SphereGeometry(0.4, 8, 6),
    spot: new THREE.SphereGeometry(0.07, 6, 4),
    upright: new THREE.BoxGeometry(0.28, 2.15, 0.28),
    lintel: new THREE.BoxGeometry(1.85, 0.22, 0.32),
    rune: new THREE.BoxGeometry(0.12, 0.28, 0.04),
    fern: new THREE.ConeGeometry(0.16, 0.55, 5),
    rock: new THREE.IcosahedronGeometry(0.32, 0),
    beam: new THREE.ConeGeometry(0.5, 3.1, 7),
  };
  const mats = {
    bark: stdMat(0x3a2a1c, { roughness: 0.86 }),
    pine: stdMat(0x1e4a28, { roughness: 0.74 }),
    pineB: stdMat(0x2f6a38, { roughness: 0.7 }),
    leaf: stdMat(0x1f7a3c, { roughness: 0.62, emissive: 0x0a3018, emissiveIntensity: 0.12 }),
    jade: stdMat(0x3eae6a, { roughness: 0.58, emissive: 0x103818, emissiveIntensity: 0.1 }),
    moss: stdMat(0x4a6a3a, { roughness: 0.84 }),
    stone: stdMat(0x5c6458, { roughness: 0.78 }),
    rune: glowMat(0x5dffe8),
    fern: stdMat(0x2f8a48, { roughness: 0.6 }),
    spot: stdMat(0xfff6ee, { roughness: 0.4 }),
    stem: stdMat(0xf3efe6, { roughness: 0.55 }),
  };
  const caps = [
    stdMat(0xd02828, { roughness: 0.42, emissive: 0x8a1010, emissiveIntensity: 0.45 }),
    stdMat(0x7a3ad8, { roughness: 0.4, emissive: 0x401878, emissiveIntensity: 0.55 }),
    stdMat(0x22d0c4, { roughness: 0.38, emissive: 0x0a7870, emissiveIntensity: 0.6 }),
  ];
  const gills = caps.map((mat, index) => stdMat(mat.color.getHex(), {
    roughness: 0.3,
    emissive: [0xff4040, 0xc080ff, 0x80fff0][index],
    emissiveIntensity: 0.9,
  }));
  const trees = [];
  [[-6.55, -5.9], [6.45, -5.7], [-6.45, 1.55], [6.4, -1.05], [0.15, -7.45]].forEach((spot, index) => {
    trees.push(addOak(root, spot[0], spot[1], geos, mats, 0.9 + hash(index, 5) * 0.2));
  });
  [[-4.7, -6.85], [4.55, -6.7], [-6.5, -3.1], [6.5, 2.35], [6.15, 6.35]].forEach((spot, index) => {
    trees.push(addSimplePine(root, spot[0], spot[1], geos, mats, 0.95 + hash(index, 8) * 0.18));
  });
  const shrooms = [];
  [[0, -7.2, 1.75, 0], [-0.85, -6.85, 1.15, 1], [0.9, -6.95, 1.25, 2], [6.45, 0.35, 1.35, 2], [6.15, -0.85, 0.95, 0], [-6.45, -0.15, 1.4, 1], [-6.15, 0.85, 0.9, 2]].forEach((spot) => {
    shrooms.push(addToadstool(root, spot[0], spot[1], spot[2], caps[spot[3]], gills[spot[3]], geos, mats));
  });
  addStoneArch(root, -4.35, -6.95, geos, mats);
  addStoneArch(root, 4.45, -6.85, geos, mats);
  [[-6.2, -4.05], [-6.35, 3.35], [6.25, 3.55], [6.4, -4.15], [-5.2, 6.2], [5.1, -6.4], [6.4, 1.15], [-6.4, -1.45]].forEach((spot, index) => {
    addFern(root, spot[0], spot[1], geos, mats, 0.8 + hash(index, 2) * 0.5);
    if (index % 2 === 0) addBoulder(root, spot[0] + 0.45, spot[1] - 0.35, geos, mats, 0.7 + hash(index, 9) * 0.5);
  });
  const beams = [];
  [[6.4, -1.45], [-6.4, 1.25], [6.35, 2.2], [-2.2, -8.3]].forEach((spot) => {
    const beam = put(root, geos.beam, hazeMat(0xd8f5b0, 0.13), spot[0], 1.7, spot[1]);
    beams.push(beam);
  });
  addDrift(root, jobs, {
    count: 70, spread: 15, span: 3.4, y0: 0.4, mode: 'fly', color: 0xffd56a, size: 0.14, opacity: 0.95, sprite: 'mote', glow: true,
  });
  addDrift(root, jobs, {
    count: 55, spread: 15, span: 3.2, y0: 0.35, mode: 'fly', color: 0x7dff9a, size: 0.12, opacity: 0.9, sprite: 'mote', glow: true,
  });
  jobs.push((t) => {
    trees.forEach((tree) => {
      const wave = Math.sin(t * 0.6 + tree.userData.phase);
      tree.rotation.z = (tree.userData.leanZ || 0) + wave * 0.015;
      tree.rotation.x = (tree.userData.leanX || 0) + Math.cos(t * 0.5 + tree.userData.phase) * 0.01;
    });
    caps.forEach((mat, index) => {
      mat.emissiveIntensity = 0.4 + Math.sin(t * 1.8 + index) * 0.18;
    });
    gills.forEach((mat, index) => {
      mat.emissiveIntensity = 0.75 + Math.sin(t * 2.4 + index * 1.3) * 0.25;
    });
    const glow = 0.65 + Math.sin(t * 2.1) * 0.35;
    mats.rune.color.setRGB(0.2 * glow, 1 * glow, 0.85 * glow);
    beams.forEach((beam, index) => {
      beam.material.opacity = 0.08 + Math.sin(t * 0.8 + index) * 0.04;
    });
  });
}

function buildIsland(root, jobs) {
  addWater(root, jobs);
  addGround(root, 0xf0d7a4, { radius: 7.2, y: -0.43, roughness: 0.92 });
  addSky(root, 'island');
  const geos = {
    seg: new THREE.CylinderGeometry(0.075, 0.095, 0.4, 6),
    frond: new THREE.ConeGeometry(0.07, 1.2, 5),
    nut: new THREE.SphereGeometry(0.07, 6, 5),
    petal: new THREE.SphereGeometry(0.055, 6, 4),
    bud: new THREE.SphereGeometry(0.03, 5, 4),
    plank: new THREE.BoxGeometry(0.28, 0.06, 0.55),
    post: new THREE.CylinderGeometry(0.04, 0.05, 0.55, 5),
    pole: new THREE.CylinderGeometry(0.05, 0.065, 1.15, 6),
    flame: new THREE.ConeGeometry(0.1, 0.32, 6),
    bowl: new THREE.CylinderGeometry(0.12, 0.08, 0.1, 6),
  };
  const mats = {
    trunk: stdMat(0x8a5a32, { roughness: 0.78 }),
    leaf: stdMat(0x218a3e, { roughness: 0.52 }),
    nut: stdMat(0x6a3e22, { roughness: 0.6 }),
    wood: stdMat(0xb88858, { roughness: 0.7 }),
    red: stdMat(0xe23b4a, { roughness: 0.45, emissive: 0x6a1020, emissiveIntensity: 0.15 }),
    yellow: stdMat(0xffd24a, { roughness: 0.42, emissive: 0x8a6010, emissiveIntensity: 0.12 }),
    pink: stdMat(0xff7aa8, { roughness: 0.45, emissive: 0x8a3050, emissiveIntensity: 0.1 }),
    center: stdMat(0xfff2a8, { roughness: 0.4 }),
    flame: glowMat(0xffb040),
  };
  const palms = [];
  [[-6.45, -2.05], [-6.4, 2.25], [6.45, -2.2], [6.4, 2.0], [-2.4, -7.55], [2.6, -7.45], [-3.2, 7.15], [3.4, 7.05]].forEach((spot, index) => {
    palms.push(addPalm(root, spot[0], spot[1], 0.92 + hash(index, 6) * 0.16, geos, mats, 3));
  });
  addPier(root, geos, mats);
  const torches = [[5.85, 5.7], [-5.85, 5.7], [5.8, -5.65], [-5.8, -5.6]].map((spot, index) => addTiki(root, spot[0], spot[1], geos, mats, index));
  const flowers = [[6.4, 0.06, 1.4, 'red'], [7.1, 0.06, -1.1, 'yellow'], [-6.5, 0.06, 1.6, 'pink'], [-6.6, 0.06, -2.4, 'red'], [2.2, 0.05, -6.5, 'yellow'], [-2.4, 0.05, 6.35, 'pink'], [6.2, 0.05, 4.6, 'red'], [-5.4, 0.05, -6.2, 'yellow']];
  flowers.forEach((spot) => addBlossom(root, spot[0], spot[1], spot[2], 1.15, mats[spot[3]], mats.center, geos));
  const sun = new THREE.PointLight(0xffb060, 1.15, 26, 2);
  sun.position.set(6.4, 5.6, 4.2);
  root.add(sun);
  addDrift(root, jobs, {
    count: 80, spread: 16, span: 5, y0: 0.6, mode: 'rise', color: 0xffe0a0, size: 0.12, opacity: 0.8, sprite: 'mote', glow: true, speed: 0.7,
  });
  jobs.push((t) => {
    palms.forEach((palm) => {
      const wave = Math.sin(t * 0.9 + palm.userData.phase);
      palm.rotation.z = wave * 0.03;
      palm.userData.crown.rotation.y = wave * 0.2;
    });
    torches.forEach((torch) => {
      const flick = 0.75 + Math.sin(t * 9 + torch.userData.phase) * 0.18 + Math.sin(t * 13) * 0.08;
      torch.userData.flame.scale.y = flick;
      torch.userData.lamp.intensity = 0.4 + flick * 0.25;
    });
  });
}

function buildVolcano(root, jobs) {
  addGround(root, 0x241612);
  addSky(root, 'volcano');
  const lava = addLava(root, jobs);
  const geos = {
    rock: new THREE.ConeGeometry(0.46, 1.85, 5),
    tip: new THREE.ConeGeometry(0.14, 0.48, 5),
    peak: new THREE.ConeGeometry(1.35, 2.7, 6),
    crust: new THREE.CircleGeometry(0.28, 6),
    vein: new THREE.SphereGeometry(0.1, 6, 5),
    bowl: new THREE.CylinderGeometry(0.22, 0.16, 0.16, 7),
    leg: new THREE.CylinderGeometry(0.04, 0.05, 0.55, 5),
    flame: new THREE.ConeGeometry(0.14, 0.42, 6),
    iron: new THREE.TorusGeometry(0.2, 0.035, 5, 10),
  };
  geos.crust.rotateX(-Math.PI / 2);
  const mats = {
    rock: stdMat(0x2a221e, { roughness: 0.9, metalness: 0.08 }),
    ember: stdMat(0xff6a22, { roughness: 0.32, emissive: 0xff3a08, emissiveIntensity: 0.95 }),
    crust: stdMat(0x1a1412, { roughness: 0.92 }),
    vein: glowMat(0xffb040),
    iron: stdMat(0x3a3432, { roughness: 0.45, metalness: 0.72 }),
    flame: glowMat(0xff9828),
  };
  const spires = [];
  [[-6.5, -2.2], [-6.4, 2.05], [6.5, -2.0], [6.45, 2.25], [-5.6, -6.7], [5.4, -6.55], [-2.2, -7.7], [1.8, -7.6], [6.3, 5.5], [-6.2, 5.4]].forEach((spot, index) => {
    spires.push(addJaggedSpire(root, spot[0], spot[1], 0.85 + hash(index, 11) * 0.35, geos, mats, index));
  });
  [[-2.4, -8.5, 1.15], [1.1, -8.9, 0.85], [4.2, -8.1, 0.7]].forEach((peak) => {
    put(root, geos.peak, mats.rock, peak[0], GROUND_Y + 1.35 * peak[2], peak[1], { s: peak[2], ry: peak[0] });
  });
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + 0.3;
    const radius = 6.35 + (i % 3) * 0.28;
    put(root, geos.crust, mats.crust, Math.cos(angle) * radius, -0.44, Math.sin(angle) * radius, { s: 0.7 + hash(i, 4) * 0.6, ry: angle });
  }
  const veins = [];
  for (let i = 0; i < 7; i += 1) {
    veins.push(put(root, geos.vein, mats.vein, 6.5, -0.42, 0, { name: 'vein' }));
    veins[i].userData.phase = i * 0.9;
    veins[i].userData.radius = 6.25 + (i % 3) * 0.28;
    const veinAngle = veins[i].userData.phase;
    veins[i].position.set(Math.cos(veinAngle) * veins[i].userData.radius, -0.42, Math.sin(veinAngle) * veins[i].userData.radius);
  }
  const braziers = [[5.7, 5.65], [-5.7, 5.65], [5.65, -5.6], [-5.65, -5.55]].map((spot, index) => addBrazier(root, spot[0], spot[1], geos, mats, index));
  const under = new THREE.PointLight(0xff5a18, 1.15, 18, 2);
  under.position.set(0, 0.8, 0);
  root.add(under);
  addSmoke(root, jobs, [
    { x: -2.4, y: 2.4, z: -8.5 },
    { x: 1.1, y: 1.9, z: -8.9 },
    { x: 4.2, y: 1.5, z: -8.1 },
  ], 0x5a4038, 0.22);
  addDrift(root, jobs, {
    count: 150, spread: 15, span: 6.2, y0: 0.1, mode: 'rise', color: 0xff6a20, size: 0.11, opacity: 0.9, sprite: 'ember', glow: true, speed: 1.3,
  });
  jobs.push((t) => {
    under.intensity = 0.95 + Math.sin(t * 2.1) * 0.22;
    mats.ember.emissiveIntensity = 0.75 + Math.sin(t * 2.6) * 0.28;
    lava.inner.emissiveIntensity = 0.9 + Math.sin(t * 3.2) * 0.35;
    veins.forEach((vein) => {
      const angle = t * 0.35 + vein.userData.phase;
      vein.position.set(Math.cos(angle) * vein.userData.radius, -0.42, Math.sin(angle) * vein.userData.radius);
      vein.scale.setScalar(0.75 + Math.sin(t * 4 + vein.userData.phase) * 0.25);
    });
    braziers.forEach((brazier) => {
      const flick = 0.7 + Math.sin(t * 8 + brazier.userData.phase) * 0.22;
      brazier.userData.flame.scale.y = flick;
      brazier.userData.lamp.intensity = 0.45 + flick * 0.3;
    });
  });
}

function buildNeon(root, jobs) {
  addGround(root, 0x07060e, { roughness: 0.18, metalness: 0.72, radius: 16.5 });
  addFlatRing(root, 6.9, 0.035, 0x39f3ff, -0.46);
  addFlatRing(root, 6.45, 0.02, 0xff40c8, -0.45);
  addSky(root, 'neon');
  const geos = {
    body: new THREE.BoxGeometry(0.62, 1, 0.62),
    cap: new THREE.BoxGeometry(0.7, 0.06, 0.7),
    pane: new THREE.PlaneGeometry(0.5, 0.22),
    strip: new THREE.BoxGeometry(0.035, 1, 0.035),
    ant: new THREE.CylinderGeometry(0.015, 0.02, 0.55, 4),
    tip: new THREE.SphereGeometry(0.04, 6, 4),
    ring: new THREE.TorusGeometry(0.38, 0.025, 6, 18),
    sign: new THREE.PlaneGeometry(0.95, 0.48),
    car: new THREE.BoxGeometry(0.36, 0.16, 0.7),
  };
  const mats = {
    body: stdMat(0x14131c, { roughness: 0.32, metalness: 0.7 }),
    cyan: glowMat(0x39f3ff),
    magenta: glowMat(0xff40c8),
    violet: glowMat(0xb070ff),
    windows: new THREE.MeshBasicMaterial({ map: neonGridTexture(), toneMapped: false }),
    board: new THREE.MeshBasicMaterial({ map: billboardTexture(), toneMapped: false, side: THREE.DoubleSide }),
  };
  const towers = [];
  const spots = [
    [-4.3, -7.25, 3.35], [-1.4, -7.65, 2.55], [1.5, -7.55, 3.55], [4.15, -7.15, 2.85],
    [-6.5, -2.9, 2.4], [-6.45, 0.15, 3.05], [-6.4, 2.85, 2.15],
    [6.5, -2.65, 2.7], [6.45, 0.3, 3.2], [6.4, 2.9, 2.25],
    [-5.9, 6.45, 1.85], [5.95, 6.35, 2.05],
  ];
  spots.forEach((spot, index) => {
    towers.push(addCityTower(root, spot[0], spot[1], spot[2], geos, mats, index));
  });
  const signs = [[-2.7, 1.7, -7.05], [2.8, 2.05, -6.95], [-6.4, 1.55, -1.3], [6.4, 1.65, 1.15]];
  signs.forEach((spot) => {
    const sign = put(root, geos.sign, mats.board, spot[0], spot[1], spot[2], { name: 'billboard' });
    sign.lookAt(0, spot[1], 0);
  });
  const rings = [];
  [[-6.2, 2.35, -5.4], [6.3, 2.55, -4.8], [-5.4, 1.8, 4.8], [5.2, 2.1, 5.1]].forEach((spot, index) => {
    const ring = put(root, geos.ring, index % 2 ? mats.magenta : mats.cyan, spot[0], spot[1], spot[2]);
    ring.userData.phase = index;
    rings.push(ring);
  });
  const cars = [mats.cyan, mats.magenta, mats.violet, mats.cyan].map((mat, index) => {
    const car = grp(root, 8.2, GROUND_Y + 0.28, 0);
    put(car, geos.car, mat, 0, 0, 0);
    put(car, geos.car, mat, 0, 0.1, -0.05, { s: [0.62, 0.7, 0.4] });
    car.userData.phase = index * 1.4;
    car.userData.radius = 6.55 + (index % 2) * 0.28;
    car.userData.speed = index % 2 ? -0.28 : 0.34;
    const angle0 = car.userData.phase;
    car.position.set(Math.cos(angle0) * car.userData.radius, GROUND_Y + 0.28, Math.sin(angle0) * car.userData.radius);
    car.rotation.y = Math.atan2(-Math.sin(angle0) * car.userData.speed, Math.cos(angle0) * car.userData.speed);
    return car;
  });
  addDrift(root, jobs, {
    count: 140, spread: 16, span: 8, y0: 0.2, mode: 'rain', color: 0x66f0ff, size: 0.16, opacity: 0.55, sprite: 'streak', speed: 2.4,
  });
  addDrift(root, jobs, {
    count: 80, spread: 16, span: 7.5, y0: 0.3, mode: 'rain', color: 0xff66d0, size: 0.14, opacity: 0.45, sprite: 'streak', speed: 2.1,
  });
  jobs.push((t) => {
    const pulse = 0.72 + Math.sin(t * 4.2) * 0.28;
    mats.cyan.color.setRGB(0.15 * pulse, 0.95 * pulse, 1 * pulse);
    mats.magenta.color.setRGB(1 * pulse, 0.2 * pulse, 0.78 * pulse);
    mats.violet.color.setRGB(0.55 * pulse, 0.35 * pulse, 1 * pulse);
    towers.forEach((tower) => {
      if (tower.userData.lamp) tower.userData.lamp.intensity = 0.28 + Math.sin(t * 2.4 + tower.userData.phase) * 0.1;
    });
    rings.forEach((ring) => {
      ring.rotation.z = t * 0.8 + ring.userData.phase;
      ring.rotation.x = Math.sin(t * 0.6 + ring.userData.phase) * 0.4;
    });
    cars.forEach((car) => {
      const angle = t * car.userData.speed + car.userData.phase;
      const radius = car.userData.radius;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      car.position.set(x, GROUND_Y + 0.28, z);
      const vx = -Math.sin(angle) * car.userData.speed;
      const vz = Math.cos(angle) * car.userData.speed;
      car.rotation.y = Math.atan2(vx, vz);
    });
  });
}

function buildOasis(root, jobs) {
  addGround(root, 0xd2b074, { roughness: 0.94 });
  addSky(root, 'oasis');
  const geos = {
    dune: new THREE.SphereGeometry(1.05, 10, 7),
    pyr: new THREE.ConeGeometry(1.2, 2.35, 4),
    body: new THREE.BoxGeometry(1.25, 0.42, 0.5),
    head: new THREE.BoxGeometry(0.34, 0.32, 0.34),
    dress: new THREE.ConeGeometry(0.26, 0.36, 4),
    paw: new THREE.BoxGeometry(0.16, 0.1, 0.32),
    obelisk: new THREE.BoxGeometry(0.28, 2.25, 0.28),
    cap: new THREE.ConeGeometry(0.22, 0.4, 4),
    pool: new THREE.CircleGeometry(1.15, 22),
    seg: new THREE.CylinderGeometry(0.07, 0.09, 0.38, 6),
    frond: new THREE.ConeGeometry(0.06, 1.05, 5),
    nut: new THREE.SphereGeometry(0.055, 6, 4),
    petal: new THREE.SphereGeometry(0.05, 5, 4),
    bud: new THREE.SphereGeometry(0.028, 5, 4),
    pole: new THREE.CylinderGeometry(0.035, 0.045, 1.15, 5),
    cloth: new THREE.BoxGeometry(0.95, 0.05, 0.7),
    post: new THREE.CylinderGeometry(0.04, 0.05, 1.2, 6),
    lamp: new THREE.SphereGeometry(0.1, 8, 6),
    brass: new THREE.CylinderGeometry(0.08, 0.1, 0.16, 6),
  };
  geos.pool.rotateX(-Math.PI / 2);
  const mats = {
    sand: stdMat(0xe0b56a, { roughness: 0.9 }),
    stone: stdMat(0xd2a15a, { roughness: 0.7, metalness: 0.08 }),
    gold: stdMat(0xc9a04a, { roughness: 0.4, metalness: 0.55, emissive: 0x6a4808, emissiveIntensity: 0.15 }),
    trunk: stdMat(0x7a5428, { roughness: 0.8 }),
    leaf: stdMat(0x3a8a40, { roughness: 0.55 }),
    date: stdMat(0xc47a28, { roughness: 0.5 }),
    water: new THREE.MeshStandardMaterial({
      color: 0x2ec8c4, roughness: 0.14, metalness: 0.28, emissive: 0x0a6a70, emissiveIntensity: 0.4, transparent: true, opacity: 0.86,
    }),
    red: stdMat(0x9a2848, { roughness: 0.62 }),
    indigo: stdMat(0x2a3a8a, { roughness: 0.6 }),
    saffron: stdMat(0xd4922a, { roughness: 0.6 }),
    pole: stdMat(0x6a4a30, { roughness: 0.72 }),
    brass: stdMat(0xd4b15a, { roughness: 0.32, metalness: 0.78, emissive: 0x6a4810, emissiveIntensity: 0.25 }),
    glow: glowMat(0xffd7a2),
    center: stdMat(0xffe28a, { roughness: 0.4 }),
    bloom: stdMat(0xe86a88, { roughness: 0.45 }),
  };
  [[-6.4, -4.05, 1.05], [6.4, -3.4, 0.85], [-6.4, 2.9, 0.95], [6.35, 4.55, 0.8], [0.2, -9.4, 1.25], [6.55, 1.15, 0.7]].forEach((dune) => {
    addDune(root, dune[0], dune[1], dune[2], geos.dune, mats.sand);
  });
  put(root, geos.pyr, mats.stone, -2.5, GROUND_Y + 1.35, -8.45, { s: 1.15, ry: Math.PI / 4 });
  put(root, geos.pyr, mats.gold, 1.15, GROUND_Y + 1.0, -8.85, { s: 0.85, ry: 0.5 });
  put(root, geos.pyr, mats.stone, 4.6, GROUND_Y + 0.7, -7.7, { s: 0.6, ry: 0.9 });
  addSphinx(root, -6.45, -6.35, geos, mats);
  addObelisk(root, 6.45, -6.85, geos, mats);
  const pool = mark(new THREE.Mesh(geos.pool, mats.water), 'water');
  pool.position.set(6.75, -0.45, 1.25);
  root.add(pool);
  const palms = [];
  [[6.15, -0.9], [6.55, 2.15], [5.85, 3.15], [-6.2, -3.2], [3.2, -7.3]].forEach((spot, index) => {
    palms.push(addPalm(root, spot[0], spot[1], 0.85 + hash(index, 3) * 0.15, geos, {
      trunk: mats.trunk, leaf: mats.leaf, nut: mats.date,
    }, 4));
  });
  addTent(root, -6.95, 2.35, geos, mats.red, mats.pole);
  addTent(root, 5.45, 6.25, geos, mats.indigo, mats.pole);
  addTent(root, -6.5, -4.35, geos, mats.saffron, mats.pole);
  const lamps = [[5.7, 0.2], [6.6, 0.55], [6.35, 2.45], [-6.2, 3.2]].map((spot, index) => addBrassLantern(root, spot[0], spot[1], geos, mats, index));
  [[6.2, 0.08, 0.25], [6.7, 0.08, 1.9]].forEach((spot) => addBlossom(root, spot[0], spot[1], spot[2], 1, mats.bloom, mats.center, geos));
  const sun = new THREE.PointLight(0xffb060, 1.2, 28, 2);
  sun.position.set(6.2, 5.4, 3.4);
  root.add(sun);
  addDrift(root, jobs, {
    count: 90, spread: 16, span: 3.2, y0: 0.3, mode: 'fly', color: 0xe8c080, size: 0.1, opacity: 0.75, sprite: 'mote',
  });
  jobs.push((t) => {
    mats.water.emissiveIntensity = 0.28 + Math.sin(t * 1.6) * 0.12;
    palms.forEach((palm) => {
      const wave = Math.sin(t * 0.8 + palm.userData.phase);
      palm.rotation.z = wave * 0.025;
      palm.userData.crown.rotation.y = wave * 0.15;
    });
    lamps.forEach((lamp) => {
      lamp.userData.lamp.intensity = 0.5 + Math.sin(t * 2.1 + lamp.userData.phase) * 0.15;
    });
  });
}

function buildCosmic(root, jobs) {
  addGround(root, 0x0c0a18, { roughness: 0.55, metalness: 0.35 });
  addSky(root, 'cosmic');
  const geos = {
    rock: new THREE.IcosahedronGeometry(0.28, 0),
    shard: new THREE.OctahedronGeometry(0.16, 0),
    planet: new THREE.SphereGeometry(0.95, 18, 14),
    ring: new THREE.TorusGeometry(1.55, 0.055, 6, 40),
    moon: new THREE.SphereGeometry(0.38, 12, 10),
    bite: new THREE.SphereGeometry(0.32, 10, 8),
    gate: new THREE.TorusGeometry(0.95, 0.045, 7, 28),
    nebula: new THREE.SphereGeometry(1, 12, 8),
    streak: new THREE.PlaneGeometry(1.35, 0.08),
  };
  const mats = {
    rock: stdMat(0x3a3a48, { roughness: 0.72, metalness: 0.25 }),
    violet: stdMat(0xd0a0ff, { roughness: 0.2, metalness: 0.45, emissive: 0x7020b0, emissiveIntensity: 0.7 }),
    cyan: stdMat(0x88e8ff, { roughness: 0.18, metalness: 0.4, emissive: 0x1868a0, emissiveIntensity: 0.65 }),
    planet: stdMat(0x4a68c8, { roughness: 0.42, metalness: 0.22, emissive: 0x182860, emissiveIntensity: 0.35 }),
    ring: stdMat(0xf0d060, { roughness: 0.3, metalness: 0.7, emissive: 0x8a6010, emissiveIntensity: 0.45 }),
    moon: stdMat(0xf4f0e4, { roughness: 0.45, emissive: 0x8888aa, emissiveIntensity: 0.25 }),
    dark: new THREE.MeshBasicMaterial({ color: 0x100818 }),
    gateA: glowMat(0xb070ff),
    gateB: glowMat(0x39f3ff),
    nebA: hazeMat(0xc060e0, 0.16),
    nebB: hazeMat(0x40c0d8, 0.13),
    nebC: hazeMat(0xff60a8, 0.12),
    streak: new THREE.MeshBasicMaterial({
      map: softSprite('streak'), color: 0xf4f7ff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    }),
  };
  const planet = grp(root, -3.4, 1.9, -7.55);
  put(planet, geos.planet, mats.planet, 0, 0, 0);
  const ring = put(planet, geos.ring, mats.ring, 0, 0, 0, { rx: 1.15, rz: 0.35 });
  addCrescent(root, 4.15, 2.25, -7.65, 1, geos, mats);
  addCrescent(root, -6.35, 1.65, -6.55, 0.62, geos, mats);
  const gates = [];
  [[-6.75, -0.3, mats.gateA, 1], [6.75, 0.15, mats.gateB, 1], [-5.7, -6.55, mats.gateB, 0.72], [5.85, -6.4, mats.gateA, 0.68]].forEach((spot) => {
    const gate = put(root, geos.gate, spot[2], spot[0], GROUND_Y + 1.15 * spot[3], spot[1], { s: spot[3] });
    gate.userData.phase = spot[0];
    gates.push(gate);
  });
  put(root, geos.nebula, mats.nebA, -0.6, 2.45, -9.15, { s: [2.6, 0.65, 1.25] });
  put(root, geos.nebula, mats.nebB, 3.4, 2.15, -8.7, { s: [1.6, 0.5, 1.1] });
  put(root, geos.nebula, mats.nebC, -4.2, 1.85, -8.4, { s: [1.5, 0.45, 0.9] });
  const rocks = [];
  const crystalMats = [mats.violet, mats.cyan, mats.violet];
  for (let i = 0; i < 6; i += 1) {
    const rock = addAsteroid(root, geos, mats.rock, crystalMats[i % 3]);
    rock.userData.phase = i * 1.05;
    rock.userData.radius = 6.35 + (i % 3) * 0.18;
    rock.userData.y = 0.55 + (i % 4) * 0.38;
    rock.userData.spin = 0.4 + (i % 3) * 0.25;
    const spawn = rock.userData.phase;
    rock.position.set(Math.cos(spawn) * rock.userData.radius, GROUND_Y + rock.userData.y, Math.sin(spawn) * rock.userData.radius);
    rocks.push(rock);
  }
  const streaks = [0, 1, 2].map((index) => {
    const streak = put(root, geos.streak, mats.streak, -6, 2.3, -8.45);
    streak.userData.phase = index * 0.33;
    return streak;
  });
  const aura = new THREE.PointLight(0x88a0ff, 0.8, 16, 2);
  aura.position.set(-3.4, 1.9, -7.55);
  root.add(aura);
  addDrift(root, jobs, {
    count: 160, spread: 20, span: 9, y0: 0.5, mode: 'twinkle', color: 0xe8f0ff, size: 0.07, opacity: 0.85, sprite: 'star', glow: true,
  });
  addDrift(root, jobs, {
    count: 40, spread: 18, span: 8, y0: 0.8, mode: 'twinkle', color: 0xfff6d0, size: 0.16, opacity: 0.8, sprite: 'star', glow: true,
  });
  jobs.push((t) => {
    planet.rotation.y = t * 0.08;
    ring.rotation.z = 0.35 + t * 0.12;
    aura.intensity = 0.65 + Math.sin(t * 1.4) * 0.16;
    mats.violet.emissiveIntensity = 0.55 + Math.sin(t * 2.2) * 0.2;
    mats.cyan.emissiveIntensity = 0.5 + Math.sin(t * 2.5 + 1) * 0.2;
    gates.forEach((gate, index) => {
      gate.rotation.y = t * 0.15 + index;
    });
    rocks.forEach((rock) => {
      const angle = t * 0.22 + rock.userData.phase;
      rock.position.set(Math.cos(angle) * rock.userData.radius, GROUND_Y + rock.userData.y + Math.sin(t * 0.9 + rock.userData.phase) * 0.12, Math.sin(angle) * rock.userData.radius);
      rock.rotation.x = t * rock.userData.spin;
      rock.rotation.y = t * rock.userData.spin * 1.3;
    });
    streaks.forEach((streak) => {
      const u = (t * 0.17 + streak.userData.phase) % 1;
      streak.position.set(-7.5 + u * 15, 2.15 + streak.userData.phase * 0.35, -8.45);
      streak.rotation.z = -0.35;
      streak.material.opacity = u < 0.15 || u > 0.85 ? 0.15 : 0.85;
    });
  });
}

function buildSakura(root, jobs) {
  addGround(root, 0xe6d3c4);
  addSky(root, 'sakura');
  const geos = {
    trunk: new THREE.CylinderGeometry(0.065, 0.1, 0.52, 6),
    branch: new THREE.CylinderGeometry(0.025, 0.04, 0.62, 5),
    puff: new THREE.SphereGeometry(0.32, 8, 6),
    petal: new THREE.SphereGeometry(0.05, 6, 4),
    bud: new THREE.SphereGeometry(0.028, 5, 4),
    tBase: new THREE.BoxGeometry(0.36, 0.18, 0.36),
    tPillar: new THREE.CylinderGeometry(0.09, 0.11, 2.5, 8),
    tCap: new THREE.CylinderGeometry(0.13, 0.13, 0.08, 8),
    nuki: new THREE.BoxGeometry(2.9, 0.1, 0.14),
    kasagi: new THREE.BoxGeometry(2.45, 0.12, 0.18),
    kEnd: new THREE.BoxGeometry(0.72, 0.11, 0.18),
    shim: new THREE.BoxGeometry(2.35, 0.07, 0.12),
    eave: new THREE.BoxGeometry(1, 0.08, 1),
    body: new THREE.BoxGeometry(0.42, 0.26, 0.42),
    finial: new THREE.ConeGeometry(0.08, 0.28, 6),
    lBase: new THREE.BoxGeometry(0.32, 0.14, 0.32),
    lPost: new THREE.CylinderGeometry(0.06, 0.08, 0.42, 6),
    lChamber: new THREE.BoxGeometry(0.22, 0.2, 0.22),
    lRoof: new THREE.ConeGeometry(0.2, 0.16, 6),
    lFin: new THREE.CylinderGeometry(0.02, 0.02, 0.16, 4),
    gravel: new THREE.TorusGeometry(0.46, 0.03, 5, 16),
    pond: new THREE.CircleGeometry(1, 24),
    pad: new THREE.CircleGeometry(0.16, 7),
    plank: new THREE.BoxGeometry(0.2, 0.045, 0.55),
    rail: new THREE.BoxGeometry(1.45, 0.04, 0.04),
    post: new THREE.BoxGeometry(0.05, 0.35, 0.05),
    fish: new THREE.SphereGeometry(0.075, 7, 5),
    tail: new THREE.ConeGeometry(0.045, 0.1, 4),
    spot: new THREE.SphereGeometry(0.03, 5, 4),
  };
  geos.pond.rotateX(-Math.PI / 2);
  geos.pad.rotateX(-Math.PI / 2);
  const mats = {
    bark: stdMat(0x3a291c, { roughness: 0.86 }),
    pink: stdMat(0xf3a8c4, { roughness: 0.48, emissive: 0x8a3058, emissiveIntensity: 0.14 }),
    rose: stdMat(0xd46890, { roughness: 0.5, emissive: 0x6a2048, emissiveIntensity: 0.12 }),
    white: stdMat(0xfff5f7, { roughness: 0.42, emissive: 0x8a6070, emissiveIntensity: 0.08 }),
    red: stdMat(0xd6453a, { roughness: 0.46 }),
    black: stdMat(0x1c1a1e, { roughness: 0.55 }),
    stone: stdMat(0x6a6e72, { roughness: 0.78 }),
    wood: stdMat(0x6a3828, { roughness: 0.68 }),
    eave: stdMat(0x4a3034, { roughness: 0.62 }),
    eaveDark: stdMat(0x2e2628, { roughness: 0.7 }),
    pagoda: stdMat(0x5a3030, { roughness: 0.6 }),
    paper: stdMat(0xffe0b8, { roughness: 0.4, emissive: 0xffb060, emissiveIntensity: 0.85 }),
    gravel: stdMat(0xd9d2c8, { roughness: 0.9 }),
    water: new THREE.MeshStandardMaterial({
      color: 0x3ecfc6, roughness: 0.12, metalness: 0.2, emissive: 0x0c6864, emissiveIntensity: 0.32, transparent: true, opacity: 0.8,
    }),
    lily: stdMat(0x3d9a4a, { roughness: 0.55 }),
    koi: stdMat(0xf08a28, { roughness: 0.4, emissive: 0x8a4010, emissiveIntensity: 0.15 }),
    koiW: stdMat(0xfff8f4, { roughness: 0.35 }),
    gold: stdMat(0xf0c14b, { roughness: 0.35, metalness: 0.4 }),
  };
  const trees = [];
  [[-5.45, -6.65], [-2.15, -7.2], [2.45, -7.1], [5.55, -6.5], [-6.45, -1.15], [-6.35, 2.35], [6.45, -0.7], [6.35, 2.45]].forEach((spot, index) => {
    trees.push(addSakuraTree(root, spot[0], spot[1], geos, mats, 0.92 + hash(index, 6) * 0.2));
  });
  addTorii(root, -3.4, -6.95, geos, mats);
  addTorii(root, 3.5, -6.82, geos, mats);
  addPagoda(root, 0.1, -8.65, geos, mats);
  const lanterns = [[5.8, 5.55], [-5.8, 5.55], [5.75, -5.6], [-5.75, -5.55]].map((spot) => addToro(root, spot[0], spot[1], geos, mats));
  const pond = mark(new THREE.Mesh(geos.pond, mats.water), 'water');
  pond.position.set(6.65, -0.45, 1.15);
  pond.scale.set(1.2, 1, 1.55);
  root.add(pond);
  [[6.15, 0.7], [7.15, 1.35], [6.55, 2.0], [7.35, 0.5]].forEach((spot, index) => {
    put(root, geos.pad, mats.lily, spot[0], -0.43, spot[1], { s: 0.85 + (index % 2) * 0.35, ry: index });
  });
  [[-1.4, -6.2], [0.35, -6.25], [1.9, -6.15], [-3.3, -6.3], [6.2, 0.65], [7.1, 1.4], [6.55, 1.95], [7.3, 0.45], [6.25, -1.7], [-6.25, 0.65]].forEach((spot, index) => {
    const petal = index % 3 === 0 ? mats.white : (index % 3 === 1 ? mats.rose : mats.pink);
    addBlossom(root, spot[0], index < 4 ? 0.08 : -0.4, spot[1], 1.05, petal, mats.gold, geos);
  });
  addRedBridge(root, geos, mats);
  const koi = [];
  for (let i = 0; i < 5; i += 1) {
    koi.push(addKoi(root, geos, i % 2 ? mats.koiW : mats.koi, i % 2 ? mats.koi : mats.koiW));
    koi[i].userData.phase = i * 1.2;
    const s0 = koi[i].userData.phase;
    koi[i].position.set(6.65 + Math.sin(s0) * 0.55, -0.37, 1.15 + Math.sin(s0 * 2) * 0.42);
    koi[i].rotation.y = Math.atan2(Math.cos(s0) * 0.55, Math.cos(s0 * 2) * 0.84);
  }
  addDrift(root, jobs, {
    count: 140, spread: 16, span: 6.4, y0: 0.2, mode: 'swirl', color: 0xffb7cc, size: 0.16, opacity: 0.88, sprite: 'petal', speed: 0.5,
  });
  jobs.push((t) => {
    trees.forEach((tree) => {
      const wave = Math.sin(t * 0.55 + tree.userData.phase);
      tree.rotation.z = tree.userData.leanZ + wave * 0.02;
      tree.rotation.x = tree.userData.leanX + Math.cos(t * 0.45 + tree.userData.phase) * 0.012;
    });
    lanterns.forEach((lantern) => {
      lantern.userData.lamp.intensity = 0.38 + Math.sin(t * 1.7 + lantern.userData.phase) * 0.1;
    });
    mats.paper.emissiveIntensity = 0.7 + Math.sin(t * 1.8) * 0.15;
    mats.water.emissiveIntensity = 0.26 + Math.sin(t * 1.3) * 0.08;
    koi.forEach((fish) => {
      const s = t * 0.55 + fish.userData.phase;
      const x = 6.65 + Math.sin(s) * 0.55;
      const z = 1.15 + Math.sin(s * 2) * 0.42;
      fish.position.set(x, -0.37, z);
      fish.rotation.y = Math.atan2(Math.cos(s) * 0.55, Math.cos(s * 2) * 0.84);
    });
  });
}

function buildAtlantis(root, jobs) {
  addGround(root, 0x0a3040, { roughness: 0.55, metalness: 0.12 });
  addSky(root, 'atlantis');
  const geos = {
    shaft: new THREE.CylinderGeometry(0.16, 0.19, 2.15, 10),
    base: new THREE.CylinderGeometry(0.3, 0.34, 0.16, 8),
    capital: new THREE.CylinderGeometry(0.28, 0.2, 0.14, 8),
    ridge: new THREE.BoxGeometry(0.04, 1.7, 0.05),
    lintel: new THREE.BoxGeometry(2.05, 0.18, 0.36),
    pediment: new THREE.ConeGeometry(1.15, 0.38, 4),
    rubble: new THREE.IcosahedronGeometry(0.16, 0),
    ped: new THREE.CylinderGeometry(0.22, 0.26, 0.28, 7),
    crystal: new THREE.OctahedronGeometry(0.16, 0),
    prong: new THREE.CylinderGeometry(0.018, 0.012, 0.32, 4),
    coral: new THREE.SphereGeometry(0.12, 6, 5),
    branch: new THREE.CylinderGeometry(0.035, 0.05, 0.42, 5),
    shell: new THREE.SphereGeometry(0.2, 8, 6),
    pearl: new THREE.SphereGeometry(0.07, 8, 6),
    kelp: new THREE.CylinderGeometry(0.035, 0.055, 0.48, 5),
    fish: new THREE.SphereGeometry(0.07, 6, 5),
    tail: new THREE.ConeGeometry(0.04, 0.09, 4),
    ray: new THREE.ConeGeometry(0.45, 3.4, 7),
  };
  const mats = {
    stone: stdMat(0xd5c8ae, { roughness: 0.42, metalness: 0.16, emissive: 0x4a6a58, emissiveIntensity: 0.12 }),
    ridge: stdMat(0xeee4d0, { roughness: 0.35, metalness: 0.2 }),
    crystal: stdMat(0x8dfff0, { roughness: 0.15, metalness: 0.35, emissive: 0x20e8d0, emissiveIntensity: 0.85 }),
    gold: stdMat(0xd4b15a, { roughness: 0.32, metalness: 0.75, emissive: 0x6a5010, emissiveIntensity: 0.25 }),
    coralA: stdMat(0xf09088, { roughness: 0.5, emissive: 0x8a3040, emissiveIntensity: 0.22 }),
    coralB: stdMat(0xffb15a, { roughness: 0.48, emissive: 0x8a5010, emissiveIntensity: 0.18 }),
    coralC: stdMat(0xd070d8, { roughness: 0.48, emissive: 0x601868, emissiveIntensity: 0.22 }),
    shell: stdMat(0xf0ddd0, { roughness: 0.4 }),
    pearl: stdMat(0xf8fff8, { roughness: 0.15, metalness: 0.2, emissive: 0xd0fff0, emissiveIntensity: 0.7 }),
    kelp: stdMat(0x1e8a58, { roughness: 0.6, emissive: 0x0a4a28, emissiveIntensity: 0.18 }),
    fishA: stdMat(0xffd24a, { roughness: 0.35, emissive: 0x8a6810, emissiveIntensity: 0.2 }),
    fishB: stdMat(0x40d0e8, { roughness: 0.32, emissive: 0x106878, emissiveIntensity: 0.25 }),
    fishC: stdMat(0xff7a98, { roughness: 0.35, emissive: 0x8a3050, emissiveIntensity: 0.18 }),
    tail: stdMat(0xfff0c8, { roughness: 0.4 }),
  };
  addTempleArch(root, -3.7, -6.95, geos, mats);
  addTempleArch(root, 3.75, -6.82, geos, mats);
  [[-6.5, -2.05, 1, true], [6.5, 1.45, 0.9, true], [-6.4, 2.85, 0.75, true], [6.45, -3.15, 1.05, true], [-5.5, -6.5, 0.95, false], [5.6, -6.4, 0.9, false]].forEach((spot) => {
    addSeaColumn(root, spot[0], spot[1], spot[2], geos, mats, spot[3]);
  });
  const pedestals = [[5.7, 5.6], [-5.7, 5.6], [5.65, -5.55], [-5.65, -5.5]].map((spot, index) => addTridentPedestal(root, spot[0], spot[1], geos, mats, index));
  const coralMats = [mats.coralA, mats.coralB, mats.coralC];
  [[-6.5, -4.4], [6.6, -4.2], [-6.7, 4.2], [6.55, 4.4], [6.9, 0.2], [-6.85, -0.4], [2.4, -6.6], [-2.2, 6.45]].forEach((spot, index) => {
    addCoral(root, spot[0], spot[1], 0.85 + hash(index, 4) * 0.45, geos, coralMats[index % 3]);
  });
  [[6.4, 1.5], [-6.35, 2.2], [6.2, -2.6], [-5.4, -6.15]].forEach((spot) => addClam(root, spot[0], spot[1], geos, mats));
  const kelp = [];
  [[-6.55, -1.5], [-6.8, 0.8], [6.6, -1.2], [6.75, 1.1], [-4.2, -6.7], [4.0, -6.6], [-3.2, 6.5], [4.4, 6.4], [7.1, 3.3], [-7.15, -3.6]].forEach((spot, index) => {
    kelp.push(addKelpPlant(root, spot[0], spot[1], 0.9 + hash(index, 3) * 0.4, geos, mats.kelp));
  });
  const fishMats = [mats.fishA, mats.fishB, mats.fishC];
  const fish = [];
  for (let i = 0; i < 8; i += 1) {
    const swimmer = addSchoolFish(root, geos, fishMats[i % 3], mats.tail, 0.85 + (i % 3) * 0.15);
    swimmer.userData.phase = i * 0.78;
    swimmer.userData.radius = i < 4 ? 6.15 : 6.5;
    swimmer.userData.speed = i < 4 ? 0.45 : -0.32;
    swimmer.userData.y = i < 4 ? 0.55 : 1.15;
    const angle0 = swimmer.userData.phase;
    swimmer.position.set(Math.cos(angle0) * swimmer.userData.radius, swimmer.userData.y, Math.sin(angle0) * swimmer.userData.radius);
    swimmer.rotation.y = Math.atan2(-Math.sin(angle0) * swimmer.userData.speed, Math.cos(angle0) * swimmer.userData.speed);
    fish.push(swimmer);
  }
  [[6.35, -1.1], [-6.35, 1.35], [0.4, -8.2]].forEach((spot) => {
    put(root, geos.ray, hazeMat(0xb8fff4, 0.12), spot[0], 1.8, spot[1]);
  });
  const glow = new THREE.PointLight(0x40e0d0, 0.85, 18, 2);
  glow.position.set(0, 2.2, 0);
  root.add(glow);
  addDrift(root, jobs, {
    count: 120, spread: 15, span: 6, y0: 0.05, mode: 'rise', color: 0xc8fff6, size: 0.14, opacity: 0.75, sprite: 'bubble', speed: 0.8,
  });
  jobs.push((t) => {
    glow.intensity = 0.7 + Math.sin(t * 1.4) * 0.16;
    mats.crystal.emissiveIntensity = 0.65 + Math.sin(t * 2.1) * 0.25;
    mats.pearl.emissiveIntensity = 0.5 + Math.sin(t * 1.7) * 0.25;
    pedestals.forEach((pedestal) => {
      pedestal.userData.lamp.intensity = 0.32 + Math.sin(t * 1.6 + pedestal.userData.phase) * 0.1;
    });
    kelp.forEach((plant) => {
      const wave = Math.sin(t * 1.1 + plant.userData.phase);
      plant.rotation.z = wave * 0.12;
      plant.rotation.x = Math.cos(t * 0.85 + plant.userData.phase) * 0.07;
    });
    fish.forEach((swimmer) => {
      const angle = t * swimmer.userData.speed + swimmer.userData.phase;
      const radius = swimmer.userData.radius;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      swimmer.position.set(x, swimmer.userData.y + Math.sin(t * 1.4 + swimmer.userData.phase) * 0.08, z);
      const vx = -Math.sin(angle) * swimmer.userData.speed;
      const vz = Math.cos(angle) * swimmer.userData.speed;
      swimmer.rotation.y = Math.atan2(vx, vz);
      swimmer.userData.tail.rotation.y = Math.sin(t * 6 + swimmer.userData.phase) * 0.4;
    });
  });
}

function buildGothic(root, jobs) {
  addGround(root, 0x14101c);
  addFlatRing(root, 6.6, 0.03, 0x6a5088, -0.46);
  addSky(root, 'gothic');
  const geos = {
    pillar: new THREE.BoxGeometry(0.28, 2.15, 0.32),
    voussoir: new THREE.BoxGeometry(0.22, 1.15, 0.3),
    finial: new THREE.ConeGeometry(0.1, 0.38, 5),
    window: new THREE.BoxGeometry(0.55, 0.85, 0.06),
    bar: new THREE.CylinderGeometry(0.025, 0.03, 1.05, 5),
    rail: new THREE.BoxGeometry(0.05, 0.045, 1.9),
    spike: new THREE.ConeGeometry(0.045, 0.16, 4),
    trunk: new THREE.CylinderGeometry(0.07, 0.11, 0.48, 5),
    branch: new THREE.CylinderGeometry(0.025, 0.04, 0.7, 4),
    twig: new THREE.CylinderGeometry(0.012, 0.02, 0.36, 4),
    base: new THREE.CylinderGeometry(0.16, 0.2, 0.12, 6),
    post: new THREE.CylinderGeometry(0.035, 0.045, 0.9, 5),
    arm: new THREE.CylinderGeometry(0.02, 0.02, 0.34, 4),
    flame: new THREE.SphereGeometry(0.06, 6, 5),
    mist: new THREE.CircleGeometry(1, 20),
    moon: new THREE.SphereGeometry(0.72, 16, 12),
  };
  geos.mist.rotateX(-Math.PI / 2);
  const mats = {
    stone: stdMat(0x4a4558, { roughness: 0.78, metalness: 0.08, emissive: 0x1a1030, emissiveIntensity: 0.12 }),
    iron: stdMat(0x1c1a22, { roughness: 0.4, metalness: 0.78 }),
    bark: stdMat(0x2a241c, { roughness: 0.9 }),
    glass: glowMat(0x7a48c8),
    flameA: glowMat(0xffb050),
    flameP: glowMat(0xc080ff),
    mist: new THREE.MeshBasicMaterial({
      color: 0xb8a8d8, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false,
    }),
  };
  [[0, -8.2], [0, 8.2], [-6.85, 0.15], [6.85, -0.25]].forEach((spot) => addGothicArch(root, spot[0], spot[1], geos, mats));
  [[-7.35, -2.35, false], [-7.35, 2.15, false], [7.35, -2.15, false], [7.35, 2.4, false], [-2.7, -7.8, true], [2.65, -7.8, true], [-2.55, 7.8, true], [2.7, 7.8, true]].forEach((spot) => {
    addIronRun(root, spot[0], spot[1], spot[2], geos, mats);
  });
  const oaks = [];
  [[-6.4, -3.45], [-6.35, 3.55], [6.4, -3.25], [6.45, 3.35], [-5.55, -6.65], [5.65, -6.5], [-5.5, 6.6], [5.6, 6.55]].forEach((spot, index) => {
    oaks.push(addDeadOak(root, spot[0], spot[1], geos, mats, 0.95 + hash(index, 6) * 0.2));
  });
  const candles = [[-5.65, -5.55], [5.7, -5.5], [-5.6, 5.6], [5.65, 5.55]].map((spot, index) => addCandelabra(root, spot[0], spot[1], geos, mats, index));
  const mists = [[-6.8, -5.2, 1.7], [6.9, -4.6, 1.9], [-7.1, 4.4, 1.6], [6.6, 5.1, 1.8], [0.2, -7.2, 2.1], [0.4, 7.15, 2]].map((spot) => addMistSheet(root, spot[0], spot[1], geos, mats.mist, spot[2]));
  const moon = put(root, geos.moon, glowMat(0xf2f0ff), -6.2, 6.6, -10.4, { role: 'sky' });
  const moonLight = new THREE.PointLight(0xc4d0ff, 0.85, 32, 2);
  moonLight.position.copy(moon.position);
  root.add(moonLight);
  addDrift(root, jobs, {
    count: 80, spread: 16, span: 5.5, y0: 0.35, mode: 'swirl', color: 0xd8c8ff, size: 0.22, opacity: 0.8, sprite: 'wisp', glow: true, speed: 0.65,
  });
  addDrift(root, jobs, {
    count: 28, spread: 15, span: 3.2, y0: 1.1, mode: 'fly', color: 0xe4d8ff, size: 0.32, opacity: 0.9, sprite: 'bat', glow: true, speed: 0.85,
  });
  addDrift(root, jobs, {
    count: 40, spread: 14, span: 2.4, y0: 0.2, mode: 'rise', color: 0xffb060, size: 0.1, opacity: 0.75, sprite: 'ember', glow: true, speed: 0.55,
  });
  jobs.push((t) => {
    oaks.forEach((tree) => {
      const wave = Math.sin(t * 0.45 + tree.userData.phase);
      tree.rotation.z = tree.userData.leanZ + wave * 0.012;
      tree.rotation.x = tree.userData.leanX + Math.cos(t * 0.35 + tree.userData.phase) * 0.008;
    });
    candles.forEach((candle) => {
      const flick = 0.65 + Math.sin(t * 9 + candle.userData.phase) * 0.22 + Math.sin(t * 13.5 + candle.userData.phase) * 0.08;
      candle.userData.lamp.intensity = 0.35 + flick * 0.45;
      candle.userData.flames.forEach((flame, index) => {
        flame.scale.setScalar(0.75 + flick * 0.35 + Math.sin(t * 11 + index) * 0.08);
      });
    });
    mats.glass.color.setRGB(0.35 + Math.sin(t * 2.2) * 0.08, 0.18, 0.72);
    mats.mist.opacity = 0.14 + Math.sin(t * 0.6) * 0.05;
    mists.forEach((bank) => {
      bank.position.x = bank.userData.baseX + Math.sin(t * 0.25 + bank.userData.phase) * 0.22;
      bank.position.z = bank.userData.baseZ + Math.cos(t * 0.22 + bank.userData.phase) * 0.16;
      bank.rotation.y = t * 0.08 + bank.userData.phase;
    });
  });
}

function buildCandy(root, jobs) {
  addGround(root, 0xffe4f2, { roughness: 0.72 });
  addFlatRing(root, 6.55, 0.04, 0xff8ec4, -0.46);
  addSky(root, 'candy');
  const geos = {
    cane: new THREE.CylinderGeometry(0.05, 0.05, 0.16, 6),
    stick: new THREE.CylinderGeometry(0.045, 0.05, 1.35, 6),
    ball: new THREE.SphereGeometry(0.34, 12, 10),
    swirl: new THREE.TorusGeometry(0.24, 0.045, 6, 18),
    drop: new THREE.SphereGeometry(0.48, 10, 8),
    pillar: new THREE.BoxGeometry(0.32, 1.7, 0.28),
    roof: new THREE.BoxGeometry(1.7, 0.16, 0.4),
    icing: new THREE.BoxGeometry(1.55, 0.06, 0.08),
    stripe: new THREE.BoxGeometry(0.08, 1.35, 0.08),
    drip: new THREE.SphereGeometry(0.07, 6, 5),
    gum: new THREE.SphereGeometry(0.1, 6, 5),
  };
  const mats = {
    caneR: stdMat(0xe23b4a, { roughness: 0.28, metalness: 0.08 }),
    caneW: stdMat(0xfff8f6, { roughness: 0.24 }),
    stick: stdMat(0xfff6ee, { roughness: 0.3 }),
    pink: stdMat(0xff6aa8, { roughness: 0.28, emissive: 0xc04070, emissiveIntensity: 0.18 }),
    mint: stdMat(0x7decc8, { roughness: 0.28, emissive: 0x208868, emissiveIntensity: 0.16 }),
    lemon: stdMat(0xffe56a, { roughness: 0.3, emissive: 0xc09020, emissiveIntensity: 0.14 }),
    grape: stdMat(0xb070e8, { roughness: 0.3, emissive: 0x5820a0, emissiveIntensity: 0.16 }),
    white: stdMat(0xfffbff, { roughness: 0.22, emissive: 0xffd0e8, emissiveIntensity: 0.08 }),
    ginger: stdMat(0xa86838, { roughness: 0.62 }),
    icing: stdMat(0xfff6f8, { roughness: 0.35 }),
  };
  const pops = [];
  [[6.4, 6.2, 0.2], [-6.45, 6.15, 1.1], [6.55, -6.25, 2.2], [-6.4, -6.2, 0.6], [6.75, 0.35, 1.4], [-6.7, -0.2, 2.6]].forEach((spot, index) => {
    const cane = addCane(root, spot[0], spot[1], spot[2], geos, mats);
    cane.scale.multiplyScalar(1.28);
  });
  [[6.6, -2.55], [-6.65, 2.7], [2.35, -7.45], [-2.55, -7.4], [1.7, 7.55], [-1.85, 7.5]].forEach((spot, index) => {
    pops.push(addLollipop(root, spot[0], spot[1], geos, mats, 1.05 + (index % 3) * 0.12, index));
  });
  const drops = [mats.pink, mats.mint, mats.lemon, mats.grape];
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2 + 0.35;
    const radius = 7.15 + (i % 3) * 0.28;
    addGumdrop(root, Math.cos(angle) * radius, Math.sin(angle) * radius, geos, drops[i % 4], 0.85 + (i % 4) * 0.22);
  }
  [[0, -8.15], [0, 8.15], [-6.9, 0.1], [6.9, -0.15]].forEach((spot) => addGingerArch(root, spot[0], spot[1], geos, mats));
  const glow = new THREE.PointLight(0xffd0e8, 0.7, 22, 2);
  glow.position.set(0, 3.2, 0);
  root.add(glow);
  addDrift(root, jobs, {
    count: 120, spread: 16, span: 6.5, y0: 0.4, mode: 'twinkle', color: 0xfff0b0, size: 0.14, opacity: 0.9, sprite: 'star', glow: true,
  });
  addDrift(root, jobs, {
    count: 90, spread: 16, span: 5.5, y0: 0.5, mode: 'fly', color: 0xffb0d8, size: 0.12, opacity: 0.8, sprite: 'star', glow: true, speed: 0.7,
  });
  jobs.push((t) => {
    glow.intensity = 0.55 + Math.sin(t * 1.3) * 0.12;
    pops.forEach((pop) => {
      pop.userData.candy.rotation.y = t * 0.45 + pop.userData.phase;
      pop.userData.candy.rotation.z = Math.sin(t * 0.8 + pop.userData.phase) * 0.08;
    });
  });
}

function buildSteampunk(root, jobs) {
  addGround(root, 0x1c1612, { roughness: 0.72, metalness: 0.35 });
  addFlatRing(root, 6.6, 0.04, 0xe0a84a, -0.46);
  addSky(root, 'steampunk');
  const geos = {
    disc: new THREE.TorusGeometry(0.5, 0.07, 6, 20),
    hub: new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8),
    tooth: new THREE.BoxGeometry(0.1, 0.22, 0.08),
    spoke: new THREE.BoxGeometry(0.9, 0.045, 0.04),
    pipe: new THREE.CylinderGeometry(0.07, 0.08, 1.15, 7),
    joint: new THREE.SphereGeometry(0.1, 7, 6),
    rim: new THREE.TorusGeometry(0.1, 0.025, 5, 12),
    post: new THREE.CylinderGeometry(0.045, 0.06, 1.35, 6),
    arm: new THREE.CylinderGeometry(0.025, 0.025, 0.38, 5),
    lamp: new THREE.SphereGeometry(0.11, 8, 6),
    pillar: new THREE.BoxGeometry(0.26, 2.05, 0.3),
    lintel: new THREE.BoxGeometry(1.85, 0.2, 0.34),
    rivet: new THREE.SphereGeometry(0.035, 5, 4),
  };
  const mats = {
    brass: stdMat(0xd4a04a, { roughness: 0.32, metalness: 0.86, emissive: 0x6a4010, emissiveIntensity: 0.22 }),
    copper: stdMat(0xb56838, { roughness: 0.34, metalness: 0.82, emissive: 0x5a2808, emissiveIntensity: 0.18 }),
    iron: stdMat(0x3a3836, { roughness: 0.42, metalness: 0.74 }),
    post: stdMat(0xc49840, { roughness: 0.34, metalness: 0.8, emissive: 0x6a4010, emissiveIntensity: 0.16 }),
    glow: glowMat(0xffc070),
  };
  const gears = [];
  [[-6.55, -6.15, 1.35, 0.42], [6.6, -6.05, 1.2, -0.33], [-6.5, 6.2, 1.15, 0.28], [6.55, 6.1, 1.4, -0.4], [-7.05, 0.15, 1.05, 0.55], [7.05, -0.2, 1.1, -0.36]].forEach((spot) => {
    gears.push(addClockGear(root, spot[0], spot[1], GROUND_Y + 1.35, geos, mats, spot[2], spot[3]));
  });
  const vents = [[-6.45, -3.7], [6.5, -3.55], [-6.4, 3.65], [6.45, 3.5], [-6.35, 1.7], [6.4, -1.85]].map((spot) => addSteamStack(root, spot[0], spot[1], geos, mats));
  [[-5.65, -5.5], [5.7, -5.45], [-5.6, 5.55], [5.65, 5.5]].forEach((spot, index) => addStreetLamp(root, spot[0], spot[1], geos, mats, index));
  [[0, -8.25], [0, 8.25], [-6.95, 2.15]].forEach((spot) => addRivetedArch(root, spot[0], spot[1], geos, mats));
  const forge = new THREE.PointLight(0xff8a30, 0.9, 20, 2);
  forge.position.set(0, 2.4, 0);
  root.add(forge);
  addSmoke(root, jobs, vents, 0xd2ccc4, 0.2);
  addDrift(root, jobs, {
    count: 110, spread: 15, span: 5.4, y0: 0.15, mode: 'rise', color: 0xffa040, size: 0.12, opacity: 0.88, sprite: 'ember', glow: true, speed: 1.05,
  });
  jobs.push((t) => {
    forge.intensity = 0.75 + Math.sin(t * 2.4) * 0.16;
    gears.forEach((gear) => {
      gear.userData.wheel.rotation.z = t * gear.userData.spin;
    });
    mats.glow.color.setRGB(1, 0.72 + Math.sin(t * 3.2) * 0.08, 0.35);
  });
}

function buildEgypt(root, jobs) {
  addGround(root, 0xe4c48a, { roughness: 0.94 });
  addFlatRing(root, 6.6, 0.035, 0xf0c040, -0.46);
  addSky(root, 'egypt');
  const geos = {
    shaft: new THREE.CylinderGeometry(0.1, 0.2, 2.35, 4),
    tip: new THREE.ConeGeometry(0.14, 0.36, 4),
    plinth: new THREE.BoxGeometry(0.48, 0.16, 0.48),
    tower: new THREE.BoxGeometry(0.62, 2.15, 0.48),
    lintel: new THREE.BoxGeometry(2.15, 0.22, 0.5),
    cornice: new THREE.BoxGeometry(2.35, 0.1, 0.56),
    carve: new THREE.BoxGeometry(0.7, 0.9, 0.06),
    sunDisc: new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12),
    seg: new THREE.CylinderGeometry(0.07, 0.09, 0.38, 6),
    frond: new THREE.ConeGeometry(0.06, 1.05, 5),
    nut: new THREE.SphereGeometry(0.05, 5, 4),
    leg: new THREE.CylinderGeometry(0.04, 0.05, 0.55, 5),
    bowl: new THREE.CylinderGeometry(0.22, 0.16, 0.16, 7),
    iron: new THREE.TorusGeometry(0.2, 0.03, 5, 10),
    flame: new THREE.ConeGeometry(0.12, 0.4, 6),
    sun: new THREE.SphereGeometry(0.85, 16, 12),
  };
  const mats = {
    sand: stdMat(0xd8b072, { roughness: 0.78 }),
    gold: stdMat(0xf0c040, { roughness: 0.28, metalness: 0.82, emissive: 0x8a6010, emissiveIntensity: 0.32 }),
    carve: stdMat(0xf2d090, { roughness: 0.5, emissive: 0x8a5010, emissiveIntensity: 0.2 }),
    trunk: stdMat(0x4a3018, { roughness: 0.86 }),
    leaf: stdMat(0x1e3a28, { roughness: 0.62, emissive: 0x0a2010, emissiveIntensity: 0.15 }),
    nut: stdMat(0xc47a28, { roughness: 0.5 }),
    iron: stdMat(0x8a6230, { roughness: 0.4, metalness: 0.7, emissive: 0x5a3010, emissiveIntensity: 0.2 }),
    ember: stdMat(0xffb040, { roughness: 0.3, emissive: 0xff6a10, emissiveIntensity: 0.9 }),
    flame: glowMat(0xffc050),
  };
  [[-6.45, -2.4], [6.5, -2.15], [-6.4, 2.55], [6.45, 2.7], [-5.7, -6.55], [5.75, -6.45]].forEach((spot, index) => {
    addGoldObelisk(root, spot[0], spot[1], geos, mats, 0.9 + (index % 3) * 0.12);
  });
  addTemplePylon(root, 0.05, -8.25, geos, mats);
  addTemplePylon(root, -0.1, 8.2, geos, mats);
  const palms = [];
  [[-6.25, -4.3], [6.3, -4.15], [-6.2, 4.45], [6.35, 4.6], [3.15, -7.55]].forEach((spot, index) => {
    palms.push(addPalm(root, spot[0], spot[1], 0.82 + hash(index, 4) * 0.16, geos, mats, 3));
  });
  const braziers = [[5.7, 5.65], [-5.7, 5.65], [5.65, -5.6], [-5.65, -5.55]].map((spot, index) => addBrazier(root, spot[0], spot[1], geos, mats, index));
  const sun = put(root, geos.sun, glowMat(0xffe2a0), 6.4, 6.3, -10.2, { role: 'sky' });
  const sunLight = new THREE.PointLight(0xffb050, 1.15, 30, 2);
  sunLight.position.copy(sun.position);
  root.add(sunLight);
  addDrift(root, jobs, {
    count: 100, spread: 16, span: 2.8, y0: 0.25, mode: 'fly', color: 0xe8c070, size: 0.11, opacity: 0.72, sprite: 'mote', speed: 0.85,
  });
  addDrift(root, jobs, {
    count: 40, spread: 15, span: 3.4, y0: 0.4, mode: 'rise', color: 0xffe090, size: 0.08, opacity: 0.55, sprite: 'mote', glow: true, speed: 0.45,
  });
  jobs.push((t) => {
    sunLight.intensity = 1.05 + Math.sin(t * 1.2) * 0.1;
    mats.ember.emissiveIntensity = 0.75 + Math.sin(t * 3.4) * 0.25;
    palms.forEach((palm) => {
      const wave = Math.sin(t * 0.7 + palm.userData.phase);
      palm.rotation.z = wave * 0.02;
      palm.userData.crown.rotation.y = wave * 0.18;
    });
    braziers.forEach((brazier) => {
      const flick = 0.7 + Math.sin(t * 8 + brazier.userData.phase) * 0.22;
      brazier.userData.flame.scale.y = flick;
      brazier.userData.lamp.intensity = 0.45 + flick * 0.3;
    });
  });
}

function buildArctic(root, jobs) {
  addGround(root, 0xd7eef8, { roughness: 0.28, metalness: 0.18, emissive: 0x206080, emissiveIntensity: 0.12 });
  addFlatRing(root, 6.6, 0.03, 0x9fffe0, -0.46);
  addSky(root, 'arctic');
  const geos = {
    facet: new THREE.IcosahedronGeometry(0.62, 0),
    spire: new THREE.ConeGeometry(0.38, 2.45, 5),
    drift: new THREE.SphereGeometry(0.7, 8, 6),
    curtain: new THREE.PlaneGeometry(4.4, 5.6),
    shard: new THREE.OctahedronGeometry(0.16, 0),
  };
  const mats = {
    ice: new THREE.MeshStandardMaterial({
      color: 0xe8fbff, roughness: 0.08, metalness: 0.18, emissive: 0x2088a0, emissiveIntensity: 0.35, transparent: true, opacity: 0.78,
    }),
    iceDeep: new THREE.MeshStandardMaterial({
      color: 0xb8e4ff, roughness: 0.1, metalness: 0.22, emissive: 0x3050c0, emissiveIntensity: 0.28, transparent: true, opacity: 0.82,
    }),
    snow: stdMat(0xf7fbff, { roughness: 0.45, emissive: 0xd0e8f8, emissiveIntensity: 0.12 }),
    emerald: new THREE.MeshBasicMaterial({
      color: 0x40ffb0, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    }),
    violet: new THREE.MeshBasicMaterial({
      color: 0xb070ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    }),
    crystal: stdMat(0xe8ffff, { roughness: 0.08, metalness: 0.35, emissive: 0x80ffe8, emissiveIntensity: 0.7 }),
  };
  [[-6.35, -6.05], [6.4, -5.95], [-6.3, 6.1], [6.45, 6.05], [-6.7, 0.2], [6.65, -0.35]].forEach((spot, index) => {
    addIceberg(root, spot[0], spot[1], geos, mats, 0.95 + hash(index, 5) * 0.28);
  });
  [[-6.55, -3.3], [6.6, -3.15], [-6.5, 3.4], [6.55, 3.25], [-2.2, -7.7], [2.35, -7.65], [-1.8, 7.75], [2.5, 7.7]].forEach((spot, index) => {
    addGlacierSpire(root, spot[0], spot[1], 0.75 + (index % 4) * 0.12, geos, mats);
  });
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.2;
    addSnowdrift(root, Math.cos(angle) * 7.2, Math.sin(angle) * 7.2, geos, mats, 0.7 + (i % 3) * 0.2);
  }
  const curtains = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + 0.45;
    curtains.push(addAuroraCurtain(
      root,
      Math.cos(angle) * 11.2,
      4.35,
      Math.sin(angle) * 11.2,
      geos.curtain,
      i % 2 ? mats.violet : mats.emerald,
    ));
  }
  const shards = [];
  [[-6.5, 1.35, -1.6], [6.55, 1.5, 1.4], [-6.4, 1.15, 4.2], [6.45, 1.7, -4.3], [-5.6, 1.9, -6.3], [5.7, 1.8, 6.35]].forEach((spot, index) => {
    shards.push(addIceCrystal(root, spot[0], spot[1], spot[2], geos, mats, 0.85 + (index % 3) * 0.25));
  });
  const borealis = new THREE.PointLight(0x60ffc0, 0.7, 26, 2);
  borealis.position.set(0, 5.2, -6);
  root.add(borealis);
  addDrift(root, jobs, {
    count: 150, spread: 16, span: 6.4, y0: 0.15, mode: 'fall', color: 0xf4fbff, size: 0.15, opacity: 0.88, sprite: 'flake',
  });
  addDrift(root, jobs, {
    count: 50, spread: 15, span: 5, y0: 0.6, mode: 'twinkle', color: 0xd8fff8, size: 0.12, opacity: 0.8, sprite: 'flake', glow: true,
  });
  jobs.push((t) => {
    borealis.intensity = 0.5 + Math.sin(t * 0.8) * 0.18;
    mats.ice.emissiveIntensity = 0.28 + Math.sin(t * 1.3) * 0.1;
    mats.emerald.opacity = 0.16 + Math.sin(t * 0.7) * 0.08;
    mats.violet.opacity = 0.14 + Math.cos(t * 0.55) * 0.07;
    curtains.forEach((curtain) => {
      curtain.userData.cloth.position.x = Math.sin(t * 0.45 + curtain.userData.phase) * 0.22;
      curtain.userData.cloth.rotation.z = Math.sin(t * 0.35 + curtain.userData.phase) * 0.1;
    });
    shards.forEach((shard) => {
      shard.rotation.y = t * shard.userData.spin + shard.userData.phase;
      shard.rotation.x = Math.sin(t * 0.6 + shard.userData.phase) * 0.3;
    });
  });
}

function buildCloud(root, jobs) {
  addGround(root, 0xf3f7ff, { roughness: 0.85, emissive: 0xfff0d0, emissiveIntensity: 0.08 });
  addFlatRing(root, 6.55, 0.04, 0xf0d060, -0.46);
  addSky(root, 'cloud');
  const geos = {
    puff: new THREE.SphereGeometry(0.48, 10, 8),
    shaft: new THREE.CylinderGeometry(0.16, 0.18, 2.15, 10),
    base: new THREE.CylinderGeometry(0.32, 0.36, 0.16, 8),
    capital: new THREE.CylinderGeometry(0.28, 0.2, 0.14, 8),
    ring: new THREE.TorusGeometry(0.34, 0.035, 6, 20),
    isle: new THREE.SphereGeometry(0.72, 10, 8),
    spire: new THREE.CylinderGeometry(0.06, 0.1, 0.7, 6),
    beam: new THREE.CylinderGeometry(0.08, 0.32, 2.5, 6, 1, true),
    sun: new THREE.SphereGeometry(0.7, 16, 12),
  };
  const mats = {
    cloud: stdMat(0xfffaf6, { roughness: 0.9, emissive: 0xfff4e0, emissiveIntensity: 0.18 }),
    shade: stdMat(0xf0e4f8, { roughness: 0.86, emissive: 0xe8d8ff, emissiveIntensity: 0.1 }),
    marble: stdMat(0xf7f4ef, { roughness: 0.32, metalness: 0.16, emissive: 0xfff6e4, emissiveIntensity: 0.08 }),
    gold: stdMat(0xf0d060, { roughness: 0.26, metalness: 0.82, emissive: 0x8a6810, emissiveIntensity: 0.35 }),
    beam: new THREE.MeshBasicMaterial({
      color: 0xfff0c0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    }),
  };
  const banks = [];
  [[-6.7, -5.4, 1.25, 0.55], [6.75, -5.2, 1.15, 0.4], [-6.6, 5.5, 1.2, 0.7], [6.65, 5.35, 1.3, 2.1], [-7.05, 0.2, 1.05, 0.45], [7.0, -0.3, 1.1, 1.8], [-2.4, -7.55, 1.35, 0.6], [2.6, 7.6, 1.2, 1.6]].forEach((spot) => {
    banks.push(addCloudBank(root, spot[0], spot[1], spot[3], geos, spot[2] > 1.2 && spot[3] > 1 ? mats.shade : mats.cloud, spot[2]));
  });
  const pillars = [[-6.45, -2.3], [6.5, -2.05], [-6.4, 2.45], [6.45, 2.6]].map((spot) => addCelestialPillar(root, spot[0], spot[1], geos, mats));
  const islands = [[-6.85, 1.85, 4.15], [6.9, 2.05, -3.9], [-5.9, 1.7, -6.7], [6.15, 2.15, 6.55]].map((spot) => addSkyIsland(root, spot[0], spot[1], spot[2], geos, mats));
  const beams = [[-7.2, 5.8, -8.4], [7.4, 6.1, -8.2], [-8.2, 5.6, 6.4], [8.0, 5.9, 6.6], [0.2, 6.4, -10.5]].map((spot) => addSunbeam(root, spot[0], spot[1], spot[2], geos.beam, mats.beam));
  const sun = put(root, geos.sun, glowMat(0xfff4d0), -5.8, 6.8, -10.6, { role: 'sky' });
  const sunLight = new THREE.PointLight(0xfff0c0, 1.2, 34, 2);
  sunLight.position.copy(sun.position);
  root.add(sunLight);
  addDrift(root, jobs, {
    count: 130, spread: 18, span: 7, y0: 0.6, mode: 'twinkle', color: 0xffe8a0, size: 0.13, opacity: 0.85, sprite: 'star', glow: true,
  });
  addDrift(root, jobs, {
    count: 60, spread: 16, span: 4.5, y0: 0.8, mode: 'fly', color: 0xfff6e0, size: 0.1, opacity: 0.65, sprite: 'mote', glow: true, speed: 0.45,
  });
  jobs.push((t) => {
    sunLight.intensity = 1.05 + Math.sin(t * 0.9) * 0.12;
    mats.beam.opacity = 0.1 + Math.sin(t * 1.1) * 0.05;
    mats.gold.emissiveIntensity = 0.28 + Math.sin(t * 1.6) * 0.1;
    islands.forEach((island) => {
      island.position.y = island.userData.baseY + Math.sin(t * 0.55 + island.userData.phase) * 0.1;
    });
    pillars.forEach((pillar) => {
      pillar.userData.rings.forEach((ring) => {
        ring.rotation.y = t * ring.userData.speed;
      });
      pillar.userData.lamp.intensity = 0.28 + Math.sin(t * 1.5 + pillar.position.x) * 0.08;
    });
    banks.forEach((bank) => {
      bank.position.y = bank.userData.baseY + Math.sin(t * 0.35 + bank.userData.phase) * 0.06;
    });
    beams.forEach((beam) => {
      beam.material.opacity = 0.1 + Math.sin(t * 0.8 + beam.userData.phase) * 0.04;
    });
  });
}

function addGothicArch(parent, x, z, geos, mats) {
  const arch = grp(parent, x, GROUND_Y, z, yawToCenter(x, z));
  arch.name = 'gothic-arch';
  put(arch, geos.pillar, mats.stone, -0.62, 1.08, 0);
  put(arch, geos.pillar, mats.stone, 0.62, 1.08, 0);
  const left = put(arch, geos.voussoir, mats.stone, -0.28, 2.05, 0);
  left.rotation.z = 0.62;
  const right = put(arch, geos.voussoir, mats.stone, 0.28, 2.05, 0);
  right.rotation.z = -0.62;
  put(arch, geos.finial, mats.iron, 0, 2.62, 0);
  put(arch, geos.window, mats.glass, 0, 1.25, 0.12);
  return arch;
}

function addIronRun(parent, x, z, alongX, geos, mats) {
  const fence = grp(parent, x, GROUND_Y, z, alongX ? Math.PI / 2 : 0);
  fence.name = 'iron-fence';
  for (let i = -3; i <= 3; i += 1) put(fence, geos.bar, mats.iron, 0, 0.52, i * 0.28);
  put(fence, geos.rail, mats.iron, 0, 0.98, 0);
  put(fence, geos.rail, mats.iron, 0, 0.18, 0);
  put(fence, geos.spike, mats.iron, 0, 1.12, -0.84);
  put(fence, geos.spike, mats.iron, 0, 1.12, 0.84);
  return fence;
}

function addDeadOak(parent, x, z, geos, mats, scale) {
  const tree = grp(parent, x, GROUND_Y, z);
  tree.name = 'dead-oak';
  tree.scale.setScalar(scale);
  leanIn(tree, x, z, 0.1);
  tree.userData.phase = hash(Math.round(x * 5 + z), 8) * 6;
  let px = 0;
  let py = 0;
  let pz = 0;
  for (let i = 0; i < 5; i += 1) {
    const seg = put(tree, geos.trunk, mats.bark, px, py + 0.24, pz);
    seg.rotation.z = (i - 2) * 0.14;
    seg.rotation.x = i % 2 ? 0.1 : -0.08;
    px += (i - 2) * 0.045;
    py += 0.4;
  }
  [[0.72, 0.18], [-0.66, 0.12], [0.08, -0.58], [-0.18, 0.42]].forEach((arm, index) => {
    const branch = put(tree, geos.branch, mats.bark, px + arm[0] * 0.18, py - 0.05, pz + arm[1] * 0.18);
    branch.rotation.z = arm[0];
    branch.rotation.x = arm[1];
    if (index % 2 === 0) {
      const twig = put(tree, geos.twig, mats.bark, px + arm[0] * 0.55, py + 0.12, pz + arm[1] * 0.32);
      twig.rotation.z = arm[0] * 0.6;
    }
  });
  return tree;
}

function addCandelabra(parent, x, z, geos, mats, index) {
  const lamp = grp(parent, x, GROUND_Y, z, yawToCenter(x, z));
  lamp.name = 'candelabra';
  lamp.userData.phase = index * 1.17;
  lamp.userData.flames = [];
  put(lamp, geos.base, mats.iron, 0, 0.06, 0);
  put(lamp, geos.post, mats.iron, 0, 0.5, 0);
  [-0.26, 0, 0.26].forEach((ox, arm) => {
    if (ox !== 0) {
      const bar = put(lamp, geos.arm, mats.iron, ox * 0.5, 0.92, 0);
      bar.rotation.z = ox > 0 ? -0.7 : 0.7;
    }
    const flame = put(lamp, geos.flame, arm === 1 ? mats.flameA : mats.flameP, ox, 1.18, 0);
    lamp.userData.flames.push(flame);
  });
  const light = new THREE.PointLight(index % 2 ? 0xffb060 : 0xd0a0ff, 0.55, 6.5, 2);
  light.position.set(0, 1.2, 0);
  lamp.add(light);
  lamp.userData.lamp = light;
  return lamp;
}

function addMistSheet(parent, x, z, geos, mat, scale) {
  const mist = put(parent, geos.mist, mat, x, 0.05, z, { s: [scale, 1, scale * 0.72], role: 'sky' });
  mist.userData.baseX = x;
  mist.userData.baseZ = z;
  mist.userData.phase = hash(Math.round(x * 3 + z), 4) * 6;
  return mist;
}

function addLollipop(parent, x, z, geos, mats, scale, index) {
  const pop = grp(parent, x, GROUND_Y, z, yawToCenter(x, z));
  pop.name = 'lollipop';
  pop.scale.setScalar(scale);
  pop.userData.phase = index * 0.8;
  put(pop, geos.stick, mats.stick, 0, 0.68, 0);
  const candy = grp(pop, 0, 1.5, 0);
  pop.userData.candy = candy;
  put(candy, geos.ball, index % 2 ? mats.pink : mats.mint, 0, 0, 0);
  put(candy, geos.swirl, mats.white, 0, 0, 0, { rx: 0.7, ry: 0.4 });
  put(candy, geos.swirl, index % 2 ? mats.lemon : mats.grape, 0, 0, 0, { rx: -0.45, ry: 1.3 });
  return pop;
}

function addGumdrop(parent, x, z, geos, mat, scale) {
  return put(parent, geos.drop, mat, x, GROUND_Y + 0.2 * scale, z, { s: [scale, scale * 0.62, scale], name: 'gumdrop' });
}

function addGingerArch(parent, x, z, geos, mats) {
  const arch = grp(parent, x, GROUND_Y, z, yawToCenter(x, z));
  arch.name = 'gingerbread-arch';
  put(arch, geos.pillar, mats.ginger, -0.62, 0.85, 0);
  put(arch, geos.pillar, mats.ginger, 0.62, 0.85, 0);
  put(arch, geos.roof, mats.ginger, 0, 1.78, 0);
  put(arch, geos.icing, mats.icing, 0, 1.9, 0.16);
  put(arch, geos.stripe, mats.icing, -0.62, 0.85, 0.16);
  put(arch, geos.stripe, mats.icing, 0.62, 0.85, 0.16);
  [-0.45, 0, 0.45].forEach((ox, index) => {
    put(arch, geos.drip, mats.icing, ox, 1.62, 0.18);
    put(arch, geos.gum, index % 2 ? mats.pink : mats.mint, ox, 1.95, 0.2);
  });
  return arch;
}

function addClockGear(parent, x, z, y, geos, mats, scale, spin) {
  const gear = grp(parent, x, y, z, yawToCenter(x, z));
  gear.name = 'gear';
  gear.scale.setScalar(scale);
  const wheel = grp(gear, 0, 0, 0);
  gear.userData.wheel = wheel;
  gear.userData.spin = spin;
  put(wheel, geos.disc, mats.brass, 0, 0, 0);
  put(wheel, geos.hub, mats.copper, 0, 0, 0, { rx: Math.PI / 2 });
  put(wheel, geos.spoke, mats.copper, 0, 0, 0.02);
  put(wheel, geos.spoke, mats.copper, 0, 0, 0.02, { rz: Math.PI / 2 });
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    const tooth = put(wheel, geos.tooth, mats.brass, Math.cos(angle) * 0.64, Math.sin(angle) * 0.64, 0);
    tooth.rotation.z = angle;
  }
  return gear;
}

function addSteamStack(parent, x, z, geos, mats) {
  const stack = grp(parent, x, GROUND_Y, z);
  stack.name = 'steam-pipe';
  put(stack, geos.pipe, mats.copper, 0, 0.58, 0);
  put(stack, geos.joint, mats.brass, 0, 1.12, 0);
  put(stack, geos.pipe, mats.copper, 0.32, 1.12, 0, { rz: Math.PI / 2, s: [1, 0.55, 1] });
  put(stack, geos.rim, mats.brass, 0.62, 1.12, 0, { ry: Math.PI / 2 });
  return { x: x + 0.62, y: GROUND_Y + 1.2, z };
}

function addRivetedArch(parent, x, z, geos, mats) {
  const arch = grp(parent, x, GROUND_Y, z, yawToCenter(x, z));
  arch.name = 'iron-arch';
  put(arch, geos.pillar, mats.iron, -0.7, 1.02, 0);
  put(arch, geos.pillar, mats.iron, 0.7, 1.02, 0);
  put(arch, geos.lintel, mats.iron, 0, 2.12, 0);
  [-0.7, 0.7].forEach((ox) => {
    for (let i = 0; i < 4; i += 1) put(arch, geos.rivet, mats.brass, ox + 0.1, 0.35 + i * 0.45, 0.16);
  });
  [-0.5, 0, 0.5].forEach((ox) => put(arch, geos.rivet, mats.brass, ox, 2.12, 0.18));
  return arch;
}

function addGoldObelisk(parent, x, z, geos, mats, scale) {
  const stone = grp(parent, x, GROUND_Y, z, 0.35);
  stone.name = 'obelisk';
  stone.scale.setScalar(scale);
  put(stone, geos.plinth, mats.sand, 0, 0.08, 0);
  put(stone, geos.shaft, mats.sand, 0, 1.28, 0);
  put(stone, geos.tip, mats.gold, 0, 2.55, 0);
  return stone;
}

function addTemplePylon(parent, x, z, geos, mats) {
  const pylon = grp(parent, x, GROUND_Y, z, yawToCenter(x, z));
  pylon.name = 'pylon';
  put(pylon, geos.tower, mats.sand, -0.78, 1.08, 0);
  put(pylon, geos.tower, mats.sand, 0.78, 1.08, 0);
  put(pylon, geos.lintel, mats.sand, 0, 2.22, 0);
  put(pylon, geos.cornice, mats.gold, 0, 2.4, 0);
  put(pylon, geos.carve, mats.carve, 0, 1.15, 0.26);
  put(pylon, geos.sunDisc, mats.gold, 0, 1.85, 0.28, { rx: Math.PI / 2 });
  return pylon;
}

function addIceberg(parent, x, z, geos, mats, scale) {
  const berg = grp(parent, x, GROUND_Y, z, hash(Math.round(x * 2 + z), 3));
  berg.name = 'iceberg';
  berg.scale.setScalar(scale);
  put(berg, geos.facet, mats.ice, 0, 0.48, 0, { s: [1.15, 0.82, 0.95] });
  put(berg, geos.facet, mats.iceDeep, 0.32, 0.72, 0.08, { s: 0.62, ry: 0.7 });
  put(berg, geos.facet, mats.ice, -0.26, 0.36, -0.12, { s: 0.5, rx: 0.4 });
  return berg;
}

function addGlacierSpire(parent, x, z, scale, geos, mats) {
  const spire = put(parent, geos.spire, mats.ice, x, GROUND_Y + 1.22 * scale, z, { s: [scale, scale, scale], ry: x, name: 'glacier-spire' });
  return spire;
}

function addSnowdrift(parent, x, z, geos, mats, scale) {
  return put(parent, geos.drift, mats.snow, x, GROUND_Y + 0.12, z, { s: [scale, scale * 0.38, scale * 0.8], name: 'snowdrift' });
}

function addAuroraCurtain(parent, x, y, z, geo, mat) {
  const pivot = grp(parent, x, y, z);
  pivot.lookAt(0, y * 0.4, 0);
  const cloth = put(pivot, geo, mat, 0, 0, 0, { role: 'sky' });
  pivot.userData.cloth = cloth;
  pivot.userData.phase = hash(Math.round(x * 4 + z), 7) * 5;
  return pivot;
}

function addIceCrystal(parent, x, y, z, geos, mats, scale) {
  const shard = put(parent, geos.shard, mats.crystal, x, y, z, { s: scale, name: 'ice-crystal' });
  shard.userData.spin = 0.35 + scale * 0.2;
  shard.userData.phase = x + z;
  return shard;
}

function addCloudBank(parent, x, z, y, geos, mat, scale) {
  const cloud = grp(parent, x, y, z);
  cloud.name = 'cloud-bank';
  cloud.scale.setScalar(scale);
  cloud.userData.baseY = y;
  cloud.userData.phase = hash(Math.round(x * 3 + z), 2) * 5;
  [[0, 0.22, 0, 1], [0.42, 0.36, 0.08, 0.72], [-0.38, 0.3, -0.06, 0.68], [0.12, 0.48, -0.18, 0.52], [-0.08, 0.16, 0.28, 0.58]].forEach((puff) => {
    put(cloud, geos.puff, mat, puff[0], puff[1], puff[2], { s: puff[3] });
  });
  return cloud;
}

function addCelestialPillar(parent, x, z, geos, mats) {
  const pillar = grp(parent, x, GROUND_Y, z);
  pillar.name = 'celestial-pillar';
  put(pillar, geos.base, mats.marble, 0, 0.08, 0);
  put(pillar, geos.shaft, mats.marble, 0, 1.2, 0);
  put(pillar, geos.capital, mats.gold, 0, 2.32, 0);
  const rings = [0.7, 1.35, 2.0].map((height, index) => {
    const spin = grp(pillar, 0, height, 0);
    put(spin, geos.ring, mats.gold, 0, 0, 0, { rx: Math.PI / 2 });
    spin.userData.speed = 0.22 + index * 0.14;
    return spin;
  });
  pillar.userData.rings = rings;
  const light = new THREE.PointLight(0xffe0a0, 0.32, 6, 2);
  light.position.set(0, 2.35, 0);
  pillar.add(light);
  pillar.userData.lamp = light;
  return pillar;
}

function addSkyIsland(parent, x, y, z, geos, mats) {
  const island = grp(parent, x, y, z);
  island.name = 'sky-island';
  island.userData.baseY = y;
  island.userData.phase = hash(Math.round(x * 5 + z), 6) * 4;
  put(island, geos.isle, mats.marble, 0, 0, 0, { s: [1.15, 0.28, 0.9] });
  put(island, geos.puff, mats.cloud, 0, -0.16, 0, { s: [1.35, 0.42, 1.05] });
  put(island, geos.puff, mats.cloud, 0.32, -0.06, 0.08, { s: 0.55 });
  put(island, geos.ring, mats.gold, 0, 0.22, 0, { rx: Math.PI / 2, s: 0.9 });
  put(island, geos.spire, mats.marble, 0.08, 0.42, 0, { s: 0.7 });
  return island;
}

function addSunbeam(parent, x, y, z, geo, mat) {
  const beam = put(parent, geo, mat, x, y, z, { role: 'sky', name: 'sunbeam' });
  beam.lookAt(0, 0.5, 0);
  beam.rotateX(Math.PI / 2);
  beam.userData.phase = hash(Math.round(x * 2 + z), 5) * 4;
  return beam;
}

// Points an object's local +z at the world origin. Same yaw the cottages use.
function yawToCenter(x, z) {
  return Math.atan2(-x, -z);
}

function addDressedPine(parent, x, z, geos, mats, bulbMats, starMat, scale, index) {
  const tree = grp(parent, x, GROUND_Y, z);
  tree.name = 'pine';
  tree.scale.setScalar(scale);
  leanIn(tree, x, z, 0.035);
  tree.userData.phase = index * 0.7;
  put(tree, geos.trunk, mats.trunk, 0, 0.28, 0);
  [[geos.coneA, mats.leafA, 0.82], [geos.coneB, mats.leafB, 1.38], [geos.coneC, mats.leafA, 1.86], [geos.coneD, mats.leafB, 2.24]].forEach((layer) => {
    put(tree, layer[0], layer[1], 0, layer[2], 0);
  });
  put(tree, geos.snow, mats.snow, 0, 2.5, 0);
  put(tree, geos.star, starMat, 0, 2.74, 0);
  const cones = [[0.82, 1.02, 0.92], [1.38, 0.88, 0.7], [1.86, 0.72, 0.48], [2.24, 0.52, 0.28]];
  for (let i = 0; i < 8; i += 1) {
    const along = (i + 0.4) / 8;
    const y = 0.5 + along * 1.8;
    let radius = 0.1;
    cones.forEach((cone) => {
      const half = cone[1] / 2;
      const dy = y - cone[0];
      if (Math.abs(dy) > half) return;
      radius = Math.max(radius, cone[2] * (1 - (dy + half) / cone[1]));
    });
    const angle = index + along * Math.PI * 5.2;
    put(tree, geos.bulb, bulbMats[i % bulbMats.length], Math.cos(angle) * (radius + 0.05), y, Math.sin(angle) * (radius + 0.05));
  }
  return tree;
}

function addCottage(parent, x, z, geos, mats, index) {
  const yaw = Math.atan2(-x, -z);
  const house = grp(parent, x, GROUND_Y, z, yaw);
  house.name = 'cottage';
  put(house, geos.wall, index % 2 ? mats.wall : mats.timber, 0, 0.38, 0);
  put(house, geos.roof, mats.snow, 0, 0.86, -0.16, { rx: 0.52, s: [1.65, 1, 1.05] });
  put(house, geos.roof, mats.snow, 0, 0.86, 0.16, { rx: -0.52, s: [1.65, 1, 1.05] });
  put(house, geos.win, mats.glow, -0.28, 0.46, 0.42);
  put(house, geos.win, mats.glow, 0.28, 0.46, 0.42);
  put(house, geos.door, mats.door, 0, 0.22, 0.42);
  put(house, geos.beam, mats.timber, 0, 0.55, 0.42);
  put(house, geos.beam, mats.timber, -0.35, 0.4, 0.42, { rz: 0.9, s: [0.55, 1, 1] });
  put(house, geos.chim, mats.timber, 0.32, 1.12, -0.02);
  return {
    x: x + Math.sin(yaw) * 0.32,
    y: GROUND_Y + 1.32,
    z: z + Math.cos(yaw) * 0.28,
  };
}

function addSnowman(parent, x, z, geos, mats) {
  const man = grp(parent, x, GROUND_Y, z);
  man.name = 'snowman';
  put(man, geos.ball, mats.snow, 0, 0.34, 0);
  put(man, geos.ball, mats.snow, 0, 0.86, 0, { s: 0.72 });
  put(man, geos.ball, mats.snow, 0, 1.26, 0, { s: 0.5 });
  put(man, geos.nose, mats.carrot, 0, 1.28, 0.14, { rx: Math.PI / 2 });
  [[-0.06, 1.34, 0.12], [0.06, 1.34, 0.12], [0, 0.9, 0.2], [0, 0.72, 0.22], [0, 0.56, 0.24]].forEach((spot) => {
    put(man, geos.coal, mats.coal, spot[0], spot[1], spot[2]);
  });
  put(man, geos.brim, mats.hat, 0, 1.48, 0);
  put(man, geos.hat, mats.hat, 0, 1.62, 0);
  put(man, geos.scarf, mats.scarf, 0, 1.08, 0.02);
  put(man, geos.scarf, mats.scarf, 0.18, 0.94, 0.1, { rz: 0.8, s: [0.5, 1.1, 1] });
  return man;
}

function addGift(parent, x, z, geos, mats, kind, scale) {
  const colors = [mats.giftR, mats.giftG, mats.giftB];
  const box = grp(parent, x, GROUND_Y, z, kind * 0.6);
  box.scale.setScalar(scale);
  put(box, geos.gift, colors[kind % 3], 0, 0.15, 0);
  put(box, geos.ribbon, mats.giftGold, 0, 0.15, 0);
  put(box, geos.ribbon, mats.giftGold, 0, 0.15, 0, { ry: Math.PI / 2 });
  put(box, geos.bulb, mats.giftGold, 0, 0.34, 0, { s: 0.85 });
  return box;
}

function addCane(parent, x, z, yaw, geos, mats) {
  const cane = grp(parent, x, GROUND_Y, z, yaw);
  cane.scale.setScalar(1.4);
  for (let i = 0; i < 7; i += 1) {
    put(cane, geos.cane, i % 2 ? mats.caneR : mats.caneW, 0, 0.1 + i * 0.14, 0);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 3) * (Math.PI / 2);
    const seg = put(cane, geos.cane, i % 2 ? mats.caneW : mats.caneR, Math.sin(a) * 0.26, 1.05 + Math.cos(a) * 0.2, 0);
    seg.rotation.z = -a;
  }
  return cane;
}

function addStreetLamp(parent, x, z, geos, mats, index) {
  const lamp = grp(parent, x, GROUND_Y, z, Math.atan2(-x, -z));
  lamp.userData.phase = index * 1.3;
  put(lamp, geos.post, mats.post, 0, 0.68, 0);
  put(lamp, geos.arm, mats.post, 0.02, 1.32, 0, { rz: Math.PI / 2 });
  put(lamp, geos.lamp, mats.glow, 0.22, 1.2, 0);
  const light = new THREE.PointLight(0xffb15a, 0.62, 6.2, 2);
  light.position.set(0.22, 1.2, 0);
  lamp.add(light);
  lamp.userData.lamp = light;
  return lamp;
}

function addOak(parent, x, z, geos, mats, scale) {
  const tree = grp(parent, x, GROUND_Y, z);
  tree.name = 'oak';
  tree.scale.setScalar(scale);
  leanIn(tree, x, z, 0.08);
  tree.userData.phase = hash(Math.round(x * 5 + z), 4) * 6;
  let px = 0;
  let py = 0;
  let pz = 0;
  const len = Math.hypot(x, z) || 1;
  for (let i = 0; i < 4; i += 1) {
    const seg = put(tree, geos.trunk, mats.bark, px, py + 0.3, pz);
    seg.rotation.z = (x / len) * 0.08;
    seg.rotation.x = (-z / len) * 0.06;
    px += (-x / len) * 0.06;
    pz += (-z / len) * 0.05;
    py += 0.5;
  }
  [[0.55, 0.15], [-0.6, 0.2], [0.1, -0.55]].forEach((arm) => {
    const branch = put(tree, geos.branch, mats.bark, px + arm[0] * 0.25, py, pz + arm[1] * 0.25);
    branch.rotation.z = arm[0];
    branch.rotation.x = arm[1];
  });
  [[0.05, 0.25, 0], [-0.28, 0.15, 0.12], [0.26, 0.2, -0.1], [0, 0.42, -0.08], [-0.12, 0.08, -0.22], [0.18, 0.32, 0.16]].forEach((puff, index) => {
    put(tree, geos.puff, index % 2 ? mats.jade : mats.leaf, px + puff[0], py + puff[1], pz + puff[2], { s: 0.85 + (index % 3) * 0.12 });
  });
  [[0.28, 0.4], [-0.3, -0.2], [0.1, -0.35]].forEach((root, index) => {
    const nub = put(tree, geos.root, mats.bark, root[0], 0.08, root[1], { s: 0.8 });
    nub.rotation.z = 1.1 * (index % 2 ? 1 : -1);
  });
  return tree;
}

function addSimplePine(parent, x, z, geos, mats, scale) {
  const tree = grp(parent, x, GROUND_Y, z);
  tree.scale.setScalar(scale);
  leanIn(tree, x, z, 0.03);
  tree.userData.phase = hash(Math.round(z * 4), 7) * 5;
  put(tree, geos.trunk, mats.bark, 0, 0.28, 0);
  put(tree, geos.coneA, mats.pine, 0, 0.9, 0);
  put(tree, geos.coneB, mats.pineB, 0, 1.45, 0);
  put(tree, geos.coneC, mats.pine, 0, 1.9, 0);
  return tree;
}

function addToadstool(parent, x, z, scale, capMat, gillMat, geos, mats) {
  const shroom = grp(parent, x, GROUND_Y, z);
  shroom.scale.setScalar(scale);
  put(shroom, geos.stem, mats.stem, 0, 0.38, 0);
  put(shroom, geos.cap, capMat, 0, 0.78, 0, { s: [1, 0.52, 1] });
  put(shroom, geos.gill, gillMat, 0, 0.62, 0, { s: [0.78, 0.16, 0.78] });
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    put(shroom, geos.spot, mats.spot, Math.cos(angle) * 0.24, 0.95, Math.sin(angle) * 0.24, { s: 0.75 });
  }
  return shroom;
}

function addStoneArch(parent, x, z, geos, mats) {
  const arch = grp(parent, x, GROUND_Y, z);
  arch.name = 'arch';
  put(arch, geos.upright, mats.moss, -0.72, 1.1, 0);
  put(arch, geos.upright, mats.moss, 0.72, 1.1, 0);
  put(arch, geos.lintel, mats.stone, 0, 2.25, 0);
  put(arch, geos.rune, mats.rune, 0, 2.05, 0.18);
  put(arch, geos.rune, mats.rune, -0.72, 1.25, 0.16, { s: [1, 1.6, 1] });
  put(arch, geos.rune, mats.rune, 0.72, 1.25, 0.16, { s: [1, 1.6, 1] });
  return arch;
}

function addFern(parent, x, z, geos, mats, scale) {
  const clump = grp(parent, x, GROUND_Y, z, hash(Math.round(x * 3), 2));
  clump.scale.setScalar(scale);
  for (let i = 0; i < 4; i += 1) {
    const frond = put(clump, geos.fern, mats.fern, Math.cos(i) * 0.08, 0.18, Math.sin(i) * 0.08);
    frond.rotation.z = 0.5 + i * 0.15;
    frond.rotation.y = i * 1.4;
  }
  return clump;
}

function addBoulder(parent, x, z, geos, mats, scale) {
  return put(parent, geos.rock, mats.moss, x, GROUND_Y + 0.16 * scale, z, { s: [scale, scale * 0.65, scale], ry: x });
}

function addPalm(parent, x, z, scale, geos, mats, nuts) {
  const tree = grp(parent, x, GROUND_Y, z);
  tree.name = 'palm';
  tree.scale.setScalar(scale);
  tree.userData.phase = hash(Math.round(x * 8 + z * 3), 6) * 5;
  const len = Math.hypot(x, z) || 1;
  const ox = x / len;
  const oz = z / len;
  const segH = 0.38;
  for (let i = 0; i < 6; i += 1) {
    const lean = i * 0.1;
    const seg = put(tree, geos.seg, mats.trunk, ox * lean, segH * 0.5 + i * segH * 0.84, oz * lean);
    seg.rotation.z = ox * 0.11;
    seg.rotation.x = -oz * 0.11;
  }
  const crownY = segH * 0.5 + 5 * segH * 0.84;
  const crown = grp(tree, ox * 0.5, crownY, oz * 0.5);
  tree.userData.crown = crown;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const frond = put(crown, geos.frond, mats.leaf, Math.cos(angle) * 0.1, 0.02, Math.sin(angle) * 0.1);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = angle;
    frond.rotation.z = 1.02;
  }
  for (let i = 0; i < nuts; i += 1) {
    const angle = i * 2.2;
    put(crown, geos.nut, mats.nut, Math.cos(angle) * 0.07, -0.05, Math.sin(angle) * 0.07);
  }
  return tree;
}

function addPier(parent, geos, mats) {
  const pier = grp(parent, 6.5, GROUND_Y + 0.16, 0.15);
  pier.name = 'pier';
  for (let i = 0; i < 6; i += 1) put(pier, geos.plank, mats.wood, i * 0.3, 0, 0);
  [0.15, 1.45].forEach((x) => {
    put(pier, geos.post, mats.wood, x, -0.22, 0.22);
    put(pier, geos.post, mats.wood, x, -0.22, -0.22);
  });
  return pier;
}

function addTiki(parent, x, z, geos, mats, index) {
  const tiki = grp(parent, x, GROUND_Y, z);
  tiki.userData.phase = index * 1.7;
  put(tiki, geos.pole, mats.wood, 0, 0.58, 0);
  put(tiki, geos.bowl, mats.wood, 0, 1.12, 0);
  const flame = put(tiki, geos.flame, mats.flame, 0, 1.32, 0);
  tiki.userData.flame = flame;
  const light = new THREE.PointLight(0xff9a40, 0.55, 5.4, 2);
  light.position.y = 1.3;
  tiki.add(light);
  tiki.userData.lamp = light;
  return tiki;
}

function addBlossom(parent, x, y, z, scale, petalMat, centerMat, geos) {
  const flower = grp(parent, x, y, z, hash(Math.round((x + 4) * 5), 2) * 6);
  flower.scale.setScalar(scale);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    put(flower, geos.petal, petalMat, Math.cos(angle) * 0.065, 0.015, Math.sin(angle) * 0.065, { s: [1, 0.42, 0.72] });
  }
  put(flower, geos.bud, centerMat, 0, 0.03, 0);
  return flower;
}

function addJaggedSpire(parent, x, z, scale, geos, mats, index) {
  const spire = grp(parent, x, GROUND_Y, z, index);
  spire.scale.setScalar(scale);
  leanOut(spire, x, z, 0.18 + (index % 3) * 0.05);
  put(spire, geos.rock, mats.rock, 0, 0.92, 0);
  put(spire, geos.tip, mats.ember, 0, 1.9, 0);
  return spire;
}

function addBrazier(parent, x, z, geos, mats, index) {
  const brazier = grp(parent, x, GROUND_Y, z);
  brazier.userData.phase = index * 1.4;
  put(brazier, geos.leg, mats.iron, 0, 0.28, 0);
  put(brazier, geos.bowl, mats.iron, 0, 0.58, 0);
  put(brazier, geos.iron, mats.ember, 0, 0.66, 0, { rx: Math.PI / 2 });
  const flame = put(brazier, geos.flame, mats.flame, 0, 0.9, 0);
  brazier.userData.flame = flame;
  const light = new THREE.PointLight(0xff6a22, 0.6, 5.6, 2);
  light.position.y = 0.9;
  brazier.add(light);
  brazier.userData.lamp = light;
  return brazier;
}

function addCityTower(parent, x, z, height, geos, mats, index) {
  const tower = grp(parent, x, GROUND_Y, z);
  tower.userData.phase = index * 0.6;
  const body = put(tower, geos.body, mats.body, 0, height * 0.5, 0);
  body.scale.y = height;
  const neon = index % 3 === 0 ? mats.cyan : (index % 3 === 1 ? mats.magenta : mats.violet);
  put(tower, geos.cap, neon, 0, height + 0.04, 0);
  const yaw = Math.atan2(-x, -z);
  for (let i = 0; i < 4; i += 1) {
    const y = 0.4 + i * (height * 0.22);
    if (y > height - 0.15) break;
    const pane = put(tower, geos.pane, mats.windows, Math.sin(yaw) * 0.34, y, Math.cos(yaw) * 0.34);
    pane.rotation.y = yaw;
  }
  [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]].forEach((corner, cornerIndex) => {
    const strip = put(tower, geos.strip, cornerIndex % 2 ? neon : mats.violet, corner[0], height * 0.5, corner[1]);
    strip.scale.y = height;
  });
  if (index % 2 === 0) {
    put(tower, geos.ant, mats.body, 0, height + 0.32, 0);
    put(tower, geos.tip, neon, 0, height + 0.62, 0);
  }
  if (index % 2 === 0) {
    const light = new THREE.PointLight(index % 4 === 0 ? 0x39f3ff : 0xff40c8, 0.32, 5.4, 2);
    light.position.y = height * 0.72;
    tower.add(light);
    tower.userData.lamp = light;
  }
  return tower;
}

function addSphinx(parent, x, z, geos, mats) {
  const yaw = Math.atan2(-x, -z);
  const sphinx = grp(parent, x, GROUND_Y, z, yaw);
  sphinx.name = 'sphinx';
  put(sphinx, geos.body, mats.stone, 0, 0.24, 0);
  put(sphinx, geos.head, mats.gold, 0, 0.58, 0.42);
  put(sphinx, geos.dress, mats.gold, 0, 0.9, 0.42);
  put(sphinx, geos.paw, mats.stone, -0.16, 0.08, 0.42);
  put(sphinx, geos.paw, mats.stone, 0.16, 0.08, 0.42);
  return sphinx;
}

function addObelisk(parent, x, z, geos, mats) {
  const stone = grp(parent, x, GROUND_Y, z, 0.4);
  stone.name = 'obelisk';
  put(stone, geos.obelisk, mats.gold, 0, 1.15, 0);
  put(stone, geos.cap, mats.stone, 0, 2.4, 0);
  return stone;
}

function addDune(parent, x, z, scale, geo, mat) {
  return put(parent, geo, mat, x, GROUND_Y + 0.05, z, {
    s: [1.55 * scale, 0.22 * scale, 1.1 * scale],
    ry: hash(Math.round(x * 2 + z), 3) * 4,
  });
}

function addTent(parent, x, z, geos, cloth, poleMat) {
  const tent = grp(parent, x, GROUND_Y, z, Math.atan2(-x, -z));
  tent.name = 'tent';
  put(tent, geos.pole, poleMat, -0.5, 0.55, 0.05);
  put(tent, geos.pole, poleMat, 0.5, 0.55, 0.05);
  put(tent, geos.pole, poleMat, 0, 0.62, -0.35);
  put(tent, geos.cloth, cloth, 0, 0.95, -0.08, { rx: 0.4, s: [1.35, 1, 1.15] });
  put(tent, geos.cloth, cloth, -0.32, 0.7, 0.12, { rz: 0.45, s: [0.85, 1, 1] });
  put(tent, geos.cloth, cloth, 0.32, 0.7, 0.12, { rz: -0.45, s: [0.85, 1, 1] });
  return tent;
}

function addBrassLantern(parent, x, z, geos, mats, index) {
  const lantern = grp(parent, x, GROUND_Y, z);
  lantern.userData.phase = index;
  put(lantern, geos.post, mats.brass, 0, 0.6, 0);
  put(lantern, geos.brass, mats.brass, 0, 1.22, 0);
  put(lantern, geos.lamp, mats.glow, 0, 1.22, 0, { s: 0.75 });
  const light = new THREE.PointLight(0xffb15a, 0.55, 5.5, 2);
  light.position.y = 1.22;
  lantern.add(light);
  lantern.userData.lamp = light;
  return lantern;
}

function addCrescent(parent, x, y, z, scale, geos, mats) {
  const moon = grp(parent, x, y, z);
  moon.scale.setScalar(scale);
  put(moon, geos.moon, mats.moon, 0, 0, 0);
  put(moon, geos.bite, mats.dark, 0.16, 0.06, 0.05);
  return moon;
}

function addAsteroid(parent, geos, rockMat, crystalMat) {
  const rock = grp(parent, 0, 0, 0);
  rock.name = 'asteroid';
  put(rock, geos.rock, rockMat, 0, 0, 0);
  put(rock, geos.shard, crystalMat, 0.2, 0.1, 0.04, { rx: 0.5, rz: 0.4 });
  put(rock, geos.shard, crystalMat, -0.14, 0.16, -0.06, { rx: -0.7, s: 0.7 });
  return rock;
}

function addSakuraTree(parent, x, z, geos, mats, scale) {
  const tree = grp(parent, x, GROUND_Y, z);
  tree.name = 'sakura-tree';
  tree.scale.setScalar(scale);
  leanIn(tree, x, z, 0.12);
  tree.userData.phase = hash(Math.round(x * 6 + z), 5) * 6;
  let px = 0;
  let py = 0;
  let pz = 0;
  const len = Math.hypot(x, z) || 1;
  for (let i = 0; i < 4; i += 1) {
    const seg = put(tree, geos.trunk, mats.bark, px, py + 0.26, pz);
    seg.rotation.z = (x / len) * (0.05 + i * 0.04);
    seg.rotation.x = (-z / len) * (0.04 + i * 0.035);
    px += (-x / len) * 0.07;
    pz += (-z / len) * 0.06;
    py += 0.46;
  }
  [[0.5, 0.25], [-0.55, 0.15], [0.12, -0.5]].forEach((arm) => {
    const branch = put(tree, geos.branch, mats.bark, px + arm[0] * 0.3, py + 0.02, pz + arm[1] * 0.3);
    branch.rotation.z = arm[0];
    branch.rotation.x = arm[1];
  });
  const colors = [mats.pink, mats.rose, mats.white, mats.pink, mats.rose, mats.white, mats.pink];
  [[0.08, 0.28, 0.02, 1.1], [-0.26, 0.16, 0.12, 0.9], [0.24, 0.2, -0.1, 0.95], [-0.04, 0.42, -0.12, 1], [0.18, 0.08, 0.18, 0.75], [-0.16, 0.34, -0.2, 0.8], [0.02, 0.5, 0.04, 0.85]].forEach((puff, index) => {
    put(tree, geos.puff, colors[index], px + puff[0], py + puff[1], pz + puff[2], { s: puff[3] });
  });
  return tree;
}

function addTorii(parent, x, z, geos, mats) {
  const gate = grp(parent, x, GROUND_Y, z, 0);
  gate.name = 'torii';
  [-1.05, 1.05].forEach((px) => {
    put(gate, geos.tBase, mats.stone, px, 0.1, 0);
    put(gate, geos.tPillar, mats.red, px, 1.38, 0);
    put(gate, geos.tCap, mats.black, px, 2.68, 0);
  });
  put(gate, geos.nuki, mats.red, 0, 1.65, 0);
  put(gate, geos.shim, mats.black, 0, 2.32, 0);
  put(gate, geos.kasagi, mats.red, 0, 2.52, 0);
  put(gate, geos.kEnd, mats.red, -1.22, 2.66, 0, { rz: 0.5 });
  put(gate, geos.kEnd, mats.red, 1.22, 2.66, 0, { rz: -0.5 });
  return gate;
}

function addPagoda(parent, x, z, geos, mats) {
  const pagoda = grp(parent, x, GROUND_Y, z, 0.4);
  pagoda.name = 'pagoda';
  [[1.3, 0.2], [1.02, 0.7], [0.78, 1.15], [0.56, 1.55], [0.36, 1.9]].forEach((tier, index) => {
    put(pagoda, geos.eave, index % 2 ? mats.eave : mats.eaveDark, 0, tier[1], 0, { s: [tier[0], 0.85, tier[0]] });
    if (index < 4) put(pagoda, geos.body, mats.pagoda, 0, tier[1] + 0.2, 0, { s: [tier[0] * 0.42, 1, tier[0] * 0.42] });
  });
  put(pagoda, geos.finial, mats.red, 0, 2.2, 0);
  return pagoda;
}

function addToro(parent, x, z, geos, mats) {
  const lantern = grp(parent, x, GROUND_Y, z, Math.atan2(x, z));
  lantern.name = 'toro';
  lantern.userData.phase = x * 0.15 + z;
  put(lantern, geos.lBase, mats.stone, 0, 0.08, 0);
  put(lantern, geos.lPost, mats.stone, 0, 0.36, 0);
  put(lantern, geos.lChamber, mats.paper, 0, 0.68, 0);
  put(lantern, geos.lRoof, mats.stone, 0, 0.9, 0);
  put(lantern, geos.lFin, mats.stone, 0, 1.06, 0);
  put(lantern, geos.gravel, mats.gravel, 0, 0.03, 0, { rx: Math.PI / 2, role: 'ground' });
  const light = new THREE.PointLight(0xffc27a, 0.4, 4.6, 2);
  light.position.y = 0.68;
  lantern.add(light);
  lantern.userData.lamp = light;
  return lantern;
}

function addRedBridge(parent, geos, mats) {
  const bridge = grp(parent, 6.55, GROUND_Y, 2.35);
  bridge.name = 'bridge';
  for (let i = 0; i < 7; i += 1) {
    const u = i / 6;
    const plank = put(bridge, geos.plank, mats.wood, (u - 0.5) * 1.5, Math.sin(u * Math.PI) * 0.62, 0);
    plank.rotation.z = -Math.cos(u * Math.PI) * 0.4;
  }
  put(bridge, geos.rail, mats.red, 0, 0.78, 0.16);
  put(bridge, geos.rail, mats.red, 0, 0.78, -0.16);
  [-0.65, 0.65].forEach((x) => {
    put(bridge, geos.post, mats.red, x, 0.28, 0.16);
    put(bridge, geos.post, mats.red, x, 0.28, -0.16);
  });
  return bridge;
}

function addKoi(parent, geos, bodyMat, spotMat) {
  const fish = grp(parent, 6.65, -0.37, 1.15);
  fish.name = 'koi';
  put(fish, geos.fish, bodyMat, 0, 0, 0, { s: [0.5, 0.62, 1.35] });
  put(fish, geos.tail, spotMat, 0, 0, -0.1, { rx: -Math.PI / 2, s: 0.85 });
  put(fish, geos.spot, spotMat, 0.015, 0.03, 0.02, { s: 0.7 });
  return fish;
}

function addTempleArch(parent, x, z, geos, mats) {
  const arch = grp(parent, x, GROUND_Y, z);
  arch.name = 'temple';
  [-0.78, 0.78].forEach((px) => {
    put(arch, geos.base, mats.stone, px, 0.1, 0);
    put(arch, geos.shaft, mats.stone, px, 1.2, 0);
    put(arch, geos.capital, mats.stone, px, 2.32, 0);
    put(arch, geos.ridge, mats.ridge, px + 0.14, 1.2, 0);
    put(arch, geos.ridge, mats.ridge, px - 0.14, 1.2, 0);
  });
  put(arch, geos.lintel, mats.stone, 0, 2.5, 0);
  put(arch, geos.pediment, mats.gold, 0, 2.78, 0, { s: [0.95, 1, 0.45] });
  return arch;
}

function addSeaColumn(parent, x, z, scale, geos, mats, broken) {
  const column = grp(parent, x, GROUND_Y, z);
  column.name = broken ? 'broken-column' : 'column';
  column.scale.setScalar(scale);
  if (broken) column.rotation.z = (x > 0 ? -1 : 1) * 0.38;
  put(column, geos.base, mats.stone, 0, 0.1, 0);
  put(column, geos.shaft, mats.stone, 0, broken ? 0.72 : 1.2, 0, broken ? { s: [1, 0.5, 1] } : null);
  if (!broken) {
    put(column, geos.capital, mats.stone, 0, 2.32, 0);
    put(column, geos.ridge, mats.ridge, 0.15, 1.2, 0);
    put(column, geos.ridge, mats.ridge, -0.15, 1.2, 0);
  } else {
    put(column, geos.rubble, mats.stone, 0.22, 0.1, 0.08, { s: 0.8 });
    put(column, geos.rubble, mats.stone, -0.12, 0.08, -0.1, { s: 0.5 });
  }
  return column;
}

function addTridentPedestal(parent, x, z, geos, mats, index) {
  const pedestal = grp(parent, x, GROUND_Y, z, Math.atan2(-x, -z));
  pedestal.userData.phase = index * 1.2;
  put(pedestal, geos.ped, mats.stone, 0, 0.16, 0);
  put(pedestal, geos.crystal, mats.crystal, 0, 0.55, 0);
  put(pedestal, geos.prong, mats.gold, 0, 0.82, 0.06);
  put(pedestal, geos.prong, mats.gold, -0.07, 0.74, 0.06, { rz: 0.4 });
  put(pedestal, geos.prong, mats.gold, 0.07, 0.74, 0.06, { rz: -0.4 });
  const light = new THREE.PointLight(0x66ffe8, 0.38, 5, 2);
  light.position.y = 0.6;
  pedestal.add(light);
  pedestal.userData.lamp = light;
  return pedestal;
}

function addCoral(parent, x, z, scale, geos, mat) {
  const coral = grp(parent, x, GROUND_Y, z, hash(Math.round(x * 4), 4));
  coral.scale.setScalar(scale);
  put(coral, geos.coral, mat, 0, 0.14, 0);
  put(coral, geos.branch, mat, 0.06, 0.36, 0.02, { rz: 0.55 });
  put(coral, geos.branch, mat, -0.08, 0.34, 0.04, { rz: -0.6, rx: 0.25 });
  put(coral, geos.branch, mat, 0.02, 0.48, -0.06, { rx: -0.45 });
  return coral;
}

function addClam(parent, x, z, geos, mats) {
  const clam = grp(parent, x, GROUND_Y, z, Math.atan2(-x, -z));
  put(clam, geos.shell, mats.shell, 0, 0.08, 0, { s: [1, 0.32, 1] });
  put(clam, geos.shell, mats.shell, 0, 0.16, 0.02, { s: [0.9, 0.28, 0.9], rx: -0.95 });
  put(clam, geos.pearl, mats.pearl, 0, 0.14, 0.02, { s: 0.6 });
  return clam;
}

function addKelpPlant(parent, x, z, scale, geos, mat) {
  const plant = grp(parent, x, GROUND_Y, z);
  plant.scale.setScalar(scale);
  plant.userData.phase = x * 0.35 + z;
  for (let i = 0; i < 4; i += 1) {
    const seg = put(plant, geos.kelp, mat, (i - 1.5) * 0.035, 0.26 + i * 0.4, 0);
    seg.rotation.z = (i - 1.5) * 0.07;
  }
  return plant;
}

function addSchoolFish(parent, geos, bodyMat, tailMat, scale) {
  const fish = grp(parent, 7, 0.6, 0);
  fish.scale.setScalar(scale);
  put(fish, geos.fish, bodyMat, 0, 0, 0, { s: [0.5, 0.65, 1.3] });
  fish.userData.tail = put(fish, geos.tail, tailMat, 0, 0, -0.1, { rx: -Math.PI / 2 });
  return fish;
}

function grp(parent, x, y, z, ry) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  if (ry) group.rotation.y = ry;
  parent.add(group);
  return group;
}

function put(parent, geo, mat, x, y, z, opts) {
  const mesh = mark(new THREE.Mesh(geo, mat), (opts && opts.role) || 'scenery');
  mesh.position.set(x, y, z);
  if (opts) {
    if (opts.name) mesh.name = opts.name;
    if (Array.isArray(opts.s)) mesh.scale.set(opts.s[0], opts.s[1], opts.s[2]);
    else if (opts.s != null) mesh.scale.setScalar(opts.s);
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.rz) mesh.rotation.z = opts.rz;
  }
  parent.add(mesh);
  return mesh;
}

// Positive rotation.x tips the crown toward +z. Positive rotation.z tips it toward -x.
function leanIn(obj, x, z, amount) {
  const len = Math.hypot(x, z) || 1;
  obj.userData.leanZ = (x / len) * amount;
  obj.userData.leanX = (-z / len) * amount;
  obj.rotation.z = obj.userData.leanZ;
  obj.rotation.x = obj.userData.leanX;
}

function leanOut(obj, x, z, amount) {
  const len = Math.hypot(x, z) || 1;
  obj.userData.leanZ = (-x / len) * amount;
  obj.userData.leanX = (z / len) * amount;
  obj.rotation.z = obj.userData.leanZ;
  obj.rotation.x = obj.userData.leanX;
}

function glowMat(color) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false });
}

function hazeMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
}

function finishTexture(texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function spriteAlpha(style, dx, dy) {
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (style === 'petal') {
    const ellipse = Math.sqrt((dx / 0.55) ** 2 + (dy / 0.92) ** 2);
    return ellipse >= 1 ? 0 : (1 - ellipse) ** 1.35;
  }
  if (style === 'ember') return dist >= 1 ? 0 : (1 - dist) ** 3.1;
  if (style === 'bubble') {
    const ring = Math.exp(-((dist - 0.62) ** 2) / 0.012);
    const core = dist < 0.34 ? (1 - dist / 0.34) * 0.16 : 0;
    return Math.min(1, ring * 0.95 + core);
  }
  if (style === 'star') {
    const core = dist >= 1 ? 0 : (1 - dist) ** 1.15;
    const cross = Math.exp(-(dx * dx) / 0.018) * Math.exp(-(dy * dy) / 0.4)
      + Math.exp(-(dy * dy) / 0.018) * Math.exp(-(dx * dx) / 0.4);
    return Math.min(1, core * 0.8 + cross * 0.5);
  }
  if (style === 'streak') {
    const along = dx * 0.62 + dy * 0.78;
    const across = dx * -0.78 + dy * 0.62;
    if (Math.abs(along) > 0.95) return 0;
    const fade = 1 - Math.abs(along) / 0.95;
    return Math.exp(-(across * across) / 0.01) * fade * fade;
  }
  if (style === 'wisp') {
    const ellipse = Math.sqrt((dx / 0.42) ** 2 + (dy / 0.95) ** 2);
    return ellipse >= 1 ? 0 : (1 - ellipse) ** 1.7;
  }
  if (style === 'bat') {
    const body = Math.sqrt((dx / 0.22) ** 2 + (dy / 0.28) ** 2);
    const bodyA = body >= 1 ? 0 : (1 - body) ** 1.6;
    const wingL = Math.sqrt(((dx + 0.38) / 0.42) ** 2 + ((dy + 0.02) / 0.18) ** 2);
    const wingR = Math.sqrt(((dx - 0.38) / 0.42) ** 2 + ((dy + 0.02) / 0.18) ** 2);
    const wings = (wingL >= 1 ? 0 : (1 - wingL) ** 1.8) + (wingR >= 1 ? 0 : (1 - wingR) ** 1.8);
    const earL = Math.sqrt(((dx + 0.1) / 0.08) ** 2 + ((dy - 0.28) / 0.14) ** 2);
    const earR = Math.sqrt(((dx - 0.1) / 0.08) ** 2 + ((dy - 0.28) / 0.14) ** 2);
    const ears = (earL >= 1 ? 0 : (1 - earL) ** 1.5) + (earR >= 1 ? 0 : (1 - earR) ** 1.5);
    return Math.min(1, bodyA * 0.95 + wings * 0.75 + ears * 0.65);
  }
  if (style === 'flake') {
    if (dist >= 1) return 0;
    const lobes = 0.55 + 0.45 * Math.cos(Math.atan2(dy, dx) * 6);
    return ((1 - dist) ** 1.8) * lobes;
  }
  return dist >= 1 ? 0 : (1 - dist) ** (style === 'mote' ? 2.1 : 1.55);
}

function radialStops(style) {
  if (style === 'bubble') {
    return [
      [0, 'rgba(255,255,255,0.16)'],
      [0.42, 'rgba(255,255,255,0.04)'],
      [0.62, 'rgba(255,255,255,0.92)'],
      [0.8, 'rgba(255,255,255,0.12)'],
      [1, 'rgba(255,255,255,0)'],
    ];
  }
  if (style === 'ember') {
    return [
      [0, 'rgba(255,255,255,1)'],
      [0.22, 'rgba(255,214,160,0.9)'],
      [0.5, 'rgba(255,120,40,0.28)'],
      [1, 'rgba(255,60,10,0)'],
    ];
  }
  if (style === 'star') {
    return [
      [0, 'rgba(255,255,255,1)'],
      [0.16, 'rgba(255,255,255,0.8)'],
      [0.42, 'rgba(255,255,255,0.18)'],
      [1, 'rgba(255,255,255,0)'],
    ];
  }
  return [
    [0, 'rgba(255,255,255,0.96)'],
    [0.42, 'rgba(255,255,255,0.42)'],
    [1, 'rgba(255,255,255,0)'],
  ];
}

function softSprite(style) {
  const name = style || 'soft';
  return sharedTexture('sprite:' + name, () => makeSoftSprite(name));
}

function makeSoftSprite(name) {
  const size = 64;
  if (typeof document !== 'undefined' && document.createElement) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    if (name === 'streak' || name === 'star' || name === 'petal' || name === 'bat' || name === 'wisp' || name === 'flake') {
      const image = ctx.createImageData(size, size);
      const center = (size - 1) / 2;
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const alpha = spriteAlpha(name, (x - center) / center, (y - center) / center);
          const index = (y * size + x) * 4;
          image.data[index] = 255;
          image.data[index + 1] = 255;
          image.data[index + 2] = 255;
          image.data[index + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
        }
      }
      ctx.putImageData(image, 0, 0);
    } else {
      const cx = size / 2;
      const cy = size / 2;
      const radius = name === 'ember' ? size * 0.46 : size * 0.5;
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      radialStops(name).forEach((stop) => gradient.addColorStop(stop[0], stop[1]));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
    }
    return finishTexture(new THREE.CanvasTexture(canvas));
  }
  const data = new Uint8Array(size * size * 4);
  const center = (size - 1) / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const alpha = spriteAlpha(name, (x - center) / center, (y - center) / center);
      const index = (y * size + x) * 4;
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.format = THREE.RGBAFormat;
  return finishTexture(texture);
}

function paintGrid(colors, rows, cols) {
  const w = 48;
  const h = 72;
  const rgb = colors.map((hex) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]);
  const pixels = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    pixels[i * 4] = 12;
    pixels[i * 4 + 1] = 8;
    pixels[i * 4 + 2] = 20;
    pixels[i * 4 + 3] = 255;
  }
  const cw = w / cols;
  const ch = h / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (hash(col + row * cols, rows + 5) < 0.38) continue;
      const color = rgb[(col + row) % rgb.length];
      const x0 = Math.floor(col * cw) + 1;
      const y0 = Math.floor(row * ch) + 1;
      const x1 = Math.floor((col + 1) * cw) - 1;
      const y1 = Math.floor((row + 1) * ch) - 1;
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const index = (y * w + x) * 4;
          pixels[index] = color[0];
          pixels[index + 1] = color[1];
          pixels[index + 2] = color[2];
          pixels[index + 3] = 255;
        }
      }
    }
  }
  if (typeof document !== 'undefined' && document.createElement) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    image.data.set(pixels);
    ctx.putImageData(image, 0, 0);
    return finishTexture(new THREE.CanvasTexture(canvas));
  }
  const texture = new THREE.DataTexture(pixels, w, h);
  texture.format = THREE.RGBAFormat;
  return finishTexture(texture);
}

function neonGridTexture() {
  return paintGrid(['#39f3ff', '#ff40c8', '#b070ff', '#ffe27a'], 9, 4);
}

function billboardTexture() {
  return paintGrid(['#39f3ff', '#ff40c8', '#ffffff', '#7a5cff'], 3, 7);
}

function addGround(parent, color, opts = {}) {
  const geo = new THREE.CircleGeometry(opts.radius == null ? 16.5 : opts.radius, 48);
  geo.rotateX(-Math.PI / 2);
  const mesh = mark(new THREE.Mesh(geo, stdMat(color, {
    roughness: opts.roughness == null ? 0.94 : opts.roughness,
    metalness: opts.metalness == null ? 0.02 : opts.metalness,
    emissive: opts.emissive,
    emissiveIntensity: opts.emissiveIntensity,
  })), opts.role || 'ground');
  mesh.position.y = opts.y == null ? GROUND_Y : opts.y;
  parent.add(mesh);
  return mesh;
}

function addLava(parent, jobs) {
  const outerGeo = new THREE.RingGeometry(5.95, 8.15, 72);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xff4a12,
    roughness: 0.34,
    metalness: 0.14,
    emissive: 0xff2a00,
    emissiveIntensity: 0.8,
  });
  const outer = mark(new THREE.Mesh(outerGeo, outerMat), 'water');
  outer.position.y = -0.48;
  parent.add(outer);
  const innerGeo = new THREE.RingGeometry(5.95, 6.65, 56);
  innerGeo.rotateX(-Math.PI / 2);
  const inner = new THREE.MeshStandardMaterial({
    color: 0xffc040,
    roughness: 0.2,
    metalness: 0.1,
    emissive: 0xff6a10,
    emissiveIntensity: 1.05,
  });
  const hot = mark(new THREE.Mesh(innerGeo, inner), 'water');
  hot.position.y = -0.46;
  parent.add(hot);
  jobs.push((t) => {
    outerMat.emissiveIntensity = 0.6 + Math.sin(t * 2.2) * 0.2;
    outer.rotation.y = t * 0.04;
  });
  return { inner };
}

function addWater(parent, jobs) {
  const geo = new THREE.CircleGeometry(16.5, 72);
  geo.rotateX(-Math.PI / 2);
  const base = geo.attributes.position.array.slice();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x1aa3b0,
    roughness: 0.18,
    metalness: 0.32,
    emissive: 0x0c4e58,
    emissiveIntensity: 0.32,
  });
  const mesh = mark(new THREE.Mesh(geo, mat), 'water');
  mesh.position.y = GROUND_Y;
  parent.add(mesh);
  jobs.push((t) => {
    const attr = geo.attributes.position;
    for (let i = 0; i < attr.count; i += 1) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      const wave = Math.sin(x * 0.75 + t * 1.5) * 0.035 + Math.cos(z * 0.95 - t * 1.15) * 0.028;
      attr.setY(i, base[i * 3 + 1] + wave);
    }
    attr.needsUpdate = true;
    mat.roughness = 0.15 + Math.sin(t * 2.1) * 0.05;
    mat.emissiveIntensity = 0.24 + Math.sin(t * 1.7) * 0.1;
  });
}

function addSky(parent, kind) {
  const geo = new THREE.SphereGeometry(68, 24, 16);
  const mat = new THREE.MeshBasicMaterial({
    map: skyTexture(kind),
    side: THREE.BackSide,
    fog: false,
  });
  parent.add(mark(new THREE.Mesh(geo, mat), 'sky'));
}

function addFlatRing(parent, radius, tube, color, y) {
  const geo = new THREE.TorusGeometry(radius, tube, 6, 64);
  const mesh = mark(new THREE.Mesh(geo, glowMat(color)), 'ground');
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

function addDrift(parent, jobs, options) {
  const count = options.count;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (hash(i, 1) - 0.5) * options.spread;
    positions[i * 3 + 1] = options.y0 + hash(i, 2) * options.span;
    positions[i * 3 + 2] = (hash(i, 3) - 0.5) * options.spread;
    seeds[i] = hash(i, 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    color: options.color,
    map: options.map || softSprite(options.sprite || 'soft'),
    size: options.size,
    transparent: true,
    opacity: options.opacity,
    depthWrite: false,
    sizeAttenuation: true,
    blending: options.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: !options.glow,
  }));
  points.userData.role = 'particle';
  parent.add(points);
  const baseX = positions.slice(0);
  jobs.push((t) => {
    const attr = geo.attributes.position;
    const speedMul = options.speed == null ? 1 : options.speed;
    for (let i = 0; i < count; i += 1) {
      const seed = seeds[i];
      if (options.mode === 'fall' || options.mode === 'rain') {
        const speed = (0.45 + seed * 0.75) * speedMul;
        let y = options.y0 + ((baseX[i * 3 + 1] - options.y0) - t * speed) % options.span;
        if (y < options.y0) y += options.span;
        const shear = options.mode === 'rain' ? (options.y0 + options.span - y) * 0.18 : 0;
        attr.setY(i, y);
        attr.setX(i, baseX[i * 3] + Math.sin(t * 0.6 + seed * 6) * 0.2 + shear);
      } else if (options.mode === 'fly') {
        const spin = seed * Math.PI * 2;
        attr.setX(i, baseX[i * 3] + Math.sin(t * 0.7 + spin) * 0.45);
        attr.setY(i, baseX[i * 3 + 1] + Math.sin(t * 1.35 + spin * 1.7) * 0.2);
        attr.setZ(i, baseX[i * 3 + 2] + Math.cos(t * 0.62 + spin) * 0.45);
      } else if (options.mode === 'twinkle') {
        const spin = seed * Math.PI * 2;
        attr.setX(i, baseX[i * 3] + Math.sin(t * 0.22 + spin) * 0.08);
        attr.setY(i, baseX[i * 3 + 1] + Math.sin(t * 1.6 + spin) * 0.1);
        attr.setZ(i, baseX[i * 3 + 2] + Math.cos(t * 0.18 + spin) * 0.08);
      } else if (options.mode === 'swirl') {
        const spin = seed * Math.PI * 2 + t * (0.35 + seed * 0.45) * speedMul;
        const radius = 1.8 + seed * 6.4;
        const lift = (seed * options.span + t * (0.22 + seed * 0.25) * speedMul) % options.span;
        attr.setX(i, Math.cos(spin) * radius);
        attr.setY(i, options.y0 + lift);
        attr.setZ(i, Math.sin(spin * 0.85) * radius * 0.72);
      } else {
        const speed = (0.12 + seed * 0.16) * speedMul;
        let y = options.y0 + ((baseX[i * 3 + 1] - options.y0) + t * speed) % options.span;
        if (y < options.y0) y += options.span;
        attr.setY(i, y);
        attr.setX(i, baseX[i * 3] + Math.sin(t * 0.45 + seed * 8) * 0.22);
      }
    }
    attr.needsUpdate = true;
    if (options.mode === 'twinkle') {
      points.material.opacity = options.opacity * (0.7 + Math.sin(t * 2.5) * 0.25);
    }
  });
}

function addSmoke(parent, jobs, origins, color, size) {
  const count = origins.length * 8;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const origin = origins[i % origins.length];
    seeds[i] = hash(i, 11);
    positions[i * 3] = origin.x;
    positions[i * 3 + 1] = origin.y + hash(i, 12) * 0.7;
    positions[i * 3 + 2] = origin.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    color,
    map: softSprite('soft'),
    size: size || 0.16,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    sizeAttenuation: true,
  }));
  points.userData.role = 'particle';
  parent.add(points);
  jobs.push((t) => {
    const attr = geo.attributes.position;
    for (let i = 0; i < count; i += 1) {
      const origin = origins[i % origins.length];
      const seed = seeds[i];
      const cycle = 1.15 + seed * 0.55;
      const u = ((t * (0.28 + seed * 0.18)) + seed * cycle) % cycle;
      attr.setX(i, origin.x + Math.sin(t * 0.8 + seed * 6) * (0.04 + u * 0.14));
      attr.setY(i, origin.y + (u / cycle) * 1.2);
      attr.setZ(i, origin.z + Math.cos(t * 0.65 + seed * 5) * (0.04 + u * 0.12));
    }
    attr.needsUpdate = true;
  });
}

function skyTexture(kind) {
  const w = 96;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x += 1) {
      const u = x / (w - 1);
      let rgb = skyGradient(kind, v);
      const n = hash(x + y * w, kind.length + 2);
      const cosmicStar = kind === 'cosmic' && n > 0.96 && v > 0.18;
      const quietSky = kind === 'island' || kind === 'oasis' || kind === 'sakura' || kind === 'candy' || kind === 'cloud' || kind === 'egypt' || kind === 'steampunk';
      const starCut = kind === 'christmas' ? 0.972 : 0.993;
      if (cosmicStar || (!quietSky && n > starCut && v > 0.38)) {
        const spark = 190 + Math.floor((n - 0.96) * 900);
        const clamped = Math.max(0, Math.min(255, spark));
        rgb = [clamped, clamped, Math.min(255, clamped + 18)];
      }
      if (kind === 'island' || kind === 'oasis') {
        const dx = u - (kind === 'oasis' ? 0.78 : 0.73);
        const dy = v - (kind === 'oasis' ? 0.36 : 0.4);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.07) rgb = [255, 236, 186];
        else if (dist < 0.13) {
          const mix = (0.13 - dist) / 0.06;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [255, 176, 86][index] * mix));
        }
      }
      if (kind === 'sakura') {
        const dx = u - 0.18;
        const dy = v - 0.5;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.08) rgb = [255, 236, 226];
        else if (dist < 0.18) {
          const mix = (0.18 - dist) / 0.1;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [255, 186, 176][index] * mix));
        }
      }
      if (kind === 'gothic') {
        const dx = u - 0.22;
        const dy = v - 0.62;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.055) rgb = [244, 240, 255];
        else if (dist < 0.11) {
          const mix = (0.11 - dist) / 0.055;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [176, 176, 230][index] * mix));
        }
      }
      if (kind === 'egypt') {
        const dx = u - 0.76;
        const dy = v - 0.4;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.07) rgb = [255, 236, 170];
        else if (dist < 0.14) {
          const mix = (0.14 - dist) / 0.07;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [255, 160, 60][index] * mix));
        }
      }
      if (kind === 'cloud') {
        const dx = u - 0.24;
        const dy = v - 0.46;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.06) rgb = [255, 250, 230];
        else if (dist < 0.16) {
          const mix = (0.16 - dist) / 0.1;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [255, 210, 140][index] * mix));
        }
      }
      if (kind === 'candy') {
        const dx = u - 0.3;
        const dy = v - 0.55;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.12) {
          const mix = (1 - dist / 0.12) * 0.7;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [255, 190, 220][index] * mix));
        }
      }
      if (kind === 'arctic' && v > 0.22 && v < 0.78) {
        const band = Math.sin(u * 16 + v * 5);
        const band2 = Math.sin(u * 9 - v * 3.2 + 1.7);
        if (band > 0.45) {
          const mix = ((band - 0.45) / 0.55) * 0.72;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [90, 255, 180][index] * mix));
        } else if (band2 > 0.55) {
          const mix = ((band2 - 0.55) / 0.45) * 0.66;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [180, 110, 255][index] * mix));
        }
      }
      if (kind === 'neon') {
        const dx = u - 0.74;
        const dy = v - 0.24;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.055) rgb = [255, 90, 190];
        else if (dist < 0.14) {
          const mix = (0.14 - dist) / 0.085;
          rgb = rgb.map((channel, index) => Math.round(channel * (1 - mix) + [160, 30, 140][index] * mix));
        }
      }
      const index = (y * w + x) * 4;
      data[index] = rgb[0];
      data[index + 1] = rgb[1];
      data[index + 2] = rgb[2];
      data[index + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, w, h);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function skyGradient(kind, v) {
  if (kind === 'christmas') return mixRgb([22, 42, 78], [6, 10, 26], v);
  if (kind === 'forest') {
    if (v < 0.32) return mixRgb([186, 122, 64], [36, 58, 32], v / 0.32);
    return mixRgb([36, 58, 32], [14, 12, 24], (v - 0.32) / 0.68);
  }
  if (kind === 'volcano') {
    if (v < 0.38) return mixRgb([255, 90, 30], [80, 18, 12], v / 0.38);
    return mixRgb([80, 18, 12], [12, 6, 10], (v - 0.38) / 0.62);
  }
  if (kind === 'neon') {
    if (v < 0.28) return mixRgb([80, 20, 90], [18, 8, 40], v / 0.28);
    return mixRgb([18, 8, 40], [6, 4, 16], (v - 0.28) / 0.72);
  }
  if (kind === 'oasis') {
    if (v < 0.4) return mixRgb([255, 186, 110], [255, 120, 64], v / 0.4);
    return mixRgb([255, 120, 64], [62, 36, 88], (v - 0.4) / 0.6);
  }
  if (kind === 'cosmic') {
    if (v < 0.35) return mixRgb([90, 40, 140], [20, 16, 64], v / 0.35);
    return mixRgb([20, 16, 64], [4, 4, 16], (v - 0.35) / 0.65);
  }
  if (kind === 'sakura') {
    if (v < 0.4) return mixRgb([255, 210, 214], [180, 170, 210], v / 0.4);
    return mixRgb([180, 170, 210], [90, 120, 186], (v - 0.4) / 0.6);
  }
  if (kind === 'atlantis') {
    if (v < 0.4) return mixRgb([40, 160, 180], [10, 50, 90], v / 0.4);
    return mixRgb([10, 50, 90], [4, 16, 40], (v - 0.4) / 0.6);
  }
  if (kind === 'gothic') {
    if (v < 0.34) return mixRgb([92, 78, 140], [28, 16, 58], v / 0.34);
    return mixRgb([28, 16, 58], [6, 4, 16], (v - 0.34) / 0.66);
  }
  if (kind === 'candy') {
    if (v < 0.45) return mixRgb([255, 214, 236], [255, 170, 196], v / 0.45);
    return mixRgb([255, 170, 196], [120, 170, 255], (v - 0.45) / 0.55);
  }
  if (kind === 'steampunk') {
    if (v < 0.36) return mixRgb([255, 150, 70], [120, 54, 28], v / 0.36);
    return mixRgb([120, 54, 28], [18, 10, 12], (v - 0.36) / 0.64);
  }
  if (kind === 'egypt') {
    if (v < 0.42) return mixRgb([255, 214, 140], [255, 140, 60], v / 0.42);
    return mixRgb([255, 140, 60], [48, 28, 92], (v - 0.42) / 0.58);
  }
  if (kind === 'arctic') {
    if (v < 0.3) return mixRgb([150, 255, 210], [18, 48, 88], v / 0.3);
    return mixRgb([18, 48, 88], [4, 8, 22], (v - 0.3) / 0.7);
  }
  if (kind === 'cloud') {
    if (v < 0.48) return mixRgb([255, 236, 196], [168, 206, 245], v / 0.48);
    return mixRgb([168, 206, 245], [86, 140, 214], (v - 0.48) / 0.52);
  }
  if (v < 0.42) return mixRgb([255, 196, 120], [255, 112, 62], v / 0.42);
  return mixRgb([255, 112, 62], [42, 28, 86], (v - 0.42) / 0.58);
}

function mixRgb(a, b, t) {
  return a.map((channel, index) => Math.round(channel + (b[index] - channel) * t));
}

function hash(i, salt) {
  let n = Math.imul(i + 1, 374761393) + Math.imul(salt + 3, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function stdMat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: extra.roughness == null ? 0.7 : extra.roughness,
    metalness: extra.metalness == null ? 0.04 : extra.metalness,
    emissive: extra.emissive == null ? 0x000000 : extra.emissive,
    emissiveIntensity: extra.emissiveIntensity == null ? 0 : extra.emissiveIntensity,
  });
}

function mark(mesh, role) {
  mesh.userData.role = role;
  mesh.castShadow = false;
  mesh.receiveShadow = role === 'ground' || role === 'water';
  return mesh;
}

function ensureBoardDefaults(scene) {
  const board = scene.getObjectByName('board');
  const materials = board && board.userData.materials;
  if (!materials) return;
  for (const mat of Object.values(materials)) {
    if (mat.userData.themeDefault) continue;
    mat.userData.themeDefault = {
      color: mat.color.clone(),
      roughness: mat.roughness,
      metalness: mat.metalness,
      map: mat.map || null,
      emissive: mat.emissive.clone(),
      emissiveIntensity: mat.emissiveIntensity || 0,
    };
  }
}

function paintBoard(scene, look) {
  const board = scene.getObjectByName('board');
  const materials = board && board.userData.materials;
  if (!materials) return;
  for (const [key, mat] of Object.entries(materials)) {
    const saved = mat.userData.themeDefault;
    const next = look && look[key];
    if (!saved) continue;
    if (!next) {
      mat.color.copy(saved.color);
      mat.roughness = saved.roughness;
      mat.metalness = saved.metalness;
      mat.map = saved.map;
      if (mat.emissive && saved.emissive) mat.emissive.copy(saved.emissive);
      mat.emissiveIntensity = saved.emissiveIntensity || 0;
    } else {
      mat.color.set(next.color);
      if (next.roughness != null) mat.roughness = next.roughness;
      if (next.metalness != null) mat.metalness = next.metalness;
      if (next.map === null) mat.map = null;
      if (next.emissive != null && mat.emissive) mat.emissive.set(next.emissive);
      if (next.emissiveIntensity != null) mat.emissiveIntensity = next.emissiveIntensity;
    }
    mat.needsUpdate = true;
  }
}

function snapshotLights(scene) {
  const saved = [];
  scene.traverse((obj) => {
    if (!obj.isLight || !obj.name || !obj.name.startsWith('light-')) return;
    saved.push({
      light: obj,
      color: obj.color.clone(),
      intensity: obj.intensity,
      ground: obj.groundColor ? obj.groundColor.clone() : null,
    });
  });
  return saved;
}

function paintLights(saved, look) {
  for (const item of saved) {
    const next = look && look[item.light.name];
    if (!next) {
      item.light.color.copy(item.color);
      item.light.intensity = item.intensity;
      if (item.ground && item.light.groundColor) item.light.groundColor.copy(item.ground);
      continue;
    }
    if (next.color != null) item.light.color.set(next.color);
    if (next.intensity != null) item.light.intensity = next.intensity;
    if (next.ground != null && item.light.groundColor) item.light.groundColor.set(next.ground);
  }
}

function countGeometries(root) {
  const geos = new Set();
  if (!root) return 0;
  root.traverse((obj) => {
    if (obj.geometry) geos.add(obj.geometry);
  });
  return geos.size;
}

function countPoints(root) {
  let count = 0;
  if (!root) return 0;
  root.traverse((obj) => {
    if (obj.isPoints) count += 1;
  });
  return count;
}

// ---- Mistral 5 Nano v2 themes: Halloween Pumpkin Patch, Easter Spring Garden, Autumn Golden Forest ----

// ---- halloween_pumpkin_patch.js ----

function buildHalloween(root, jobs) {
  const groundTex = sharedTexture('halloween-ground', () => {
    const groundCanvas = document.createElement('canvas');
    groundCanvas.width = 256;
    groundCanvas.height = 256;
    const groundCtx = groundCanvas.getContext('2d');
    groundCtx.fillStyle = '#1b1018';
    groundCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 1500; i++) {
      const x = hash(i, 201) * 256;
      const y = hash(i, 202) * 256;
      const shade = Math.floor(20 + hash(i, 203) * 35);
      groundCtx.fillStyle = 'rgba(' + (shade + 12) + ',' + shade + ',' + (shade + 8) + ',0.55)';
      groundCtx.fillRect(x, y, 1 + hash(i, 204) * 3, 1 + hash(i, 205) * 3);
    }

    for (let i = 0; i < 95; i++) {
      groundCtx.save();
      groundCtx.translate(hash(i, 206) * 256, hash(i, 207) * 256);
      groundCtx.rotate(hash(i, 208) * Math.PI * 2);
      groundCtx.fillStyle = ['#7a3524', '#9e4a24', '#b56a28', '#5d2930'][i % 4];
      groundCtx.beginPath();
      groundCtx.ellipse(0, 0, 2.5 + hash(i, 209) * 3, 1.2 + hash(i, 210) * 1.5, 0, 0, Math.PI * 2);
      groundCtx.fill();
      groundCtx.restore();
    }

    const texture = new THREE.CanvasTexture(groundCanvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });
  const groundMesh = addGround(root, 0xffffff);
  groundMesh.material.map = groundTex;
  groundMesh.material.needsUpdate = true;

  addFlatRing(root, 6.55, 0.035, 0xff7a2a, -0.455);
  addFlatRing(root, 7.15, 0.018, 0x8f4cff, -0.45);

  const skyTexture = sharedTexture('halloween-sky', () => {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 16;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d');
    const skyGrad = sctx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0, '#080713');
    skyGrad.addColorStop(0.45, '#1b1026');
    skyGrad.addColorStop(0.75, '#3a1728');
    skyGrad.addColorStop(1, '#6b2a1c');
    sctx.fillStyle = skyGrad;
    sctx.fillRect(0, 0, 16, 256);
    const texture = new THREE.CanvasTexture(skyCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });

  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(28, 32, 16),
    new THREE.MeshBasicMaterial({
      map: skyTexture,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    })
  );
  skyMesh.position.y = 2;
  skyMesh.renderOrder = -10;
  skyMesh.userData.role = 'sky';
  root.add(skyMesh);

  const starPositions = [];
  for (let i = 0; i < 120; i++) {
    const a = hash(i, 81) * Math.PI * 2;
    const y = 4 + hash(i, 82) * 12;
    starPositions.push(Math.cos(a) * 22, y, Math.sin(a) * 22);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  root.add(new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xffd9a0,
      map: softSprite('star'),
      size: 0.07,
      transparent: true,
      opacity: 0.65,
      fog: false,
      depthWrite: false
    })
  ));

  const moonTexture = sharedTexture('halloween-moon', () => {
    const moonCanvas = document.createElement('canvas');
    moonCanvas.width = 256;
    moonCanvas.height = 256;
    const mctx = moonCanvas.getContext('2d');
    const moonGrad = mctx.createRadialGradient(110, 100, 10, 128, 128, 128);
    moonGrad.addColorStop(0, '#ffb06a');
    moonGrad.addColorStop(0.35, '#e84a2a');
    moonGrad.addColorStop(0.75, '#8f1f2a');
    moonGrad.addColorStop(1, '#3a1020');
    mctx.fillStyle = moonGrad;
    mctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 24; i++) {
      const cx = hash(i, 71) * 256;
      const cy = hash(i, 72) * 256;
      const r = 4 + hash(i, 73) * 18;
      mctx.fillStyle = 'rgba(60,10,25,' + (0.12 + hash(i, 74) * 0.18) + ')';
      mctx.beginPath();
      mctx.arc(cx, cy, r, 0, Math.PI * 2);
      mctx.fill();
      mctx.strokeStyle = 'rgba(255,150,90,0.12)';
      mctx.lineWidth = 2;
      mctx.stroke();
    }

    const texture = new THREE.CanvasTexture(moonCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 32, 24),
    new THREE.MeshBasicMaterial({
      map: moonTexture,
      fog: false
    })
  );
  moon.position.set(5.0, 0.75, -12.5);
  root.add(moon);

  const haloTexture = sharedTexture('halloween-halo', () => {
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const hctx = haloCanvas.getContext('2d');
    const haloGrad = hctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    haloGrad.addColorStop(0, 'rgba(255,120,50,0.65)');
    haloGrad.addColorStop(0.35, 'rgba(255,70,30,0.22)');
    haloGrad.addColorStop(1, 'rgba(255,40,20,0)');
    hctx.fillStyle = haloGrad;
    hctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(haloCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTexture,
    color: 0xff7a3a,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  }));
  halo.position.copy(moon.position);
  halo.scale.set(8.5, 8.5, 1);
  root.add(halo);

  const eyeShape = new THREE.Shape();
  eyeShape.moveTo(-0.11, -0.08);
  eyeShape.lineTo(0.11, -0.08);
  eyeShape.lineTo(0, 0.12);
  eyeShape.closePath();
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-0.06, -0.05);
  noseShape.lineTo(0.06, -0.05);
  noseShape.lineTo(0, 0.07);
  noseShape.closePath();
  const mouthShape = new THREE.Shape();
  mouthShape.moveTo(-0.28, -0.12);
  mouthShape.lineTo(-0.18, -0.28);
  mouthShape.lineTo(-0.06, -0.18);
  mouthShape.lineTo(0.06, -0.28);
  mouthShape.lineTo(0.18, -0.18);
  mouthShape.lineTo(0.28, -0.12);
  mouthShape.lineTo(0.18, 0.02);
  mouthShape.lineTo(-0.18, 0.02);
  mouthShape.closePath();

  const geos = {
    pumpkin: new THREE.SphereGeometry(0.5, 16, 12),
    stem: new THREE.CylinderGeometry(0.07, 0.11, 0.35, 7),
    leaf: new THREE.IcosahedronGeometry(0.12, 0),
    flame: new THREE.SphereGeometry(0.055, 8, 6),
    eye: new THREE.ShapeGeometry(eyeShape),
    nose: new THREE.ShapeGeometry(noseShape),
    mouth: new THREE.ShapeGeometry(mouthShape),
    finial: new THREE.ConeGeometry(0.09, 0.22, 6),
    pot: new THREE.SphereGeometry(0.55, 20, 14),
    bubble: new THREE.SphereGeometry(0.07, 8, 6)
  };

  const mats = {
    bark: stdMat(0x3a2118, { roughness: 0.95 }),
    barkDark: stdMat(0x241318, { roughness: 1 }),
    leafA: stdMat(0xd85a24, { roughness: 0.85 }),
    leafB: stdMat(0xf28c28, { roughness: 0.8 }),
    leafC: stdMat(0x9e2f2a, { roughness: 0.9 }),
    pumpkin: stdMat(0xd96a1e, { roughness: 0.72 }),
    pumpkinDark: stdMat(0xa84316, { roughness: 0.78 }),
    stem: stdMat(0x4a4a20, { roughness: 0.9 }),
    carve: stdMat(0x160b08, { roughness: 1 }),
    iron: stdMat(0x211a24, { roughness: 0.65, metalness: 0.65 }),
    stone: stdMat(0x4a4048, { roughness: 0.9 }),
    stoneDark: stdMat(0x2b2530, { roughness: 0.95 }),
    vine: stdMat(0x4a4a24, { roughness: 0.95 }),
    wax: stdMat(0xe8c89a, { roughness: 0.8 }),
    flame: glowMat(0xffc45a),
    brew: glowMat(0x66ff88),
    brewBubble: glowMat(0xb6ff9a),
    hay: stdMat(0x9a6a28, { roughness: 1 }),
    hayLight: stdMat(0xd0a04a, { roughness: 1 }),
    twine: stdMat(0x3a2a1a, { roughness: 1 })
  };

  const pumpkins = [];
  const pumpkinSpots = [
    [-6.3, -2.8, 1.0],
    [6.25, -3.4, 0.95],
    [-6.6, 3.9, 0.8],
    [6.5, 4.1, 0.75],
    [0, -7.4, 1.35]
  ];
  pumpkinSpots.forEach((spot, i) => {
    const ry = Math.atan2(-spot[0], 9.6 - spot[1]);
    pumpkins.push(addHalloweenJackOLantern(root, spot[0], spot[1], spot[2], ry, geos, mats, i < 3));
  });

  [
    [-5.8, -1.2, 0.45],
    [5.8, -1.4, 0.42],
    [-5.7, 1.4, 0.38],
    [5.7, 1.6, 0.4],
    [-4.9, -5.6, 0.35],
    [4.9, -5.6, 0.38],
    [-6.8, -0.2, 0.5],
    [6.8, 0.2, 0.45]
  ].forEach((spot) => {
    addHalloweenJackOLantern(
      root,
      spot[0],
      spot[1],
      spot[2],
      Math.atan2(-spot[0], 9.6 - spot[1]),
      geos,
      mats,
      false
    );
  });

  const trees = [];
  [
    [-7.2, -4.8, 1.0, 1],
    [7.2, -4.4, 0.9, 2],
    [-7.8, 2.4, 0.8, 3],
    [7.8, 2.8, 0.85, 4]
  ].forEach((spot) => {
    trees.push(addHalloweenCrookedTree(root, spot[0], spot[1], spot[2], spot[3], geos, mats));
  });

  [
    [-4.8, -6.2, 0.9, -0.12, 1],
    [-2.8, -7.0, 0.75, 0.08, 2],
    [2.8, -6.8, 0.82, -0.06, 3],
    [4.9, -6.1, 0.95, 0.14, 4],
    [0, -8.0, 0.7, 0.05, 5]
  ].forEach((spot) => {
    addHalloweenGravestone(root, spot[0], spot[1], spot[2], spot[3], spot[4], mats);
  });

  addHalloweenFence(root, geos, mats);
  addHalloweenCobweb(root, -3.4, 1.25, -8.12, 0.65, 0);
  addHalloweenCobweb(root, 3.5, 1.1, -8.12, 0.55, 0);

  const candles = [];
  [
    [-5.6, -5.8, 1],
    [5.6, -5.8, 2],
    [6.4, 3.8, 3],
    [-6.4, 3.8, 4],
    [0, -7.2, 5]
  ].forEach((spot) => {
    candles.push(addHalloweenCandleCluster(root, spot[0], spot[1], spot[2], mats, geos));
  });

  const cauldrons = [];
  [
    [-6.25, -1.6, 1],
    [6.25, -1.6, 2]
  ].forEach((spot) => {
    cauldrons.push(addHalloweenCauldron(root, jobs, spot[0], spot[1], spot[2], geos, mats));
  });

  [
    [-6.6, -4.7, 1.0, 1],
    [6.6, -4.7, 0.9, 2],
    [-6.8, 4.6, 0.8, 3],
    [6.8, 4.6, 0.85, 4]
  ].forEach((spot) => {
    addHalloweenHayBale(root, spot[0], spot[1], spot[2], spot[3], mats);
  });

  const ghosts = [];
  [
    [-5.8, -5.8, 1.0, 0.85, 1],
    [5.8, -5.5, 1.15, 0.8, 2],
    [0, -8.8, 1.3, 0.7, 3]
  ].forEach((spot) => {
    ghosts.push(addHalloweenGhost(root, spot[0], spot[1], spot[2], spot[3], spot[4]));
  });

  for (let i = 0; i < 72; i++) {
    const a = hash(i, 90) * Math.PI * 2;
    const r = 7.2 + hash(i, 91) * 2.2;
    put(
      root,
      geos.leaf,
      [mats.leafA, mats.leafB, mats.leafC][i % 3],
      Math.cos(a) * r,
      GROUND_Y + 0.03,
      Math.sin(a) * r,
      {
        s: [1, 0.25, 1],
        rx: hash(i, 92) * Math.PI,
        ry: hash(i, 93) * Math.PI,
        rz: hash(i, 94) * Math.PI
      }
    );
  }

  addDrift(root, jobs, {
    count: 40,
    spread: 14,
    span: 2.4,
    y0: 0.2,
    mode: 'rise',
    color: 0xff8a32,
    size: 0.09,
    opacity: 0.8,
    sprite: 'ember',
    glow: true,
    speed: 0.55
  });
  addDrift(root, jobs, {
    count: 30,
    spread: 14,
    span: 4.0,
    y0: 4.5,
    mode: 'fall',
    color: 0xd85a24,
    size: 0.12,
    opacity: 0.75,
    sprite: 'leaf',
    speed: 0.35
  });
  addDrift(root, jobs, {
    count: 18,
    spread: 12,
    span: 2.4,
    y0: 0.8,
    mode: 'swirl',
    color: 0x9be8c0,
    size: 0.18,
    opacity: 0.55,
    sprite: 'wisp',
    glow: true,
    speed: 0.3
  });
  addDrift(root, jobs, {
    count: 12,
    spread: 11,
    span: 0.9,
    y0: 0.9,
    mode: 'fly',
    color: 0x17121f,
    size: 0.42,
    opacity: 0.85,
    sprite: 'bat',
    speed: 0.45
  });

  jobs.push((t) => {
    pumpkins.forEach((p) => {
      const phase = p.userData.phase;
      const flicker = 0.82 +
        Math.sin(t * 7.3 + phase) * 0.08 +
        Math.sin(t * 13.7 + phase * 2) * 0.05;
      p.userData.faceMat.color.setRGB(1.0 * flicker, 0.45 * flicker, 0.08 * flicker);
      if (p.userData.light) {
        p.userData.light.intensity = p.userData.baseIntensity * flicker;
      }
    });

    trees.forEach((tree) => {
      tree.rotation.z = tree.userData.leanZ +
        Math.sin(t * 0.45 + tree.userData.phase) * 0.012;
      tree.rotation.x = Math.sin(t * 0.31 + tree.userData.phase) * 0.008;
    });

    ghosts.forEach((ghost) => {
      ghost.position.y = ghost.userData.baseY +
        Math.sin(t * 0.7 + ghost.userData.phase) * 0.16;
      ghost.rotation.y = ghost.userData.baseRy +
        Math.sin(t * 0.23 + ghost.userData.phase) * 0.18;
      ghost.userData.mat.opacity = 0.22 +
        Math.sin(t * 0.9 + ghost.userData.phase) * 0.05;
    });

    candles.forEach((cluster) => {
      cluster.userData.flames.forEach((flame, i) => {
        flame.scale.y = 1.5 + Math.sin(t * 9 + i + cluster.userData.phase) * 0.25;
        flame.scale.x = 0.7 + Math.sin(t * 11 + i) * 0.08;
      });
    });

    cauldrons.forEach((pot) => {
      pot.userData.bubbles.forEach((bubble, i) => {
        const phase = bubble.userData.phase;
        bubble.position.y = bubble.userData.baseY + Math.sin(t * 2.2 + phase) * 0.035;
        const s = 0.75 + Math.sin(t * 3.1 + phase + i) * 0.25;
        bubble.scale.setScalar(s);
      });
      pot.userData.light.intensity = 0.32 + Math.sin(t * 2.7 + pot.userData.phase) * 0.08;
    });

    moon.rotation.y = t * 0.008;
    halo.material.opacity = 0.28 + Math.sin(t * 0.4) * 0.06;
  });

  moon.userData.dynamic = true;
  const skip = new Set([moon]);
  for (const tree of trees) {
    mergeStaticMeshes(tree, new Set(), root);
    skip.add(tree);
  }
  for (const ghost of ghosts) {
    mergeStaticMeshes(ghost, new Set(), root);
    skip.add(ghost);
  }
  for (const cluster of candles) {
    for (const flame of cluster.userData.flames) skip.add(flame);
  }
  for (const pot of cauldrons) {
    for (const bubble of pot.userData.bubbles) skip.add(bubble);
  }
  mergeStaticMeshes(root, skip);
}

function halloweenCylinderBetween(parent, a, b, r1, r2, mat, segments) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.0001) return null;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r2, r1, len, segments || 7),
    mat
  );
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

function addHalloweenJackOLantern(parent, x, z, scale, ry, geos, mats, lit) {
  const g = grp(parent, x, GROUND_Y, z, ry);
  g.scale.setScalar(scale);

  put(g, geos.pumpkin, mats.pumpkin, 0, 0.45, 0, { s: [1.15, 0.85, 1.0] });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    put(
      g,
      geos.pumpkin,
      i % 2 ? mats.pumpkin : mats.pumpkinDark,
      Math.cos(a) * 0.24,
      0.45,
      Math.sin(a) * 0.24,
      { s: [0.55, 0.82, 0.55] }
    );
  }

  put(g, geos.stem, mats.stem, 0.04, 0.93, 0, { rz: -0.25 });
  put(g, geos.leaf, mats.leafB, 0.18, 0.98, 0, { s: [1.2, 0.35, 1], rz: 0.5 });

  const faceMat = glowMat(0xffa32a);

  [-0.18, 0.18].forEach((ex) => {
    put(g, geos.eye, mats.carve, ex, 0.52, 0.575, { s: [1.25, 1.25, 1] });
    put(g, geos.eye, faceMat, ex, 0.52, 0.585);
  });
  put(g, geos.nose, faceMat, 0, 0.34, 0.585);
  put(g, geos.mouth, mats.carve, 0, 0.18, 0.575, { s: [1.15, 1.15, 1] });
  put(g, geos.mouth, faceMat, 0, 0.18, 0.585);
  // Unlit mouth flame. A PointLight per pumpkin forced a new shader for every
  // standard material and froze the theme switch for seconds.
  put(g, geos.flame, faceMat, 0, 0.2, 0.7, {
    s: lit ? [1.9, 2.4, 1.15] : [1.15, 1.45, 0.8],
  });

  g.userData.faceMat = faceMat;
  g.userData.phase = hash(
    Math.round((x + 10) * 17 + (z + 10) * 31),
    91
  ) * Math.PI * 2;

  return g;
}

function addHalloweenCrookedTree(parent, x, z, scale, seed, geos, mats) {
  const g = grp(parent, x, GROUND_Y, z, hash(seed, 11) * Math.PI * 2);
  g.scale.setScalar(scale);

  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, 0.9, 0.04),
    new THREE.Vector3(-0.08, 1.8, 0.12),
    new THREE.Vector3(0.16, 2.7, 0.02),
    new THREE.Vector3(0.02, 3.5, -0.08)
  ];

  for (let i = 0; i < pts.length - 1; i++) {
    halloweenCylinderBetween(
      g,
      pts[i],
      pts[i + 1],
      0.22 - i * 0.035,
      0.18 - i * 0.035,
      mats.bark,
      7
    );
  }

  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + hash(seed, 10) * 0.4;
    halloweenCylinderBetween(
      g,
      new THREE.Vector3(0, 0.05, 0),
      new THREE.Vector3(Math.cos(a) * 0.65, 0.02, Math.sin(a) * 0.65),
      0.12,
      0.04,
      mats.barkDark,
      6
    );
  }

  for (let level = 1; level < pts.length; level++) {
    for (let b = 0; b < 3; b++) {
      const key = seed * 100 + level * 10 + b;
      const a = hash(key, 12) * Math.PI * 2;
      const len = 0.65 + hash(key, 13) * 0.75;
      const start = pts[level];
      const end = start.clone().add(new THREE.Vector3(
        Math.cos(a) * len,
        0.35 + hash(key, 14) * 0.55,
        Math.sin(a) * len
      ));
      halloweenCylinderBetween(g, start, end, 0.085, 0.032, mats.bark, 6);

      const end2 = end.clone().add(new THREE.Vector3(
        Math.cos(a + 0.65) * 0.42,
        0.22,
        Math.sin(a + 0.65) * 0.42
      ));
      halloweenCylinderBetween(g, end, end2, 0.032, 0.012, mats.barkDark, 5);

      for (let l = 0; l < 3; l++) {
        const k = key * 10 + l;
        put(
          g,
          geos.leaf,
          [mats.leafA, mats.leafB, mats.leafC][(level + b + l) % 3],
          end2.x + (hash(k, 15) - 0.5) * 0.35,
          end2.y + (hash(k, 16) - 0.5) * 0.25,
          end2.z + (hash(k, 17) - 0.5) * 0.35,
          {
            s: [1, 0.35, 1],
            rx: hash(k, 18) * Math.PI,
            ry: hash(k, 19) * Math.PI,
            rz: hash(k, 20) * Math.PI
          }
        );
      }
    }
  }

  for (let i = 0; i < 5; i++) {
    const a = hash(seed * 100 + i, 23) * Math.PI * 2;
    put(
      g,
      geos.leaf,
      [mats.leafA, mats.leafB, mats.leafC][i % 3],
      pts[4].x + Math.cos(a) * 0.3,
      pts[4].y + hash(seed * 100 + i, 24) * 0.35,
      pts[4].z + Math.sin(a) * 0.3,
      { s: [1, 0.35, 1], ry: a }
    );
  }

  g.userData.phase = hash(seed, 21) * Math.PI * 2;
  g.userData.leanZ = (hash(seed, 22) - 0.5) * 0.08;
  g.rotation.z = g.userData.leanZ;
  return g;
}

function addHalloweenGravestone(parent, x, z, scale, tilt, seed, mats) {
  const g = grp(parent, x, GROUND_Y, z, (hash(seed, 31) - 0.5) * 0.7);
  g.scale.setScalar(scale);
  g.rotation.z = tilt;

  put(g, new THREE.BoxGeometry(0.75, 0.18, 0.45), mats.stoneDark, 0, 0.09, 0);

  const shape = new THREE.Shape();
  shape.moveTo(-0.32, 0);
  shape.lineTo(0.32, 0);
  shape.lineTo(0.32, 0.75);
  shape.quadraticCurveTo(0.32, 1.05, 0, 1.05);
  shape.quadraticCurveTo(-0.32, 1.05, -0.32, 0.75);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: false
  });
  put(g, geo, mats.stone, 0, 0.18, -0.08);

  put(g, new THREE.BoxGeometry(0.04, 0.35, 0.02), mats.stoneDark, 0, 0.65, 0.10);
  put(g, new THREE.BoxGeometry(0.22, 0.04, 0.02), mats.stoneDark, 0, 0.72, 0.10);

  for (let i = 0; i < 3; i++) {
    const a = hash(seed * 10 + i, 32) * Math.PI * 2;
    put(
      g,
      new THREE.SphereGeometry(0.08, 8, 6),
      mats.vine,
      Math.cos(a) * 0.32,
      0.2,
      Math.sin(a) * 0.18,
      { s: [1.4, 0.5, 1] }
    );
  }

  return g;
}

function addHalloweenFence(parent, geos, mats) {
  const g = grp(parent, 0, GROUND_Y, -8.35, 0);
  const railGeo = new THREE.BoxGeometry(16, 0.08, 0.08);
  put(g, railGeo, mats.iron, 0, 0.62, 0);
  put(g, railGeo, mats.iron, 0, 1.42, 0);

  for (let i = 0; i < 25; i++) {
    const x = -7.8 + i * 0.65;
    if (Math.abs(x) < 1.25) continue;
    const h = 1.75 + hash(i, 41) * 0.25;
    const bar = put(
      g,
      new THREE.CylinderGeometry(0.035, 0.045, h, 6),
      mats.iron,
      x,
      h / 2,
      0
    );
    bar.rotation.z = (hash(i, 42) - 0.5) * 0.09;
    put(g, geos.finial, mats.iron, x, h + 0.1, 0);
  }

  put(g, new THREE.BoxGeometry(2.5, 0.1, 0.1), mats.iron, 0, 1.55, 0);
  put(g, new THREE.BoxGeometry(0.1, 1.55, 0.1), mats.iron, -1.2, 0.78, 0);
  put(g, new THREE.BoxGeometry(0.1, 1.55, 0.1), mats.iron, 1.2, 0.78, 0);

  for (let i = 0; i < 7; i++) {
    const x = -1.05 + i * 0.35;
    put(g, new THREE.CylinderGeometry(0.03, 0.04, 1.45, 6), mats.iron, x, 0.73, 0);
    put(g, new THREE.ConeGeometry(0.07, 0.18, 6), mats.iron, x, 1.52, 0);
  }

  for (let side = 0; side < 2; side++) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const x = -7.8 + i * 0.975;
      pts.push(new THREE.Vector3(
        x,
        0.62 + Math.sin(i * 1.7 + side) * 0.12,
        0.06
      ));
    }
    for (let i = 0; i < pts.length - 1; i++) {
      halloweenCylinderBetween(g, pts[i], pts[i + 1], 0.025, 0.025, mats.vine, 5);
    }
  }

  return g;
}

function addHalloweenCobweb(parent, x, y, z, scale, ry) {
  const g = grp(parent, x, y, z, ry);
  g.scale.setScalar(scale);
  const positions = [];
  const spokes = 8;

  for (let i = 0; i < spokes; i++) {
    const a = i / spokes * Math.PI * 2;
    positions.push(0, 0, 0, Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0);
  }

  for (let ring = 0; ring < 3; ring++) {
    const r = 0.35 + ring * 0.35;
    for (let i = 0; i < spokes; i++) {
      const a = i / spokes * Math.PI * 2;
      const b = (i + 1) / spokes * Math.PI * 2;
      positions.push(
        Math.cos(a) * r,
        Math.sin(a) * r,
        0,
        Math.cos(b) * r,
        Math.sin(b) * r,
        0
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.add(new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({
      color: 0xd8d4e8,
      transparent: true,
      opacity: 0.35,
      depthWrite: false
    })
  ));
  return g;
}

function addHalloweenCandleCluster(parent, x, z, seed, mats, geos) {
  const g = grp(parent, x, GROUND_Y, z, hash(seed, 51) * Math.PI);
  const flames = [];

  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const h = 0.28 + hash(seed + i, 52) * 0.42;
    const r = 0.06 + hash(seed + i, 53) * 0.025;
    const px = Math.cos(a) * 0.22;
    const pz = Math.sin(a) * 0.22;
    put(g, new THREE.CylinderGeometry(r, r * 0.92, h, 10), mats.wax, px, h / 2, pz);
    put(g, new THREE.SphereGeometry(r * 0.35, 6, 4), mats.wax, px + r * 0.7, h * 0.65, pz, {
      s: [0.6, 1.8, 0.6]
    });
    const flame = put(g, geos.flame, mats.flame, px, h + 0.08, pz, {
      s: [0.7, 1.5, 0.7]
    });
    flame.userData.dynamic = true;
    flame.userData.phase = hash(seed + i, 54) * Math.PI * 2;
    flames.push(flame);
  }

  g.userData.flames = flames;
  g.userData.phase = hash(seed, 55) * Math.PI * 2;
  return g;
}

function addHalloweenCauldron(parent, jobs, x, z, seed, geos, mats) {
  const g = grp(parent, x, GROUND_Y, z, hash(seed, 101) * Math.PI * 2);

  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    halloweenCylinderBetween(
      g,
      new THREE.Vector3(Math.cos(a) * 0.28, 0.02, Math.sin(a) * 0.28),
      new THREE.Vector3(Math.cos(a) * 0.38, 0.38, Math.sin(a) * 0.38),
      0.055,
      0.04,
      mats.iron,
      6
    );
  }

  put(g, geos.pot, mats.iron, 0, 0.52, 0, { s: [1, 0.8, 1] });
  put(g, new THREE.TorusGeometry(0.48, 0.06, 8, 24), mats.iron, 0, 0.86, 0, {
    rx: Math.PI / 2
  });
  put(g, new THREE.CylinderGeometry(0.43, 0.43, 0.035, 24), mats.brew, 0, 0.88, 0);

  const bubbles = [];
  for (let i = 0; i < 7; i++) {
    const a = hash(seed * 10 + i, 102) * Math.PI * 2;
    const r = hash(seed * 10 + i, 103) * 0.32;
    const bubble = put(
      g,
      geos.bubble,
      mats.brewBubble,
      Math.cos(a) * r,
      0.91,
      Math.sin(a) * r,
      { s: [1, 0.55, 1] }
    );
    bubble.userData.dynamic = true;
    bubble.userData.baseY = 0.91;
    bubble.userData.phase = hash(seed * 10 + i, 104) * Math.PI * 2;
    bubbles.push(bubble);
  }

  const light = new THREE.PointLight(0x66ff88, 0.32, 2.8, 2);
  light.position.set(0, 1.1, 0);
  g.add(light);

  g.userData.bubbles = bubbles;
  g.userData.light = light;
  g.userData.phase = hash(seed, 105) * Math.PI * 2;

  addSmoke(parent, jobs, [
    { x: x - 0.12, y: GROUND_Y + 1.0, z: z },
    { x: x + 0.14, y: GROUND_Y + 1.12, z: z + 0.08 }
  ], 0x8aff9a, 0.16);

  return g;
}

function addHalloweenHayBale(parent, x, z, scale, seed, mats) {
  const g = grp(parent, x, GROUND_Y, z, hash(seed, 111) * Math.PI);
  g.scale.setScalar(scale);

  put(g, new THREE.BoxGeometry(1.25, 0.65, 0.75), mats.hay, 0, 0.325, 0);

  for (let i = 0; i < 12; i++) {
    put(
      g,
      new THREE.BoxGeometry(0.025, 0.025, 0.82),
      mats.hayLight,
      -0.55 + i * 0.1,
      0.66,
      0,
      { ry: (hash(seed * 20 + i, 112) - 0.5) * 0.2 }
    );
  }

  put(g, new THREE.BoxGeometry(0.08, 0.7, 0.78), mats.twine, -0.35, 0.33, 0);
  put(g, new THREE.BoxGeometry(0.08, 0.7, 0.78), mats.twine, 0.35, 0.33, 0);
  return g;
}

function addHalloweenGhost(parent, x, z, y, scale, seed) {
  const g = grp(parent, x, y, z, 0);
  g.scale.setScalar(scale);
  const mat = hazeMat(0xb8f5d0, 0.26);
  mat.depthWrite = false;

  put(g, new THREE.SphereGeometry(0.42, 16, 12), mat, 0, 0.35, 0, {
    s: [0.8, 1.25, 0.65]
  });
  put(g, new THREE.SphereGeometry(0.28, 16, 12), mat, 0, 0.85, 0, {
    s: [1, 1, 0.9]
  });
  put(g, new THREE.SphereGeometry(0.16, 12, 10), mat, -0.34, 0.35, 0, {
    s: [1.4, 0.55, 0.7]
  });
  put(g, new THREE.SphereGeometry(0.16, 12, 10), mat, 0.34, 0.35, 0, {
    s: [1.4, 0.55, 0.7]
  });

  const eyeMat = glowMat(0x17101c);
  put(g, new THREE.SphereGeometry(0.035, 8, 6), eyeMat, -0.09, 0.88, 0.24);
  put(g, new THREE.SphereGeometry(0.035, 8, 6), eyeMat, 0.09, 0.88, 0.24);

  g.userData.baseY = y;
  g.userData.phase = hash(seed, 62) * Math.PI * 2;
  g.userData.baseRy = g.rotation.y;
  g.userData.mat = mat;
  return g;
}

const HALLOWEEN_LOOK = {
  light: { color: 0xd89a52, roughness: 0.72, metalness: 0.05, map: null },
  dark: { color: 0x45204f, roughness: 0.82, metalness: 0.08, map: null },
  gold: {
    color: 0xff9a3c,
    roughness: 0.35,
    metalness: 0.75,
    map: null,
    emissive: 0xff5a18,
    emissiveIntensity: 0.35
  },
  stone: { color: 0x4a3540, roughness: 0.88, metalness: 0.04, map: null },
  stoneDark: { color: 0x241a28, roughness: 0.92, metalness: 0.03, map: null },
  wood: { color: 0x4a2418, roughness: 0.86, metalness: 0.02, map: null },
  under: { color: 0x160d18, roughness: 1, metalness: 0, map: null }
};

const HALLOWEEN_LIGHTS = {
  'light-hemi': { color: 0xffb36b, ground: 0x2a1638, intensity: 0.7 },
  'light-key': { color: 0xffc27a, intensity: 1.15 },
  'light-rim': { color: 0xff6a2a, intensity: 1.0 },
  'light-fill': { color: 0x8a6cff, intensity: 0.65 },
  'light-dragon-rim': { color: 0xff7a32, intensity: 0.85 },
  'light-dragon-fill': { color: 0x9b6cff, intensity: 0.55 }
};

const HALLOWEEN_SKY = {
  background: 0x120b18,
  fog: 0x2a1530,
  env: 0.45
};

// ---- easter_spring_garden.js ----

function easterGrassTexture() {
  return sharedTexture('easter-grass', paintEasterGrassTexture);
}

function paintEasterGrassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3f8f4a';
  ctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 900; i++) {
    const x = (i * 37) % 128;
    const y = (i * 61) % 128;
    ctx.strokeStyle = i % 3 === 0 ? '#2f7138' : '#65ad58';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 5) - 2) * 0.35, y - 3 - (i % 4));
    ctx.stroke();
  }

  for (let i = 0; i < 24; i++) {
    const x = (i * 53) % 128;
    const y = (i * 29) % 128;
    ctx.fillStyle = i % 2 ? '#f7d66e' : '#f4a7c3';
    ctx.beginPath();
    ctx.arc(x, y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function easterEggTexture(kind) {
  return sharedTexture('easter-egg:' + kind, () => paintEasterEggTexture(kind));
}

function paintEasterEggTexture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const palettes = {
    stripes: ['#fff0f5', '#f06292', '#4fc3a1'],
    dots: ['#fff4d6', '#8f7fd1', '#ef6f9f'],
    zigzag: ['#e8f7ff', '#3b9bd8', '#f2b134'],
    flowers: ['#f3e8ff', '#c65b91', '#f2c94c']
  };
  const p = palettes[kind] || palettes.stripes;
  ctx.fillStyle = p[0];
  ctx.fillRect(0, 0, 128, 128);

  if (kind === 'stripes') {
    ctx.fillStyle = p[1];
    for (let y = 8; y < 128; y += 24) ctx.fillRect(0, y, 128, 10);
    ctx.fillStyle = p[2];
    for (let y = 20; y < 128; y += 24) ctx.fillRect(0, y, 128, 4);
  } else if (kind === 'dots') {
    for (let y = 16; y < 128; y += 28) {
      for (let x = 16; x < 128; x += 28) {
        ctx.fillStyle = (x + y) % 3 === 0 ? p[2] : p[1];
        ctx.beginPath();
        ctx.arc(x + ((y / 28) % 2) * 8, y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'zigzag') {
    ctx.strokeStyle = p[1];
    ctx.lineWidth = 7;
    for (let y = 16; y < 128; y += 32) {
      ctx.beginPath();
      for (let x = 0; x <= 128; x += 16) {
        const yy = y + ((x / 16) % 2) * 12;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = p[2];
    ctx.lineWidth = 3;
    for (let y = 28; y < 128; y += 32) {
      ctx.beginPath();
      for (let x = 0; x <= 128; x += 16) {
        const yy = y + ((x / 16) % 2) * 12;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  } else {
    for (let y = 24; y < 128; y += 40) {
      for (let x = 24; x < 128; x += 40) {
        ctx.fillStyle = p[1];
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 2 / 5;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = p[2];
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function easterWeaveTexture() {
  return sharedTexture('easter-weave', paintEasterWeaveTexture);
}

function paintEasterWeaveTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c58a4e';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#8f5a32';
  ctx.lineWidth = 3;
  for (let i = 0; i < 64; i += 12) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(64, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 64);
    ctx.stroke();
  }
  ctx.strokeStyle = '#e7b56f';
  ctx.lineWidth = 2;
  for (let i = 6; i < 64; i += 12) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(64, i);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addEasterEgg(parent, x, y, z, mat, scale = 1, ry = 0) {
  return put(
    parent,
    new THREE.SphereGeometry(0.32, 20, 16),
    mat,
    x, y, z,
    { s: [scale, scale * 1.35, scale], ry }
  );
}

function addEasterBasket(parent, x, z, eggMats, weaveMat, scale = 1) {
  const g = grp(parent, x, GROUND_Y + 0.02, z, 0);
  g.scale.setScalar(scale);
  const rimMat = stdMat(0x9a6238, { roughness: 0.82 });

  put(g, new THREE.CylinderGeometry(0.52, 0.4, 0.42, 16, 1, true), weaveMat, 0, 0.22, 0);
  put(g, new THREE.TorusGeometry(0.5, 0.045, 8, 24), rimMat, 0, 0.43, 0, { rx: Math.PI / 2 });
  put(g, new THREE.TorusGeometry(0.4, 0.035, 8, 20), rimMat, 0, 0.02, 0, { rx: Math.PI / 2 });
  put(g, new THREE.TorusGeometry(0.43, 0.04, 8, 24, Math.PI), rimMat, 0, 0.43, 0);

  addEasterEgg(g, -0.17, 0.58, 0.02, eggMats[0], 0.72, 0.2);
  addEasterEgg(g, 0.16, 0.6, 0.05, eggMats[1], 0.76, -0.35);
  addEasterEgg(g, 0.0, 0.65, -0.13, eggMats[2], 0.68, 0.5);
  return g;
}

function addEasterBunny(parent, x, z, ry, scale, phase) {
  const g = grp(parent, x, GROUND_Y, z, ry);
  g.scale.setScalar(scale);
  const fur = stdMat(0xfff1ea, { roughness: 0.86 });
  const pink = stdMat(0xff8fb1, { roughness: 0.72 });
  const eyeMat = stdMat(0x3d2b45, { roughness: 0.35 });

  put(g, new THREE.SphereGeometry(0.5, 20, 16), fur, 0, 0.42, 0, { s: [0.82, 1, 0.72] });
  put(g, new THREE.SphereGeometry(0.34, 20, 16), fur, 0, 0.9, 0.12, { s: [1, 0.95, 0.9] });
  put(g, new THREE.SphereGeometry(0.18, 14, 12), fur, 0, 0.82, 0.34, { s: [1, 0.72, 0.8] });

  const nose = put(g, new THREE.SphereGeometry(0.045, 10, 8), pink, 0, 0.86, 0.49);
  nose.userData.dynamic = true;
  put(g, new THREE.SphereGeometry(0.045, 10, 8), eyeMat, -0.13, 0.98, 0.39);
  put(g, new THREE.SphereGeometry(0.045, 10, 8), eyeMat, 0.13, 0.98, 0.39);

  const earL = put(g, new THREE.SphereGeometry(0.5, 14, 12), fur, -0.16, 1.34, 0.04, {
    s: [0.18, 0.85, 0.16], rz: 0.12
  });
  const earR = put(g, new THREE.SphereGeometry(0.5, 14, 12), fur, 0.16, 1.34, 0.04, {
    s: [0.18, 0.85, 0.16], rz: -0.12
  });
  earL.userData.baseZ = 0.12;
  earR.userData.baseZ = -0.12;
  earL.userData.dynamic = true;
  earR.userData.dynamic = true;
  put(g, new THREE.SphereGeometry(0.5, 12, 10), pink, -0.16, 1.34, 0.09, {
    s: [0.09, 0.55, 0.08], rz: 0.12
  });
  put(g, new THREE.SphereGeometry(0.5, 12, 10), pink, 0.16, 1.34, 0.09, {
    s: [0.09, 0.55, 0.08], rz: -0.12
  });

  put(g, new THREE.SphereGeometry(0.18, 12, 10), fur, -0.22, 0.12, 0.18, { s: [1, 0.55, 1.35] });
  put(g, new THREE.SphereGeometry(0.18, 12, 10), fur, 0.22, 0.12, 0.18, { s: [1, 0.55, 1.35] });
  put(g, new THREE.SphereGeometry(0.16, 12, 10), fur, 0, 0.45, -0.36);

  g.userData.baseY = GROUND_Y;
  g.userData.phase = phase;
  g.userData.ears = [earL, earR];
  g.userData.nose = nose;
  return g;
}

function addEasterFlower(parent, x, z, type, color, phase) {
  const g = grp(parent, x, GROUND_Y, z, 0);
  g.scale.setScalar(1.15);
  const stemMat = stdMat(0x4f9f58, { roughness: 0.8 });
  const leafMat = stdMat(0x69b96b, { roughness: 0.75 });
  const petalMat = stdMat(color, { roughness: 0.62 });

  put(g, new THREE.CylinderGeometry(0.025, 0.035, 0.7, 8), stemMat, 0, 0.35, 0);
  put(g, new THREE.SphereGeometry(0.18, 10, 8), leafMat, -0.1, 0.32, 0, {
    s: [1, 0.25, 0.45], rz: -0.5
  });
  put(g, new THREE.SphereGeometry(0.16, 10, 8), leafMat, 0.1, 0.45, 0, {
    s: [1, 0.25, 0.45], rz: 0.5
  });

  if (type === 'tulip') {
    put(g, new THREE.SphereGeometry(0.18, 12, 10), petalMat, 0, 0.82, 0, { s: [0.65, 1.1, 0.65] });
    put(g, new THREE.SphereGeometry(0.18, 12, 10), petalMat, -0.1, 0.78, 0.03, {
      s: [0.65, 1, 0.65], rz: -0.35
    });
    put(g, new THREE.SphereGeometry(0.18, 12, 10), petalMat, 0.1, 0.78, 0.03, {
      s: [0.65, 1, 0.65], rz: 0.35
    });
  } else {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      put(
        g,
        new THREE.SphereGeometry(0.16, 10, 8),
        petalMat,
        Math.cos(a) * 0.13, 0.78, Math.sin(a) * 0.13,
        { s: [1, 0.22, 0.55], ry: -a }
      );
    }
    put(g, new THREE.SphereGeometry(0.09, 12, 10), stdMat(0xffc94d, { roughness: 0.5 }), 0, 0.82, 0);
  }

  g.userData.phase = phase;
  return g;
}

function addEasterFlowerCluster(parent, x, z, type, color, phase) {
  const offsets = [
    [0, 0, 1],
    [-0.38, 0.22, 0.85],
    [0.36, 0.18, 0.9]
  ];
  const result = [];
  offsets.forEach((o, i) => {
    result.push(addEasterFlower(parent, x + o[0], z + o[1], type, color, phase + i * 0.7));
  });
  return result;
}

function easterBranch(parent, a, b, radius, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const length = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 8), mat);
  mesh.position.copy(a.clone().add(b).multiplyScalar(0.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

function addEasterTree(parent, x, z, scale, phase) {
  const g = grp(parent, x, GROUND_Y, z, 0);
  g.scale.setScalar(scale);
  const bark = stdMat(0x8f5f45, { roughness: 0.9 });
  const pinks = [
    stdMat(0xf78fb5, { roughness: 0.72 }),
    stdMat(0xffa9c9, { roughness: 0.72 }),
    stdMat(0xffc4dc, { roughness: 0.72 })
  ];

  put(g, new THREE.CylinderGeometry(0.16, 0.25, 1.8, 10), bark, 0, 0.9, 0);
  easterBranch(g, new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(-0.65, 1.9, 0.1), 0.09, bark);
  easterBranch(g, new THREE.Vector3(0, 1.35, 0), new THREE.Vector3(0.7, 2.0, -0.1), 0.08, bark);
  easterBranch(g, new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0.1, 2.25, 0.45), 0.07, bark);

  const canopy = [
    [-0.65, 2.05, 0.1, 0.8], [0.65, 2.1, -0.1, 0.85],
    [0.1, 2.35, 0.35, 0.9], [0.0, 2.15, -0.55, 0.75],
    [-0.25, 2.55, -0.1, 0.65], [0.35, 2.45, 0.15, 0.6],
    [-0.85, 2.35, -0.35, 0.55], [0.85, 2.35, 0.25, 0.55],
    [0.0, 2.65, 0.25, 0.55], [-0.45, 2.25, 0.55, 0.5]
  ];
  canopy.forEach((c, i) => {
    put(g, new THREE.SphereGeometry(0.65, 16, 12), pinks[i % 3], c[0], c[1], c[2], {
      s: [c[3], c[3] * 0.75, c[3]]
    });
  });

  const blossomMat = stdMat(0xfff4f8, { roughness: 0.6 });
  const blossomGeo = new THREE.SphereGeometry(0.07, 8, 6);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    put(
      g,
      blossomGeo,
      blossomMat,
      Math.cos(a) * 0.75, 2.15 + Math.sin(a * 1.7) * 0.35, Math.sin(a) * 0.55
    );
  }

  g.userData.phase = phase;
  return g;
}

function addEasterButterfly(parent, color, phase, cx, cz, radius, speed) {
  const g = grp(
    parent,
    cx + Math.cos(phase) * radius,
    1.5,
    cz + Math.sin(phase) * radius * 0.45,
    0
  );
  const wingMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide });
  put(g, new THREE.SphereGeometry(0.05, 8, 6), stdMat(0x6b4c7a), 0, 0, 0, { s: [1, 1, 2] });

  const left = grp(g, -0.04, 0, 0, 0);
  const right = grp(g, 0.04, 0, 0, 0);
  put(left, new THREE.SphereGeometry(0.16, 10, 8), wingMat, -0.12, 0, 0, { s: [1, 0.18, 0.75] });
  put(right, new THREE.SphereGeometry(0.16, 10, 8), wingMat, 0.12, 0, 0, { s: [1, 0.18, 0.75] });
  put(left, new THREE.SphereGeometry(0.11, 10, 8), wingMat, -0.09, -0.02, -0.12, { s: [1, 0.18, 0.7] });
  put(right, new THREE.SphereGeometry(0.11, 10, 8), wingMat, 0.09, -0.02, -0.12, { s: [1, 0.18, 0.7] });

  g.userData.phase = phase;
  g.userData.cx = cx;
  g.userData.cz = cz;
  g.userData.radius = radius;
  g.userData.speed = speed;
  g.userData.left = left;
  g.userData.right = right;
  return g;
}

function addEasterFence(parent) {
  const whiteMat = stdMat(0xffffff, { roughness: 0.72 });
  const pinkMat = stdMat(0xff8fb1, { roughness: 0.72 });

  const segment = (x, z, length, ry) => {
    const g = grp(parent, x, GROUND_Y, z, ry);
    put(g, new THREE.BoxGeometry(length, 0.08, 0.08), whiteMat, 0, 0.25, 0);
    put(g, new THREE.BoxGeometry(length, 0.08, 0.08), whiteMat, 0, 0.55, 0);
    const count = Math.max(2, Math.floor(length / 0.42));
    for (let i = 0; i <= count; i++) {
      const px = -length / 2 + i * length / count;
      put(g, new THREE.BoxGeometry(0.12, 0.7, 0.1), whiteMat, px, 0.35, 0);
      put(g, new THREE.ConeGeometry(0.09, 0.18, 4), whiteMat, px, 0.82, 0, { ry: Math.PI / 4 });
      if (i % 3 === 0) {
        put(g, new THREE.SphereGeometry(0.07, 8, 6), pinkMat, px, 0.62, 0.07);
      }
    }
  };

  segment(0, -7.4, 12, 0);
  segment(-7.4, 0, 10, Math.PI / 2);
  segment(7.4, 0, 10, Math.PI / 2);
  segment(-6.4, 6.2, 2.4, 0);
  segment(6.4, 6.2, 2.4, 0);
}

function buildEaster(root, jobs) {
  addGround(root, 0x3f8f4f, { roughness: 0.96 });
  const easterGrassMat = stdMat(0xffffff, { roughness: 0.96 });
  easterGrassMat.map = easterGrassTexture();
  put(
    root,
    new THREE.PlaneGeometry(60, 60),
    easterGrassMat,
    0, GROUND_Y + 0.012, 0,
    { rx: -Math.PI / 2 }
  );
  addFlatRing(root, 5.25, 0.055, 0xe89a5b, 0.12);
  addFlatRing(root, 6.35, 0.035, 0xf2a7c3, -0.46);

  const skyTexture = sharedTexture('easter-sky', () => {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 16;
    skyCanvas.height = 256;
    const skyCtx = skyCanvas.getContext('2d');
    const gradient = skyCtx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#2c86c9');
    gradient.addColorStop(0.55, '#65b9e8');
    gradient.addColorStop(1, '#b9e2f5');
    skyCtx.fillStyle = gradient;
    skyCtx.fillRect(0, 0, 16, 256);
    const texture = new THREE.CanvasTexture(skyCanvas);
    if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(26, 32, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, fog: false })
  );
  skyMesh.position.y = 1;
  skyMesh.renderOrder = -10;
  skyMesh.userData.role = 'sky';
  root.add(skyMesh);

  put(root, new THREE.SphereGeometry(0.65, 20, 16), glowMat(0xffe58a), -8, 8, -15);
  put(root, new THREE.SphereGeometry(0.65, 20, 16), hazeMat(0xffe58a, 0.12), -8, 8, -15, {
    s: [1.8, 1.8, 1.8]
  });

  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    fog: false
  });
  const clouds = [];
  [
    [-8, 7.5, -13, 1.1, 0.2],
    [7, 8.2, -14, 1.3, 1.4],
    [-1, 9, -16, 0.9, 2.2],
    [10, 6.8, -10, 0.8, 3.1]
  ].forEach((data) => {
    const c = grp(root, data[0], data[1], data[2], 0);
    c.userData.baseX = data[0];
    c.userData.phase = data[4];
    [
      [0, 0, 0, 1], [-0.55, -0.05, 0.1, 0.7],
      [0.55, -0.08, 0.05, 0.75], [0.1, 0.25, 0, 0.65]
    ].forEach((p) => {
      put(c, new THREE.SphereGeometry(0.55, 12, 10), cloudMat, p[0], p[1], p[2], {
        s: [p[3] * data[3], p[3] * data[3] * 0.65, p[3] * data[3]]
      });
    });
    clouds.push(c);
  });

  addEasterFence(root);

  const pathMat = stdMat(0xe8d2b0, { roughness: 0.88 });
  for (let i = 0; i < 3; i++) {
    const z = 5.8 + i * 0.25;
    const x = Math.sin(i * 1.7) * 0.35;
    put(root, new THREE.CylinderGeometry(0.42, 0.46, 0.08, 12), pathMat, x, GROUND_Y + 0.04, z, {
      s: [1, 1, 0.72], ry: i * 0.37
    });
  }
  for (let i = 0; i < 4; i++) {
    put(root, new THREE.CylinderGeometry(0.38, 0.42, 0.08, 12), pathMat, Math.sin(i) * 0.3, GROUND_Y + 0.04, -5.8 - i * 0.62, {
      s: [1, 1, 0.72], ry: i * 0.5
    });
  }

  const eggMats = [
    (() => { const mm = stdMat(0xffffff, { roughness: 0.42 }); mm.map = easterEggTexture('stripes'); return mm; })(),
    (() => { const mm = stdMat(0xffffff, { roughness: 0.42 }); mm.map = easterEggTexture('dots'); return mm; })(),
    (() => { const mm = stdMat(0xffffff, { roughness: 0.42 }); mm.map = easterEggTexture('zigzag'); return mm; })(),
    (() => { const mm = stdMat(0xffffff, { roughness: 0.42 }); mm.map = easterEggTexture('flowers'); return mm; })()
  ];
  const weaveMat = stdMat(0xffffff, { roughness: 0.85 });
  weaveMat.map = easterWeaveTexture();

  addEasterBasket(root, -6.25, 3.7, eggMats, weaveMat, 1.15);
  addEasterBasket(root, 6.25, 3.4, eggMats, weaveMat, 1.1);
  addEasterBasket(root, -6.4, -3.9, eggMats, weaveMat, 1.05);
  addEasterBasket(root, 6.4, -4.2, eggMats, weaveMat, 1.0);

  [
    [-5.8, 5.6, 0], [5.9, 5.4, 1], [-5.9, -5.5, 2], [5.8, -5.6, 3],
    [-5.7, 4.5, 3], [5.7, 4.3, 0], [-6.8, 0.8, 1], [6.8, -0.8, 2]
  ].forEach((e, i) => {
    addEasterEgg(root, e[0], GROUND_Y + 0.43, e[1], eggMats[e[2]], 1.0, i * 0.7);
  });

  const bunnies = [];
  [
    [-6.4, 4.9, 1.05], [6.4, 4.6, 0.95],
    [-6.8, -4.8, 1.0], [6.8, -4.5, 0.9]
  ].forEach((spot, i) => {
    const ry = Math.atan2(-spot[0], 9.6 - spot[1]);
    bunnies.push(addEasterBunny(root, spot[0], spot[1], ry, spot[2], hash(i, 21) * Math.PI * 2));
  });

  const flowers = [];
  [
    [-7.1, -1.8, 'tulip', 0xff6f9f],
    [-7.4, -0.9, 'daffodil', 0xffc94d],
    [7.1, -1.5, 'tulip', 0x9b7ede],
    [7.4, -0.7, 'daffodil', 0xff8fb1],
    [-5.9, 6.1, 'daffodil', 0xffd66e],
    [5.9, 6.1, 'tulip', 0xff7fa8],
    [-2.4, -6.3, 'tulip', 0xc9a7ff],
    [2.4, -6.3, 'daffodil', 0xffd66e]
  ].forEach((f, i) => {
    addEasterFlowerCluster(root, f[0], f[1], f[2], f[3], hash(i, 33) * Math.PI * 2)
      .forEach((flower) => flowers.push(flower));
  });

  const trees = [];
  [
    [-7.4, -6.4, 1.1, 0.2], [7.2, -6.8, 1.0, 1.7],
    [-8.3, 1.1, 0.9, 2.4], [8.3, 1.4, 0.85, 3.2]
  ].forEach((tree, i) => {
    trees.push(addEasterTree(root, tree[0], tree[1], tree[2], tree[3] + i * 0.1));
  });

  const butterflies = [];
  [
    [0xff6f9f, 0.2, -6.8, -1.5, 0.65, 0.32],
    [0x4fc3a1, 1.4, 6.8, 1.2, 0.7, 0.27],
    [0x9b7ede, 2.5, 0, -6.8, 1.0, 0.36],
    [0xffc94d, 3.8, -7.2, 2.8, 0.55, 0.24],
    [0xff8fb1, 5.1, 7.2, -3.0, 0.6, 0.3]
  ].forEach((b) => {
    butterflies.push(addEasterButterfly(root, b[0], b[1], b[2], b[3], b[4], b[5]));
  });

  addDrift(root, jobs, {
    count: 54,
    spread: 12,
    span: 5.5,
    y0: 6.0,
    mode: 'fall',
    color: 0xff9fc5,
    size: 0.12,
    opacity: 0.8,
    sprite: 'petal',
    speed: 0.28
  });

  jobs.push((t) => {
    bunnies.forEach((b) => {
      const p = b.userData.phase;
      const hop = Math.max(0, Math.sin(t * 2.1 + p));
      b.position.y = b.userData.baseY + hop * 0.13;
      b.rotation.z = Math.sin(t * 2.1 + p) * 0.025;
      b.userData.ears.forEach((ear, i) => {
        ear.rotation.z = ear.userData.baseZ + (i ? 1 : -1) * Math.sin(t * 7 + p) * 0.07;
      });
      b.userData.nose.scale.setScalar(1 + Math.sin(t * 9 + p) * 0.12);
    });

    flowers.forEach((f) => {
      f.rotation.z = Math.sin(t * 1.4 + f.userData.phase) * 0.06;
      f.rotation.x = Math.cos(t * 1.1 + f.userData.phase) * 0.035;
    });

    trees.forEach((tree) => {
      tree.rotation.z = Math.sin(t * 0.45 + tree.userData.phase) * 0.015;
      tree.rotation.x = Math.cos(t * 0.38 + tree.userData.phase) * 0.01;
    });

    clouds.forEach((cloud) => {
      cloud.position.x = cloud.userData.baseX + Math.sin(t * 0.08 + cloud.userData.phase) * 1.2;
    });

    butterflies.forEach((b) => {
      const u = b.userData;
      const a = t * u.speed + u.phase;
      b.position.set(
        u.cx + Math.cos(a) * u.radius,
        1.45 + Math.sin(t * 1.4 + u.phase) * 0.25,
        u.cz + Math.sin(a) * u.radius * 0.45
      );
      b.rotation.y = -a;
      const flap = Math.sin(t * 13 + u.phase) * 0.55;
      u.left.rotation.z = 0.25 + flap;
      u.right.rotation.z = -0.25 - flap;
    });
  });

  const skip = new Set();
  for (const bunny of bunnies) {
    const inner = new Set(bunny.userData.ears);
    inner.add(bunny.userData.nose);
    mergeStaticMeshes(bunny, inner, root);
    skip.add(bunny);
  }
  for (const flower of flowers) {
    mergeStaticMeshes(flower, new Set(), root);
    skip.add(flower);
  }
  for (const tree of trees) {
    mergeStaticMeshes(tree, new Set(), root);
    skip.add(tree);
  }
  for (const cloud of clouds) {
    mergeStaticMeshes(cloud, new Set(), root);
    skip.add(cloud);
  }
  for (const butterfly of butterflies) {
    mergeStaticMeshes(butterfly.userData.left, new Set(), root);
    mergeStaticMeshes(butterfly.userData.right, new Set(), root);
    mergeStaticMeshes(butterfly, new Set([butterfly.userData.left, butterfly.userData.right]), root);
    skip.add(butterfly);
  }
  mergeStaticMeshes(root, skip);
}

const EASTER_LOOK = {
  light: { color: 0xfff0c2, roughness: 0.55, metalness: 0.0, map: null },
  dark: { color: 0x4f9f8f, roughness: 0.5, metalness: 0.0, map: null },
  gold: { color: 0xffc857, roughness: 0.32, metalness: 0.55, map: null, emissive: 0xffb84d, emissiveIntensity: 0.18 },
  stone: { color: 0xf2a7c3, roughness: 0.72, metalness: 0.0, map: null },
  stoneDark: { color: 0x8f7fc4, roughness: 0.74, metalness: 0.0, map: null },
  wood: { color: 0xd98f4e, roughness: 0.68, metalness: 0.0, map: null },
  under: { color: 0x3f7f46, roughness: 0.8, metalness: 0.0, map: null }
};

const EASTER_LIGHTS = {
  'light-hemi': { color: 0xfff4e0, ground: 0x6fa66f, intensity: 0.55 },
  'light-key': { color: 0xfff0c0, intensity: 1.25 },
  'light-rim': { color: 0xffc4e1, intensity: 0.4 },
  'light-fill': { color: 0xbfe8ff, intensity: 0.3 },
  'light-dragon-rim': { color: 0xffb3d9, intensity: 0.4 },
  'light-dragon-fill': { color: 0xc8f0ff, intensity: 0.3 }
};

const EASTER_SKY = { background: 0x65b9e8, fog: 0x9fcfee, env: 0.65 };

// ---- autumn_golden_forest.js ----

function autumnTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function autumnMakeSkyTexture() {
  return sharedTexture('autumn-sky', paintAutumnSkyTexture);
}

function paintAutumnSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 1024);
  gradient.addColorStop(0.00, '#0d1030');
  gradient.addColorStop(0.16, '#19163d');
  gradient.addColorStop(0.32, '#352052');
  gradient.addColorStop(0.46, '#653052');
  gradient.addColorStop(0.58, '#9e3d48');
  gradient.addColorStop(0.70, '#d65a3c');
  gradient.addColorStop(0.82, '#f28a42');
  gradient.addColorStop(0.92, '#ffb85e');
  gradient.addColorStop(1.00, '#ffd98a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 1024);

  for (let i = 0; i < 18; i++) {
    const y = 300 + hash(i, 201) * 560;
    ctx.fillStyle = i % 2 ? 'rgba(255,170,105,0.055)' : 'rgba(35,20,65,0.07)';
    ctx.fillRect(0, y, 64, 3 + hash(i, 202) * 12);
  }
  return autumnTexture(canvas);
}

function autumnMakeBarkTexture() {
  return sharedTexture('autumn-bark', paintAutumnBarkTexture);
}

function paintAutumnBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#63402a';
  ctx.fillRect(0, 0, 256, 256);

  const colors = ['#332016', '#8a5735', '#a87542', '#472a1c', '#b08a58'];
  for (let i = 0; i < 240; i++) {
    const x = hash(i, 211) * 256;
    const y = hash(i, 212) * 256;
    const h = 20 + hash(i, 213) * 105;
    ctx.strokeStyle = colors[i % colors.length];
    ctx.lineWidth = 1 + hash(i, 214) * 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 7, y + h * 0.3, x - 5, y + h * 0.7, x + 2, y + h);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    ctx.strokeStyle = '#281711';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(hash(i, 221) * 256, hash(i, 222) * 256, 5, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const texture = autumnTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 3);
  return texture;
}

function autumnMakeGroundTexture() {
  return sharedTexture('autumn-ground', paintAutumnGroundTexture);
}

function paintAutumnGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4b3020';
  ctx.fillRect(0, 0, 1024, 1024);

  const soilColors = ['#5b3822', '#6b4528', '#3d2a1d', '#76502e', '#513522'];
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.18 + hash(i, 231) * 0.22;
    ctx.fillStyle = soilColors[i % soilColors.length];
    ctx.beginPath();
    ctx.ellipse(
      hash(i, 232) * 1024,
      hash(i, 233) * 1024,
      25 + hash(i, 234) * 95,
      15 + hash(i, 235) * 65,
      hash(i, 236) * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const leafColors = [
    '#a83b25', '#c65a28', '#d98a2b', '#e5b94f',
    '#7d3524', '#8f4b2c', '#b8462a', '#f0c45c',
    '#6f3928', '#c97532'
  ];
  for (let i = 0; i < 1900; i++) {
    const x = hash(i, 241) * 1024;
    const y = hash(i, 242) * 1024;
    const angle = hash(i, 243) * Math.PI * 2;
    const size = 4 + hash(i, 244) * 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.62 + hash(i, 245) * 0.34;
    ctx.fillStyle = leafColors[i % leafColors.length];
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.quadraticCurveTo(0, -size * 0.68, size, 0);
    ctx.quadraticCurveTo(0, size * 0.68, -size, 0);
    ctx.fill();
    ctx.strokeStyle = '#4b281b';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-size * 0.9, 0);
    ctx.lineTo(size * 0.9, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(size * 0.45, -size * 0.28);
    ctx.moveTo(0, 0);
    ctx.lineTo(size * 0.45, size * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 100; i++) {
    const x = hash(i, 251) * 1024;
    const y = hash(i, 252) * 1024;
    ctx.strokeStyle = i % 2 ? '#2f2118' : '#8a6238';
    ctx.lineWidth = 1 + hash(i, 253) * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (hash(i, 254) - 0.5) * 55, y + (hash(i, 255) - 0.5) * 55);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = i % 3 ? '#8b7962' : '#a28a68';
    ctx.beginPath();
    ctx.arc(hash(i, 261) * 1024, hash(i, 262) * 1024, 1 + hash(i, 263) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const texture = autumnTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.anisotropy = 4;
  return texture;
}

function autumnMakeRadialTexture(inner, outer) {
  return sharedTexture('autumn-radial:' + inner + '|' + outer, () => paintAutumnRadialTexture(inner, outer));
}

function paintAutumnRadialTexture(inner, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.32, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return autumnTexture(canvas);
}

function autumnMakeCloudTexture() {
  return sharedTexture('autumn-cloud', paintAutumnCloudTexture);
}

function paintAutumnCloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const blobs = [
    [55, 72, 48], [105, 55, 58], [158, 65, 52], [202, 78, 38], [128, 88, 70]
  ];
  blobs.forEach((blob) => {
    const gradient = ctx.createRadialGradient(blob[0], blob[1], 0, blob[0], blob[1], blob[2]);
    gradient.addColorStop(0, 'rgba(255,190,145,0.52)');
    gradient.addColorStop(0.45, 'rgba(210,105,95,0.25)');
    gradient.addColorStop(1, 'rgba(90,45,85,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 128);
  });
  return autumnTexture(canvas);
}

function autumnMakeFoliageGeometry() {
  const positions = [];
  for (let i = 0; i < 26; i++) {
    const angle = hash(i, 301) * Math.PI * 2;
    const radius = 0.08 + hash(i, 302) * 0.40;
    const cx = Math.cos(angle) * radius;
    const cy = (hash(i, 303) - 0.5) * 0.38;
    const cz = Math.sin(angle) * radius;
    const size = 0.15 + hash(i, 304) * 0.13;
    const tilt = (hash(i, 305) - 0.5) * 1.2;
    const ux = Math.cos(angle);
    const uz = Math.sin(angle);
    const vx = -uz;
    const vz = ux;

    const tip1 = [cx + ux * size, cy + tilt * size, cz + uz * size];
    const tip2 = [cx - ux * size, cy - tilt * size, cz - uz * size];
    const side1 = [cx + vx * size * 0.48, cy + 0.025, cz + vz * size * 0.48];
    const side2 = [cx - vx * size * 0.48, cy - 0.025, cz - vz * size * 0.48];

    positions.push(
      tip1[0], tip1[1], tip1[2], side1[0], side1[1], side1[2], tip2[0], tip2[1], tip2[2],
      tip1[0], tip1[1], tip1[2], tip2[0], tip2[1], tip2[2], side2[0], side2[1], side2[2]
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function autumnBranch(parent, a, b, r1, r2, material) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const length = direction.length();
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r2, r1, length, 7),
    material
  );
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  parent.add(mesh);
  return mesh;
}

function addAutumnTree(root, geos, mats, x, z, scale, variant, phase) {
  const tree = grp(root, x, GROUND_Y, z, hash(variant + 3, 311) * Math.PI * 2);
  tree.scale.setScalar(scale);
  tree.userData.phase = phase;

  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * Math.PI * 2 + variant * 0.2;
    autumnBranch(
      tree,
      new THREE.Vector3(0, 0.12, 0),
      new THREE.Vector3(Math.cos(angle) * 0.68, 0.025, Math.sin(angle) * 0.68),
      0.12, 0.035, mats.bark
    );
  }

  autumnBranch(tree, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 1.05, 0), 0.28, 0.22, mats.bark);
  autumnBranch(tree, new THREE.Vector3(0.05, 0.95, 0), new THREE.Vector3(-0.08, 2.0, 0.04), 0.22, 0.15, mats.bark);
  autumnBranch(tree, new THREE.Vector3(-0.08, 1.9, 0.04), new THREE.Vector3(0.04, 2.85, 0), 0.15, 0.065, mats.bark);

  const palette = variant === 0
    ? [mats.leafRed, mats.leafOrange, mats.leafGold]
    : [mats.leafGold, mats.leafOrange, mats.leafRed];

  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * Math.PI * 2 + variant * 0.35;
    const reach = 1.0 + hash(i, 321 + variant) * 0.35;
    const start = new THREE.Vector3(0, 1.15 + (i % 3) * 0.35, 0);
    const end = new THREE.Vector3(
      Math.cos(angle) * reach,
      2.25 + hash(i, 322) * 0.65,
      Math.sin(angle) * reach
    );
    autumnBranch(tree, start, end, 0.14, 0.07, mats.bark);

    const mid = start.clone().lerp(end, 0.58);
    mid.y += 0.18;
    const sideEnd = end.clone().add(new THREE.Vector3(
      Math.cos(angle + 0.8) * 0.45,
      0.35,
      Math.sin(angle + 0.8) * 0.45
    ));
    autumnBranch(tree, mid, sideEnd, 0.07, 0.025, mats.bark);

    const tip = end.clone().add(new THREE.Vector3(
      Math.cos(angle) * 0.25,
      0.35,
      Math.sin(angle) * 0.25
    ));
    autumnBranch(tree, end, tip, 0.07, 0.02, mats.bark);

    [tip, sideEnd, end].forEach((point, j) => {
      for (let k = 0; k < 2; k++) {
        const offsetAngle = hash(i * 7 + j * 2 + k, 331) * Math.PI * 2;
        const radius = 0.10 + hash(i * 7 + j * 2 + k, 332) * 0.20;
        put(
          tree, geos.foliage, palette[(i + j + k) % palette.length],
          point.x + Math.cos(offsetAngle) * radius,
          point.y + (k - 0.5) * 0.16,
          point.z + Math.sin(offsetAngle) * radius,
          {
            s: [0.95 + hash(k, 333) * 0.35, 0.58 + hash(k, 334) * 0.22, 0.95],
            rx: hash(k, 335) * 0.7,
            ry: offsetAngle,
            rz: (hash(k, 336) - 0.5) * 0.8
          }
        );
      }
    });
  }

  for (let i = 0; i < 5; i++) {
    const angle = i / 5 * Math.PI * 2;
    put(
      tree, geos.foliage, palette[i % palette.length],
      Math.cos(angle) * 0.42,
      2.95 + (i % 2) * 0.20,
      Math.sin(angle) * 0.42,
      {
        s: [1.15, 0.68, 1.05],
        rx: hash(i, 341) * 0.5,
        ry: angle,
        rz: hash(i, 342) * 0.4
      }
    );
  }
  return tree;
}

function addAutumnLantern(root, mats, radialTexture, x, z, phase) {
  const group = grp(root, x, GROUND_Y, z, 0);
  put(group, new THREE.CylinderGeometry(0.16, 0.22, 0.12, 8), mats.brass, 0, 0.06, 0);
  put(group, new THREE.CylinderGeometry(0.07, 0.10, 1.35, 8), mats.wood, 0, 0.68, 0);
  put(group, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), mats.brass, 0, 1.18, 0);
  put(group, new THREE.BoxGeometry(0.38, 0.08, 0.38), mats.brass, 0, 1.30, 0);

  const glass = new THREE.MeshBasicMaterial({
    color: 0xffc06a,
    transparent: true,
    opacity: 0.88
  });
  put(group, new THREE.BoxGeometry(0.27, 0.38, 0.27), glass, 0, 1.53, 0);

  [[-0.16, -0.16], [-0.16, 0.16], [0.16, -0.16], [0.16, 0.16]].forEach((corner) => {
    put(group, new THREE.BoxGeometry(0.035, 0.48, 0.035), mats.brass, corner[0], 1.53, corner[1]);
  });
  put(group, new THREE.ConeGeometry(0.31, 0.25, 4), mats.brass, 0, 1.90, 0, { ry: Math.PI / 4 });
  put(group, new THREE.TorusGeometry(0.10, 0.018, 6, 16), mats.brass, 0, 2.06, 0, { rx: Math.PI / 2 });

  const light = new THREE.PointLight(0xffa64d, 18, 8, 2);
  light.position.set(0, 1.55, 0);
  group.add(light);

  const poolMaterial = new THREE.MeshBasicMaterial({
    map: radialTexture,
    color: 0xffa64d,
    transparent: true,
    opacity: 0.30,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.8, 32), poolMaterial);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.025;
  group.add(pool);

  return { light, glass, pool: poolMaterial, phase };
}

function addAutumnRock(root, geos, mats, x, z, scale, salt) {
  const rock = grp(root, x, GROUND_Y, z, hash(salt, 351) * Math.PI * 2);
  put(rock, geos.rock, mats.stone, 0, 0.18 * scale, 0, {
    s: [scale, scale * 0.75, scale],
    rx: hash(salt, 352) * 0.4,
    ry: hash(salt, 353) * Math.PI
  });
  put(rock, geos.rock, mats.moss, 0, 0.38 * scale, 0, {
    s: [scale * 0.75, scale * 0.22, scale * 0.75],
    ry: hash(salt, 354) * Math.PI
  });
}

function addAutumnFern(root, geos, mats, x, z, scale, salt) {
  const fern = grp(root, x, GROUND_Y, z, hash(salt, 361) * Math.PI * 2);
  fern.scale.setScalar(scale);
  for (let i = 0; i < 10; i++) {
    const angle = i / 10 * Math.PI * 2;
    put(
      fern, geos.fernFrond, mats.fern,
      Math.sin(angle) * 0.22, 0.28, Math.cos(angle) * 0.22,
      {
        s: [1, 1, 0.55],
        rx: Math.cos(angle) * 0.85,
        ry: angle,
        rz: -Math.sin(angle) * 0.85
      }
    );
  }
}

function addAutumnMushroom(root, geos, mats, x, z, scale, amber, salt) {
  const mushroom = grp(root, x, GROUND_Y, z, hash(salt, 371) * Math.PI * 2);
  mushroom.scale.setScalar(scale);
  for (let k = 0; k < 3; k++) {
    const ox = (k - 1) * 0.16;
    const oz = (k % 2) * 0.12;
    const h = 0.8 + hash(k + salt, 372) * 0.4;
    put(mushroom, geos.mushStem, mats.mushStem, ox, 0.14 * h, oz, { s: [1, h, 1] });
    put(
      mushroom, geos.mushCap, amber ? mats.mushAmber : mats.mushRed,
      ox, 0.27 * h, oz, { s: [1, 0.8, 1] }
    );
    for (let i = 0; i < 3; i++) {
      const angle = i / 3 * Math.PI * 2 + salt;
      put(
        mushroom, geos.mushDot, mats.mushDot,
        ox + Math.cos(angle) * 0.10, 0.34 * h, oz + Math.sin(angle) * 0.10,
        { s: [0.7, 0.35, 0.7] }
      );
    }
  }
}

function addAutumnPumpkin(root, geos, mats, x, z, scale, salt) {
  const pumpkin = grp(root, x, GROUND_Y, z, hash(salt, 381) * Math.PI * 2);
  pumpkin.scale.setScalar(scale);
  put(pumpkin, geos.pumpkin, mats.pumpkin, 0, 0.25, 0, { s: [1.15, 0.85, 1] });
  for (let i = 0; i < 4; i++) {
    put(pumpkin, geos.pumpkinRib, mats.pumpkinRib, 0, 0.25, 0, { ry: i * Math.PI / 4 });
  }
  put(pumpkin, new THREE.CylinderGeometry(0.035, 0.05, 0.18, 6), mats.stem, 0, 0.52, 0, { rz: 0.18 });
}

function addAutumnPumpkinCluster(root, geos, mats, x, z, scale, salt) {
  for (let i = 0; i < 3; i++) {
    const angle = i / 3 * Math.PI * 2 + salt;
    addAutumnPumpkin(
      root, geos, mats,
      x + Math.cos(angle) * 0.34,
      z + Math.sin(angle) * 0.34,
      scale * (0.72 + hash(i + salt, 382) * 0.28),
      salt + i
    );
  }
}

function addAutumnWall(root, mats, x, z, rotation) {
  const wall = grp(root, x, GROUND_Y, z, rotation);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const px = (col - 2.5) * 0.72 + (row % 2) * 0.18;
      put(
        wall, new THREE.BoxGeometry(0.68, 0.30, 0.42), mats.stone,
        px, 0.18 + row * 0.32, 0,
        { ry: (hash(col + row * 7, 391) - 0.5) * 0.08 }
      );
      if (hash(col + row * 11, 392) > 0.42) {
        put(wall, new THREE.BoxGeometry(0.48, 0.07, 0.34), mats.moss, px, 0.34 + row * 0.32, 0);
      }
    }
  }
}

function addAutumnFence(root, mats) {
  const fence = grp(root, 0, GROUND_Y, -6.7, 0);
  const segments = [[-7, -5, -3], [3, 5, 7]];
  segments.forEach((xs, segmentIndex) => {
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i];
      put(fence, new THREE.BoxGeometry(0.16, 1.25, 0.16), mats.wood, x, 0.62, 0, {
        rz: (hash(x + 8 + segmentIndex, 401) - 0.5) * 0.06
      });
      if (i < xs.length - 1) {
        const next = xs[i + 1];
        put(fence, new THREE.BoxGeometry(next - x, 0.10, 0.10), mats.wood, (x + next) / 2, 0.45, 0, {
          rz: (hash(x + 8, 402) - 0.5) * 0.08
        });
        put(fence, new THREE.BoxGeometry(next - x, 0.09, 0.09), mats.wood, (x + next) / 2, 0.85, 0, {
          rz: (hash(x + 8, 403) - 0.5) * 0.08
        });
      }
    }
  });
}

function buildAutumn(root, jobs) {
  addGround(root, 0x4b3020);

  const skyTexture = autumnMakeSkyTexture();
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(27, 48, 32),
    new THREE.MeshBasicMaterial({
      map: skyTexture,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    })
  );
  skyMesh.renderOrder = -20;
  skyMesh.userData.role = 'sky';
  root.add(skyMesh);

  const sunPosition = new THREE.Vector3(-5.5, 2.6, -18);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: autumnMakeRadialTexture('rgba(255,220,140,0.95)', 'rgba(255,120,50,0)'),
    color: 0xffb45c,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  }));
  halo.position.copy(sunPosition);
  halo.scale.set(8.5, 8.5, 1);
  halo.renderOrder = -15;
  root.add(halo);

  const horizonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: autumnMakeRadialTexture('rgba(255,170,90,0.42)', 'rgba(120,45,70,0)'),
    color: 0xff8a4a,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  }));
  horizonGlow.position.set(-4, 1.4, -20);
  horizonGlow.scale.set(18, 5, 1);
  horizonGlow.renderOrder = -16;
  root.add(horizonGlow);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false })
  );
  sun.position.copy(sunPosition);
  sun.renderOrder = -14;
  root.add(sun);

  const cloudTexture = autumnMakeCloudTexture();
  [
    [-8, 6.2, -16, 8.0, 2.2, 0xff9a78],
    [7, 7.0, -17, 9.0, 2.5, 0xd87570],
    [0, 8.5, -19, 7.0, 1.8, 0x9a6688],
    [-2, 4.8, -18, 10.0, 1.5, 0xffb06a]
  ].forEach((cloud) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTexture,
      color: cloud[5],
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      fog: false
    }));
    sprite.position.set(cloud[0], cloud[1], cloud[2]);
    sprite.scale.set(cloud[3], cloud[4], 1);
    sprite.renderOrder = -13;
    root.add(sprite);
  });

  const barkTexture = autumnMakeBarkTexture();
  const groundTexture = autumnMakeGroundTexture();
  const carpet = new THREE.Mesh(
    new THREE.CircleGeometry(16.2, 64),
    (() => { const gm = stdMat(0xffffff, { roughness: 0.96 }); gm.map = groundTexture; return gm; })()
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = GROUND_Y + 0.015;
  root.add(carpet);

  const geos = {
    foliage: autumnMakeFoliageGeometry(),
    rock: new THREE.DodecahedronGeometry(0.5, 0),
    fernFrond: new THREE.ConeGeometry(0.09, 0.75, 5),
    mushStem: new THREE.CylinderGeometry(0.045, 0.06, 0.28, 7),
    mushCap: new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    mushDot: new THREE.SphereGeometry(0.035, 6, 4),
    pumpkin: new THREE.SphereGeometry(0.28, 16, 12),
    pumpkinRib: new THREE.TorusGeometry(0.27, 0.018, 6, 24),
    acorn: new THREE.SphereGeometry(0.07, 8, 6),
    acornCap: new THREE.SphereGeometry(0.075, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    pathStone: new THREE.CylinderGeometry(0.42, 0.48, 0.08, 7)
  };

  const mats = {
    bark: (() => { const bm = stdMat(0xffffff, { roughness: 0.92 }); bm.map = barkTexture; return bm; })(),
    wood: stdMat(0x6b4226, { roughness: 0.85 }),
    brass: stdMat(0xa87532, { metalness: 0.8, roughness: 0.32 }),
    stone: stdMat(0x7b6a58, { roughness: 0.95, flatShading: true }),
    moss: stdMat(0x5d6b32, { roughness: 1, flatShading: true }),
    fern: stdMat(0x7a7a2e, { roughness: 0.9, flatShading: true }),
    leafRed: stdMat(0xb32b24, { roughness: 0.82, flatShading: true, side: THREE.DoubleSide, emissive: 0x2a0800, emissiveIntensity: 0.12 }),
    leafOrange: stdMat(0xd65a24, { roughness: 0.82, flatShading: true, side: THREE.DoubleSide, emissive: 0x2a0800, emissiveIntensity: 0.12 }),
    leafGold: stdMat(0xe5a936, { roughness: 0.82, flatShading: true, side: THREE.DoubleSide, emissive: 0x2a1400, emissiveIntensity: 0.12 }),
    mushStem: stdMat(0xe6c79a, { roughness: 0.9 }),
    mushRed: stdMat(0xb63a2a, { roughness: 0.72 }),
    mushAmber: stdMat(0xd88a2a, { roughness: 0.72 }),
    mushDot: stdMat(0xffe0b0, { roughness: 0.8 }),
    pumpkin: stdMat(0xd66a24, { roughness: 0.72 }),
    pumpkinRib: stdMat(0xa94719, { roughness: 0.8 }),
    stem: stdMat(0x4c3520, { roughness: 0.95 }),
    acorn: stdMat(0xa86a32, { roughness: 0.8 }),
    acornCap: stdMat(0x4b3020, { roughness: 0.95 })
  };

  const trees = [];
  trees.push(addAutumnTree(root, geos, mats, -7.2, -3.8, 1.05, 0, 0.2));
  trees.push(addAutumnTree(root, geos, mats, 7.2, -3.8, 1.00, 1, 1.7));
  trees.push(addAutumnTree(root, geos, mats, -8.2, 0.8, 0.90, 1, 3.1));
  trees.push(addAutumnTree(root, geos, mats, 8.2, 0.8, 0.95, 0, 4.4));
  trees.push(addAutumnTree(root, geos, mats, -7.4, -6.6, 0.92, 0, 2.4));
  trees.push(addAutumnTree(root, geos, mats, 7.4, -6.6, 0.92, 1, 5.2));

  const radialTexture = autumnMakeRadialTexture('rgba(255,210,130,0.75)', 'rgba(255,140,50,0)');
  const lanterns = [];
  [
    [-5.9, -5.9], [5.9, -5.9], [-6.2, -1.8], [6.2, -1.8]
  ].forEach((position, index) => {
    lanterns.push(addAutumnLantern(root, mats, radialTexture, position[0], position[1], index * 1.9));
  });

  addAutumnWall(root, mats, -7.4, 0.2, Math.PI / 2);
  addAutumnWall(root, mats, 7.4, 0.2, Math.PI / 2);
  addAutumnFence(root, mats);

  const pathMaterials = [
    stdMat(0x8a7964, { roughness: 0.95, flatShading: true }),
    stdMat(0x6f6254, { roughness: 0.95, flatShading: true }),
    stdMat(0x9a8268, { roughness: 0.95, flatShading: true })
  ];
  for (let i = 0; i < 18; i++) {
    const x = -8 + i * 0.94;
    const z = -6.1 + Math.sin(x * 0.55) * 0.25;
    put(root, geos.pathStone, pathMaterials[i % pathMaterials.length], x, GROUND_Y + 0.04, z, {
      s: [0.8 + hash(i, 411) * 0.4, 1, 0.8 + hash(i, 412) * 0.4],
      ry: hash(i, 413) * Math.PI
    });
  }

  [
    [-5.8, -1.2, 1.0], [5.9, 1.0, 0.9], [-6.4, 2.8, 1.2],
    [6.5, 2.6, 1.0], [-3.2, -6.2, 0.85], [3.4, -6.3, 1.1]
  ].forEach((rock, index) => addAutumnRock(root, geos, mats, rock[0], rock[1], rock[2], index + 1));

  [
    [-6.2, -4.8, 1.0], [6.3, -4.6, 0.9], [-7.0, 3.4, 1.1],
    [7.1, 3.5, 1.0], [-2.8, -6.0, 0.8], [3.0, -6.1, 0.9]
  ].forEach((fern, index) => addAutumnFern(root, geos, mats, fern[0], fern[1], fern[2], index + 1));

  [
    [-6.1, -4.4, 1.0, false], [6.2, -4.2, 0.9, true],
    [-7.1, 3.0, 1.1, true], [7.0, 3.1, 1.0, false],
    [-4.8, -5.8, 0.8, true], [4.9, -5.9, 0.85, false]
  ].forEach((mushroom, index) => {
    addAutumnMushroom(root, geos, mats, mushroom[0], mushroom[1], mushroom[2], mushroom[3], index);
  });

  [
    [-5.6, -5.6, 1.0], [5.7, -5.5, 0.9], [-7.2, -0.8, 1.1],
    [7.3, -0.5, 0.95], [2.8, -6.4, 0.8]
  ].forEach((pumpkin, index) => {
    addAutumnPumpkinCluster(root, geos, mats, pumpkin[0], pumpkin[1], pumpkin[2], index);
  });

  [
    [-5.4, -2.0], [5.5, -2.1], [-6.5, 1.2], [6.6, 1.4],
    [-2.5, -6.0], [2.6, -6.1], [-4.2, -5.8], [4.3, -5.9]
  ].forEach((spot, index) => {
    const acorn = grp(root, spot[0], GROUND_Y, spot[1], hash(index, 421) * Math.PI * 2);
    put(acorn, geos.acorn, mats.acorn, 0, 0.06, 0, { s: [1, 1.25, 1] });
    put(acorn, geos.acornCap, mats.acornCap, 0, 0.12, 0, { s: [1, 0.55, 1] });
  });

  addFlatRing(root, 5.25, 0.035, 0xffb347, -0.44);
  addFlatRing(root, 6.15, 0.025, 0xd96b32, -0.46);

  addDrift(root, jobs, {
    count: 90, spread: 15, span: 5, y0: 0.2, mode: 'fall',
    color: 0xff8a3d, size: 0.13, opacity: 0.9, sprite: 'leaf', glow: false, speed: 0.55
  });
  addDrift(root, jobs, {
    count: 48, spread: 13, span: 2.4, y0: 0.1, mode: 'swirl',
    color: 0xffc45e, size: 0.10, opacity: 0.85, sprite: 'leaf', glow: false, speed: 0.8
  });
  addDrift(root, jobs, {
    count: 54, spread: 14, span: 2.8, y0: 0.3, mode: 'fly',
    color: 0xffd27a, size: 0.09, opacity: 0.85, sprite: 'ember', glow: true, speed: 0.45
  });

  jobs.push((t) => {
    trees.forEach((tree) => {
      const phase = tree.userData.phase;
      tree.rotation.z = Math.sin(t * 0.55 + phase) * 0.018;
      tree.rotation.x = Math.cos(t * 0.43 + phase) * 0.012;
    });
    lanterns.forEach((lantern) => {
      const flicker =
        Math.sin(t * 6.2 + lantern.phase) * 0.5 +
        Math.sin(t * 11.7 + lantern.phase * 2) * 0.25;
      lantern.light.intensity = 18 + flicker * 4;
      lantern.glass.opacity = 0.80 + flicker * 0.14;
      lantern.pool.opacity = 0.27 + flicker * 0.10;
    });
  });

  const skip = new Set();
  for (const tree of trees) {
    mergeStaticMeshes(tree, new Set(), root);
    skip.add(tree);
  }
  mergeStaticMeshes(root, skip);
}

const AUTUMN_LOOK = {
  light: { color: 0xf2d39a, roughness: 0.55, metalness: 0.05, map: null },
  dark: { color: 0x2a1830, roughness: 0.48, metalness: 0.08, map: null },
  gold: {
    color: 0xd99a3d, roughness: 0.28, metalness: 0.85, map: null,
    emissive: 0x6b2f08, emissiveIntensity: 0.35
  },
  stone: { color: 0x8a6a4a, roughness: 0.85, metalness: 0.02, map: null },
  stoneDark: { color: 0x4b3528, roughness: 0.88, metalness: 0.02, map: null },
  wood: { color: 0x5a3420, roughness: 0.70, metalness: 0.05, map: null },
  under: { color: 0x24140f, roughness: 0.90, metalness: 0.02, map: null }
};

const AUTUMN_LIGHTS = {
  'light-hemi': { color: 0xffc47a, ground: 0x2b2440, intensity: 1.1 },
  'light-key': { color: 0xffb15c, intensity: 2.8 },
  'light-rim': { color: 0xff7a3c, intensity: 1.5 },
  'light-fill': { color: 0x8ea0ff, intensity: 0.55 },
  'light-dragon-rim': { color: 0xffa64d, intensity: 1.0 },
  'light-dragon-fill': { color: 0x7f8fff, intensity: 0.45 }
};

const AUTUMN_SKY = {
  background: 0x17132f,
  fog: 0x6a3540,
  env: 0.9
};

LOOKS.halloween_pumpkin_patch = HALLOWEEN_LOOK;
LOOKS.easter_spring_garden = EASTER_LOOK;
LOOKS.autumn_golden_forest = AUTUMN_LOOK;
LIGHTS.halloween_pumpkin_patch = HALLOWEEN_LIGHTS;
LIGHTS.easter_spring_garden = EASTER_LIGHTS;
LIGHTS.autumn_golden_forest = AUTUMN_LIGHTS;
SKY.halloween_pumpkin_patch = HALLOWEEN_SKY;
SKY.easter_spring_garden = EASTER_SKY;
SKY.autumn_golden_forest = AUTUMN_SKY;
BUILDS.halloween_pumpkin_patch = buildHalloween;
BUILDS.easter_spring_garden = buildEaster;
BUILDS.autumn_golden_forest = buildAutumn;
