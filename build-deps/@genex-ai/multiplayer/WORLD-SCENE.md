# The world scene format

What an engine's exporter writes and `genex world fit` reads: a level as collision surfaces, in world space, with no
engine in it. Reader and checks: `src/world-fit/scene.ts` (`parseWorldScene`); a small example every exporter can
compare with: `../netcode-bench/conformance/authority/world-scene/sample.json`. A glb, a glTF or a three.js scene becomes this
file with no exporter to write: [WORLD-GLTF.md](WORLD-GLTF.md).

Exporters: Unity (`sdks/unity/README.md`, *From a level to a world*).

```json
{
  "format": "genex-world-scene",
  "version": 1,
  "unitsPerMeter": 39.37,
  "source": { "engine": "unity", "level": "Yard" },
  "hull": { "radius": 16, "height": 72, "crouchHeight": 54, "step": 18, "jump": 57, "leap": 189 },
  "actors": [
    { "name": "Ground", "surfaces": [
        { "kind": "box", "center": [0, 0, -16], "half": [2000, 2000, 16] } ] },
    { "name": "Fence_3", "tags": ["fence"], "surfaces": [
        { "kind": "box", "center": [100, 40, 44], "axes": [[0.8, 0.6, 0], [-0.6, 0.8, 0], [0, 0, 1]], "half": [32, 2, 44],
          "channels": ["move"] } ] },
    { "name": "Rock_1", "tags": ["prop"], "surfaces": [
        { "kind": "mesh", "vertices": [0, 0, 0, 90, 0, 0, 0, 90, 0, 0, 0, 60], "indices": [0, 1, 2, 0, 1, 3, 1, 2, 3, 2, 0, 3] } ] }
  ],
  "spawns": [ { "at": [0, 0, 8], "name": "Red_1", "tags": ["red"] } ]
}
```

## Space
- World space, the room's units, the same axes the game hands the step: **z up**, x and y as §17.7 moves them. An engine
  with y up converts here, the way it converts everything else it sends the room.
- `unitsPerMeter` says what a unit is. It sizes the report's areas and, when `hull` is left out, scales the Source
  defaults. It rescales nothing else.
- `hull` is the room's own hull: `radius`, `height` (stand), `crouchHeight`, `step`, `jump` (how high a standing jump
  lifts the feet, `jumpImpulse² / (2·gravity)`) and `leap` (how far a run jump carries, `maxSpeed · 2·jumpImpulse / gravity`).
  Every tolerance the fit uses comes from these; a scene has no tuning values to set.

## Actors and surfaces
An actor is what a creator knows by name: a refusal says `Wreck_12`. Write the engine's own name, a path when names repeat.
Each surface is one of:

| `kind` | Fields | Meaning |
|---|---|---|
| `box` | `center`, `half`, `axes?` | An oriented box. `axes` are three orthonormal rows; left out means the world's. A box on the axes stays exact in the fit |
| `hull` | `points` | The convex hull of up to 4,096 points |
| `sphere` | `center`, `radius` | |
| `capsule` | `a`, `b`, `radius` | Any direction |
| `mesh` | `vertices`, `indices` | Triangles: x y z per vertex, three indices per triangle, wound either way, open or closed |
| `heightfield` | `origin`, `cell`, `cols`, `rows`, `heights` | `heights[row·cols + col]` at `origin + (col·cell[0], row·cell[1])`, solid below. `null` (NaN in binary) is a hole |

Big arrays may be `{ "f32le": "<base64>" }` (`vertices`, `heights`) and `{ "u32le": "<base64>" }` (`indices`).

Write everything that collides: the fit decides what a hull can reach and drops the rest, so an exporter never prunes.

## Channels
`channels` on a surface says which traces it answers, and left out means both. `move` stops a hull. `shot` stops a bullet.

| Engine says | Write |
|---|---|
| Blocks pawns and traces | leave it out |
| Clip wall: blocks pawns, not traces | `["move"]` |
| Shot-only mesh: bullets stop, characters pass | `["shot"]` |
| Neither | leave the surface out |

`genex world fit` reads `move`, `genex world shots` reads `shot`, from the same file.

## Where a level ends
`bound` is optional: `{ "min": [x, y], "max": [x, y], "ceiling": z }`, `ceiling` optional. Write it when the level is meant to stop
somewhere its geometry alone doesn't stop a hull. The fit adds solid of its own, `move` only, named `Bound` in the report and counted
in the budget: walls outside those edges, tall enough that nothing in the level lifts a hull over, and a lid whose underside is
at `ceiling`, so a hull's head stays under it. A spawn outside the bound or over the ceiling is refused at its path. Leave it out and
the level's reach is whatever its geometry gives; the fit doesn't guess where a creator meant it to end.

## Tags
Free strings on an actor or a surface, carried for the game. The fit reads two:
- `movable`: moves or disappears at run time. Never in a static world; the report names it.
- `prop`: may be cut when a budget runs out, as one box a surface, before anything else that costs reach. An exporter tags
  only what its engine or creator already calls a prop: an actor no wider than eight hull radii counts as one with no tag.

## The shot world
`genex world shots <scene.json> <shots.json> [--max-boxes <n>] [--max-bytes <n>] [--report <file>] [--json]` writes what a module
exports as `shotWorld`, `{ boxes, ramps, tolerance }`, or exits 3 and writes none. `fitShotWorld` is the same thing in code. It keeps
what a muzzle can see from where a hull can be: a surface no hull reaches and a line reaches stays, one no line reaches goes, and that
is sound on the lattice. A straight line moves one way on each axis, so it stays in the flood of its own octant, which from a yard open
to the sky does not come back down outside the wall. A source box on the axes stays one box. Anything else gets boxes cut round the
surface they hold, so a stop is off by less than a cell. The cell is the finest of a ladder (a quarter of the hull's radius, doubling) the
budget holds. Boxes only: no ramps yet. The report reads rays from where a hull stands, against the source's own triangles: `accuracy`
(hit or miss, along the ray, and `surface`, how far the fit's stops are from a real surface: along a ray a near miss of an edge
reads as the whole way to the next wall) and `claims`, what a tolerance is worth by the rule of `ctx.world.claim`: honest claims refused or
capped, and how far past a real surface the most a claim may say reaches. The world's `tolerance` is `surface` at the 99th percentile.
It names what moves at run time and what no muzzle sees. It is not fed to any client.

## What `genex world fit` reads and says
`genex world fit <scene.json> <world.json> [--max-boxes <n>] [--max-ramps <n>] [--report <file>] [--json]` writes the §17.7
world, or exits 3 and writes none. `@genex-ai/multiplayer/world-fit`'s `fitScene` is the same thing in code. The report gives
reach lost and extra against the source, how far floors really are from the source's (`floor`: the highest surface under a
hull's whole footprint, with no cell rounding, at the lattice's points, with the worst ones named), how far walls may recede, how far the reach runs past the level (`reachExtent`, below), the costliest
actors and, on a refusal, what each would lose as one box. What it models: a square hull walking, stepping, dropping, jumping, crouch jumping and leaping off
edges. What it does not: a slope a room can't stand on reads as walkable if its steps are, up to a steep one. Steeper, a column a cell
wide with a face rising a crouching hull's height or more beside it and falling two cells or more on its other side is no floor:
closed up the face's height and counted in `leanLedges`, so a tall leaning wall is its outer envelope, as wide at its top as at its
widest, and a true lip under a cell wide goes the same way. Held to leans up to 12 degrees off the vertical; past that a hull can still
stand on some of a face, because its lips can be a step apart. The floor figures skip the part of that top past the real wall. A door a hull clears by under a
cell is found on a finer lattice of its own, down to a thirty-second of a cell: open between exact boxes, shut and named in
`narrowDoorsShut` between walls the fit can't keep exact. The rule for the other way: a gap too narrow for the
hull in the source never opens, at any rung, and stays shut by `gapMarginUnits`, an eighth of a cell on the radius.

Floors win over budget. Where a coarser rung leaves feet past a radius from the source's floor, repair rounds spend boxes there; if
feet stay past a radius at worst or half a radius at the 99th percentile, the fit refuses with `floor_over`, writes no world, and
names who costs the most, as `over_budget` does. `open_slits` is the same for a gap left open: a report with either is never `ok`.

What the floor numbers say, in the scene's units, all against the same reading of the highest surface under a hull's footprint:

| Field | What it is | What can pass it |
|---|---|---|
| `floor.p99Units`, `floor.maxUnits` | Source against fit at the lattice's points. These are what the fit holds itself to: half a radius and a radius, or `floor_over` | A real hull rests between lattice points, so a seat's feet can read more than `maxUnits` at an edge, resting on a ledge by a hair |
| `floor.upperBoundUnits` | The same with the footprint half a cell wider and narrower, which holds every position between the points | Nothing: a seat's feet stay under it. It is a ledge's height wherever a footprint can overlap a ledge by a hair more in one world than the other, so it says little of how a level looks |
| `floor.edgeFreeUnits` | How far apart the two ranges of height are: nothing if a shift of half a cell can make them read alike | |

So compare a seat's worst feet with `upperBoundUnits`, and its 99th percentile with `p99Units`. A seat over `maxUnits` at an edge rest
is not a broken fit; a seat over `upperBoundUnits` is.

`reachExtent` says how far the source's reach runs past what the level holds, and is measured whether or not anything is wrong:
`coreMin` and `coreMax` are the plan of the spawns and every actor but flat ground as wide as the level; `outsideCoreM2` and
`outsideCorePct` the reach further than a run jump past that, `farthestFromCoreM` how far it gets; `walkedM2` what a hull gets to from
a spawn with no jump, `beyondWalkPct` the share of the reach only a jump gets to, and `outsideWalkedPct` the share further than a run
jump past the plan of what walking gets to. `flagged` is true at 25% of either `outsideCorePct` or `outsideWalkedPct`, with no `bound`.
It never refuses: whether the reach is what the creator meant is theirs to say, with a `bound`.

Spawns are where the hull's reach starts: `at`, with optional `name` and `tags`. A level with no spawn cannot be fitted.

## Compatibility
`version` is checked and a new meaning is a new version. A reader refuses a bad value with its path (`WorldSceneError`,
`$.actors[3].surfaces[0].half[1] is below zero`).
