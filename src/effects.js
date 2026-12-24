import * as THREE from 'three';

// Pooled instanced bursts. Glitter when a unicorn takes a dragon,
// an explosion when a dragon takes a unicorn. Sounds are synthesized.

const DOTS = 260;
const STARS = 90;
const DEBRIS = 42;
const SMOKE = 28;
const EMBERS = 36;
const TRAIL = 110;

const PINK = [0xff5fa2, 0xe090ff, 0xf0b429, 0xff8ec8, 0xc084fc, 0xf6c453];
const ROCK = [0x4a3028, 0x2a2220, 0x5c2a22, 0x3a2a28];
const RAINBOW = [0xff5fa2, 0xf0b429, 0x34d399, 0x60a5fa, 0xc084fc, 0xfb7185];
const GOLD = [0xffe08a, 0xf6c453, 0xfff4c8, 0xe8cc94];
const STYLES = ['plain', 'classic', 'rainbow', 'fire', 'stars', 'lightning'];

export function createEffects(scene) {
  const dots = makePool(scene, new THREE.SphereGeometry(0.09, 7, 6), sparkleMaterial(), DOTS);
  const stars = makePool(scene, starGeometry(), sparkleMaterial(), STARS);
  const rock = rockGeometry();
  const debris = makePool(scene, rock, chunkMaterial(), DEBRIS);
  const edges = makePool(scene, rock, edgeMaterial(), DEBRIS);
  // Hot shell first, dark rock after, so only the rim of the shell shows.
  edges.renderOrder = 2;
  debris.renderOrder = 4;
  const smoke = makePool(scene, new THREE.SphereGeometry(0.34, 8, 6), smokeMaterial(), SMOKE);
  const embers = makePool(scene, new THREE.SphereGeometry(0.1, 8, 6), additive(), EMBERS);
  const trails = makePool(scene, new THREE.SphereGeometry(0.07, 6, 5), additive(), TRAIL);
  const rings = [];
  for (let i = 0; i < 10; i += 1) rings.push(makeRing(scene));
  const bolts = [];
  for (let i = 0; i < 4; i += 1) bolts.push(makeBolt(scene));
  popRing._rings = rings;
  strikeBolt._bolts = bolts;
  const pools = [dots, stars, debris, edges, smoke, embers, trails];

  const fireball = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 24, 18),
    new THREE.MeshBasicMaterial({
      color: 0xffb04a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 18, 14),
    new THREE.MeshBasicMaterial({
      color: 0xfff4c8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  fireball.visible = false;
  core.visible = false;
  fireball.frustumCulled = false;
  core.frustumCulled = false;
  scene.add(fireball, core);

  const pinkLight = new THREE.PointLight(0xff5fa2, 0, 3.4, 2);
  const fireLight = new THREE.PointLight(0xff7a18, 0, 6.5, 2);
  const zapLight = new THREE.PointLight(0xc8e8ff, 0, 8, 2);
  pinkLight.visible = false;
  fireLight.visible = false;
  zapLight.visible = false;
  scene.add(pinkLight, fireLight, zapLight);

  const slots = {
    dot: fill(DOTS),
    star: fill(STARS),
    debris: fill(DEBRIS),
    smoke: fill(SMOKE),
    ember: fill(EMBERS),
    trail: fill(TRAIL),
  };
  const squashes = [];
  let lastTime = 0;
  let shakeUntil = 0;
  let shakeFrom = 0;
  let heldCamera = null;
  let muted = false;
  let audio = null;
  let bus = null;
  let level = 0.85;
  let last = null;
  let style = 'plain';
  let followMesh = null;
  let followAcc = 0;

  function play(kind, position, mesh) {
    if (kind !== 'glitter' && kind !== 'explosion') return false;
    last = kind;
    const origin = position.clone();
    origin.y += 0.36;
    if (mesh) {
      squashes.push({ mesh, kind, origin: origin.clone(), age: 0, life: 0.16 });
    } else {
      burst(kind, origin);
    }
    return true;
  }

  function burst(kind, origin) {
    if (style === 'rainbow') {
      burstRainbow(origin, kind);
      return;
    }
    if (style === 'fire') {
      burstFire(origin, kind);
      return;
    }
    if (style === 'stars') {
      burstStars(origin, kind);
      return;
    }
    if (style === 'lightning') {
      burstLightning(origin, kind);
      return;
    }
    if (style === 'classic') {
      burstClassic(kind, origin);
      return;
    }
    // Nothing bought yet: a quiet spark, so a purchased effect reads as a change.
    burstPlain(kind, origin);
  }

  function burstClassic(kind, origin) {
    if (kind === 'glitter') {
      spray(slots.dot, 150, origin, glitterDot);
      spray(slots.star, 72, origin, glitterStar);
      flash(pinkLight, origin, 0.22);
      chime();
      return;
    }
    origin.y += 0.2;
    spray(slots.debris, 36, origin, debrisChunk);
    spray(slots.smoke, 22, origin, smokePuff);
    spray(slots.ember, 30, origin, emberBit);
    fireball.position.copy(origin);
    core.position.copy(origin);
    fireball.visible = true;
    core.visible = true;
    fireball.scale.setScalar(1.15);
    core.scale.setScalar(1);
    fireball.material.opacity = 1;
    core.material.opacity = 1;
    flash(fireLight, origin, 4.5);
    shakeFrom = performance.now();
    shakeUntil = shakeFrom + 480;
    boom();
  }

  function burstPlain(kind, origin) {
    const at = origin.clone();
    if (kind === 'glitter') {
      spray(slots.dot, 42, at, plainDot);
      flash(pinkLight, at, 0.1);
      chime();
      return;
    }
    at.y += 0.08;
    spray(slots.smoke, 8, at, smokePuff);
    spray(slots.debris, 6, at, debrisChunk);
    flash(fireLight, at, 0.45);
    boom();
  }

  function burstRainbow(origin) {
    spray(slots.dot, 170, origin, rainbowDot);
    spray(slots.star, 60, origin, rainbowStar);
    popRing(origin, 0xff5fa2, 0.4, 2.6);
    popRing(origin, 0x60a5fa, 0.55, 3.1);
    flash(pinkLight, origin, 0.9);
    chime();
  }

  function burstFire(origin) {
    const at = origin.clone();
    at.y += 0.18;
    spray(slots.ember, 40, at, emberBit);
    spray(slots.smoke, 16, at, smokePuff);
    spray(slots.trail, 28, at, fireTrail);
    fireball.position.copy(at);
    core.position.copy(at);
    fireball.visible = true;
    core.visible = true;
    fireball.scale.setScalar(1.05);
    core.scale.setScalar(0.9);
    fireball.material.opacity = 1;
    core.material.opacity = 1;
    flash(fireLight, at, 5.2);
    shakeFrom = performance.now();
    shakeUntil = shakeFrom + 360;
    boom();
  }

  function burstStars(origin) {
    spray(slots.star, 80, origin, goldStar);
    spray(slots.dot, 90, origin, goldDot);
    popRing(origin, 0xffe08a, 0.35, 2.2);
    flash(pinkLight, origin, 0.55);
    chime();
  }

  function burstLightning(origin) {
    strikeBolt(origin);
    spray(slots.ember, 24, origin, zapBit);
    spray(slots.dot, 40, origin, zapBit);
    flash(zapLight, origin, 7);
    shakeFrom = performance.now();
    shakeUntil = shakeFrom + 220;
    zap();
  }

  function emitFollow(dt) {
    if (!followMesh || style === 'classic' || style === 'plain') return;
    followAcc += dt;
    const rate = style === 'lightning' ? 0.045 : 0.028;
    while (followAcc >= rate) {
      followAcc -= rate;
      const origin = followMesh.position.clone();
      origin.y += 0.32;
      if (style === 'rainbow') spray(slots.trail, 4, origin, rainbowTrail);
      else if (style === 'fire') spray(slots.trail, 5, origin, fireTrail);
      else if (style === 'stars') spray(slots.trail, 3, origin, starTrail);
      else if (style === 'lightning') spray(slots.trail, 3, origin, zapTrail);
    }
  }

  function tick(now) {
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;
    for (let i = squashes.length - 1; i >= 0; i -= 1) {
      const item = squashes[i];
      item.age += dt;
      const t = Math.min(1, item.age / item.life);
      const mesh = item.mesh;
      mesh.scale.set(1 + t * 0.45, Math.max(0.05, 1 - t * 0.92), 1 + t * 0.45);
      if (t < 1) continue;
      scene.remove(mesh);
      squashes.splice(i, 1);
      burst(item.kind, item.origin);
    }

    step(slots.dot, dt, now, false);
    step(slots.star, dt, now, false);
    step(slots.debris, dt, now, true);
    step(slots.smoke, dt, now, false);
    step(slots.ember, dt, now, false);
    write(dots, slots.dot);
    write(stars, slots.star);
    write(debris, slots.debris);
    write(edges, slots.debris, { scale: 1.16, tint: 0xff5a18 });
    write(smoke, slots.smoke);
    write(embers, slots.ember);
    emitFollow(dt);
    step(slots.trail, dt, now, false);
    write(trails, slots.trail);
    tickRings(dt);
    tickBolts(dt);

    if (fireball.visible) {
      fireball.scale.setScalar(Math.min(2.5, fireball.scale.x + dt * 1.35));
      core.scale.setScalar(Math.min(2.8, core.scale.x + dt * 2.1));
      fireball.material.opacity = Math.max(0, fireball.material.opacity - dt * 0.48);
      core.material.opacity = Math.max(0, core.material.opacity - dt * 0.7);
      core.position.copy(fireball.position);
      if (fireball.material.opacity <= 0.02) {
        fireball.visible = false;
        core.visible = false;
      }
    }
    fadeLight(pinkLight, dt * 4.5);
    fadeLight(fireLight, dt * 3.2);
    fadeLight(zapLight, dt * 6.5);
  }

  function restoreCamera(camera) {
    if (!heldCamera) return;
    camera.position.copy(heldCamera);
    heldCamera = null;
  }

  function shakeCamera(camera, now) {
    if (now > shakeUntil) return;
    const fade = (shakeUntil - now) / (shakeUntil - shakeFrom);
    const amp = 0.09 * fade * fade;
    heldCamera = camera.position.clone();
    camera.position.x += (Math.random() - 0.5) * amp;
    camera.position.y += (Math.random() - 0.5) * amp * 0.65;
  }

  function unlock() {
    if (!audio) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio = new Context();
    }
    if (audio.state === 'suspended') audio.resume();
  }

  function setMuted(next) {
    muted = next;
  }

  function setVolume(next) {
    level = Math.min(1, Math.max(0, next));
    if (bus) bus.gain.value = level * 1.75;
  }

  function output() {
    if (!bus) {
      bus = audio.createGain();
      bus.gain.value = level * 1.75;
      bus.connect(audio.destination);
    }
    return bus;
  }

  function setStyle(next) {
    style = STYLES.includes(next) ? next : 'plain';
  }

  function follow(mesh) {
    followMesh = mesh || null;
    followAcc = 0;
  }

  function unfollow() {
    followMesh = null;
  }

  return {
    play,
    tick,
    restoreCamera,
    shakeCamera,
    unlock,
    setMuted,
    setVolume,
    setStyle,
    follow,
    unfollow,
    get last() {
      return last;
    },
    get style() {
      return style;
    },
  };

  function chime() {
    if (muted || !audio) return;
    const t = audio.currentTime;
    noiseBurst(t, 0.07, 1800, 0.22);
    [880, 1318, 1760].forEach((freq, index) => {
      tone(freq, t + 0.04 + index * 0.07, 0.32, 0.11, 'sine');
    });
  }

  function boom() {
    if (muted || !audio) return;
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.55);
    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    osc.connect(gain);
    gain.connect(output());
    osc.start(t);
    osc.stop(t + 0.62);
    noiseBurst(t, 0.28, 400, 0.35);
  }

  function zap() {
    if (muted || !audio) return;
    const t = audio.currentTime;
    noiseBurst(t, 0.12, 4200, 0.28);
    tone(1400, t, 0.09, 0.12, 'square');
    tone(90, t, 0.18, 0.22, 'sawtooth');
  }

  function tone(freq, when, length, volume, type) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
    osc.connect(gain);
    gain.connect(output());
    osc.start(when);
    osc.stop(when + length + 0.02);
  }

  function noiseBurst(when, length, frequency, volume) {
    const rate = audio.sampleRate;
    const count = Math.floor(rate * length);
    const buffer = audio.createBuffer(1, count, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < count; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / count);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(output());
    source.start(when);
  }
}

function makePool(scene, geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const hidden = new THREE.Object3D();
  hidden.scale.setScalar(0.0001);
  hidden.updateMatrix();
  const color = new THREE.Color(1, 1, 1);
  for (let i = 0; i < count; i += 1) {
    mesh.setMatrixAt(i, hidden.matrix);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

function fill(count) {
  const items = [];
  for (let i = 0; i < count; i += 1) {
    items.push({
      alive: false,
      age: 0,
      life: 1,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      spin: new THREE.Quaternion(),
      axis: new THREE.Vector3(1, 0, 0),
      spinSpeed: 0,
      scale: 1,
      squash: new THREE.Vector3(1, 1, 1),
      grow: 0,
      gravity: 0,
      drag: 0,
      color: new THREE.Color(),
      phase: 0,
      twinkle: 0,
      glow: 1,
      floor: false,
    });
  }
  return items;
}

function spray(items, count, origin, init) {
  let left = count;
  for (const slot of items) {
    if (slot.alive) continue;
    slot.alive = true;
    slot.age = 0;
    slot.pos.copy(origin);
    init(slot);
    left -= 1;
    if (left <= 0) break;
  }
}

function plainDot(slot) {
  glitterDot(slot);
  slot.color.setHex(0xd5dee8);
  slot.scale *= 0.62;
  slot.life *= 0.6;
}

function glitterDot(slot) {
  const falling = Math.random() < 0.38;
  if (falling) {
    launch(slot, 1.75, 2.2, 0.12, 0.42);
    slot.vel.y = 0.35 + Math.random() * 0.7;
    slot.gravity = 1.05;
    slot.floor = true;
  } else {
    launch(slot, 1.6, 2.15, 0.25, 0.85);
    slot.gravity = 0.28;
    slot.floor = false;
  }
  slot.scale = 1.15 + Math.random() * 1.25;
  slot.twinkle = 1;
  slot.glow = 1;
  slot.sparkle = true;
  slot.color.setHex(PINK[Math.floor(Math.random() * PINK.length)]);
  scatter(slot, 0.06, 1.2);
}

function glitterStar(slot) {
  launch(slot, 1.65, 2.2, 0.18, 0.7);
  slot.gravity = 0.22;
  slot.scale = 2.1 + Math.random() * 1.5;
  slot.twinkle = 1;
  slot.glow = 1;
  slot.sparkle = true;
  faceCamera(slot);
  slot.color.setHex(PINK[Math.floor(Math.random() * PINK.length)]);
  scatter(slot, 0.1, 1.15);
}

function rainbowDot(slot) {
  glitterDot(slot);
  slot.color.setHex(RAINBOW[Math.floor(Math.random() * RAINBOW.length)]);
  slot.life = 1.4 + Math.random() * 0.7;
}

function rainbowStar(slot) {
  glitterStar(slot);
  slot.color.setHex(RAINBOW[Math.floor(Math.random() * RAINBOW.length)]);
}

function goldDot(slot) {
  glitterDot(slot);
  slot.color.setHex(GOLD[Math.floor(Math.random() * GOLD.length)]);
  slot.gravity = 0.15;
}

function goldStar(slot) {
  glitterStar(slot);
  slot.color.setHex(GOLD[Math.floor(Math.random() * GOLD.length)]);
  slot.scale *= 1.15;
}

function rainbowTrail(slot) {
  launch(slot, 0.45, 0.75, 0.05, 0.25);
  slot.gravity = 0.05;
  slot.scale = 0.7 + Math.random() * 0.6;
  slot.twinkle = 1;
  slot.sparkle = true;
  slot.color.setHex(RAINBOW[Math.floor(Math.random() * RAINBOW.length)]);
  slot.vel.y += 0.2;
}

function fireTrail(slot) {
  launch(slot, 0.4, 0.7, 0.08, 0.35);
  slot.gravity = -0.4;
  slot.scale = 0.9 + Math.random() * 0.9;
  slot.twinkle = 0.3;
  slot.color.setHex(Math.random() > 0.45 ? 0xff7a2a : 0xffe08a);
  slot.vel.y += 0.45;
}

function starTrail(slot) {
  launch(slot, 0.5, 0.9, 0.04, 0.2);
  slot.gravity = 0.08;
  slot.scale = 0.8 + Math.random() * 0.7;
  slot.twinkle = 1;
  slot.sparkle = true;
  slot.color.setHex(GOLD[Math.floor(Math.random() * GOLD.length)]);
}

function zapBit(slot) {
  launch(slot, 0.35, 0.7, 0.4, 1.6);
  slot.gravity = 0.4;
  slot.scale = 0.7 + Math.random() * 0.8;
  slot.twinkle = 1;
  slot.sparkle = true;
  slot.color.setHex(Math.random() > 0.5 ? 0xe0f2ff : 0x7dd3fc);
}

function zapTrail(slot) {
  launch(slot, 0.25, 0.45, 0.05, 0.3);
  slot.gravity = 0;
  slot.scale = 0.55 + Math.random() * 0.5;
  slot.twinkle = 1;
  slot.sparkle = true;
  slot.color.setHex(0xc8e8ff);
}

function debrisChunk(slot) {
  launch(slot, 1.6, 2.3, 0.8, 1.8);
  slot.vel.y += 2.0 + Math.random() * 2.2;
  slot.gravity = 2.6;
  slot.scale = 0.85 + Math.random() * 0.9;
  slot.squash.set(0.55 + Math.random() * 0.9, 0.45 + Math.random() * 0.7, 0.55 + Math.random() * 0.95);
  slot.spinSpeed = 3 + Math.random() * 8;
  slot.color.setHex(ROCK[Math.floor(Math.random() * ROCK.length)]);
  const spread = 0.12 + Math.random() * 0.22;
  const angle = Math.random() * Math.PI * 2;
  slot.pos.x += Math.cos(angle) * spread;
  slot.pos.z += Math.sin(angle) * spread;
  slot.pos.y += Math.random() * 0.18;
}

function faceCamera(slot) {
  const tilt = faceCamera._e || (faceCamera._e = new THREE.Euler());
  tilt.set(-0.68, 0, Math.random() * Math.PI * 2);
  slot.spin.setFromEuler(tilt);
  slot.spinSpeed = 0;
}

function scatter(slot, min, extra) {
  // Even across the disc. A linear radius piles sparkles on the middle
  // and additive overlap there reads as a white core.
  const spread = min + Math.sqrt(Math.random()) * extra;
  const angle = Math.random() * Math.PI * 2;
  slot.pos.x += Math.cos(angle) * spread;
  slot.pos.z += Math.sin(angle) * spread;
  slot.pos.y += (Math.random() - 0.2) * 0.55;
}

function smokePuff(slot) {
  slot.life = 1.8 + Math.random() * 0.7;
  slot.pos.x += (Math.random() - 0.5) * 0.35;
  slot.pos.z += (Math.random() - 0.5) * 0.35;
  slot.vel.set((Math.random() - 0.5) * 0.3, 0.55 + Math.random() * 0.7, (Math.random() - 0.5) * 0.3);
  slot.gravity = -0.2;
  slot.drag = 0.35;
  slot.scale = 1.8;
  slot.grow = 1.05;
  slot.phase = Math.random() * Math.PI * 2;
  slot.twinkle = 0;
  slot.spinSpeed = 0.4;
  slot.axis.set(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
  slot.color.setHex(0x5a514c);
}

function emberBit(slot) {
  launch(slot, 1.3, 2.1, 0.6, 2.2);
  slot.vel.y += 1.1;
  slot.gravity = 1.5;
  slot.scale = 1.3 + Math.random() * 1.6;
  slot.twinkle = 0.4;
  slot.color.setHex(Math.random() > 0.5 ? 0xffe08a : 0xff7a2a);
}

function launch(slot, minLife, maxLife, minSpeed, maxSpeed) {
  slot.life = minLife + Math.random() * (maxLife - minLife);
  const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
  const theta = Math.random() * Math.PI * 2;
  const lift = 0.25 + Math.random() * 0.9;
  slot.vel.set(Math.cos(theta) * speed, lift + Math.random() * speed * 0.35, Math.sin(theta) * speed);
  slot.gravity = 0.8;
  slot.drag = 0.55;
  slot.grow = 0;
  slot.phase = Math.random() * Math.PI * 2;
  slot.spinSpeed = Math.random() * 2;
  slot.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  slot.spin.identity();
}

function step(items, dt, now, tumble) {
  const spin = step._q || (step._q = new THREE.Quaternion());
  for (const slot of items) {
    if (!slot.alive) continue;
    slot.age += dt;
    if (slot.age >= slot.life) {
      slot.alive = false;
      continue;
    }
    slot.vel.y -= slot.gravity * dt;
    const drift = Math.sin(now * 0.003 + slot.phase) * 0.15;
    slot.vel.x += drift * dt;
    slot.pos.addScaledVector(slot.vel, dt);
    if (slot.floor && slot.pos.y < 0.22) {
      slot.pos.y = 0.22;
      slot.vel.y = 0;
      slot.vel.x *= 0.9;
      slot.vel.z *= 0.9;
    }
    slot.vel.multiplyScalar(Math.max(0, 1 - slot.drag * dt));
    if (tumble || slot.spinSpeed) {
      spin.setFromAxisAngle(slot.axis, slot.spinSpeed * dt);
      slot.spin.multiply(spin);
    }
  }
}

function write(mesh, items, extra) {
  const dummy = write._o || (write._o = new THREE.Object3D());
  const color = write._c || (write._c = new THREE.Color());
  const scaleMul = extra?.scale || 1;
  let draw = 0;
  for (const slot of items) {
    if (!slot.alive) continue;
    const fade = 1 - slot.age / slot.life;
    const twinkle = slot.twinkle
      ? 0.45 + 0.55 * Math.abs(Math.sin(slot.phase + slot.age * 18))
      : 1;
    const size = slot.scale * (slot.grow ? 1 + slot.age * slot.grow : 1) * (0.55 + 0.45 * fade) * (slot.twinkle ? twinkle : 1);
    dummy.position.copy(slot.pos);
    dummy.quaternion.copy(slot.spin);
    dummy.scale.set(
      Math.max(0.001, size * slot.squash.x * scaleMul),
      Math.max(0.001, size * slot.squash.y * scaleMul),
      Math.max(0.001, size * slot.squash.z * scaleMul),
    );
    dummy.updateMatrix();
    mesh.setMatrixAt(draw, dummy.matrix);
    const glow = slot.glow ?? 1;
    if (extra?.tint != null) color.setHex(extra.tint).multiplyScalar(0.4 + 0.6 * fade);
    else if (slot.sparkle) {
      // Stay in the hue. Darkening toward black would paint opaque dots,
      // and brightening past 1 washes the cloud out to white.
      const pulse = 0.78 + 0.22 * twinkle * (0.45 + 0.55 * fade);
      color.copy(slot.color).multiplyScalar(pulse);
    } else color.copy(slot.color).multiplyScalar(glow * (0.5 + 0.5 * fade * twinkle));
    mesh.setColorAt(draw, color);
    draw += 1;
  }
  mesh.count = draw;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function flash(light, origin, intensity) {
  light.position.copy(origin);
  light.intensity = intensity;
  light.visible = true;
}

function fadeLight(light, amount) {
  if (!light.visible) return;
  light.intensity = Math.max(0, light.intensity - amount);
  if (light.intensity <= 0.05) {
    light.intensity = 0;
    light.visible = false;
  }
}

function additive() {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function sparkleMaterial() {
  // Normal blending keeps pink, lavender and gold from adding up to white.
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function chunkMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0x241614,
    emissive: 0x5a1c0c,
    emissiveIntensity: 0.28,
    roughness: 0.92,
    metalness: 0.04,
  });
}

function edgeMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0xff5a18,
    depthWrite: false,
  });
}

function rockGeometry() {
  const geo = new THREE.IcosahedronGeometry(0.15, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const wobble = 0.45 + Math.random() * 1.15;
    pos.setXYZ(
      i,
      pos.getX(i) * wobble,
      pos.getY(i) * (0.4 + Math.random() * 1.15),
      pos.getZ(i) * (0.45 + Math.random() * 1.1),
    );
  }
  geo.computeVertexNormals();
  return geo;
}

function smokeMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
}

function circleGeometry(radius) {
  return new THREE.CircleGeometry(radius, 12);
}

function starGeometry() {
  const shape = new THREE.Shape();
  const points = 4;
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? 0.16 : 0.055;
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function makeRing(scene) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.46, 40),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.userData.age = 0;
  mesh.userData.life = 0.7;
  mesh.userData.grow = 2.4;
  scene.add(mesh);
  return mesh;
}

function makeBolt(scene) {
  const pos = new Float32Array(24);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const line = new THREE.Line(geo, mat);
  line.visible = false;
  line.frustumCulled = false;
  line.userData.age = 0;
  line.userData.life = 0.28;
  scene.add(line);
  return { line, pos };
}

function popRing(origin, color, start, grow) {
  const pool = popRing._rings;
  if (!pool) return;
  for (const mesh of pool) {
    if (mesh.visible) continue;
    mesh.position.copy(origin);
    mesh.position.y = origin.y + 0.02;
    mesh.material.color.setHex(color);
    mesh.material.opacity = 0.9;
    mesh.scale.setScalar(start);
    mesh.userData.age = 0;
    mesh.userData.life = 0.55 + Math.random() * 0.2;
    mesh.userData.grow = grow;
    mesh.visible = true;
    return;
  }
}

function tickRings(dt) {
  const pool = popRing._rings;
  if (!pool) return;
  for (const mesh of pool) {
    if (!mesh.visible) continue;
    mesh.userData.age += dt;
    const t = mesh.userData.age / mesh.userData.life;
    mesh.scale.setScalar(mesh.scale.x + dt * mesh.userData.grow);
    mesh.material.opacity = Math.max(0, 0.9 * (1 - t));
    if (t >= 1) {
      mesh.visible = false;
      mesh.material.opacity = 0;
    }
  }
}

function strikeBolt(origin) {
  const pool = strikeBolt._bolts;
  if (!pool) return;
  for (const bolt of pool) {
    if (bolt.line.visible) continue;
    const top = origin.clone();
    top.y += 5.4;
    const points = bolt.pos.length / 3;
    for (let i = 0; i < points; i += 1) {
      const t = i / (points - 1);
      const wobble = (1 - t) * 0.45;
      bolt.pos[i * 3] = top.x + (origin.x - top.x) * t + (Math.random() - 0.5) * wobble;
      bolt.pos[i * 3 + 1] = top.y + (origin.y - top.y) * t;
      bolt.pos[i * 3 + 2] = top.z + (origin.z - top.z) * t + (Math.random() - 0.5) * wobble;
    }
    bolt.line.geometry.attributes.position.needsUpdate = true;
    bolt.line.material.opacity = 1;
    bolt.line.userData.age = 0;
    bolt.line.userData.life = 0.22;
    bolt.line.visible = true;
    return;
  }
}

function tickBolts(dt) {
  const pool = strikeBolt._bolts;
  if (!pool) return;
  for (const bolt of pool) {
    if (!bolt.line.visible) continue;
    bolt.line.userData.age += dt;
    const t = bolt.line.userData.age / bolt.line.userData.life;
    bolt.line.material.opacity = Math.max(0, 1 - t);
    if (t >= 1) {
      bolt.line.visible = false;
      bolt.line.material.opacity = 0;
    }
  }
}
