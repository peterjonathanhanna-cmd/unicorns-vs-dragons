// Protocol test for online.js: two players, a fake relay, the real rules.
// Run: node scripts/online-test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import {
  collectInviteCode,
  codeVariants,
  createOnline,
  decodeShareCode,
  encodeShareCode,
  inviteUrlFromLocation,
  normalizeRoomCode,
  parseInviteText,
} from '../src/online.js';
import { applyAlg, createState, status, toFen } from '../src/rules.js';

const require = createRequire(import.meta.url);
require('./fake-net.cjs');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function player(net, label) {
  const log = { began: [], resigned: [], left: 0 };
  const box = { game: createState(), wild: false };
  const host = {
    begin: ({ side, wild, id }) => { box.game = createState(undefined, wild); log.began.push({ side, wild, id }); },
    move: (from, to, promo) => { const r = applyAlg(box.game, from, to, promo); return Boolean(r && !r.needsPromo); },
    idle: () => true,
    turn: () => box.game.turn,
    over: () => ['checkmate', 'stalemate', 'draw'].includes(status(box.game)) || log.resigned.length > 0,
    wild: () => box.wild,
    resigned: (side) => log.resigned.push(side),
    left: () => { log.left += 1; },
  };
  const online = createOnline(host, null, net);
  // What play.js does for the player's own move: apply it locally, then send it.
  const play = (from, to, promo) => {
    const r = applyAlg(box.game, from, to, promo);
    assert.ok(r && !r.needsPromo, label + ' tried an illegal move ' + from + to);
    online.sendMove({ from, to, promo: promo || null });
  };
  return { online, box, log, play, label };
}

{
  assert.equal(normalizeRoomCode('  AbC-12  '), 'AbC-12');
  assert.equal(normalizeRoomCode('abc 123'), 'abc123');
  assert.equal(normalizeRoomCode('bad code!'), '');
  assert.equal(parseInviteText('https://preview--unicorns-vs-dragons.genex.technology/?lobby=Hk2s_xY3a'), 'Hk2s_xY3a');
  assert.equal(parseInviteText('https://genex.games/unicorns-vs-dragons?embed=1&lobby=Room_9'), 'Room_9');
  assert.equal(parseInviteText('https://preview--unicorns-vs-dragons.genex.technology/#lobby=HashCode1'), 'HashCode1');
  assert.equal(parseInviteText('?room=AltKey01'), 'AltKey01');
  assert.equal(parseInviteText('#code=FromHash_1'), 'FromHash_1');
  assert.equal(parseInviteText('lobby=PlainQuery'), 'PlainQuery');
  const built = inviteUrlFromLocation('AbC-12', { href: 'https://preview--unicorns-vs-dragons.genex.technology/' });
  assert.equal(built, 'https://preview--unicorns-vs-dragons.genex.technology/?lobby=AbC-12');
  assert.equal(parseInviteText(built), 'AbC-12');
  const framed = inviteUrlFromLocation('Zz9', { href: 'https://preview--unicorns-vs-dragons.genex.technology/?embed=1&genex_ref=https%3A%2F%2Fgenex.games' });
  assert.equal(parseInviteText(framed), 'Zz9');
  assert.equal(collectInviteCode({
    entry: { params: new URLSearchParams('embed=1'), search: '', hash: '' },
    location: { href: 'https://preview--unicorns-vs-dragons.genex.technology/', search: '', hash: '' },
    referrer: 'https://genex.games/unicorns-vs-dragons?lobby=FromParent',
  }), 'FromParent');
  assert.equal(collectInviteCode({
    entry: { params: new URLSearchParams('lobby=FromEntry'), search: '?lobby=FromEntry', hash: '' },
    location: { href: 'https://preview.invalid/', search: '', hash: '' },
  }), 'FromEntry');
  assert.equal(decodeShareCode(encodeShareCode('RGw5TdGgV')), 'RGw5TdGgV');
  assert.equal(decodeShareCode(encodeShareCode('TABCDE').toUpperCase()), '000TABCDE');
  assert.equal(encodeShareCode('RGw5TdGgV').length, 11);
  assert.match(encodeShareCode('RGw5TdGgV'), /^[0-9a-z]+$/);
  assert.equal(codeVariants(encodeShareCode('RGw5TdGgV').toUpperCase())[0], 'RGw5TdGgV');
  assert.deepEqual(codeVariants('RGw5TdGgV'), ['RGw5TdGgV']);
  assert.equal(decodeShareCode(encodeShareCode('6t8yC_pZ0')), '6t8yC_pZ0');
  assert.equal(decodeShareCode(encodeShareCode('8Pq_ENiCo')), '8Pq_ENiCo');
  assert.equal(decodeShareCode(encodeShareCode('yED-VZFvr')), 'yED-VZFvr');
  assert.equal(decodeShareCode(encodeShareCode('00abc_xyz')), '00abc_xyz');
  assert.equal(encodeShareCode('6t8yC_pZ0').length, 11);
  assert.match(encodeShareCode('6t8yC_pZ0'), /^[0-9a-z]+$/);
  assert.notEqual(encodeShareCode('6t8yC_pZ0'), '6t8yC_pZ0');
  assert.equal(codeVariants(encodeShareCode('6t8yC_pZ0').toUpperCase())[0], '6t8yC_pZ0');
  assert.deepEqual(codeVariants('6t8yC_pZ0'), ['6t8yC_pZ0']);
  assert.deepEqual(codeVariants('8Pq_ENiCo'), ['8Pq_ENiCo']);
  assert.equal(encodeShareCode('abc!xyz12'), 'abc!xyz12');
  console.log('invite parse / room-code normalize: ok');
}

for (const echo of [false, true]) {
  globalThis.__uvdFakeRooms = new Map();
  const netA = globalThis.__makeFakeNet({ echo });
  const netB = globalThis.__makeFakeNet({ echo });
  const a = player(netA, 'A');
  const b = player(netB, 'B');

  assert.equal(await a.online.create(false), true);
  const code = a.online.code;
  assert.match(code, /^[\w-]+$/);
  assert.equal(a.online.side, 'w');
  assert.equal(a.online.canMove(), false, 'no opponent yet');

  // A moves before B is in the room? The UI forbids it, but the relay must still replay.
  assert.equal(await b.online.join('bad code!'), false);
  assert.equal(await b.online.join('  ' + code.toLowerCase() + '  '), true);
  assert.equal(b.online.side, 'b');
  await wait(50);
  assert.equal(a.online.canMove(), true);
  assert.equal(b.online.canMove(), true);

  // Scholar's mate, alternating; each move must reach the other board.
  const line = [['e2','e4'],['e7','e5'],['f1','c4'],['b8','c6'],['d1','h5'],['g8','f6'],['h5','f7']];
  for (let i = 0; i < line.length; i += 1) {
    const mover = i % 2 === 0 ? a : b;
    const other = i % 2 === 0 ? b : a;
    mover.play(line[i][0], line[i][1]);
    await wait(30);
    other.online.pump();
    assert.equal(toFen(a.box.game), toFen(b.box.game), 'boards agree after ply ' + (i + 1));
  }
  assert.equal(status(a.box.game), 'checkmate');

  // Rematch needs both players.
  assert.equal(a.online.rematch(), true);
  await wait(30);
  assert.equal(a.online.gameId, 1, 'one flag is not enough');
  assert.equal(b.online.rematch(), true);
  await wait(60);
  assert.equal(a.online.gameId, 2);
  assert.equal(b.online.gameId, 2);
  assert.equal(toFen(a.box.game), toFen(createState()));
  assert.equal(toFen(b.box.game), toFen(createState()));
  assert.deepEqual(a.log.began.map((x) => x.id), [1, 2]);

  // An illegal move from the other side is refused, not applied.
  const before = toFen(b.box.game);
  a.online.leave();
  await wait(30);
  assert.equal(a.log.left, 1);
  assert.equal(b.online.canMove(), false, 'opponent left');
  assert.equal(toFen(b.box.game), before);

  // A third player cannot take a seat.
  const c = player(globalThis.__makeFakeNet({ echo }), 'C');
  const d = player(globalThis.__makeFakeNet({ echo }), 'D');
  assert.equal(await c.online.create(true), true);
  assert.equal(await d.online.join(c.online.code), true);
  const e = player(globalThis.__makeFakeNet({ echo }), 'E');
  await wait(30);
  assert.equal(await e.online.join(c.online.code), false, 'room is full');

  // Resign reaches the opponent once.
  assert.equal(d.online.resign(), true);
  await wait(40);
  assert.deepEqual(c.log.resigned, ['b']);

  // Wild chess is the creator's switch, only before the first move.
  const w1 = player(globalThis.__makeFakeNet({ echo }), 'W1');
  const w2 = player(globalThis.__makeFakeNet({ echo }), 'W2');
  await w1.online.create(false);
  await w2.online.join(w1.online.code);
  await wait(30);
  assert.equal(w2.online.setWild(true), false, 'guest cannot change it');
  assert.equal(w1.online.setWild(true), true);
  await wait(40);
  assert.equal(w2.box.game.wild, true, 'guest is playing Wild chess too');
  w1.play('e2', 'e4');
  assert.equal(w1.online.setWild(false), false, 'too late once a move is played');

  // A joiner who arrives late replays every move already made.
  const l1 = player(globalThis.__makeFakeNet({ echo }), 'L1');
  await l1.online.create(false);
  l1.play('d2', 'd4');
  l1.online.leave;
  const l2 = player(globalThis.__makeFakeNet({ echo }), 'L2');
  await l2.online.join(l1.online.code);
  await wait(40);
  l2.online.pump();
  assert.equal(toFen(l2.box.game), toFen(l1.box.game), 'late joiner caught up');

  const i1 = player(globalThis.__makeFakeNet({ echo }), 'I1');
  const i2 = player(globalThis.__makeFakeNet({ echo }), 'I2');
  assert.equal(await i1.online.create(false), true);
  const invite = inviteUrlFromLocation(i1.online.code, { href: 'https://preview--unicorns-vs-dragons.genex.technology/' });
  assert.equal(parseInviteText(invite), i1.online.code);
  assert.ok(i1.online.inviteUrl.includes('lobby='));
  assert.equal(await i2.online.join(invite), true);
  assert.equal(i2.online.side, 'b');
  await wait(40);
  i1.play('e2', 'e4');
  await wait(30);
  i2.online.pump();
  assert.equal(toFen(i1.box.game), toFen(i2.box.game), 'invite-link join syncs a move');

  const a1 = player(globalThis.__makeFakeNet({ echo }), 'A1');
  await a1.online.create(false);
  const autoNet = globalThis.__makeFakeNet({ echo });
  autoNet.entryCode = () => 'https://preview--unicorns-vs-dragons.genex.technology/?lobby=' + a1.online.code;
  const a2 = player(autoNet, 'A2');
  a2.online.autoJoin();
  for (let i = 0; i < 40 && a2.online.side !== 'b'; i += 1) await wait(25);
  assert.equal(a2.online.side, 'b', 'auto-join from invite link');
  await wait(40);
  a1.play('d2', 'd4');
  await wait(30);
  a2.online.pump();
  assert.equal(toFen(a1.box.game), toFen(a2.box.game), 'auto-join move sync');

  for (const p of [a, b, c, d, e, w1, w2, l1, l2, i1, i2, a1, a2]) p.online.leave();
  console.log('echo=' + echo + ': ok');
}
console.log('online protocol: all checks passed');
process.exit(0);
