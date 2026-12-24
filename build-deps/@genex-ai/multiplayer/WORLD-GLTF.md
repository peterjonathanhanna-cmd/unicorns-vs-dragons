# A level from a glb, a glTF or a three.js scene

Two doors to the same [scene file](WORLD-SCENE.md), so a level from any engine with a glTF exporter reaches `genex world fit`:

```sh
genex world gltf level.glb level.scene.json    # no flags: a level says what it needs in its own extras
```

```ts
import { sceneFromThree } from "@genex-ai/multiplayer/world-fit/three";
const { json, notes } = sceneFromThree(gltf, { scale: 39.37 });   // a THREE.Scene, an Object3D or what GLTFLoader gave you
```

One level gives one scene by either door: `packages/netcode-bench/test/authority/world-gltf-three.test.ts` holds a level
through `GLTFLoader` and `sceneFromThree` to the reader's scene, value for value. Same file, same bytes and hash on Mac, Linux
and Windows (`world-gltf.yml`). Library: `readGltfLevel(path)` and `runWorldGltf(args)` in `@genex-ai/multiplayer/world-fit`. `genex world gltf` exits 0, 1 on a call
that is not one and 3 on a refused level, as `genex world fit` does.

## Space and units
A glTF is metres, y up, right-handed. A three.js scene is y up too. Everything comes out in the room's axes, z up, handedness
kept: drawing space `(X, Y, Z)` is the room's `(X, −Z, Y)`, the same turn as drawing a room's body at `(x, z, −y)`. Coordinates land
on a grid of 1/256 of a unit, then float32, so no path to a number shows.

- **The reader** scales metres by `unitsPerMeter`, 39.37 (Source units) unless the glTF scene's `extras.genex.unitsPerMeter` says
  otherwise. A game in metres sets it to 1.
- **The helper** scales by its `scale` option, default 1: a game that draws the server's numbers as they are. A model loaded in
  metres and not scaled in the scene is `{ scale: 39.37 }`; a model with `model.scale.setScalar(39.37)` is already there.
- **Hull**: `extras.genex.hull` on the scene (`radius`, `height`, `crouchHeight`, `step`, `jump`, `leap`, room units). Left out, the
  fit sizes the Source defaults from `unitsPerMeter`. Make it your room's own parameters if they differ.

## Marks
A mesh collides, on both channels, unless it is marked. Any exporter can say all of these in a node's name; Blender, three.js and
anything that writes custom properties can say them in `extras.genex` (`userData.genex` in three.js), and those win. A parent passes
its mark to what hangs under it; a child's own mark wins.

| Name starts with | `extras.genex` | Meaning |
|---|---|---|
| | | Collides: stops a hull and a bullet |
| `nocol_` | `{ "collide": "none" }` | Only drawn: art beside a collision proxy, a sky dome, a banner, a character |
| `clip_` | `{ "collide": "move" }` | Clip wall: stops a hull, a bullet passes |
| `shot_` | `{ "collide": "shot" }` | Stops a bullet, a hull passes |
| `box_` | `{ "shape": "box" }` | Its bounds as one box |
| `hull_` | `{ "shape": "hull" }` | The convex hull of its points, up to 4,096 |
| | `{ "shape": "mesh" }` | Triangles, no box looked for |
| `movable_` | `{ "movable": true }` | Moves or disappears at run time: named in the fit's report, never in the world |
| `prop_` | `{ "prop": true }` | May be cut when a budget runs out |
| `spawn_` | `{ "spawn": true }` | Where a player starts: the node's origin, on or just over the floor. Its own mesh does not collide. `spawn_Red_1` is the spawn `Red_1` |
| | `{ "tags": ["red"] }` | Carried to the actor or spawn for the game |

Prefixes stack in any case: `CLIP_box_Fence.001`. A misspelled mark is refused rather than ignored.
Hidden objects still collide: that is what a collision proxy usually is. Mark what is only for show.

What else it works out, so an exporter never has to:
- **A closed cube is an exact box**, on the world's axes or turned, even inside a merged mesh, and under negative scale. A cube
  sheared by a non-uniform parent is the exact hull of its corners. A cube flattened by a scale of zero is the plane left.
- **A node an animation moves is movable**, with what hangs under it. In three.js, pass the loaded `gltf`, not `gltf.scene`, so it can see the animations.
- **An instanced mesh is every instance** (`EXT_mesh_gpu_instancing`, `THREE.InstancedMesh`). **An LOD is its nearest level.**
- **Quantized positions** (`KHR_mesh_quantization`) read as the numbers they mean. **Strips and fans** are triangles; points and lines are no surface.

## Refusals
A file is hostile input. Every refusal is a `LevelRefusal` with a `code` and a message naming the node or field and what to do; the
scene is not written and an existing one stays. The reader's table is `packages/multiplayer/test/world-gltf-hostile.test.ts`.

| Code | What it says |
|---|---|
| `not_gltf`, `bad_container`, `bad_version` | Not a glb or glTF 2; chunks that do not add up |
| `bad_reference`, `bad_accessor`, `bad_index`, `bad_value`, `not_finite` | An index naming nothing; an accessor that does not fit or is sparse; an index past its vertices; a bad transform; NaN or infinity |
| `node_cycle` | A cycle, or a node with two parents |
| `too_large` | Past a limit below |
| `compressed` | Draco (`KHR_draco_mesh_compression`) or meshopt (`EXT_meshopt_compression`, `KHR_meshopt_compression`) on something that collides. Not decoded here: re-export without it, or load it in three.js and use `sceneFromThree`, whose loader decodes it. Compressed art marked `nocol_` is no problem |
| `unknown_extension` | A required extension this cannot honour, by name |
| `uri_refused` | A buffer URI that leaves the input's folder or is not a plain file: a parent segment, an absolute path, a scheme, a host, a backslash, an encoded trick, a link leading outside (by realpath), a FIFO. Nothing outside the folder is read and nothing touches the network. Image URIs are never read at all |
| `skinned`, `morphed` | A skinned or morph-posed mesh that collides: a world is static. Mark it `nocol_` beside a static proxy, or `movable_` |
| `unsupported` | A `THREE.BatchedMesh` that collides |
| `degenerate` | A mesh with no triangle of any area left. A few among real ones are dropped and counted in `notes` |
| `non_manifold` | More than 64 triangles on one edge, which no surface has. Ordinary non-manifold edges are kept and counted in `notes`: the scene format reads a surface, open or closed |
| `no_spawn`, `no_surface`, `bad_mark` | What it says |

Limits, each checked before anything is decoded for it: 1 GiB a file or buffer and for all buffers together, 8,000,000 triangles with
instances counted, 24,000,000 vertices an accessor, 1,000,000 nodes, depth 1,024. Past them, give what no one walks on a `nocol_` mark
or a collision proxy.

## The whole path
```sh
genex world gltf level.glb level.scene.json          # or write sceneFromThree's json to that file
genex world fit level.scene.json world.json          # the §17.7 world, and what it cost and changed
```
Then the world is one file both sides import: `defineRoom({ …, world })` in the module, `connectAuthority({ …, world })` on the
client. Draw the glb as it is, in the same units: the world is made from it, not drawn. A spawn from the scene is where `onJoin` puts a seat.

`packages/netcode-bench/demo/level-walk/` is this path on a real page: `courtyard.glb` (`conformance/authority/world-scene/`,
written by its `courtyard.reference.mjs`), fitted, in a local `genex-authority-dev` room, two three.js seats and a Rust seat walking it.
`packages/netcode-bench/test/authority/world-gltf-route.test.ts` walks the same routes with no browser.

### three.js in a game
Run the helper wherever the level already exists. A Node build script needs no browser: `new GLTFLoader().parse(arrayBuffer, "", …)`
for a glb with embedded buffers, or a `Scene` built in code. In a page, hand a creator the file:
```ts
const url = URL.createObjectURL(new Blob([sceneFromThree(gltf, { scale: 39.37 }).json], { type: "application/json" }));
```
Do this once, at build time, and import what the fit wrote: never fit or re-export in a player's page, or one float's difference
turns prediction off (`world_mismatch`).

### Rust, or any engine with a glTF exporter
1. Export the level as a glb in metres, with the marks above. Blender: *Include > Custom Properties* writes `extras`; names are always kept.
2. `genex world gltf level.glb level.scene.json`, then `genex world fit level.scene.json world.json`.
3. Rust: `FirstpersonWorld::from_json_str(include_str!("../assets/world.json"))` and `session.set_world(world)`; the module exports the
   same file. Draw with `engine = (g.x, g.z, −g.y)`. `sdks/rust/genex-multiplayer/examples/level_walk.rs` does this against a room:
   hash equal to the room's, predicted, no correction. A game in metres sets `unitsPerMeter` to 1 and every distance in its params.
