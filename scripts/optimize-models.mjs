// Refresh game-ready pieces from assets/models/source.
// Re-run after those GLBs are replaced:
//   node scripts/optimize-models.mjs
// Optional: node scripts/optimize-models.mjs unicorn/pawn
//
// Prefers `npx -y @gltf-transform/cli` (weld, simplify toward 35k triangles,
// textures down to 2048). No Draco and no meshopt compression. If the registry
// blocks that download, the same three steps run in this process on the CPU.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
const SIDES = ['unicorn', 'dragon'];
const TARGET_TRIS = 35000;
const MAX_TEXTURE = 2048;

const only = process.argv[2] || '';
const npx = process.platform === 'win32'
  ? path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'npx.cmd')
  : 'npx';

const useCli = cliAvailable();
console.log(useCli
  ? 'Using @gltf-transform/cli'
  : 'gltf-transform CLI is not available; welding, simplifying, and resizing here');

for (const side of SIDES) {
  for (const type of TYPES) {
    const name = `${side}/${type}`;
    if (only && name !== only && !name.endsWith(only)) continue;
    const source = path.join(ROOT, 'assets', 'models', 'source', side, `${type}.glb`);
    const dest = path.join(ROOT, 'assets', 'models', side, `${type}.glb`);
    mkdirSync(path.dirname(dest), { recursive: true });
    const started = Date.now();
    if (useCli) optimizeWithCli(source, dest);
    else optimizeLocally(source, dest);
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`${name} -> ${path.relative(ROOT, dest)} in ${seconds}s`);
  }
}

function cliAvailable() {
  const result = spawnSync(npx, ['-y', '@gltf-transform/cli', 'weld', '--help'], {
    encoding: 'utf8',
    timeout: 30000,
  });
  const text = `${result.stdout || ''}\n${result.stderr || ''}`;
  return result.status === 0 && !/E403|allow list|ENOTFOUND/i.test(text);
}

function optimizeWithCli(source, dest) {
  const dir = mkdtempSync(path.join(tmpdir(), 'piece-'));
  const welded = path.join(dir, 'weld.glb');
  const simplified = path.join(dir, 'simple.glb');
  try {
    cli(['weld', source, welded]);
    const tris = countTris(readGlb(welded).json);
    const ratio = Math.min(1, TARGET_TRIS / Math.max(tris, 1));
    cli(['simplify', welded, simplified, '--ratio', ratio.toFixed(4), '--error', '0.01']);
    cli(['resize', simplified, dest, '--width', String(MAX_TEXTURE), '--height', String(MAX_TEXTURE)]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function cli(args) {
  const result = spawnSync(npx, ['-y', '@gltf-transform/cli', ...args], {
    encoding: 'utf8',
    timeout: 300000,
  });
  if (result.status !== 0) {
    throw new Error(`gltf-transform ${args[0]} failed\n${result.stdout || ''}\n${result.stderr || ''}`);
  }
}

function optimizeLocally(source, dest) {
  const { json, bin } = readGlb(readFileSync(source));
  const prim = json.meshes[0].primitives[0];
  const position = readFloats(json, bin, prim.attributes.POSITION);
  const normal = readFloats(json, bin, prim.attributes.NORMAL);
  const uv = readFloats(json, bin, prim.attributes.TEXCOORD_0);
  const indices = readIndices(json, bin, prim.indices);
  const welded = weld(position, normal, uv, indices);
  const before = welded.indices.length / 3;
  const simplified = before > TARGET_TRIS
    ? simplify(welded.position, welded.uv, welded.indices, TARGET_TRIS)
    : {
      position: welded.position,
      normal: recomputeNormals(welded.position, welded.indices),
      uv: welded.uv,
      indices: welded.indices,
    };
  const after = simplified.indices.length / 3;
  const images = (json.images || []).map((image) => resizeImage(json, bin, image));
  const glb = buildGlb(json, simplified, images);
  writeFileSync(dest, glb);
  const height = bboxHeight(simplified.position);
  console.log(`  ${Math.round(before)} -> ${Math.round(after)} tris, height ${height.toFixed(2)}, ${glb.length} bytes`);
  if (after < 1000 || height < 0.2) throw new Error(`simplification of ${source} collapsed the mesh`);
}

function readGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb');
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binHeader = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binHeader);
  const bin = buf.subarray(binHeader + 8, binHeader + 8 + binLen);
  return { json, bin };
}

function countTris(json) {
  let total = 0;
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      if (prim.indices == null) continue;
      total += json.accessors[prim.indices].count / 3;
    }
  }
  return total;
}

function accessorView(json, index) {
  const acc = json.accessors[index];
  const view = json.bufferViews[acc.bufferView];
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
  const bytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType];
  const stride = view.byteStride || bytes * comps;
  const start = (view.byteOffset || 0) + (acc.byteOffset || 0);
  return { acc, start, stride, comps, bytes };
}

function readFloats(json, bin, index) {
  const { acc, start, stride, comps } = accessorView(json, index);
  const out = new Float32Array(acc.count * comps);
  for (let i = 0; i < acc.count; i += 1) {
    const offset = start + i * stride;
    for (let c = 0; c < comps; c += 1) out[i * comps + c] = bin.readFloatLE(offset + c * 4);
  }
  return out;
}

function readIndices(json, bin, index) {
  const { acc, start, stride, bytes } = accessorView(json, index);
  const out = new Uint32Array(acc.count);
  for (let i = 0; i < acc.count; i += 1) {
    const offset = start + i * stride;
    out[i] = bytes === 2 ? bin.readUInt16LE(offset) : bin.readUInt32LE(offset);
  }
  return out;
}

function weld(position, normal, uv, indices) {
  const map = new Map();
  const pos = [];
  const nrm = [];
  const tex = [];
  const remap = new Uint32Array(position.length / 3);
  for (let i = 0; i < remap.length; i += 1) {
    const key = `${Math.round(position[i * 3] * 10000)},${Math.round(position[i * 3 + 1] * 10000)},${Math.round(position[i * 3 + 2] * 10000)}`;
    let id = map.get(key);
    if (id == null) {
      id = pos.length / 3;
      map.set(key, id);
      pos.push(position[i * 3], position[i * 3 + 1], position[i * 3 + 2]);
      nrm.push(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]);
      tex.push(uv[i * 2], uv[i * 2 + 1]);
    }
    remap[i] = id;
  }
  const kept = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = remap[indices[i]];
    const b = remap[indices[i + 1]];
    const c = remap[indices[i + 2]];
    if (a !== b && b !== c && c !== a) kept.push(a, b, c);
  }
  return {
    position: Float32Array.from(pos),
    normal: Float32Array.from(nrm),
    uv: Float32Array.from(tex),
    indices: Uint32Array.from(kept),
  };
}

function simplify(position, uv, indices, targetTris) {
  const vertexCount = position.length / 3;
  const triCount = indices.length / 3;
  const idx = Uint32Array.from(indices);
  const alive = new Uint8Array(triCount).fill(1);
  const dead = new Uint8Array(vertexCount);
  const ver = new Uint32Array(vertexCount);
  const quadrics = new Float64Array(vertexCount * 10);
  const vtris = Array.from({ length: vertexCount }, () => []);
  let minY = Infinity;
  for (let i = 0; i < vertexCount; i += 1) minY = Math.min(minY, position[i * 3 + 1]);
  const baseY = minY + 0.03;

  for (let t = 0; t < triCount; t += 1) {
    const a = idx[t * 3];
    const b = idx[t * 3 + 1];
    const c = idx[t * 3 + 2];
    vtris[a].push(t);
    vtris[b].push(t);
    vtris[c].push(t);
    const plane = trianglePlane(position, a, b, c);
    if (!plane) continue;
    addQuadric(quadrics, a, plane);
    addQuadric(quadrics, b, plane);
    addQuadric(quadrics, c, plane);
  }

  const heap = [];
  const seen = new Set();
  for (let t = 0; t < triCount; t += 1) {
    pushEdge(idx[t * 3], idx[t * 3 + 1]);
    pushEdge(idx[t * 3 + 1], idx[t * 3 + 2]);
    pushEdge(idx[t * 3 + 2], idx[t * 3]);
  }

  let tris = triCount;
  while (tris > targetTris && heap.length) {
    const item = pop();
    if (dead[item.u] || dead[item.v]) continue;
    if (item.ver !== ver[item.u] + ver[item.v]) continue;
    const choice = bestCollapse(item.u, item.v);
    if (!choice) continue;
    if (choice.cost > item.cost * 1.25 + 1e-8) {
      heapPush({ u: item.u, v: item.v, cost: choice.cost, ver: ver[item.u] + ver[item.v] });
      continue;
    }
    tris -= collapse(choice.keep, choice.drop);
    ver[choice.keep] += 1;
    ver[choice.drop] += 1;
    dead[choice.drop] = 1;
    offerEdges(choice.keep);
  }

  return compact(position, uv, idx, alive);

  function pushEdge(a, b) {
    if (a === b) return;
    const u = Math.min(a, b);
    const v = Math.max(a, b);
    const key = `${u},${v}`;
    if (seen.has(key)) return;
    seen.add(key);
    const choice = bestCollapse(u, v);
    if (choice) heapPush({ u, v, cost: choice.cost, ver: ver[u] + ver[v] });
  }

  function offerEdges(vertex) {
    const list = vtris[vertex];
    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      if (!alive[t]) continue;
      pushEdgeLoose(idx[t * 3], idx[t * 3 + 1]);
      pushEdgeLoose(idx[t * 3 + 1], idx[t * 3 + 2]);
      pushEdgeLoose(idx[t * 3 + 2], idx[t * 3]);
    }
  }

  function pushEdgeLoose(a, b) {
    if (a === b || dead[a] || dead[b]) return;
    const u = Math.min(a, b);
    const v = Math.max(a, b);
    const choice = bestCollapse(u, v);
    if (choice) heapPush({ u, v, cost: choice.cost, ver: ver[u] + ver[v] });
  }

  function bestCollapse(u, v) {
    const ontoU = collapseCost(v, u);
    const ontoV = collapseCost(u, v);
    if (ontoU == null) return ontoV == null ? null : { keep: v, drop: u, cost: ontoV };
    if (ontoV == null) return { keep: u, drop: v, cost: ontoU };
    return ontoU <= ontoV
      ? { keep: u, drop: v, cost: ontoU }
      : { keep: v, drop: u, cost: ontoV };
  }

  function collapseCost(drop, keep) {
    if (position[drop * 3 + 1] <= baseY && position[keep * 3 + 1] > baseY) return null;
    const list = vtris[drop];
    let found = false;
    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      if (!alive[t]) continue;
      const a = idx[t * 3];
      const b = idx[t * 3 + 1];
      const c = idx[t * 3 + 2];
      if (a === keep || b === keep || c === keep) {
        found = true;
        continue;
      }
      const n0 = a === drop ? keep : a;
      const n1 = b === drop ? keep : b;
      const n2 = c === drop ? keep : c;
      if (n0 === n1 || n1 === n2 || n2 === n0) return null;
      const before = trianglePlane(position, a, b, c);
      const after = trianglePlane(position, n0, n1, n2);
      if (!before || !after) return null;
      if (before.nx * after.nx + before.ny * after.ny + before.nz * after.nz < 0) return null;
    }
    if (!found) return null;
    const q = quadrics.subarray(drop * 10, drop * 10 + 10);
    const k = quadrics.subarray(keep * 10, keep * 10 + 10);
    const x = position[keep * 3];
    const y = position[keep * 3 + 1];
    const z = position[keep * 3 + 2];
    let cost = evalQuadric(q, x, y, z) + evalQuadric(k, x, y, z);
    const du = uv[drop * 2] - uv[keep * 2];
    const dv = uv[drop * 2 + 1] - uv[keep * 2 + 1];
    cost += (du * du + dv * dv) * 0.25;
    return cost;
  }

  function collapse(keep, drop) {
    const list = vtris[drop];
    let removed = 0;
    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      if (!alive[t]) continue;
      const o = t * 3;
      const a = idx[o];
      const b = idx[o + 1];
      const c = idx[o + 2];
      if (a === keep || b === keep || c === keep) {
        alive[t] = 0;
        removed += 1;
        continue;
      }
      idx[o] = a === drop ? keep : a;
      idx[o + 1] = b === drop ? keep : b;
      idx[o + 2] = c === drop ? keep : c;
      if (idx[o] === idx[o + 1] || idx[o + 1] === idx[o + 2] || idx[o + 2] === idx[o]) {
        alive[t] = 0;
        removed += 1;
        continue;
      }
      vtris[keep].push(t);
    }
    for (let k = 0; k < 10; k += 1) quadrics[keep * 10 + k] += quadrics[drop * 10 + k];
    return removed;
  }

  function heapPush(item) {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].cost <= heap[i].cost) break;
      const swap = heap[parent];
      heap[parent] = heap[i];
      heap[i] = swap;
      i = parent;
    }
  }

  function pop() {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length && last) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        let smallest = i;
        const left = i * 2 + 1;
        const right = left + 1;
        if (left < heap.length && heap[left].cost < heap[smallest].cost) smallest = left;
        if (right < heap.length && heap[right].cost < heap[smallest].cost) smallest = right;
        if (smallest === i) break;
        const swap = heap[smallest];
        heap[smallest] = heap[i];
        heap[i] = swap;
        i = smallest;
      }
    }
    return top;
  }
}

function compact(position, uv, idx, alive) {
  const used = new Map();
  const pos = [];
  const tex = [];
  const out = [];
  const take = (vertex) => {
    let id = used.get(vertex);
    if (id == null) {
      id = pos.length / 3;
      used.set(vertex, id);
      pos.push(position[vertex * 3], position[vertex * 3 + 1], position[vertex * 3 + 2]);
      tex.push(uv[vertex * 2], uv[vertex * 2 + 1]);
    }
    return id;
  };
  for (let t = 0; t < alive.length; t += 1) {
    if (!alive[t]) continue;
    const a = take(idx[t * 3]);
    const b = take(idx[t * 3 + 1]);
    const c = take(idx[t * 3 + 2]);
    if (a !== b && b !== c && c !== a) out.push(a, b, c);
  }
  const packedPos = Float32Array.from(pos);
  const packedIdx = Uint32Array.from(out);
  return {
    position: packedPos,
    uv: Float32Array.from(tex),
    indices: packedIdx,
    normal: recomputeNormals(packedPos, packedIdx),
  };
}

function trianglePlane(position, a, b, c) {
  const ax = position[a * 3];
  const ay = position[a * 3 + 1];
  const az = position[a * 3 + 2];
  const ux = position[b * 3] - ax;
  const uy = position[b * 3 + 1] - ay;
  const uz = position[b * 3 + 2] - az;
  const vx = position[c * 3] - ax;
  const vy = position[c * 3 + 1] - ay;
  const vz = position[c * 3 + 2] - az;
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-12) return null;
  nx /= len;
  ny /= len;
  nz /= len;
  return { nx, ny, nz, d: -(nx * ax + ny * ay + nz * az), area: len * 0.5 };
}

function addQuadric(quadrics, vertex, plane) {
  const o = vertex * 10;
  const { nx, ny, nz, d, area } = plane;
  const w = area;
  quadrics[o] += w * nx * nx;
  quadrics[o + 1] += w * nx * ny;
  quadrics[o + 2] += w * nx * nz;
  quadrics[o + 3] += w * nx * d;
  quadrics[o + 4] += w * ny * ny;
  quadrics[o + 5] += w * ny * nz;
  quadrics[o + 6] += w * ny * d;
  quadrics[o + 7] += w * nz * nz;
  quadrics[o + 8] += w * nz * d;
  quadrics[o + 9] += w * d * d;
}

function evalQuadric(q, x, y, z) {
  return q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x
    + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y
    + q[7] * z * z + 2 * q[8] * z
    + q[9];
}

function recomputeNormals(position, indices) {
  const normal = new Float32Array(position.length);
  for (let i = 0; i < indices.length; i += 3) {
    const plane = trianglePlane(position, indices[i], indices[i + 1], indices[i + 2]);
    if (!plane) continue;
    for (let k = 0; k < 3; k += 1) {
      const v = indices[i + k] * 3;
      normal[v] += plane.nx * plane.area;
      normal[v + 1] += plane.ny * plane.area;
      normal[v + 2] += plane.nz * plane.area;
    }
  }
  for (let i = 0; i < normal.length; i += 3) {
    const len = Math.hypot(normal[i], normal[i + 1], normal[i + 2]);
    if (len < 1e-8) {
      normal[i + 1] = 1;
      continue;
    }
    normal[i] /= len;
    normal[i + 1] /= len;
    normal[i + 2] /= len;
  }
  return normal;
}

function bboxHeight(position) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 1; i < position.length; i += 3) {
    minY = Math.min(minY, position[i]);
    maxY = Math.max(maxY, position[i]);
  }
  return maxY - minY;
}

function resizeImage(json, bin, image) {
  const view = json.bufferViews[image.bufferView];
  const start = view.byteOffset || 0;
  const bytes = Buffer.from(bin.subarray(start, start + view.byteLength));
  const size = jpegSize(bytes);
  if (!size || Math.max(size[0], size[1]) <= MAX_TEXTURE) return bytes;
  const dir = mkdtempSync(path.join(tmpdir(), 'tex-'));
  const input = path.join(dir, 'in.jpg');
  const output = path.join(dir, 'out.jpg');
  writeFileSync(input, bytes);
  const ps = `
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile('${input.replace(/'/g, "''")}')
$scale = [Math]::Min(${MAX_TEXTURE} / $src.Width, ${MAX_TEXTURE} / $src.Height)
$nw = [Math]::Max(1, [int][Math]::Round($src.Width * $scale))
$nh = [Math]::Max(1, [int][Math]::Round($src.Height * $scale))
$bmp = New-Object System.Drawing.Bitmap $nw, $nh
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.DrawImage($src, 0, 0, $nw, $nh)
$g.Dispose(); $src.Dispose()
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]88)
$bmp.Save('${output.replace(/'/g, "''")}', $codec, $ep)
$bmp.Dispose()
`;
  const script = path.join(dir, 'resize.ps1');
  writeFileSync(script, ps);
  const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script], {
    encoding: 'utf8',
    timeout: 120000,
  });
  if (result.status !== 0) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(result.stderr || 'texture resize failed');
  }
  const resized = readFileSync(output);
  rmSync(dir, { recursive: true, force: true });
  return resized;
}

function jpegSize(buf) {
  let i = 2;
  while (i < buf.length - 8) {
    if (buf[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = buf[i + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    }
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    i += 2 + len;
  }
  return null;
}

function buildGlb(json, mesh, images) {
  const indexBytes = Buffer.from(mesh.indices.buffer, mesh.indices.byteOffset, mesh.indices.byteLength);
  const position = Buffer.from(mesh.position.buffer, mesh.position.byteOffset, mesh.position.byteLength);
  const normal = Buffer.from(mesh.normal.buffer, mesh.normal.byteOffset, mesh.normal.byteLength);
  const uv = Buffer.from(mesh.uv.buffer, mesh.uv.byteOffset, mesh.uv.byteLength);
  const parts = [indexBytes, position, normal, uv, ...images.map((image) => Buffer.from(image))];
  const views = [];
  const chunks = [];
  let offset = 0;
  for (const part of parts) {
    if (offset % 4) {
      const pad = 4 - (offset % 4);
      chunks.push(Buffer.alloc(pad));
      offset += pad;
    }
    views.push({ byteOffset: offset, byteLength: part.length });
    chunks.push(part);
    offset += part.length;
  }
  const bin = Buffer.concat(chunks);

  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.position.length; i += 3) {
    for (let a = 0; a < 3; a += 1) {
      min[a] = Math.min(min[a], mesh.position[i + a]);
      max[a] = Math.max(max[a], mesh.position[i + a]);
    }
  }

  const vertexCount = mesh.position.length / 3;
  const indexType = 5125;

  const out = {
    asset: { version: '2.0', generator: 'optimize-models' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'Mesh_0' }],
    meshes: [{
      primitives: [{
        attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 },
        indices: 3,
        material: 0,
      }],
    }],
    materials: json.materials,
    textures: json.textures,
    samplers: json.samplers,
    images: (json.images || []).map((image, i) => ({
      mimeType: image.mimeType || 'image/jpeg',
      name: image.name,
      bufferView: 4 + i,
    })),
    accessors: [
      { bufferView: 1, componentType: 5126, count: vertexCount, type: 'VEC3', min, max },
      { bufferView: 2, componentType: 5126, count: vertexCount, type: 'VEC3' },
      { bufferView: 3, componentType: 5126, count: vertexCount, type: 'VEC2' },
      { bufferView: 0, componentType: indexType, count: mesh.indices.length, type: 'SCALAR' },
    ],
    // buffer is required. Three's loader reads buffers[bufferView.buffer] and
    // throws if that index is missing. Image views must not set a GPU target.
    bufferViews: views.map((view, index) => {
      const entry = { buffer: 0, byteOffset: view.byteOffset, byteLength: view.byteLength };
      if (index === 0) entry.target = 34963;
      else if (index < 4) entry.target = 34962;
      return entry;
    }),
    buffers: [{ byteLength: bin.length }],
  };

  let jsonBuf = Buffer.from(JSON.stringify(out));
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (bin.length % 4)) % 4;
  const binChunk = binPad ? Buffer.concat([bin, Buffer.alloc(binPad)]) : bin;
  const total = 12 + 8 + jsonBuf.length + 8 + binChunk.length;
  const glb = Buffer.alloc(total);
  glb.writeUInt32LE(0x46546c67, 0);
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(total, 8);
  glb.writeUInt32LE(jsonBuf.length, 12);
  glb.writeUInt32LE(0x4e4f534a, 16);
  jsonBuf.copy(glb, 20);
  const binAt = 20 + jsonBuf.length;
  glb.writeUInt32LE(binChunk.length, binAt);
  glb.writeUInt32LE(0x004e4942, binAt + 4);
  binChunk.copy(glb, binAt + 8);
  return glb;
}
