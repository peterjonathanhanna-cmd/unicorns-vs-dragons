# @genex-ai/multiplayer

Tiny realtime multiplayer for genex games.

**Relay model:** whatever you write to `me` or `shared` is synced to everyone; everything else stays local. The server does **no physics, no prediction** — you run your own game logic, this just shares state. Remote players are **smoothed automatically** (client-side entity interpolation — see [Smoothing remote players](#smoothing-remote-players)).

```ts
import { connect } from '@genex-ai/multiplayer';
```

**Wire protocol.** This SDK speaks Genex relay protocol 3 over Colyseus 0.18. The language-neutral
contract — room state, messages, limits, close codes, reconnection, interpolation — is
[`PROTOCOL.md`](./PROTOCOL.md), and its machine-readable constants ship as
`@genex-ai/multiplayer/protocol` (the shared room schema as `@genex-ai/multiplayer/schema`).
Another engine's client conforms to that, not to this README.

> **0.17.0 is a breaking release: it needs a protocol-3 relay (Colyseus 0.18).** 0.16.x speaks
> protocol 2 on Colyseus 0.17 and is refused by the new relay, and 0.17.0 cannot join an old one —
> rebuild and republish a game to move it across. The game-facing API is unchanged except for the
> additions marked *0.17.0* below.

---

## Connect

```ts
import { waitForPlayer, getColyseusAuth, getColyseusUrls } from '@genex-ai/embed-sdk';

type State = { x: number; y: number; z: number };   // YOUR per-player state — any JSON shape

await waitForPlayer();                        // identity gate — resolves for guests AND accounts
const room = await connect<State>({
  urls: getColyseusUrls(),          // regional relays for this session — SDK joins the fastest
  room: '<game-id>',                          // everyone with the same id shares a room (use the project slug)
  name: 'ada',                                // optional display name
  auth: () => getColyseusAuth(),              // REQUIRED — resolved fresh for this connect
});
```

`auth` is **required** — the relay rejects tokenless joins. Get it from `@genex-ai/embed-sdk`:
`await waitForPlayer()` first (never `waitForAuth()` — that resolves only for signed-in accounts
and keeps guests out forever), then pass `() => getColyseusAuth()` so each explicit
`connect()` reads it fresh — tokens rotate every ~10 min, so never cache the object
across reconnects. Never log it.

Different `room` ids are **fully isolated** — players in game A never see game B.

`connect()` joins immediately. Use it for one ongoing drop-in world. If the game has a
Play/Online/Local/Bots menu, call it only after the online click and call `room.leave()` when the
player returns to the offline menu. Immediate connect + spawn is valid only when loading the game
already means joining the always-online world; do not put a fake Play screen in front of a player
who is already present. Use `matchmake()` below for fresh bounded sessions with queue/quorum/fair
start/backfill behavior.

---

## `me` — publish your own state

Replaces your state wholesale. Call on a **fixed tick (~10–20Hz)**, not every render frame — each call is one network message.

```ts
room.me.set({ x, y, z });
room.me.snap({ x: spawnX, y: spawnY, z: spawnZ }); // respawn/teleport: hard-reset remote history
```

## `players` — everyone in the room

A fresh `Map` each read; **includes you** (skip with `id === room.id`). For remote players `p.state` is **auto-smoothed** (interpolated); for yourself it's live. `p.stateRaw` is always the latest raw snapshot (use it for hit-tests / logic). A reserved reconnecting seat stays in `players` with `p.connected === false`; use `room.activePlayers` when gameplay needs the live transport quorum.

```ts
for (const [id, p] of room.players) {
  if (id === room.id) continue;
  draw(p.name, p.state.x, p.state.y, p.state.z);   // p.state is typed as State
}
```

Remote players glide instead of teleporting between network updates — see **[Smoothing remote players](#smoothing-remote-players)**.

Each player carries `p.uid` (*0.17.0*): their stable id **in this game** — the same across reloads,
devices and rooms of the game, different in every other game, never the account id. Key anything
that outlives a session (scores, colours, saves, "is this me") by `uid`, never by `id`, which is a
session id and changes on every reload. It is opaque; never parse it. `p.team` (*0.17.0*) is the
team index the relay assigned (`-1` = none): the `open` preset's `teams: N` knob (kept by `uid` for the
room's life) or the `teams` preset's current round.

Each player also carries `p.avatarUrl` — the VRM avatar that player picked on their genex profile (guests get a per-session pick), verified server-side from their identity token so it can't be spoofed. It's the **fallback** body, not the default one: in a game that generated its own character, every player wears that character, and `p.avatarUrl` renders each player's own look only when the game has none. The genex controller kit's `loadRemotePlayerCharacter({ avatarUrl: p.avatarUrl })` makes that decision for you and shares one parsed base across remotes. The field is `''` when unknown (older relay/API), so always keep a bundled fallback. Don't put an avatar URL in your `me.set` state — this field replaces that.

## `shared` — shared room state

A key/value store (any JSON) synced to everyone. Use for world state, scores, the current round, etc.

```ts
room.shared.set('round', 3);
room.shared.get('round');   // 3
room.shared.keys();         // ['round', ...]
```

## `objects` — shared objects nobody owns until claimed

For a **ball, a puck, an NPC** — a moving thing that isn't any one player. Exactly one client
**owns** an object at a time (the server enforces it); the owner simulates it and `set`s it, and
everyone else reads it **auto-smoothed**, on the same interpolation as remote players. Ownership
survives the owner leaving — the object is reassigned to the room host.

```ts
// Legacy fire-and-forget claim: optimistic locally, corrected by the relay if rejected.
if (iTouched) room.objects.claim('ball');

// Irreversible action: wait for the authoritative result.
const result = await room.objects.claimConfirmed('ball');
if (result.accepted) applyKick();
else if (result.reason === 'held') retryWhileStillTouching(result.retryAfterMs);

if (room.objects.get('ball')?.isMine) {
  room.objects.set('ball', simulateBall());        // only the owner's writes land
}
const ball = room.objects.get('ball');             // { owner, isMine, epoch, state, stateRaw }
drawBall(ball.state);                              // smoothed for everyone (live for the owner)

room.objects.release('ball');                      // give it up (stays until reclaimed)
room.objects.remove('bullet');                     // destroy transient objects when done

await room.objects.releaseConfirmed('ball');       // acknowledged + idempotent under reconnect
await room.objects.removeConfirmed('bullet');      // acknowledged owner-only removal

// Deliberate discontinuity: one hard reseed, never an old-to-new interpolation sweep.
room.objects.snap('ball', { x: 0, y: 1, z: 0, q: [0, 0, 0, 1] });
```

Keep object state **flat** (top-level numbers + a 4-number quaternion) so it smooths, same as a
player. `state` is render-only and smoothed; `stateRaw` is the raw latest for every gameplay read
(hit-tests, reach, pickups, physics adoption, discrete values). `objects.ids()` lists them.
`objects.set()` and `objects.snap()` are owner-only: the SDK ignores an unowned call and warns
once per object/operation. Await `claimConfirmed()` and check `accepted` before an irreversible
write; `claim(); set()` remains valid because `claim()` is optimistic locally.

The relay enforces a short minimum ownership hold to prevent contact thrash. A current-owner
reassert is a true no-op: it does not extend that hold. `claim()`, `release()` and `remove()` are
fire-and-forget: they send the same request as the confirmed methods and ignore the answer — a lost
`claim()` reverts its optimistic ownership. Use the confirmed methods when feedback, impulses, seats,
scoring, release, or removal must not lie. Every request carries a stable request id and is resent
after a reconnect, so an accepted operation is idempotent. A rejected result reports the current
owner and, for `held` / `rate-limited`, `retryAfterMs`.

A `timeout` result means the outcome is **unknown**, not "failed": the relay may have applied the
operation and only the answer was lost. Shared owner truth (`objects.get(id)?.isMine` /
`owner`) converges through the state mirror regardless — treat it, not the timed-out promise, as
authoritative before tearing anything down.

`claimConfirmed(id)` is an ordinary fair player claim, including when the caller happens to be host.
Only host-owned lifecycle work such as initial seeding or a goal reset should request
`claimConfirmed(id, { authority: 'host' })`; the relay accepts that bypass only from the current host.
When it actually bypasses an active hold the result reason is `host-authority`; a non-host request is
rejected as `not-host`. Do not use host authority for ordinary host-player collisions.

`me.snap` and `objects.snap` are for discontinuities only: respawn, teleport, reset, or a player mode
edge such as exiting a vehicle. Ordinary movement must use `set`, otherwise motion will visibly snap.

## `isHost` / `host` — the elected room authority

One client is the **host** — the earliest **signed-in** player still present (guests host only
while no account is in the room), re-elected automatically. The host can change on **join** as
well as leave: the first account entering a guest-hosted room takes over. Use it to pick a single
writer for scores/rounds or a single simulator for NPCs.

```ts
if (room.isHost) room.shared.set('round', nextRound);   // only the host advances the round
room.on('host', (id) => {});                             // host changed (migration)
```

`isHost`/`host` settle within the first patch after `connect()` — read them in your loop (or react
to `on('host')`), not once at startup. `isHost` is `false` while the session is reconnecting, until
the fresh snapshot says who the host is now (*0.17.0*), so a write behind it is never a stale
ex-host's; `host` is the raw field.

## `on` — events

```ts
room.on('join',   (id, state) => {});  // a player appeared (also fires for YOU on connect)
room.on('change', (id, state) => {});  // a player updated their me-state
room.on('leave',  (id)        => {});  // a player left
room.on('shared', (key, value) => {}); // a shared key changed
room.on('object', (id)        => {});  // an object's owner changed — the render glides across it (soft handoff)
room.on('host',   (id)        => {});  // the room host changed
room.on('hit',    (payload)   => {});  // a custom event someone sent (see `send`)

room.on('room:open', ({ open })  => {}); // the host opened/closed the room to newcomers (setRoomOpen)

room.on('reconnecting', ({ attempt }) => {}); // connection dropped — auto-reconnect underway
room.on('reconnected',  ()            => {}); // back in the SAME seat: id, objects, host intact
room.on('disconnect',   (code)        => {}); // terminal — connect() fresh to play again
```

`on(...)` returns an unsubscribe function.

## Reconnection (automatic)

A dropped socket (Wi-Fi blip, brief signal loss) is **not** immediately a leave: the relay holds your
seat for a grace window (~30s) and the Colyseus client reconnects the same room in place, with backoff
(~0.25s→4s, nine attempts, the last one ~24s in — inside the grace). A short blip keeps the same session
id, owned objects, and host status. Simulation availability is a separate lease: if the disconnected
seat is host for longer than the relay's short host-failover grace, an active peer becomes host and
host-owned objects move once. A returning old host keeps its seat but does not steal authority back.
Host-tick callbacks pause while their socket is reconnecting and resume only if that session still owns
the host role. After a long reconnect, remote interpolation histories are rebased to current truth so
they cannot draw a whole-map catch-up streak.

Every drop takes this path, however long the session has been up. `reconnecting` fires once per
attempt; `reconnected` fires only after the room's state is current again, so `isHost`, owners and the
roster are safe to read in it. Nothing you send while disconnected is queued: player and object state
self-heal on the next publish, and lost `send()` events / inputs are counted in a console warning.

Render `reconnecting`/`reconnected` as an overlay and keep your loop running. `disconnect` is terminal
(server restart, revoked session `4401`, or the link never recovered `4003`): read a fresh token and
`connect()` again. A deliberate `leave()` never reconnects. The relay also broadcasts `server:restart` right before
a deploy — flush saves when you see it. An authority session (`connectAuthority`) does more: a deploy or a dead server
moves its seat to a fresh room by itself, on the same session object, saying `draining`, `rejoining` and `rejoined`
(PROTOCOL.md §17.13), and its `disconnect` means it is over for good.

**One seat per player:** the relay enforces a single session per identity per room — a
second tab / device / reloaded page supersedes the previous session (old one gets
`disconnect`, code 4409 — do not reconnect automatically on it: the player is playing in the newer
tab), so the same player never appears twice and reloads never leave a ghost. Reload/close sockets ("going away") get only a ~5s seat-hold; genuine network
drops keep the full reconnection grace.

## `inputs` + `onHostTick` — host-authoritative physics (contested objects)

Claim-on-touch fits any **ownable** body (a ball, a box, a prop) — even when players take turns
bumping it, because the ownership **handoff glides** (a soft handoff, since 0.8.4) instead of
teleporting; give the object a Rapier proxy that's `dynamic` while you own it and a `kinematicPosition`
follower of `state` when you don't. Reserve host-authoritative for a genuine **simultaneous** contest
(two players pushing one crate *against each other*, sumo): let ONE neutral simulation own it — everyone
sends inputs, the relay routes them to the **current host only**, and the host applies them on a fixed
tick and publishes results via `objects` (auto-smoothed for everyone):

```ts
if (pushing) room.inputs.send({ obj: 'crate', push: dir });   // any client → host only

room.inputs.on((fromId, payload) => queue.push(payload));      // fires only while YOU host
room.onHostTick(30, (dtMs) => {                                // runs only on the host,
  // adopt objects + seed from stateRaw on first tick, apply    //  auto-migrates with the
  // queued inputs to YOUR one physics world, then:             //  host election
  room.objects.set('crate', { x, y, z, q });
});
```

`onHostTick` auto-starts on election, pauses during reconnect, resumes after reconnect only if still
host, and stops on demotion, deliberate `leave()`, or terminal disconnect. The disposer is still useful
when the game removes that subsystem earlier. A new host must confirm an explicit host-authority claim
and seed its world from each object's `stateRaw`, so simulation survives host migration without a snap.

## `send` — custom one-off events

Fire-and-forget to all **other** clients (not stored in state). For shots, emotes, pings. The relay's
own names are refused with a warning: `state`, `shared`, `claim`, `release`, `destroy`, `obj`,
`queue`, `seat`, anything starting `__`, `match:`, `server:` or `rate:`, and names over 128 characters.

```ts
room.send('hit', { from: room.id, target: 'xyz', dmg: 10 });
```

Text chat has its own channel — use `room.chat`, not this.

## `chat` — room text chat

```ts
room.chat.send('on my way');

room.chat.on((m) => {                // fires once per line you hadn't seen
  addLine(`${m.name}: ${m.text}`);   // m.text is already sanitized — render as TEXT
});

room.chat.history;                   // every known line, oldest first — render on mount
room.chat.mute(playerId);            // local only; nothing is sent, nobody else is affected
```

**Chat is not `send`** — three differences that matter:

- **Your own lines come back to you**, in server order with the server's timestamp. Render only
  what arrives in `on`; appending your own line locally on submit shows it twice.
- **The relay stamps `from` and `name`** from the verified session. A player cannot post under
  someone else's name, so the name is safe to display as-is.
- **History replays on connect** (last ~50 lines), so a player joining mid-game sees the recent
  conversation. `on` fires for those too, de-duplicated by `id`, and a reconnect backfills exactly
  what the blip missed — a handler that just appends stays correct.

The relay trims each line, strips control and bidi characters, and clamps to 500 code points.
Chat has its own rate budget (~2 lines/second), separate from gameplay traffic, so a busy room
can't starve it and a chat flood can't starve movement.

> **Render `m.text` with `textContent`, never `innerHTML`.** It is another player's input.

## `voice` — mesh voice chat

```ts
import { getShell } from '@genex-ai/embed-sdk';   // 0.32.0+

// Voice is not available inside the Genex app yet — do not draw the button there.
joinBtn.hidden = getShell() === 'app';

// MUST be inside a click/tap handler — browsers gate the mic prompt AND playback on a gesture.
joinBtn.onclick = async () => {
  try { await room.voice.join(); }
  catch (err) {
    // The page around the game withheld the microphone and the player was never asked:
    // this build did not declare it (see below). Nothing the player can allow.
    if ((err as Error).name === 'VoiceNotDelegatedError') showNotice('Voice chat is not available here');
    else showNotice('Microphone needed for voice');   // the player said no, or has no microphone
  }
};

room.on('voice', (participants) => renderVoiceHud(participants));  // joined/left/speaking/connected
room.on('voice:rejected', (info) => showNotice(`Voice is full (${info.limit})`));

room.voice.setMicEnabled(false);      // push-to-talk gate — instant, no renegotiation
room.voice.mute(playerId);            // local only
room.voice.leave();                   // releases the mic (turns the recording indicator off)
```

**The microphone is declared per build.** On its Genex page a game runs in a frame, and the
page gives that frame a microphone only when the build said it needs one. A build that did
not is refused at once, with no prompt — while the very same build works on the game's own
link and on a dev server, which is why it is easy to ship without noticing. The declaration
is made at `genex preview` and `genex publish` (CLI **1.36.6+**), which read the game's own
source and declare the microphone when they find `.voice.join()` called with nothing or
with an options object written at the call — on any `.voice`, so `mm.session.voice.join()`
counts. Both print what the build is given on its Genex page, so a missing declaration
shows before a player meets it. A call the CLI cannot see (`voice.join(opts)` with the
options in a variable, `const { voice } = room; voice.join()`, or code outside the game's
`src/`) is declared by hand, in the game's `package.json`:

```jsonc
"genex": {
  "capabilities": ["microphone"]
}
```

The declaration belongs to the build, so preview or publish again after adding it. The
spatial pack (`npx genex controller voice`) declares the microphone by itself.

The refusal names itself: since **0.16.2**, `join()` rejects with an error whose `name` is
`VoiceNotDelegatedError` when it was the page, not the player, that said no (the browser's
own error is its `cause`). Chromium browsers can make that distinction; in the others the
page's refusal arrives as the browser's own error, the same as a player's.

**Not in the Genex app yet.** Inside the Genex mobile app the microphone is refused for
every game, declared or not, and `join()` rejects as if the player had said no. Hide the
voice button there, as above.

**Party-sized, not room-sized — max 6.** Audio goes peer-to-peer in a full mesh: everyone
uploads to everyone. The relay carries no audio at all, only the roster and the WebRTC
handshake. Past a small party what breaks first is not bandwidth but reliability — a joiner
must negotiate with everyone already present, and every leg can fail. The 7th `join()` is
refused with `voice:rejected`; the room still holds 64 players.

**TURN is automatic — you do not configure it.** Roughly 15% of players sit behind symmetric
NAT, carrier CGNAT, or a firewall that blocks UDP, and cannot connect peer-to-peer at all. In
a mesh that is not a private problem: they fail *every* leg, so nobody in the party hears them
and they hear nobody, while everyone else works fine. `join()` fetches short-lived relay
credentials from the Genex relay before it opens any peer connection, so this is handled for
you with no key to obtain, nothing to put in your bundle, and no code to write.

Pass `iceServers` only to run your own TURN — it is an override, and it suppresses the
platform request entirely:

```ts
await room.voice.join({ iceServers: [{ urls: 'turn:…', username: '…', credential: '…' }] });
```

**Spatial voice** (`npx genex controller voice`) is the version worth shipping in a 3D game:
join with `{ spatial: true }` and the SDK stops playing audio flat, handing you `p.stream`
per participant to drive a `THREE.PositionalAudio`. Distance falloff also softens the cap —
six audible neighbours read as a populated world rather than as a limit.

## `leave`

```ts
room.leave();
```

---

## Smoothing remote players

Remote players are **smoothed automatically** — nothing to configure. `room.players` gives each remote player's `state` rendered slightly in the past and interpolated between snapshots, so motion glides between network updates (you send ~10–20Hz but render at 60). Interpolation runs on the **sender's clock** (each update is timestamped and mapped to your local clock), the way Valve/Unity/Mirror do it — so jitter doesn't distort the motion. The delay **self-tunes to both the live snapshot rate and the link's measured jitter**, so it stays smooth whether you send at 5Hz or 30Hz and whether the connection is a clean LAN or a jittery mobile link — a deeper buffer is used only where the jitter demands it.

Do not add another lerp, snapshot buffer, or remote physics predictor on top. `state` is already the
render value. This relay does not implement classic client-side prediction plus server reconciliation:
your own player is client-authoritative and renders locally; remote entities use interpolation and
bounded extrapolation.

- `player.state` is the **smoothed** value (what you draw); `player.stateRaw` is the **latest raw** snapshot — use it for hit-tests / discrete logic.
- **Your own player is never delayed** — you always render yourself live.
- **Numbers** are interpolated; a 4-element `[x, y, z, w]` **quaternion** is **slerped** (shortest-arc); anything else snaps.
- **Send rotation as a quaternion:** `state.q = mesh.quaternion.toArray()`, then on the remote `mesh.quaternion.fromArray(p.state.q)`. The package slerps it and **output-smooths** it so it glides through turns.
- **Late/dropped packets keep moving:** **position** dead-reckons forward from its last velocity (capped ~0.25s, Source-style) until fresh snapshots arrive; **rotation** also continues the turn but on a **tighter cap** (~0.15s), so a remote's heading keeps moving through a brief gap instead of freezing and then snapping when the next packet lands — the short cap plus output-smoothing bound any overshoot. This is what holds up on high-latency links.

> No client-side prediction/reconciliation: in this relay you're authoritative over **yourself** (you render instantly, the server never corrects you), so there's nothing to predict — smoothing *remote* players is the piece that matters.

---

## Experimental options (off by default)

These are A/B arms of the netcode bench ([PROTOCOL.md](PROTOCOL.md) §15). Each stays off by default
until it wins its gate, and one that loses is marked rejected below; leave them alone unless you are
running that experiment. They are accepted by
`connect()`, `matchmake()`, `createPrivate()` and `joinPrivate()`.

**`pose: true` — typed pose** (PROTOCOL.md §6.6). The reserved keys `x y z yaw vx vy vz anim` of
`me.set()` / `me.snap()` travel as typed relay fields (float32 deltas instead of the whole JSON state
re-sent on every tick); everything else is `data`, sent only when it changes. Omit `vx/vy/vz` and they
are derived from successive positions. Turn it on for **every** client of a game at once. With it on,
remote players interpolate **only** the pose (`yaw` in radians, along the shortest arc; `anim` switches
when the rendered pose reaches it) and **snap** everything else — a rotation synced as a quaternion is
no longer smoothed, so put the heading in `yaw`. A remote posed player's `state` always carries all
eight pose keys. Needs a relay that accepts `__pose`.

```ts
const room = await connect<State>({ urls, room: gameId, auth, pose: true });
room.me.set({ x, y, z, yaw, anim: 'run', hp });   // x..anim → typed pose, hp → data
```

**`smoothing: 'predict'` — REJECTED, bench-only. Do not ship it.** It lost its A/B: with the clock
off, remote players under it showed 18–23 teleports and a speed CV of about 1.9–2.0 on broadband,
mixed-ping skew and a background-tab sender, against 0 teleports and about 0.40 for the default engine,
and on a burst stall a 753 ms freeze (default 436 ms). The numbers are in the
[netcode-bench README](../netcode-bench/README.md#predict-rejected). The option stays only so the bench
can rerun the comparison; games keep the default `'genex'`. (It hands posed players' numeric pose to
Colyseus `Predict`: receive-time stamps, a fixed delay, no dead reckoning past the newest sample.)

**Server clock** (PROTOCOL.md §16). Against a relay that publishes its clock, every session sends a
small heartbeat at 10 Hz and exposes `room.serverNow()` (ms since the room was created), `room.rtt`
(smoothed round trip in ms) and `room.clockSynced`. Against any other relay they are `undefined` /
`false` and nothing is sent. `room.timeUntil(epochMs)` works everywhere: milliseconds until a relay
deadline, on the server clock once synced and on `Date.now()` before. Remote smoothing never uses the
server clock.

---

## Complete minimal example (move a cube, see others as cubes)

```ts
import { connect } from '@genex-ai/multiplayer';
import { waitForPlayer, getColyseusAuth, getColyseusUrls } from '@genex-ai/embed-sdk';
type S = { x: number; z: number };

await waitForPlayer();   // identity gate (guest OR signed-in) — see Connect above
const room = await connect<S>({
  urls: getColyseusUrls(),
  room: GAME_ID,
  auth: () => getColyseusAuth(), // REQUIRED — resolved fresh for this connect
});

const me = { x: 0, z: 0 };

// publish my position ~15Hz (NOT per frame)
setInterval(() => room.me.set(me), 66);

// render loop (your engine / three.js): draw every player at their latest position
function frame() {
  for (const [id, p] of room.players) {
    const cube = cubeFor(id);                 // create-or-reuse a mesh per id
    cube.position.set(p.state.x ?? 0, 0, p.state.z ?? 0);   // auto-smoothed
  }
  requestAnimationFrame(frame);
}
frame();

// drop a player's cube when they leave
room.on('leave', (id) => removeCube(id));

// input just mutates `me`; the tick above syncs it
onKey('right', () => { me.x += 1; });
```

---

## `matchmake` — competitive matches (server-owned)

When players should be **matched into separate capped rooms** instead of sharing one big room (1v1, FFA, teams, invite lobby), use `matchmake()` instead of `connect()`. The queue, roles, winner-stays, forfeit, timeout, and win condition are all **server-owned** — the client declares nothing and runs no matchmaking logic.

```ts
import { matchmake } from "@genex-ai/multiplayer";

// Pass `auth` as a FUNCTION — a handle re-joins many times (re-search/requeue) and tokens rotate
// (~10 min); a function is read fresh each join, a static object goes stale mid-session.
const mm = await matchmake<State>({ urls, room: slug, auth: () => getColyseusAuth() });

// `session` is null WHILE SEARCHING — render your own "finding a match…" HUD until it goes live.
// each frame:
if (mm.session) renderGame(mm.session);        // a live Session (same API as connect())
else renderSearchingHud(mm.matchmaking);

mm.on("matched", () => {/* session is live */});
mm.on("matchStart", ({ roundId }) => {/* round began */});
mm.on("matchEnded", ({ winnerId, scores, draw }) => {/* result screen */});
mm.on("spectate", () => {/* DEPRECATED — never fires: there are no server-side spectators anymore.
                            An overflow searcher now waits in the queue instead of watching. */});
mm.on("error", (e) => {/* queue join failed even after the SDK's automatic retries — persistent
                          (broken auth / server unreachable); fix the cause, then mm.retry() */});
mm.on("disconnect", (code) => {/* *0.17.0*: the match seat ended with 4409 (opened in another tab or
                          device) or 4401 (signed out). The handle stops and does NOT requeue —
                          tell the player; mm.retry() only if they choose to play here again */});

// Report ONLY your own outcome — the server adjudicates. Pick the call that matches the win condition:
mm.eliminated();   // I'm out              (lastStanding)
mm.score(1);       // I scored             (firstToScore / highScoreInTime)
mm.finish();       // I finished the race  (firstToFinish)

mm.retry();        // re-enter the queue after a terminal 'error' (no-op in any other state)
mm.cancel();       // stop searching / leave the match
```

A failed queue join is **retried automatically** with backoff (~10s total), so transient failures
(a token mid-rotation, identity still settling on page load) never surface. Only a persistent
failure emits `error`; the handle then idles until you call `mm.retry()`. A relay that refuses this
SDK's protocol (error code `426`) emits `error` at once — the game needs an SDK update, and retrying
cannot help (`connect()` rejects with the same code).

**`mm.matchmaking`** (read every frame for your HUD): `status` (`searching` | `waiting` | `countdown` | `playing` | `ended`; the legacy `spectating` is never emitted — server-side spectators were removed), `queue` (`{ position, size }`), `players` (reserved seats), `connectedPlayers` (live transports), `opponents`, `teams`, `myTeam`, `scores`, `winCondition`, `config` (numeric knobs), `roundId`, `winnerId`, `message`, and the relay's deadlines: `startsAt` / `endsBy` (epoch ms, or `null`) with `startsInMs` / `endsInMs` — the time left as of this read, measured on the relay's server clock once it is synced, so a countdown is right even when the player's device clock is wrong. Draw countdowns from `startsInMs` / `endsInMs`, never from `startsAt − Date.now()`. `championId`/`challengerId` are 1v1 aliases. During an automatic reconnect the room keeps its decoded state, so status does not transiently regress to `waiting`.

Configure once in the game's `package.json` (reported at `genex preview` AND `genex publish`;
removing it clears the stored config on the next preview/publish — never sent from the client):

```jsonc
"genex": {
  "matchmaking": {
    "preset": "arena",                 // open | duel | arena | teams | private
    "winCondition": "firstToScore",    // lastStanding | firstToScore | highScoreInTime | firstToFinish
    "config": { "scoreTarget": 20, "maxPlayers": 8 }   // numeric knobs, optional
  }
}
```

Presets: **open** (a room of N players, your rules — see below), **duel** (1v1 winner-stays), **arena** (N-player FFA, join-anytime), **teams** (balanced N-v-N), **private** (invite-code lobby). Win conditions (for the batteries-included presets): **lastStanding**, **firstToScore**, **highScoreInTime**, **firstToFinish**; a round that hits the time cap undecided is a draw.

**`open` — bring your own rules.** The minimal preset: the server owns only seating, capacity, and refill; you build teams, rounds, scoring, and win logic yourself on `session.shared` + host election. It runs no match loop, so `status` only goes `waiting`→`playing` (never `ended`), `scores`/`winnerId` stay empty, and **nobody is ever evicted** (no `matchEnded`, no requeue). Config knobs: `minPlayers` (quorum to flip to `playing`; default 1), `maxPlayers` (seat cap, clamped 2–64), `fill` (`1` = keep the room full — grow to max and refill a seat a leaver frees, the default; `0` = lock the room for good once it is simultaneously full (max players at once) — a match with no substitutes; a freed seat stays closed), and `teams` (*0.17.0*; `2`…`min(8, maxPlayers)`: the relay puts each seated player on the smallest team and reports it as `p.team` and in `matchmaking.teams`, never moves a seated player, and gives a returning player — matched by `uid` — the team they had; any other value means no teams). Pick `open` when you want your own rules; pick duel/arena/teams for a ready-made match loop.

### Private lobbies — `createPrivate` / `joinPrivate`

For `preset: 'private'` games, skip the queue: a host mints an invite **code**, friends join it, and everyone lands in the SAME persistent lobby (rounds replay, nobody is evicted). Both handles have the same shape as `matchmake()`, but `session` is live on return (no searching phase).

```ts
import { createPrivate, joinPrivate } from "@genex-ai/multiplayer";
import { share, getEntry } from "@genex-ai/embed-sdk";   // 0.32.0+

const opts = { urls, room: slug, auth: () => getColyseusAuth() };

// host
const lobby = await createPrivate<State>(opts);
showCode(lobby.code);              // show the code as well: the way in when a link will not do

// host's Invite button. share() has to start inside the click, before any await.
inviteBtn.onclick = async () => {
  const { status, url } = await share({ text: "Join my lobby", params: { lobby: lobby.code } });
  if (status === "copied") toast("Invite link copied");
  if (status === "unavailable") showLink(url);   // no share sheet and no clipboard: show the link
};

// friend: one way in, for the code from a link and for a code typed by hand
async function enter(code: string) {
  if (!/^[\w-]{1,32}$/.test(code)) return null;   // anyone can write a link: take a code, nothing else
  try {
    return await joinPrivate<State>(code, opts);
  } catch {
    showNotice("That lobby is no longer open");   // closed, or out of this player's reach
    return null;
  }
}

// at boot, after waitForPlayer(): were they sent an invite link?
const invited = getEntry().params.get("lobby");
const joined = invited ? await enter(invited) : null;   // null: the menu, with its "Enter code" field

// then identical to matchmake(): .session, .matchmaking, eliminated()/score()/finish(), cancel()
```

`share()` builds the link itself: the game's page on Genex plus `?lobby=<code>` (on a
creator's own domain, that address). `getEntry()` gives the parameter back to whoever opens
it, on the game page, on the game's own link and across the sign-in round trip. Do not
build the link from `location.href`: inside the game page that is the frame's bare address,
not the page a friend should land on. Any parameter name works except the platform's own
(`embed`, `ref`, `s`, `from`, `remix`, `slug`, and everything starting `genex_`).

`joinPrivate` rejects when the code does not lead to a lobby this player can reach: it has
closed, or (only where the regional relays do not share presence) its host is on another
region's relay than this player's nearest one. Catch it
and show the menu. Keep the typed code as the second way in: a shell that does not pass the
link's parameter on yet opens the game without it.

## Engine bridge — `@genex-ai/multiplayer/bridge`

For engines that build to the web and cannot hold JS objects: Rust (`wasm-bindgen`), Godot web
exports. A flat facade over this SDK: a session is a numeric handle, every value crosses as a JSON
string, a number or a boolean, and `drainEventsJson(handle)` hands over everything that happened
since the last call, once per frame. Identity comes from `@genex-ai/embed-sdk` (an optional peer of
this package; install it to use the bridge), with a fresh token for every join. The contract is
[`sdks/rust/BRIDGE.md`](../../sdks/rust/BRIDGE.md).

```js
import { connect, setMe, playersJson, drainEventsJson } from '@genex-ai/multiplayer/bridge';
const h = await connect(JSON.stringify({ gameId: 'my-game', name: 'ada', urls: [] }));
setMe(h, JSON.stringify({ x: 1 }));
for (const e of JSON.parse(drainEventsJson(h))) { /* { type: 'playerJoined', id }, … */ }
```

Pages with no bundler load `dist/bridge.global.js` (the SDK and embed-sdk bundled in), which sets
`window.GenexMultiplayerBridge`. A JS game should use the SDK directly, not the bridge.

In-game model calls (`generate`, `generateStream`, `judge`, standing budgets, and voice: push-to-talk
transcription and spoken lines, recorded and played by the page) have their own bridge
entry for engines, `@genex-ai/multiplayer/bridge/models`, and their own classic script,
`dist/bridge-models.global.js` (`window.GenexModelsBridge`, embed-sdk bundled in and nothing of this
SDK): embed-sdk's calls under the same names, each taking JSON text and answering a request id, with
`drainEventsJson()` handing over the results once per frame. A page that loads it beside a
multiplayer bridge script has one identity. The contract is BRIDGE.md's "Model calls". A JS game
calls `@genex-ai/embed-sdk` directly.

*(0.17.3, contract version 2)* A server-authoritative game (below) drives its room through the
bridge's authority calls instead — `openAuthority`, `setInput`, `predictProjectile` (your shot, drawn
the frame you fire it; `''` without a seat or while it reconnects), `setWorld` (a `firstperson` or
`vehicle` room's collision world, 0.17.4), `frame` (your predicted entity and every other one,
interpolated, as one JSON string per render frame), `authorityJson`,
`drainAuthorityEventsJson`, `closeAuthority`, `disposeAuthority` — from
`@genex-ai/multiplayer/bridge/authority`, or on a page from `dist/bridge-authority.global.js`, which is
`bridge.global.js` plus these calls (a relay game keeps loading the smaller script).

```js
const h = GenexMultiplayerBridge.openAuthority(JSON.stringify({ gameId: 'my-game', urls: [] }));
// every render frame:
GenexMultiplayerBridge.setInput(h, JSON.stringify({ moveX: 1, moveY: 0, yaw: aim, buttons: 0 }));
const { me, entities } = JSON.parse(GenexMultiplayerBridge.frame(h));
for (const e of JSON.parse(GenexMultiplayerBridge.drainAuthorityEventsJson(h))) { /* joined, message, … */ }
```

## Server-authoritative rooms — `@genex-ai/multiplayer/authority` *(0.17.2; firstperson, vehicle and projectiles 0.17.4)*

Protocol 4 ([`PROTOCOL.md` §17](./PROTOCOL.md#17-authority-rooms-protocol-4)): the server runs the
game's own room module at a fixed tick, clients send typed input and render what the server writes.
Use it when cheating matters (competitive play); everything above is the relay and is unchanged by it.
Genex's authority servers serve these rooms in production (Asia, EU and US); `npx genex-authority-dev start` serves the same module locally.

```ts
import { connectAuthority } from '@genex-ai/multiplayer/authority';
import * as genexEmbed from '@genex-ai/embed-sdk';

await genexEmbed.waitForPlayer();
const s = await connectAuthority({
  urls: genexEmbed.getAuthorityUrls(),       // the authority cluster, NOT getColyseusUrls()
  regions: genexEmbed.getAuthorityRegions(), // its regions: a room with players in reach, else the nearest; a player alone is moved to players (PROTOCOL.md §17.1)
  home: genexEmbed.getAuthorityHome(),       // the player's region by geography: joined and created in first
  room: 'my-game',
  auth: () => genexEmbed.getColyseusAuth(),
});

function loop(now: number) {
  s.input.moveX = right - left;              // [-1, 1]
  s.input.moveY = up - down;
  s.input.yaw = aimAngle;                    // radians
  s.input.buttons = firing ? 1 : 0;          // your bitmask, < 2^24
  s.frame(now);                              // FIRST: sends due inputs, predicts, interpolates
  const me = s.me();                         // your entity, predicted (no input delay)
  for (const e of s.entities().values()) draw(e.id, e.x, e.y, e.yaw);   // others ~100 ms behind
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
s.on('hit', (data) => flash(data));          // events your room module emits
```

- **Input, not state.** `s.input` is sent once per fixed step (the room's tick rate) while you call
  `frame()`; nothing is sent while you do not. There is no heartbeat.
- **Prediction.** When the room runs a movement preset (`topdown`, `firstperson` or `vehicle`), your own entity
  moves the instant you press, with the same step the server runs, and is corrected smoothly when the
  server disagrees.
  Pass `predict: { step, fields }` for your own step, or `predict: false` to render the server's state.
  When your entity respawns (its `epoch` changes) it snaps to the server's new pose and keeps the
  inputs still in flight, which the server applies to the new life, so moving through a death costs no
  correction. `s.telemetry` counts `inputsSent`, `inputsDropped`, `reconciles`, `visibleCorrections`
  (a move of your place past 5 cm: 0.05 × the room's `lengthUnit`, else the preset's implied unit), `peakCorrection`
  (the largest such move, room units; velocity and angles are never in it), `peakStateCorrection` (the largest
  correction of any other mirrored field, each in its own unit: only zero or not says anything) and `reseeds` (respawns of your entity and reconnects, never counted
  as corrections). `s.prediction` says whether your entity is predicted right now, and why not
  (`off`, `no_entity`, `no_preset`, `world_mismatch`).
- **`firstperson`** ([§17.7](./PROTOCOL.md#177-movement-presets)) is Source-engine movement through a
  static world of boxes and ramps, z up: friction, ground and air acceleration (air-strafing), jump,
  duck and crouch-jump, a free step up ledges, staying on the ground down slopes and stairs, sliding
  along walls; a ramp too steep to stand on is a wall. Ask for `tickHz: 60`: air-strafing turns the
  wish direction once per input, so at 30 Hz a perfect strafe gains less than half of what it does at
  60 (sub-steps do not change that). Send `moveX`/`moveY` in WORLD axes (turn your
  camera-relative keys by your view yaw yourself; the step has no trigonometry), `yaw`/`pitch` as the
  aim, and jump / duck / walk on `buttons` (1, 2, 4 by default). Give the session the module's world —
  `connectAuthority({ …, world })` or `s.setWorld(world)` before the first `frame()` — the same
  `{ boxes: [[minX, minY, minZ, maxX, maxY, maxZ], …], ramps: [[…, axis, lo, hi], …] }` the module
  exports: it is validated (`WorldError` when §17.7 refuses it) and hashed, and your entity is
  predicted only while that hash is the room's `params.world`. Otherwise it renders from the server's
  state, and `s.prediction.reason` is `world_mismatch`. Entities then also carry `pitch` (within the
  preset's ±`pitchLimit`), `duck` (0 standing .. 1 ducked; derive the eye height from it), `mstate`
  (`MoveState` bits: 1 onGround, 2 ducking, 4 jumpHeld) and `cap` (the speed multiplier the module
  writes: a ceiling on the speed, never a weaker push, so a wound cannot freeze a player), predicted
  for yours and interpolated for others. `firstpersonWorld(spec)` validates and
  hashes a world, and `stepFirstperson` is the step itself.
- **`vehicle`** ([§17.7](./PROTOCOL.md#177-movement-presets)) is an arcade car on Rocket League's
  ground and air handling, kept level (no pitch or roll): throttle, braking and coasting, boost from a
  fuel tank, grip that turns the velocity with the heading (`driftGrip` while drift is held, so the
  tail slides), a turn rate that grows with speed up to `turnSpeed` and mirrors in reverse, a jump and
  steering in the air. It drives the same hull through the same world as `firstperson` (walls clip
  the velocity along them, nothing bounces), so it takes the same `world` / `setWorld` and predicts
  only while the hashes match. Axes: x/y is the ground, z is up, and `yaw` is the heading,
  counterclockwise seen from above (+yaw turns left; yaw 0 faces +x). The heading is the BODY's
  state, not input: send `moveY` as the throttle (below 0 reverses) and `moveX` as the steer, where
  **+1 turns right, toward −yaw** (your steer-right key is `moveX = +1`, as for any other right input),
  and jump / boost / drift on `buttons` (1, 2, 4 by default); `yaw`, `pitch` and `moveZ` are unused.
  Ask for `tickHz: 60`. Entities then also carry `spin` (the yaw rate, rad/s, positive toward +yaw:
  for wheels and skid marks) and `fuel` (the tank, 0..1), predicted for yours and the server's latest
  for others; your own heading draws along the short arc across ±π. The module writes `fuel` to
  refuel (a boost pad, a respawn: `fuel: 1, spin: 0, mstate: 0` with an `epoch` bump) and `cap` to
  scale both top speeds; the step only burns fuel. `stepVehicle` is the step itself. It turns the
  heading with `psin` / `pcos`, §17.7's portable sine and cosine (exported here), which every engine
  computes to the same bits; the platform's `Math.sin` / `Math.cos` differ in the last bit between
  engines and would desynchronize prediction.
- **Entities** carry `kind`, `owner`, `x y z yaw` (rendered), `vx vy vz`, `hp`, `flags`, `epoch`,
  `data` (JSON text), the projectile fields `t0`, `g`, `src`, the firstperson fields `pitch`,
  `duck`, `mstate`, `cap` and the vehicle fields `spin`, `fuel`. A changed `epoch` is a teleport: it snaps, never glides. Another player's snap
  lands when its render time (the render delay behind) reaches the bump, the time lag compensation judges a shot
  at; until then it is drawn where it was, and `epoch` reports the life drawn.
- **Projectiles** ([§17.9](./PROTOCOL.md#179-projectiles)) are entities with a launch tick `t0 > 0`,
  a gravity `g` and their shooter's seat `src` (`''` for a server one). Each is drawn from its
  closed-form flight (`projectileAt`), never interpolated: another player's at the server's present,
  not 100 ms behind. Fire your own with `s.predictProjectile({ kind, x, y, z, vx, vy, vz, g })` while
  staging the input that fires: it is drawn that same frame under the id the room module's launch
  gets (`<seat>.<seq>.<n>`), keeps that id when the server's projectile confirms it, and flies on
  from where the prediction was; one the server re-launches as its own (a bounce) is drawn at the
  server's present from then on. One no state ever shows (refused, or removed by a hit before a patch
  carried it) is dropped as soon as the server acknowledges the input that fired it, one whose input
  a drop lost at the reconnect's first state (the next shot reuses its id), and at the latest after
  max(2·RTT, 600 ms). While the socket is down (`reconnecting` until `reconnected`) it predicts
  nothing and answers `''`: no input goes out then. Every client in a room that launches projectiles must implement §17.9: an
  older one draws each projectile frozen at its launch point.
  A projectile is never `me()`. `s.telemetry` counts `projectilesPredicted`, `projectilesConfirmed`,
  `projectilesRejected` and the latest `lastProjectileLeadMs`. The module side is
  `ctx.projectiles.launch / at / sweep`.
- **Predicted hits** ([§17.9](./PROTOCOL.md#179-projectiles), *Predicted hits*): show a hit the moment
  your own shot reaches a target on your screen, not a round trip later. The session tests the shot
  against the entities as it draws them, by the room module's own two rules, and the states that
  follow settle it; the server still decides every hit, and nothing is sent.

  ```ts
  s.onPredictedHit((hit) => marker.show(hit.id, hit.target, hit.x, hit.y, hit.z));
  s.onHitSettled((hit, confirmed) => (confirmed ? marker.keep(hit.id) : marker.takeBack(hit.id)));
  // while staging the input that fires:
  s.predictProjectile({ kind: 'bolt', x, y, z, vx, vy, vz, g, hits: { kinds: ['player'], radius: 0.5 } });
  const hit = s.predictHitscan([x, y, z], [dx, dy, dz], { range: 200, radius: 0.5, kinds: ['player'] });
  ```

  A projectile's `hits` are what the module passes `ctx.projectiles.sweep(id, { kinds, radius })`: each
  `frame()` tests the straight path from where the last frame drew your projectile to where this one
  does, and the nearest target is its hit (one per projectile). `predictHitscan(origin, dir, options)`
  takes what the module passes `ctx.rewind.hitscan` and answers the hit or `null` (and `null` while
  the socket is down). The targets are the entities of those kinds where this frame draws them, never
  a projectile, a physics body or anything your own seat owns. A `PredictedHit` is `{ id, kind, target,
  x, y, z, dist }`: `kind` is `'projectile'` or `'hitscan'`, `id` the projectile's id or
  `<seat>.<seq>.h<n>` for the input's n-th hitscan, `x y z` where the path or the ray enters the
  target's sphere, and `dist` the distance the module's own test would report. Each hit is told once to
  `onPredictedHit` and settled once to `onHitSettled`; both return an unsubscribe and stay subscribed
  when the seat moves to another room. By default a hit is settled by the target's health: lower `hp`,
  a new `epoch` or a removed entity means hurt. A projectile's hit is confirmed by the first state
  that shows that. A hitscan's is decided by the first state that covers its input: hurt confirms,
  unhurt cancels. Either is cancelled after max(2·RTT, 600 ms) with no word, and by a drop. A module
  that tells a hit some other way (an event, no `hp`) passes `settle: 'manual'` and calls
  `s.confirmHit(id)` or `s.cancelHit(id)` from its own event. A target someone else hurts in the
  same moment also confirms a projectile's hit: a state says that it was hurt, not by whom. `s.telemetry`
  counts `hitsPredicted`, `hitsConfirmed` and `hitsCancelled`.

  **Bodies.** A target is a sphere of `radius` round the entity's position, which fits an entity
  whose position is its centre. A `firstperson` body's position is its feet, so give both sides the
  body's size ([§17.9](./PROTOCOL.md#179-projectiles) *Target shapes*): `height` makes each target an
  upright capsule of `radius` standing on its position, and `duckHeight` is its height fully ducked
  (the preset's `radius`, `standHeight` and `crouchHeight`: 16, 72 and 54 by default). The module
  passes them to `sweep`, `rewind.hitscan` and `rewind.overlapAt`, and the client declares the same
  numbers. With a `height` a hitscan's `dist` is where the ray enters the body. A shape the module
  would refuse (not a finite number at least 0, a `duckHeight` alone) predicts nothing.

  ```ts
  const BODY = { kinds: ['player'], radius: 16, height: 72, duckHeight: 54 };
  s.predictProjectile({ kind: 'bolt', x, y, z, vx, vy, vz, hits: BODY });
  const hit = s.predictHitscan([x, y, z], [dx, dy, dz], { ...BODY, range: 4000 });
  // the room module, with config.lagComp: { buttons: FIRE, projectiles: true }
  ctx.projectiles.sweep(boltId, { ...BODY, rewind: true });
  ctx.rewind.hitscan(origin, dir, { ...BODY, range: 4000 });
  ```

  `rewind: true` is the module's alone ([§17.5](./PROTOCOL.md#175-lag-compensation) *A seat's
  projectile*): it judges a seat's projectile against where that seat drew each target for the same
  stretch of flight, so a bolt aimed at a strafing player as drawn is confirmed. Without it the room
  judges against its present, a whole lag of walking further on, and the predicted hit is cancelled.
- **Physics rooms** ([§17.10](./PROTOCOL.md#1710-physics)): the server simulates rigid bodies and
  this session draws them; nothing on the client steps physics. Every join sends the `physics@1`
  capability, which a physics room requires (426 without it). A body entity (one with a descriptor in
  the state's `bodies`) comes out of `entities()` with `body: true`, its drawn orientation in
  `qx qy qz qw` (z up) and the server's `sleep` flag; its `x y z` are the server's present, not
  100 ms behind: the latest state (the body at the patch's tick + 1) extrapolated on the room clock
  by its velocities (at most 250 ms, back a tick at most before its tick, not at all while asleep), and a newer state eased in from where
  the older one was drawn (the offset decaying as e^(−age / 100 ms)). An `epoch` bump, a correction
  over one metre or a body's first state snaps. A body out of this client's view is still listed,
  held at its last state, until its descriptor goes. `vx vy vz` on a body are its linear velocity in
  room units/s. `s.telemetry` counts `bodyStates`, `bodySnaps` and `peakBodyCorrection`. The drawing
  is `physics-draw.ts` (`bodyStateOf`, `extrapolateBody`, `receiveBodyState`, `drawBody`), held to
  the netcode bench's `physics-draw.json` vectors. A body entity is never `me()`. The module side is
  `config.physics` and `ctx.physics` (commands, queries answered next tick, events, `body(key)` for
  subscribed kinds); the wire and the reference tables are `wire.ts` and `physics.ts`. Genex's authority
  servers run these rooms on the pinned core. `s.setPhysics(hash)` (or `connectAuthority({ …, physics })`)
  names a physics world your client runs a copy of; `s.physics.reason` is `physics_mismatch` while the
  room's hash differs.
- **Physics prediction** ([§17.11](./PROTOCOL.md#1711-physics-prediction)): give the session the core,
  `connectAuthority({ …, world, physicsCore: async () => { const p = await import('@genex-ai/physics');
  await p.init(); return p; } })`, and in a predicting room (the default for physics rooms) it steps the
  bodies near you in a world of its own and draws them at your present (`predicted: true` on their
  view); the core loads only once the room sends keyframes, and `wasmSimdSupported()` says when to pass
  the non-SIMD module instead. `predictPhysics: false` turns it off; `s.physicsPrediction` reports
  `status` (`on`, `off`, `loading`, `unavailable`, `mismatch`, `self_test`, `diverged`, `cpu`), how
  keyframes were adopted, the slowest and latest replay and how many held a 60 Hz frame back
  (`peakResimMs`, `lastResimMs`, `slowResims`), and how often the replay budget fell back to `cpu` and came back
  (`fallbacks`, `recoveries`: `cpu` probes a replay every 500 ms and turns prediction on again after
  four calm ones). The budget is the device's (4 ms desktop, 5 mobile); `physicsBudgetMs` overrides it
  when it is a finite number over 0 (benches and CI on a slow host; a game leaves it unset). Remote players move by their velocity or, in a room asking
  `remotePredict: 'inputDecay'`, by their last input repeated with decay (`'hold'`: held). Module commands are not
  predicted, except the rules the module writes as pure functions and hands the client too:
  `contacts(a, b)`, a seat contact rule (a car-to-car bump) run in your own entity's prediction
  against the other seats, and `bodyRule({ tick, seats, body })`, a body rule (a scripted hit on a
  ball) run before every step of the client world, and `kinematicRule(key, tick)`, where the module
  poses its kinematic bodies (a door, a moving floor) at each tick, so the client world moves them as
  the room does and draws them as predicted bodies (and by the rule on the server's timeline whenever
  it does not predict them: no core, `cpu`); the module must run the same functions. Held to
  the netcode bench's `physics-predict.json` (tolerance 0 on the client stateHash) and
  `seat-contacts.json`. With `contacts`, `seatDrawing` chooses how other seats are drawn:
  `predicted` (default, the Rocket League model) on your car's clock, every other seat stepped by the
  room preset under its last input (`remotePredict: 'hold'` holds it) with the module's whole contact
  pass (`contactPass`, else `contacts` on every pair) run on every seat and yours, each correction
  eased in as a decaying offset that keeps the drawn velocity and never pulls a seat back against its
  motion (`drawTick()`, `drawLead()` say where they were drawn); `separate` on
  the render timeline but moved out of your drawn entity by the rule and taken round it, never across
  it (draw-only); `timeline` on the render timeline only (a seat that missed yours on the server can
  be drawn through it). `predicted` and `separate` keep every seat out of yours and out of each other
  ([§17.11 *Drawing other seats*](./PROTOCOL.md#1711-physics-prediction)). A room whose module
  declares `config.contacts` (the universal contact policy: a genre preset such as `shooter` or
  `vehicle-arena`, a contact shape and per-pair rules by tag, §17.11 *Contact policy*) needs no
  `contacts` or `contactPass`: given neither, the session runs the declared policy the state carries
  as both, in your prediction, the seat prediction, the physics replay and the drawing guard. The
  authority host runs the same pass on the server after each tick's preset steps and before the
  module's `step`, so the module writes no contact code at all (and must not run a pass of its own).
- **Letting a held body go.** A module that holds a body with `cap` 0 and lifts it unannounced lifts it for inputs on their
  way, so a held stick lurches by about speed × round trip. Announce the tick (a countdown does anyway) and give the session a
  `seatRule` that sets `cap` on it (§17.11 *Seat rules*): every seat starts on one tick, and no correction, measured on UDP.
- **Input repeat** is a room setting ([§17.11 *Input pacing*](./PROTOCOL.md#1711-physics-prediction),
  *The setting*): `config.inputs: { preset?, repeat?, settleMs? }` (`settleMs`: §17.11 *A quiet seat*), `repeat` (`'on'` or `'off'`) as given, else
  the genre preset's (`inputs.preset`, else `config.contacts.preset`), else on; `vehicle-arena` is off,
  `shooter`, `platformer`, `party` and `physics-sandbox` on (`INPUT_PRESETS`). On, a starved seat's
  held input is repeated and the session compares your prediction at
  `reconcileThrough(held, ack, inRep, sent)` (`ack + inRep` once sent; past the inputs sent, a hitch,
  it waits at the input it compared at last) and throttles after a starve; off, the room holds a starved seat
  and the session reads the plain ack and never throttles. The session reads the room's setting from
  the state's preset text (`presetInputRepeat`); a bad `config.inputs` is refused by its path.
- **The link, for a HUD** ([§17.3](./PROTOCOL.md#173-state-and-input), *Ping*): `s.pingMs` is the
  link's smoothed round trip to the room's server in ms (-1 until the first is measured), and
  `s.region` the name of the region that server is in (`''` for a server no region lists; it follows
  a move to another region's room). Show a player these two. `s.rttMs` is the round trip of an input
  to the state that acknowledges it, which the clock and a predicted hit's wait run on: a paced room
  (one with a movement preset) holds a seat's inputs in a buffer before it steps them, up to 100 ms
  on a link that stalls, and `rttMs` includes that wait, so it is not what a game shows as ping.
- **Reconnection** is automatic and in place, as for `connect()`; `reconnecting`, `reconnected` and
  `disconnect` fire as there. An input that came due while the socket was down is dropped, never
  replayed. `leave()` during an outage still leaves: it stops reconnecting, and a retry already under
  way leaves the moment it lands.
- **The fast channel** ([§17.12](./PROTOCOL.md#1712-the-fast-channel-fast1)), on by default: over UDP for Node
  clients (bots, the netcode bench, tests) and over WebTransport in a browser, with nothing to pass.
  `connectAuthority({ … })` asks for `fast@1`, `fast: false` turns it off,
  and `openUdpFastSocket` from `@genex-ai/multiplayer/authority/fast-udp` is there to wrap. One line per join
  names the transport and any fallback (`session.fast.line`; stderr, or `fastLog`). In a room that
  offers it your inputs go by UDP datagram, each one in several (a lost datagram costs nothing), and the
  room's motion comes back as per-seat ack-delta snapshots written into the same state a patch writes,
  so prediction, reconcile and interpolation run unchanged; a WebSocket held up by a lost TCP segment
  no longer holds them. Join, events and the rest of the state stay on the WebSocket. The seat moves only
  once the path is proven, with the WebSocket carrying everything until then, so a network that blocks UDP
  loses no input. With no snapshot 1 s after the first datagram or 2 s after the last, a binding it cannot
  use, or the server's `__fast:off`, the seat goes on by WebSocket, every input sent stepped once and every
  motion field at the WebSocket's latest value, and comes back by itself when the path does (retrying from
  1 s up to every minute, with jitter). A seat with nothing to send keeps its channel with an empty datagram
  every 250 ms, and a NAT rebinding or a Wi-Fi to mobile move keeps it on UDP. `s.fast` says `live`,
  `snapshots`, `fallbacks`, `returns` and `fallback`: why the seat is on the WebSocket now (`no-webtransport`,
  `no-relay`, `not-offered`, `unreachable`, `handshake`, `stall`, `server`). A room without the channel plays
  exactly as before.
- **Lag compensation.** Every input tells the server what you saw: other entities their render delay
  in the past, whether or not your own entity is predicted.
- **The render delay** ([§17.3](./PROTOCOL.md#173-state-and-input), *The render delay*) is
  `renderDelayMs` (default 100) in a room that publishes no ceiling. Where the room publishes one (its
  module's `config.interpolation.maxDelayMs`, at most 250, when the server allows it), `renderDelayMs`
  is the floor and the delay follows your link between the two: it rises when states land later than
  it covers, so other players keep moving instead of standing still and jumping, and falls back slowly
  on a steady link. Interpolation, respawn steps and your inputs' render time all use the one value;
  `s.renderDelayMs` reads it.
- **Every server message** also reaches `onEvent(type, data)` when you pass it, in order and with no
  name withheld (`on(type)` skips the session's own event names) — for a facade forwarding them all.
- **Refusals** reject `connectAuthority` with the server's error; branch on `err.code` (`JoinError`):
  402 the game's owner is not entitled to authority rooms (final; not retried), 424 no room module is
  published, 429 the owner's room quota refused a new room, 426 this package is too old for the
  server (update and republish). 503 (no capacity) is retried after 1, 2 and 4 s (`capacityRetryMs`).

A game's server code is one module typed by `@genex-ai/multiplayer/authority/module`, which has no
dependencies so it can be bundled alone:

```ts
import { defineRoom } from '@genex-ai/multiplayer/authority/module';

export default defineRoom({
  contract: 1,
  config: { tickHz: 30, preset: { name: 'topdown' } },
  init: () => ({}),
  onJoin: (ctx, player) => { ctx.entities.spawn({ kind: 'player', owner: player.id }); },
  onLeave: (ctx, player) => { const e = ctx.entities.ownedBy(player.id); if (e) ctx.entities.remove(e.id); },
  onInput: () => {},
  step: () => {},
});
```

A `firstperson` room exports its collision world beside its config; the server validates it at init
and writes its hash into the resolved preset's `params.world`, and the game client passes the same
world to `setWorld`:

```ts
import { defineRoom } from '@genex-ai/multiplayer/authority/module';
import world from './world.json';            // { boxes: [[…6], …], ramps: [[…9], …] }, shared with the client

export default defineRoom({
  contract: 1,
  config: { tickHz: 60, preset: { name: 'firstperson' } },
  world,
  init: () => ({}),
  onJoin: (ctx, player) => { ctx.entities.spawn({ kind: 'player', owner: player.id, z: 0 }); },
  onLeave: (ctx, player) => { const e = ctx.entities.ownedBy(player.id); if (e) ctx.entities.remove(e.id); },
  onInput: () => {},
  step: () => {},
});
```

A `vehicle` room exports its world the same way, and refuels on a respawn:

```ts
import { defineRoom } from '@genex-ai/multiplayer/authority/module';
import world from './arena.json';            // the floor, walls and ramps, shared with the client

export default defineRoom({
  contract: 1,
  config: { tickHz: 60, preset: { name: 'vehicle' } },
  world,
  init: () => ({}),
  onJoin: (ctx, player) => { ctx.entities.spawn({ kind: 'car', owner: player.id, z: 0, fuel: 1 }); },
  onLeave: (ctx, player) => { const e = ctx.entities.ownedBy(player.id); if (e) ctx.entities.remove(e.id); },
  onInput: () => {},
  step: () => {},
});
```

A room can ask a language model (an AI referee, an NPC's decision, a storyteller the whole room
hears) with `ctx.models` ([PROTOCOL.md §17.14](./PROTOCOL.md#1714-model-calls)). The room has no
network: the ask is queued with the tick's output, the server asks the model, and the whole answer
arrives in `onModelResult` on a later tick. Nothing waits for it, so every status but `ok` needs a
rule of the game's own:

```ts
import { defineRoom } from '@genex-ai/multiplayer/authority/module';

export default defineRoom({
  contract: 1,
  init: () => ({ line: 'The match begins.' }),
  onJoin: () => {},
  onLeave: () => {},
  onInput: () => {},
  step: (ctx) => {
    if (ctx.tick % 600 !== 0) return;                       // every 20 s at 30 Hz
    ctx.models.generate('commentary', {                     // false: not now (off, still waiting, too many)
      modelId: 'your-configured-model-id',
      prompt: `Say one short line about a match at tick ${ctx.tick}.`,
      outputFormat: 'text',
      maxCredits: 2,                                        // this call's ceiling, never its price
    });
  },
  onModelResult: (ctx, result) => {
    if (result.key !== 'commentary') return;
    if (result.status === 'ok' && typeof result.output === 'string') ctx.state.line = result.output;
    ctx.emit('commentary', { line: ctx.state.line });       // no answer: the last line stands
  },
});
```

The calls are paid from the standing budgets the seated players lend the room: a budget requested
with `shareWithRooms` and lent with the embed SDK's `lendSpendGrantToRoom(grantId, session.code)`
(`session.code` is the room's id). With no lender the result is `no_budget`. `ctx.models.judge`
asks typed questions over a state the same way. `genex-authority-dev start` answers with practice
answers (`result.practice`), so a room is built and tested with no account and nothing spent. A
server that does not let rooms ask a model says so: `ctx.models.available` is false and every ask
answers false.

### A level as a world: `@genex-ai/multiplayer/world-fit`

A world for `firstperson` or `vehicle` from a real level, at build time: `readGltfLevel(path)` reads a glb or glTF and
`sceneFromThree(scene)` (`@genex-ai/multiplayer/world-fit/three`, no Node in it) reads a three.js scene, both into the same scene
file ([WORLD-SCENE.md](WORLD-SCENE.md)) for `genex world fit`. Node names or `extras.genex` say what collides, on which channel and
where a spawn is; a file is hostile input and a refusal names what to change: [WORLD-GLTF.md](WORLD-GLTF.md).

## Rules of thumb

- **`me` / `shared` are synced; everything else is local.** Movement input → mutate a local object → `me.set` it on the tick.
- **Tick `me.set` at ~10–20Hz**, render at your own framerate. One `me.set` = one network message.
- **`room` (game id) must be stable per game** — use the project slug. Same id = same room; different id = isolated.
- **Remote players are smoothed automatically** — read `stateRaw` when you need the raw latest (hit-tests). No server-side prediction — you render yourself live.
- `me.set` replaces your whole state object — send the full object each time, not a partial.

---

## Persistent worlds (optional)

The relay is in-memory — room state is gone when everyone leaves or the server restarts. To persist world state across restarts, use `@genex-ai/embed-sdk`'s state helpers (they own auth tokens, guest handling, and write-conflict decoding):

```ts
import { loadWorldState, saveWorldState } from '@genex-ai/embed-sdk';

// load on boot
const { data, version } = await loadWorldState();
initWorld(data ?? defaultWorld());

// save (from ONE authority — the elected host — debounced, with ifVersion so
// races surface as { conflict: true } instead of silently clobbering)
if (room.isHost) await saveWorldState(world, { ifVersion: version });
```

The relay prefers signed-in players when electing the host (guests cannot write saves), so host-driven persistence works whenever any account is in the room. Per-player progression belongs in `savePlayerState()` (each player's own slot), never in the shared world blob.
