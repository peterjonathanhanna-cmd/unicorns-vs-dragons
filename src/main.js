import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { addBoard } from './board.js';
import { isTouchDevice } from './config.js';
import { loadTemplates, placeStartingPieces, tickPieces, verifySetup } from './pieces.js';
import { attachPlay, finishFrame, prepareFrame, refit, tickPlay } from './play.js';

const shot = new URLSearchParams(location.search).has('genex-shot');
const touchDevice = isTouchDevice();

function cappedPixelRatio() {
  const ratio = window.devicePixelRatio || 1;
  if (touchDevice) {
    const shortSide = Math.min(window.innerWidth, window.innerHeight);
    return Math.min(ratio, shortSide <= 600 ? 1 : 1.25);
  }
  return Math.min(ratio, 2);
}

const renderer = new THREE.WebGLRenderer({
  antialias: !touchDevice,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(cappedPixelRatio());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x110c16);
scene.fog = new THREE.Fog(0x110c16, 13, 30);

const camera = new THREE.PerspectiveCamera(
  40,
  window.innerWidth / window.innerHeight,
  0.1,
  80,
);
// White sits on +Z. The default view looks back from that side.
camera.position.set(0, 7.6, 9.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.15, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 8;
controls.maxDistance = 48;
controls.minPolarAngle = 0.34;
// Stay above the board: polar angle is measured from straight up, and π/2 is level.
controls.maxPolarAngle = Math.PI / 2 - 0.18;
controls.update();

addLights(scene);
addEnvironment(renderer, scene);
const motes = addHall(scene);
addBoard(scene, renderer);

const pieces = [];
window.__chess = { scene, camera, pieces };

layout();
window.addEventListener('resize', layout);
bindMenuToggle();

const templates = await loadTemplates(setProgress);
pieces.push(...placeStartingPieces(scene, templates));
setProgress(1, 'Ready');
verifySetup(pieces, camera, controls);
window.__chess = attachPlay({
  scene,
  camera,
  controls,
  dom: renderer.domElement,
  pieces,
  templates,
});
hideLoading();

let lastFrame = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const delta = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  driftMotes(motes, now * 0.001);
  prepareFrame(camera);
  controls.update();
  tickPlay(now);
  tickPieces(pieces, delta);
  finishFrame(camera, now);
  renderer.render(scene, camera);
});

function addLights(scene) {
  const hemi = new THREE.HemisphereLight(0xc9c2e4, 0x3a2618, 0.55);
  hemi.name = 'light-hemi';
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffd2a8, 2.45);
  key.name = 'light-key';
  key.position.set(5.2, 11, 7.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 30;
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -9;
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.02;
  key.target.position.set(0, 0, 0);
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(0x93b4ff, 1.45);
  rim.name = 'light-rim';
  rim.position.set(-6.5, 6.2, -7.4);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xffe6cc, 0.32);
  fill.name = 'light-fill';
  fill.position.set(-3.2, 3.4, 6);
  scene.add(fill);

  // Warm light in front of the dragon rank, so the dark models pick up
  // without lifting the unicorns on the near side.
  const dragonRim = new THREE.DirectionalLight(0xffb48a, 1.15);
  dragonRim.name = 'light-dragon-rim';
  dragonRim.position.set(-1.6, 4.4, -8.2);
  scene.add(dragonRim);
  // In front of the dragon rank only. Distance dies before the unicorns.
  const dragonFill = new THREE.PointLight(0xff9a55, 46, 4.8, 2);
  dragonFill.name = 'light-dragon-fill';
  dragonFill.position.set(0, 2.05, -2.55);
  scene.add(dragonFill);
}

function addEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  if ('environmentIntensity' in scene) scene.environmentIntensity = 0.42;
  room.dispose?.();
  pmrem.dispose();
}

function addHall(scene) {
  const hall = new THREE.Group();
  hall.name = 'hall';
  const stone = new THREE.MeshStandardMaterial({
    color: 0x17141c,
    roughness: 0.9,
    metalness: 0.06,
  });

  const floor = new THREE.Mesh(new THREE.CircleGeometry(18, 72), stone);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  hall.add(floor);

  const shaft = new THREE.CylinderGeometry(0.26, 0.34, 7.2, 8);
  const capGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.16, 8);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const x = Math.cos(angle) * 11.2;
    const z = Math.sin(angle) * 11.2;
    // White sits on +Z. That column stands between the default camera and
    // the board, so it is left out of the ring.
    if (z > 9 && Math.abs(x) < 3) continue;
    const group = new THREE.Group();
    const pillar = new THREE.Mesh(shaft, stone);
    pillar.position.y = 3.5;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    const cap = new THREE.Mesh(capGeo, stone);
    cap.position.y = 7.2;
    group.add(pillar, cap);
    group.position.set(x, 0, z);
    hall.add(group);

    const brazier = new THREE.PointLight(0xffb070, 0.7, 8, 2);
    brazier.position.set(Math.cos(angle) * 8.2, 1.3, Math.sin(angle) * 8.2);
    hall.add(brazier);
  }

  const count = 70;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 14;
    positions[i * 3 + 1] = 0.4 + Math.random() * 4.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const motes = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: 0xffe2b8,
      map: moteSprite(),
      size: 0.08,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  motes.userData.base = positions.slice();
  hall.add(motes);
  scene.add(hall);
  return motes;
}

function moteSprite() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
  gradient.addColorStop(0.42, 'rgba(255,255,255,0.4)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function driftMotes(motes, time) {
  const attr = motes.geometry.attributes.position;
  const base = motes.userData.base;
  for (let i = 0; i < attr.count; i += 1) {
    attr.setY(i, base[i * 3 + 1] + Math.sin(time * 0.35 + i) * 0.08);
  }
  attr.needsUpdate = true;
}

function layout() {
  const panel = document.getElementById('panel');
  const narrow = window.innerWidth < 760;
  // A collapsed menu is position:fixed, so offsetWidth stays 280px while it
  // slides away. Ignore it or the board keeps the old letterbox.
  const collapsed = document.body.classList.contains('menu-collapsed');
  const barW = !collapsed && !narrow && panel ? panel.offsetWidth : 0;
  const barH = !collapsed && narrow && panel ? panel.offsetHeight : 0;
  const width = Math.max(1, window.innerWidth - barW);
  const height = Math.max(1, window.innerHeight - barH);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(cappedPixelRatio());
  renderer.setSize(width, height);
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.left = '0';
  renderer.domElement.style.top = '0';
  refit();
}

function bindMenuToggle() {
  const panel = document.getElementById('panel');
  const minBtn = document.getElementById('panel-min');
  const reopenBtn = document.getElementById('menu-reopen');
  if (!panel || !minBtn || !reopenBtn) return;

  let settleTimer = 0;
  const settle = () => {
    window.clearTimeout(settleTimer);
    // 220ms CSS slide, plus a beat so the resize runs after the transition.
    settleTimer = window.setTimeout(layout, 280);
  };

  const setCollapsed = (collapsed) => {
    document.body.classList.toggle('menu-collapsed', collapsed);
    panel.setAttribute('aria-hidden', collapsed ? 'true' : 'false');
    if (collapsed) panel.setAttribute('inert', '');
    else panel.removeAttribute('inert');
    minBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    reopenBtn.hidden = !collapsed;
    reopenBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    layout();
    settle();
  };

  panel.addEventListener('transitionend', (event) => {
    if (event.target !== panel || event.propertyName !== 'transform') return;
    layout();
  });
  minBtn.addEventListener('click', () => setCollapsed(true));
  reopenBtn.addEventListener('click', () => setCollapsed(false));
}

function setProgress(ratio, label) {
  const fill = document.getElementById('load-fill');
  const text = document.getElementById('load-label');
  if (fill) fill.style.width = `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%`;
  if (text && label) text.textContent = label;
}

function hideLoading() {
  const el = document.getElementById('loading');
  if (!el) return;
  if (shot) {
    el.remove();
    return;
  }
  el.classList.add('done');
  el.addEventListener('transitionend', () => el.remove(), { once: true });
}


