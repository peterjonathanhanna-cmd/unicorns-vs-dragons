// Teaching mode: pawn rules, progressive stages, saved unlocks, and a friendly AI.
import assert from 'node:assert/strict';
import { algToSq, createState, legalMoves, positionKey, sqToAlg, toFen, unmake } from '../src/rules.js';
import {
  ARCADE_MODES,
  ODDS_OPTIONS,
  PAWN_WARS_CONFIG,
  PRAISE_LINES,
  PROGRESSIVE_STAGES,
  SINGLE_DRILLS,
  TEACH_CUSTOM_KEY,
  TEACH_PROGRESS_KEY,
  boardArrayToFen,
  buildCustomDrillConfig,
  buildFamilyConfig,
  buildFriendlyConfig,
  chooseTeachMove,
  countPieces,
  deleteCustomDrill,
  fenToBoardArray,
  hasKing,
  loadCustomDrills,
  loadTeachProgress,
  pawnOnFarRank,
  saveCustomDrills,
  saveTeachProgress,
  teachApplyAlg,
  teachLegalAlgebraic,
  teachLegalMoves,
  teachStatus,
  unlockNextStage,
  upsertCustomDrill,
  validateCustomDrill,
} from '../src/teach.js';

function memoryStorage(seed = {}) {
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    removeItem(key) {
      delete data[key];
    },
    dump: data,
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pieceCounts(state) {
  const counts = { P: 0, p: 0, K: 0, k: 0, other: 0 };
  for (const piece of state.board) {
    if (!piece) continue;
    if (piece === 'P' || piece === 'p' || piece === 'K' || piece === 'k') counts[piece] += 1;
    else counts.other += 1;
  }
  return counts;
}

function assertLegalChoice(state, cfg, choice) {
  assert.ok(choice && choice.from && choice.to);
  const legal = teachLegalAlgebraic(state, cfg);
  const hit = legal.some((move) => (
    move.from === choice.from
    && move.to === choice.to
    && (move.promo || null) === (choice.promo || null)
  ));
  assert.equal(hit, true, `${cfg.id} ${choice.from}${choice.to} not legal`);
}

// --- Pawn Wars setup ---
{
  const state = createState(PAWN_WARS_CONFIG.fen, true);
  const counts = pieceCounts(state);
  assert.equal(counts.P, 8);
  assert.equal(counts.p, 8);
  assert.equal(counts.K, 0);
  assert.equal(counts.k, 0);
  assert.equal(counts.other, 0);
  assert.equal(countPieces(state, 'w'), 8);
  assert.equal(countPieces(state, 'b'), 8);
  assert.equal(hasKing(state, 'w'), false);
  assert.equal(hasKing(state, 'b'), false);
  assert.equal(pawnOnFarRank(state, 'w'), false);
  assert.equal(pawnOnFarRank(state, 'b'), false);
}

// One step only. e2-e4 is the double step and is not allowed.
{
  const state = createState(PAWN_WARS_CONFIG.fen, true);
  const fromE2 = teachLegalAlgebraic(state, PAWN_WARS_CONFIG, 'e2');
  assert.ok(fromE2.some((move) => move.to === 'e3'));
  assert.equal(fromE2.some((move) => move.to === 'e4'), false);
  const doubles = teachLegalMoves(state, PAWN_WARS_CONFIG).filter((move) => (
    (move.moved === 'P' || move.moved === 'p') && Math.abs(move.to - move.from) === 16
  ));
  assert.equal(doubles.length, 0);
}

// Diagonal capture stays. En passant is removed even when the FEN offers it.
{
  const capture = createState('8/8/8/3p4/4P3/8/8/8 w - - 0 1', true);
  const takes = teachLegalAlgebraic(capture, PAWN_WARS_CONFIG, 'e4');
  assert.ok(takes.some((move) => move.to === 'd5' && move.capture));

  const epFen = '8/8/8/3pP3/8/8/8/8 w - d6 0 1';
  const epState = createState(epFen, true);
  assert.ok(legalMoves(epState, true).some((move) => move.epCapture));
  const taught = teachLegalMoves(epState, PAWN_WARS_CONFIG);
  assert.equal(taught.some((move) => move.epCapture), false);
  assert.equal(teachLegalAlgebraic(epState, PAWN_WARS_CONFIG, 'e5').some((move) => move.to === 'd6'), false);
}

// Far rank is a white win, and the pawn is still a pawn (no promo popup).
{
  const state = createState('1p6/P7/8/8/8/8/8/8 w - - 0 1', true);
  const move = teachApplyAlg(state, PAWN_WARS_CONFIG, 'a7', 'a8', 'q');
  assert.ok(move && !move.needsPromo);
  assert.equal(state.board[algToSq('a8')], 'P');
  assert.equal(pawnOnFarRank(state, 'w'), true);
  const status = teachStatus(state, PAWN_WARS_CONFIG);
  assert.equal(status.over, true);
  assert.equal(status.winner, 'w');
  assert.equal(status.reason, 'far-rank');
  assert.equal(status.message, 'You made it across!');
}

// Capturing the last dragon pawn wins, even before the far rank.
{
  const state = createState('8/8/8/8/8/p7/1P6/8 w - - 0 1', true);
  const move = teachApplyAlg(state, PAWN_WARS_CONFIG, 'b2', 'a3');
  assert.ok(move && move.captured === 'p');
  assert.equal(countPieces(state, 'b'), 0);
  const status = teachStatus(state, PAWN_WARS_CONFIG);
  assert.equal(status.over, true);
  assert.equal(status.winner, 'w');
  assert.equal(status.reason, 'capture-all');
  assert.equal(status.message, 'You got them all!');
}

// Blocked pawns, both sides still have pieces: stalemate, said kindly.
{
  const state = createState('8/8/8/8/8/p7/P7/8 w - - 0 1', true);
  assert.equal(teachLegalMoves(state, PAWN_WARS_CONFIG).length, 0);
  const status = teachStatus(state, PAWN_WARS_CONFIG);
  assert.deepEqual(status, {
    over: true,
    winner: 'draw',
    reason: 'stalemate',
    message: 'Stalemate! Great game!',
  });
}

// A dragon win stays encouraging.
{
  const state = createState('8/8/8/8/8/1p6/P7/8 b - - 0 1', true);
  const move = teachApplyAlg(state, PAWN_WARS_CONFIG, 'b3', 'a2');
  assert.ok(move);
  const status = teachStatus(state, PAWN_WARS_CONFIG);
  assert.equal(status.winner, 'b');
  assert.equal(status.reason, 'capture-all');
  assert.equal(status.message, 'Dragons win this round — great try!');
}

// --- Six progressive stages ---
assert.equal(PROGRESSIVE_STAGES.length, 6);
for (const stage of PROGRESSIVE_STAGES) {
  const state = createState(stage.fen, !stage.enforceCheck);
  assert.equal(toFen(state).split(' ')[0], stage.fen.split(' ')[0], stage.id);
  const moves = teachLegalMoves(state, stage);
  assert.ok(moves.length > 0, `${stage.id} has a move`);
  assert.equal(moves.some((move) => move.rookFrom != null), false, `${stage.id} castles`);
  assert.equal(moves.some((move) => (
    (move.moved === 'P' || move.moved === 'p') && Math.abs(move.to - move.from) === 16
  )), false, `${stage.id} double step`);
  const fromE2 = teachLegalAlgebraic(state, stage, 'e2');
  assert.ok(fromE2.some((move) => move.to === 'e3'), `${stage.id} e3`);
  assert.equal(fromE2.some((move) => move.to === 'e4'), false, `${stage.id} e4`);
  assert.equal(teachStatus(state, stage).over, false, `${stage.id} already over`);
}

// King stage: capturing the dragon king wins, and check does not freeze the other pieces.
{
  const stage = PROGRESSIVE_STAGES[5];
  assert.equal(stage.winOnKingCapture, true);
  assert.equal(stage.enforceCheck, false);
  const state = createState('k7/1P6/8/8/8/8/8/4K3 w - - 0 1', true);
  const move = teachApplyAlg(state, stage, 'b7', 'a8', 'q');
  assert.ok(move && move.captured === 'k');
  assert.equal(hasKing(state, 'b'), false);
  const status = teachStatus(state, stage);
  assert.equal(status.over, true);
  assert.equal(status.winner, 'w');
  assert.equal(status.reason, 'king');
  assert.equal(status.message, 'You caught the Dragon King!');

  const checked = createState('4r3/8/8/8/8/8/P7/4K3 w - - 0 1', true);
  const free = teachLegalMoves(checked, stage);
  assert.ok(free.some((move) => move.moved === 'P'), 'pawn can move while the king is in check');
  const locked = teachLegalMoves(checked, { ...stage, enforceCheck: true });
  assert.equal(locked.some((move) => move.moved === 'P'), false);
  assert.ok(locked.length > 0, 'the king still has a normal escape when check is enforced');
}

// --- Unlock memory ---
{
  const storage = memoryStorage();
  assert.equal(loadTeachProgress(storage), 0);
  assert.equal(unlockNextStage(0, storage), 1);
  assert.equal(storage.dump[TEACH_PROGRESS_KEY], '1');
  assert.equal(loadTeachProgress(storage), 1);
  assert.equal(unlockNextStage(0, storage), 1, 'winning an earlier stage does not lock later ones');
  assert.equal(unlockNextStage(4, storage), 5);
  assert.equal(unlockNextStage(5, storage), 5);
  assert.equal(saveTeachProgress(99, storage), 5);
  assert.equal(loadTeachProgress(storage), 5);
  assert.equal(saveTeachProgress(-4, storage), 0);
  assert.equal(loadTeachProgress(storage), 0);

  const throwing = {
    getItem() { throw new Error('storage blocked'); },
    setItem() { throw new Error('storage blocked'); },
  };
  assert.equal(loadTeachProgress(throwing), 0);
  assert.equal(saveTeachProgress(3, throwing), 3);
  assert.equal(unlockNextStage(1, throwing), 2);

  assert.equal(loadTeachProgress(null), 0);
  assert.equal(saveTeachProgress(2, null), 2);
}

// Praise lines stay short and cheerful.
assert.deepEqual(PRAISE_LINES, ['Yay! Capture!', 'Awesome!', 'Got it!', 'Nice move!', 'Woohoo!']);

// Friendly AI always plays a legal lesson move, including a few plies in.
for (const cfg of [PAWN_WARS_CONFIG, ...PROGRESSIVE_STAGES]) {
  const state = createState(cfg.fen, !cfg.enforceCheck);
  const rng = mulberry32(cfg.id.length * 97 + 11);
  for (let ply = 0; ply < 10; ply += 1) {
    if (teachStatus(state, cfg).over) break;
    const choice = chooseTeachMove(state, cfg, rng);
    assertLegalChoice(state, cfg, choice);
    const applied = teachApplyAlg(state, cfg, choice.from, choice.to, choice.promo);
    assert.ok(applied && !applied.needsPromo, `${cfg.id} ply ${ply}`);
  }
}

// Greedy kid versus the friendly dragon. The kid should win most games, not all of them.
function kidChoice(state, cfg, rng) {
  const moves = teachLegalMoves(state, cfg);
  if (!moves.length) return null;
  let bestScore = -Infinity;
  const best = [];
  for (const move of moves) {
    let score = 0;
    if (move.captured) score += 80;
    if (move.moved === 'P') score += (move.to >> 3) * 5;
    if (score > bestScore) {
      bestScore = score;
      best.length = 0;
    }
    if (score === bestScore) best.push(move);
  }
  const pick = best[Math.floor(rng() * best.length)];
  return { from: sqToAlg(pick.from), to: sqToAlg(pick.to), promo: pick.promo || null };
}

{
  let kidWins = 0;
  let dragonWins = 0;
  let draws = 0;
  for (let game = 0; game < 40; game += 1) {
    const rng = mulberry32(1000 + game * 17);
    const state = createState(PAWN_WARS_CONFIG.fen, true);
    let status = teachStatus(state, PAWN_WARS_CONFIG);
    for (let guard = 0; guard < 160 && !status.over; guard += 1) {
      const choice = state.turn === 'w'
        ? kidChoice(state, PAWN_WARS_CONFIG, rng)
        : chooseTeachMove(state, PAWN_WARS_CONFIG, rng);
      assert.ok(choice, `game ${game} ran out of moves`);
      const applied = teachApplyAlg(state, PAWN_WARS_CONFIG, choice.from, choice.to, choice.promo);
      assert.ok(applied && !applied.needsPromo, `game ${game} rejected ${choice.from}${choice.to}`);
      status = teachStatus(state, PAWN_WARS_CONFIG);
    }
    assert.equal(status.over, true, `game ${game} did not finish`);
    if (status.winner === 'w') kidWins += 1;
    else if (status.winner === 'b') dragonWins += 1;
    else draws += 1;
  }
  console.log(`teach sim kid ${kidWins} dragon ${dragonWins} draw ${draws}`);
  assert.ok(kidWins >= 20 && kidWins <= 36, `kid won ${kidWins}/40, expected about 50-90%`);
}

// make/unmake round trip, including a solo drill that keeps the same turn.
{
  const state = createState(PAWN_WARS_CONFIG.fen, true);
  const start = toFen(state);
  const startTurn = state.turn;
  const sequence = [['a2', 'a3'], ['a7', 'a6'], ['b2', 'b3'], ['c7', 'c6'], ['b3', 'b4']];
  const made = [];
  for (const [from, to] of sequence) {
    const move = teachApplyAlg(state, PAWN_WARS_CONFIG, from, to);
    assert.ok(move, `${from}${to}`);
    made.push(move);
  }
  assert.notEqual(toFen(state), start);
  while (made.length) unmake(state, made.pop());
  assert.equal(toFen(state), start);
  assert.equal(state.turn, startTurn);

  const solo = { ...PAWN_WARS_CONFIG, solo: true };
  const drill = createState(solo.fen, true);
  const drillFen = toFen(drill);
  const first = teachApplyAlg(drill, solo, 'a2', 'a3');
  assert.equal(drill.turn, 'w');
  const second = teachApplyAlg(drill, solo, 'b2', 'b3');
  assert.equal(drill.turn, 'w');
  unmake(drill, second);
  unmake(drill, first);
  assert.equal(toFen(drill), drillFen);
  assert.equal(drill.turn, 'w');
}

function lettersIn(fen) {
  const counts = {};
  for (const char of fen.split(' ')[0]) {
    if (char >= 'a' && char <= 'z' || char >= 'A' && char <= 'Z') {
      counts[char] = (counts[char] || 0) + 1;
    }
  }
  return counts;
}

function isKnightLeap(from, to) {
  const a = algToSq(from);
  const b = algToSq(to);
  const file = Math.abs((a & 7) - (b & 7));
  const rank = Math.abs((a >> 3) - (b >> 3));
  return (file === 1 && rank === 2) || (file === 2 && rank === 1);
}

function playSoloLine(cfg, line) {
  const state = createState(cfg.fen, !cfg.enforceCheck);
  const startFen = toFen(state);
  const startPieces = countPieces(state, 'b');
  const snaps = [startFen];
  const made = [];
  line.forEach(([from, to], index) => {
    assert.equal(teachStatus(state, cfg).over, false, `${cfg.id} ended early at ply ${index}`);
    assert.equal(countPieces(state, 'b'), startPieces - index, `${cfg.id} pawn count before ${from}${to}`);
    const move = teachApplyAlg(state, cfg, from, to);
    assert.ok(move && move.captured === 'p', `${cfg.id} ${from}${to} should capture a pawn`);
    assert.equal(state.turn, 'w', `${cfg.id} stayed on white`);
    made.push(move);
    snaps.push(toFen(state));
  });
  const won = teachStatus(state, cfg);
  assert.equal(won.over, true, `${cfg.id} should be won`);
  assert.equal(won.winner, 'w');
  assert.equal(won.reason, 'capture-all');
  assert.equal(won.message, 'You got them all!');
  assert.equal(countPieces(state, 'b'), 0);
  assert.equal(countPieces(state, 'w'), 1);
  while (made.length) {
    unmake(state, made.pop());
    snaps.pop();
    assert.equal(toFen(state), snaps[snaps.length - 1], `${cfg.id} undo fen`);
    assert.equal(state.turn, 'w');
  }
  assert.equal(toFen(state), startFen);
  assert.equal(toFen(state), cfg.fen);
  assert.equal(state.turn, 'w');
  assert.equal(countPieces(state, 'w'), 1);
  assert.equal(countPieces(state, 'b'), startPieces);
  assert.equal(state.keyLog.length, 1);
  assert.equal(state.reps.get(positionKey(state)), 1);
  return state;
}

// --- Single-piece drills ---
assert.equal(SINGLE_DRILLS.length, 3);

{
  const rook = SINGLE_DRILLS.find((item) => item.id === 'rook-sweep');
  const state = createState(rook.fen, true);
  assert.equal(state.board[algToSq('a1')], 'R');
  for (const square of ['c1', 'c5', 'f5', 'f2', 'h2', 'h7']) {
    assert.equal(state.board[algToSq(square)], 'p', square);
  }
  assert.equal(countPieces(state, 'w'), 1);
  assert.equal(countPieces(state, 'b'), 6);
  assert.equal(chooseTeachMove(state, rook, () => 0), null);
  playSoloLine(rook, [
    ['a1', 'c1'],
    ['c1', 'c5'],
    ['c5', 'f5'],
    ['f5', 'f2'],
    ['f2', 'h2'],
    ['h2', 'h7'],
  ]);
}

{
  const knight = SINGLE_DRILLS.find((item) => item.id === 'knight-hop');
  const state = createState(knight.fen, true);
  assert.equal(state.board[algToSq('b1')], 'N');
  for (const square of ['c3', 'e4', 'f6', 'd7', 'b8']) {
    assert.equal(state.board[algToSq(square)], 'p', square);
  }
  assert.equal(countPieces(state, 'w'), 1);
  assert.equal(countPieces(state, 'b'), 5);
  const line = [
    ['b1', 'c3'],
    ['c3', 'e4'],
    ['e4', 'f6'],
    ['f6', 'd7'],
    ['d7', 'b8'],
  ];
  assert.equal(line.every(([from, to]) => isKnightLeap(from, to)), true);
  assert.equal(chooseTeachMove(state, knight, () => 0.9), null);
  playSoloLine(knight, line);
}

{
  const cfg = SINGLE_DRILLS.find((item) => item.id === 'king-safety');
  assert.equal(cfg.surviveMoves, 8);
  assert.equal(cfg.surviveMovesCounts, 'white');
  assert.equal(cfg.opponent, 'ai');
  assert.equal(cfg.metaMode, 'survive');
  const state = createState(cfg.fen, !cfg.enforceCheck);
  assert.equal(state.board[algToSq('e1')], 'K');
  assert.equal(state.board[algToSq('d1')], 'R');
  assert.equal(state.board[algToSq('d2')], 'P');
  assert.equal(state.board[algToSq('e2')], 'P');
  assert.equal(state.board[algToSq('f2')], 'P');
  assert.equal(state.board[algToSq('a8')], 'r');
  assert.equal(state.board[algToSq('e8')], 'k');
  assert.equal(state.board[algToSq('c5')], 'b');
  assert.equal(state.board[algToSq('d6')], 'p');
  assert.equal(state.board[algToSq('f6')], 'p');
  assert.equal(hasKing(state, 'w'), true);
  assert.equal(hasKing(state, 'b'), true);
  assert.equal(teachStatus(state, cfg, { plies: 20, whiteMoves: 7 }).over, false);
  assert.equal(teachStatus(state, cfg, { plies: 40, whiteMoves: 0 }).over, false);
  const survived = teachStatus(state, cfg, { plies: 15, whiteMoves: 8 });
  assert.equal(survived.over, true);
  assert.equal(survived.winner, 'w');
  assert.equal(survived.reason, 'survived');
  assert.equal(survived.message, 'You kept your King safe!');

  const hunt = createState('8/8/8/8/8/4k3/4K3/8 w - - 0 1', true);
  const takeKing = teachApplyAlg(hunt, cfg, 'e2', 'e3');
  assert.equal(takeKing && takeKing.captured, 'k');
  const kingWin = teachStatus(hunt, cfg, { whiteMoves: 1 });
  assert.equal(kingWin.winner, 'w');
  assert.equal(kingWin.reason, 'king');
  assert.equal(kingWin.message, 'You caught the Dragon King!');

  const danger = createState('8/8/8/8/8/4K3/4k3/8 b - - 0 1', true);
  const loseKing = teachApplyAlg(danger, cfg, 'e2', 'e3');
  assert.equal(loseKing && loseKing.captured, 'K');
  const kingLoss = teachStatus(danger, cfg, { whiteMoves: 4 });
  assert.equal(kingLoss.winner, 'b');
  assert.equal(kingLoss.reason, 'king');

  const rng = mulberry32(77);
  const live = createState(cfg.fen, true);
  let whiteMoves = 0;
  for (let guard = 0; guard < 24; guard += 1) {
    const status = teachStatus(live, cfg, { whiteMoves, plies: guard });
    if (status.over) break;
    const legal = teachLegalMoves(live, cfg);
    assert.ok(legal.length > 0, 'king-safety stalled');
    let choice;
    if (live.turn === 'b') {
      choice = chooseTeachMove(live, cfg, rng);
      assert.ok(choice, 'dragon returned no move');
      assertLegalChoice(live, cfg, choice);
    } else {
      const quiet = legal.find((move) => move.moved !== 'K' && !move.captured) || legal[0];
      choice = { from: sqToAlg(quiet.from), to: sqToAlg(quiet.to), promo: quiet.promo || null };
    }
    const applied = teachApplyAlg(live, cfg, choice.from, choice.to, choice.promo);
    assert.ok(applied && !applied.needsPromo, `king-safety ply ${guard}`);
    if (applied.prev && applied.prev.turn === 'w') whiteMoves += 1;
  }
}

// --- Friendly odds ---
assert.equal(ODDS_OPTIONS.length, 4);
{
  const expected = {
    full: { q: 1, r: 2 },
    'no-queen': { q: 0, r: 2 },
    'no-rook': { q: 1, r: 1 },
    'no-q-rooks': { q: 0, r: 0 },
  };
  for (const odds of ODDS_OPTIONS) {
    const counts = lettersIn(odds.fen);
    assert.equal(counts.Q, 1, odds.id);
    assert.equal(counts.R, 2, odds.id);
    assert.equal(counts.K, 1, odds.id);
    assert.equal(counts.P, 8, odds.id);
    assert.equal(counts.k, 1, odds.id);
    assert.equal(counts.p, 8, odds.id);
    assert.equal(counts.q || 0, expected[odds.id].q, `${odds.id} queen`);
    assert.equal(counts.r || 0, expected[odds.id].r, `${odds.id} rook`);
    const cfg = buildFriendlyConfig(odds.id);
    assert.equal(cfg.title, 'Friendly Match');
    assert.equal(cfg.label, 'Friendly Match');
    assert.equal(cfg.fen, odds.fen);
    assert.equal(cfg.opponent, 'ai');
    assert.equal(cfg.singleStepPawns, true);
    assert.equal(cfg.noEnPassant, true);
    assert.equal(cfg.noCastling, true);
    assert.equal(cfg.enforceCheck, false);
    assert.equal(cfg.winOnKingCapture, true);
    assert.equal(cfg.autoPromote, 'q');
    const state = createState(cfg.fen, true);
    assert.equal(toFen(state).split(' ')[0], odds.fen.split(' ')[0]);
    assert.ok(teachLegalMoves(state, cfg).length > 0, odds.id);
    const choice = chooseTeachMove(state, cfg, mulberry32(odds.id.length + 3));
    assertLegalChoice(state, cfg, choice);
  }
  assert.equal(buildFriendlyConfig('missing').fen, ODDS_OPTIONS[0].fen);
}

// --- Arcade ---
{
  const timer = ARCADE_MODES.find((item) => item.id === 'arcade-timer');
  const race = ARCADE_MODES.find((item) => item.id === 'arcade-first3');
  assert.equal(timer.timerSeconds, 180);
  assert.equal(timer.metaMode, 'timer');
  assert.equal(race.captureTarget, 3);
  assert.equal(race.metaMode, 'captures');
  const state = createState(timer.fen, true);
  assert.equal(teachStatus(state, timer, { capturesW: 4, capturesB: 1 }).over, false);
  const timeWin = teachStatus(state, timer, { timeUp: true, capturesW: 4, capturesB: 1 });
  assert.equal(timeWin.winner, 'w');
  assert.equal(timeWin.reason, 'time-up');
  assert.equal(timeWin.message, 'Great playing! Time is up! Unicorns 4, Dragons 1.');
  const timeDraw = teachStatus(state, timer, { timeUp: true, capturesW: 2, capturesB: 2 });
  assert.equal(timeDraw.winner, 'draw');
  assert.equal(timeDraw.reason, 'time-up');
  assert.equal(timeDraw.message, 'Great playing! Time is up! Unicorns 2, Dragons 2.');
  const timeLoss = teachStatus(state, timer, { timeUp: true, capturesW: 0, capturesB: 5 });
  assert.equal(timeLoss.winner, 'b');
  assert.equal(timeLoss.reason, 'time-up');
  assert.equal(timeLoss.message, 'Great playing! Time is up! Unicorns 0, Dragons 5.');

  assert.equal(teachStatus(state, race, { capturesW: 2, capturesB: 2 }).over, false);
  const unicorns = teachStatus(state, race, { capturesW: 3, capturesB: 1 });
  assert.equal(unicorns.winner, 'w');
  assert.equal(unicorns.reason, 'arcade');
  assert.equal(unicorns.message, 'You got 3 first! Great game!');
  const dragons = teachStatus(state, race, { capturesW: 1, capturesB: 3 });
  assert.equal(dragons.winner, 'b');
  assert.equal(dragons.reason, 'arcade');
  assert.equal(dragons.message, 'Great game! Dragons got 3 first — play again?');
}

// --- Family pass-and-play ---
{
  const kid = buildFamilyConfig(true);
  const classic = buildFamilyConfig(false);
  assert.equal(kid.id, 'family-pass');
  assert.equal(classic.id, 'family-pass');
  assert.equal(kid.opponent, 'two');
  assert.equal(classic.opponent, 'two');
  assert.equal(kid.kidMode, true);
  assert.equal(classic.kidMode, false);
  assert.equal(kid.singleStepPawns, true);
  assert.equal(kid.noEnPassant, true);
  assert.equal(kid.noCastling, true);
  assert.equal(kid.enforceCheck, false);
  assert.equal(kid.winOnKingCapture, true);
  assert.equal(kid.autoPromote, 'q');
  assert.equal(kid.goal, 'Take turns! Kid Mode ON (easy rules + hints)');
  assert.equal(classic.singleStepPawns, false);
  assert.equal(classic.noEnPassant, false);
  assert.equal(classic.noCastling, false);
  assert.equal(classic.enforceCheck, true);
  assert.equal(classic.winOnKingCapture, false);
  assert.equal(classic.useStandardStatus, true);
  assert.equal(classic.autoPromote, null);
  assert.equal(classic.goal, 'Take turns! Classic rules + undo & hints');

  const kidStart = createState(kid.fen, !kid.enforceCheck);
  const kidE2 = teachLegalAlgebraic(kidStart, kid, 'e2');
  assert.ok(kidE2.some((move) => move.to === 'e3'));
  assert.equal(kidE2.some((move) => move.to === 'e4'), false);

  const classicStart = createState(classic.fen, !classic.enforceCheck);
  const classicE2 = teachLegalAlgebraic(classicStart, classic, 'e2');
  assert.ok(classicE2.some((move) => move.to === 'e4'));

  const checkedFen = '4r3/8/8/8/8/8/P7/4K3 w - - 0 1';
  const kidChecked = createState(checkedFen, !kid.enforceCheck);
  const classicChecked = createState(checkedFen, !classic.enforceCheck);
  assert.ok(teachLegalMoves(kidChecked, kid).some((move) => move.moved === 'P'));
  assert.equal(teachLegalMoves(classicChecked, classic).some((move) => move.moved === 'P'), false);

  const epFen = '7k/8/8/3pP3/8/8/8/K7 w - d6 0 1';
  assert.equal(teachLegalMoves(createState(epFen, !kid.enforceCheck), kid).some((move) => move.epCapture), false);
  assert.equal(teachLegalMoves(createState(epFen, !classic.enforceCheck), classic).some((move) => move.epCapture), true);

  const mateFen = 'k7/1Q6/1K6/8/8/8/8/8 b - - 0 1';
  const mate = teachStatus(createState(mateFen, !classic.enforceCheck), classic);
  assert.equal(mate.over, true);
  assert.equal(mate.winner, 'w');
  assert.equal(mate.reason, 'checkmate');
  assert.equal(teachStatus(createState(mateFen, !kid.enforceCheck), kid).over, false);
}

// --- Setup builder ---
{
  const samples = [
    PAWN_WARS_CONFIG.fen,
    ODDS_OPTIONS[0].fen,
    SINGLE_DRILLS[0].fen,
    SINGLE_DRILLS[1].fen,
    '8/8/8/8/8/8/8/8 b - - 0 1',
  ];
  for (const fen of samples) {
    const parsed = fenToBoardArray(fen);
    const back = boardArrayToFen(parsed.cells, parsed.turn);
    const [placement, turn] = fen.split(' ');
    assert.equal(back, `${placement} ${turn} - - 0 1`);
    const again = fenToBoardArray(back);
    assert.deepEqual(again.cells, parsed.cells);
    assert.equal(again.turn, parsed.turn);
  }

  const filled = Array(64).fill(null);
  filled[4] = 'K';
  filled[60] = 'k';
  assert.equal(validateCustomDrill(null).ok, false);
  assert.equal(validateCustomDrill({ name: '   ', cells: filled, goal: 'king', opponent: 'ai' }).ok, false);
  assert.equal(validateCustomDrill({ name: 'Ok', cells: Array(64).fill(null), goal: 'king', opponent: 'ai' }).ok, false);
  assert.equal(validateCustomDrill({ name: 'Ok', cells: filled.slice(0, 63), goal: 'king', opponent: 'ai' }).ok, false);
  assert.equal(validateCustomDrill({ name: 'Ok', cells: filled, goal: 'nope', opponent: 'ai' }).ok, false);
  assert.equal(validateCustomDrill({ name: 'Ok', cells: filled, goal: 'king', opponent: 'cpu' }).ok, false);
  assert.equal(validateCustomDrill({ name: 'Ok', cells: filled, goal: 'survive', opponent: 'ai', surviveMoves: 2 }).ok, false);
  assert.equal(validateCustomDrill({ name: 'Ok', cells: filled, goal: 'survive', opponent: 'ai', surviveMoves: 16 }).ok, false);
  assert.equal(validateCustomDrill({ name: 'Ok', cells: filled, goal: 'survive', opponent: 'solo', surviveMoves: 3 }).ok, true);
  assert.equal(validateCustomDrill({ name: 'Ok', cells: filled, goal: 'survive', opponent: 'two', surviveMoves: 15 }).ok, true);
  assert.equal(buildCustomDrillConfig({ name: '', cells: filled, goal: 'king', opponent: 'ai' }), null);

  const goals = {
    king: { winOnKingCapture: true, winOnFarRank: false, winOnCaptureAll: false, metaMode: 'moves', autoPromote: 'q' },
    promote: { winOnKingCapture: false, winOnFarRank: true, winOnCaptureAll: false, metaMode: 'moves', autoPromote: null },
    'capture-all': { winOnKingCapture: false, winOnFarRank: false, winOnCaptureAll: true, metaMode: 'targets-left', autoPromote: 'q' },
    survive: { winOnKingCapture: false, winOnFarRank: false, winOnCaptureAll: false, metaMode: 'survive', autoPromote: 'q' },
  };
  for (const goal of Object.keys(goals)) {
    const drill = {
      id: goal,
      name: `Test ${goal}`,
      cells: filled,
      turn: 'w',
      goal,
      opponent: goal === 'capture-all' ? 'solo' : 'ai',
      surviveMoves: 8,
    };
    const cfg = buildCustomDrillConfig(drill);
    assert.ok(cfg, goal);
    assert.equal(cfg.id, `custom-${goal}`);
    assert.equal(cfg.title, `Test ${goal}`);
    assert.equal(cfg.singleStepPawns, true);
    assert.equal(cfg.noEnPassant, true);
    assert.equal(cfg.noCastling, true);
    assert.equal(cfg.enforceCheck, false);
    assert.equal(cfg.opponent, drill.opponent);
    assert.equal(Boolean(cfg.solo), drill.opponent === 'solo');
    assert.equal(cfg.winOnKingCapture, goals[goal].winOnKingCapture);
    assert.equal(cfg.winOnFarRank, goals[goal].winOnFarRank);
    assert.equal(cfg.winOnCaptureAll, goals[goal].winOnCaptureAll);
    assert.equal(cfg.metaMode, goals[goal].metaMode);
    assert.equal(cfg.autoPromote, goals[goal].autoPromote);
    if (goal === 'survive') {
      assert.equal(cfg.surviveMoves, 8);
      assert.equal(cfg.surviveMovesCounts, 'white');
    }
    const ready = createState(cfg.fen, true);
    assert.equal(ready.board[algToSq('e1')], 'K');
    assert.equal(ready.board[algToSq('e8')], 'k');
    assert.equal(teachStatus(ready, cfg, { whiteMoves: 1 }).over, false);
  }

  const promoteCells = Array(64).fill(null);
  promoteCells[48] = 'P';
  promoteCells[4] = 'K';
  const promote = buildCustomDrillConfig({
    id: 'prom',
    name: 'Promote',
    cells: promoteCells,
    turn: 'w',
    goal: 'promote',
    opponent: 'solo',
  });
  const promoteState = createState(promote.fen, true);
  const stepped = teachApplyAlg(promoteState, promote, 'a7', 'a8');
  assert.ok(stepped && !stepped.needsPromo);
  assert.equal(promoteState.board[algToSq('a8')], 'P');
  assert.equal(promoteState.turn, 'w');
  assert.equal(teachStatus(promoteState, promote).reason, 'far-rank');

  const sweepCells = Array(64).fill(null);
  sweepCells[0] = 'R';
  sweepCells[1] = 'p';
  const sweep = buildCustomDrillConfig({
    id: 'sweep',
    name: 'Sweep',
    cells: sweepCells,
    turn: 'w',
    goal: 'capture-all',
    opponent: 'solo',
  });
  const sweepState = createState(sweep.fen, true);
  assert.equal(teachStatus(sweepState, sweep).over, false);
  const took = teachApplyAlg(sweepState, sweep, 'a1', 'b1');
  assert.equal(took && took.captured, 'p');
  assert.equal(teachStatus(sweepState, sweep).reason, 'capture-all');

  const survive = buildCustomDrillConfig({
    id: 'safe',
    name: 'Safe',
    cells: filled,
    turn: 'w',
    goal: 'survive',
    opponent: 'ai',
    surviveMoves: 4,
  });
  const surviveState = createState(survive.fen, true);
  assert.equal(teachStatus(surviveState, survive, { whiteMoves: 3 }).over, false);
  const survivedCustom = teachStatus(surviveState, survive, { whiteMoves: 4 });
  assert.equal(survivedCustom.reason, 'survived');
  assert.equal(survivedCustom.message, 'You kept your King safe!');

  const storage = memoryStorage();
  assert.deepEqual(loadCustomDrills(storage), []);
  const alpha = {
    id: 'alpha',
    name: 'Alpha',
    cells: filled,
    turn: 'w',
    goal: 'king',
    opponent: 'ai',
  };
  const saved = upsertCustomDrill(alpha, storage);
  assert.equal(saved.id, 'alpha');
  assert.equal(loadCustomDrills(storage).length, 1);
  assert.equal(storage.dump[TEACH_CUSTOM_KEY].includes('Alpha'), true);
  upsertCustomDrill({ ...alpha, name: 'Beta' }, storage);
  assert.equal(loadCustomDrills(storage).length, 1);
  assert.equal(loadCustomDrills(storage)[0].name, 'Beta');
  const gamma = upsertCustomDrill({
    name: 'Gamma',
    cells: filled,
    goal: 'promote',
    opponent: 'solo',
  }, storage);
  assert.ok(gamma.id);
  assert.equal(loadCustomDrills(storage).length, 2);
  deleteCustomDrill(gamma.id, storage);
  assert.equal(loadCustomDrills(storage).length, 1);
  deleteCustomDrill('missing', storage);
  assert.equal(loadCustomDrills(storage).length, 1);

  const throwing = {
    getItem() { throw new Error('storage blocked'); },
    setItem() { throw new Error('storage blocked'); },
  };
  assert.deepEqual(loadCustomDrills(throwing), []);
  assert.deepEqual(saveCustomDrills([{ id: 'x' }], throwing), [{ id: 'x' }]);
  assert.equal(upsertCustomDrill(alpha, throwing).id, 'alpha');
  assert.deepEqual(deleteCustomDrill('alpha', throwing), []);
  assert.deepEqual(loadCustomDrills(null), []);
  assert.deepEqual(saveCustomDrills([], null), []);
}

console.log('teach-test ok');
