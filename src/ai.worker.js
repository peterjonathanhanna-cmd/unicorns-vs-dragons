// Dragon opponent. Runs off the main thread so the board stays responsive.
// Search: negamax, alpha-beta, captures first, piece-square tables.
// Very easy picks a legal move at random. Easy looks two plies ahead.
// Medium is iterative deepening through depth 4, stopped near 1.5s.
// Hard reaches depth 6 inside 2.5s, and never picks a blunder when a quiet
// move scores within 30 centipawns of the best one.

import {
  createState,
  inCheck,
  legalMoves,
  make,
  positionKey,
  sqToAlg,
  unmake,
} from './rules.js';

const TIME_UP = Object.freeze({ time: true });
const MATE = 100000;
const MAX_DEPTH = 4;

const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Tables are listed from rank 8 down to rank 1 (a8 is index 0).
const TABLES = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

export function chooseMove(fen, keyLog, limitMs = 1500, clock = () => performance.now(), difficulty = 'medium', wild = false) {
  const state = createState(fen, wild);
  if (Array.isArray(keyLog) && keyLog.length) {
    state.keyLog = keyLog.slice();
    state.reps = new Map();
    for (const key of state.keyLog) state.reps.set(key, (state.reps.get(key) || 0) + 1);
  }

  const rootMoves = legalMoves(state).filter((move) => !move.promo || move.promo === 'q');
  if (!rootMoves.length) return null;

  const hard = difficulty === 'hard';
  const level = difficulty === 'very-easy'
    ? { depth: 0, limit: 40 }
    : difficulty === 'easy'
      ? { depth: 2, limit: Math.min(limitMs, 400) }
      : hard
        ? { depth: 6, limit: Math.min(limitMs, 2500) }
        : { depth: MAX_DEPTH, limit: limitMs };

  if (level.depth === 0) {
    const pick = rootMoves[Math.floor(Math.random() * rootMoves.length)];
    return {
      from: sqToAlg(pick.from),
      to: sqToAlg(pick.to),
      promo: pick.promo,
      depth: 0,
    };
  }

  const deadline = clock() + level.limit;
  let best = rootMoves[0];
  let depthReached = 0;
  // Hard mode: root scores by move, so a safe near-best move can win a tie.
  const rootScores = hard ? new Map() : null;

  for (let depth = 1; depth <= level.depth; depth += 1) {
    const ordered = orderMoves(rootMoves, best);
    let localBest = ordered[0];
    let localScore = -Infinity;
    let alpha = -Infinity;
    let finished = true;

    for (const move of ordered) {
      if (clock() >= deadline) {
        finished = false;
        break;
      }
      make(state, move);
      let score;
      try {
        score = depth === 1
          ? -evaluate(state)
          : -negamax(state, depth - 1, -Infinity, -alpha, deadline, clock, 1);
      } catch (error) {
        if (error !== TIME_UP) throw error;
        finished = false;
        score = null;
      } finally {
        unmake(state, move);
      }
      if (!finished) break;
      if (rootScores) rootScores.set(move, score);
      if (score > localScore) {
        localScore = score;
        localBest = move;
        if (score > alpha) alpha = score;
      }
    }

    if (!finished) break;
    best = localBest;
    depthReached = depth;
  }

  if (hard && depthReached > 1) {
    // Prefer a quiet move over a risky capture or check when the engines
    // score them about the same: fewer sharp blunders, steadier play.
    let bestScore = -Infinity;
    for (const score of rootScores.values()) if (score > bestScore) bestScore = score;
    const SLACK = 30;
    let chosen = best;
    let chosenScore = -Infinity;
    for (const [move, score] of rootScores) {
      if (score < bestScore - SLACK) continue;
      const risky = (move.captured || move.promo) ? 1 : 0;
      const key = score - risky * 40;
      if (key > chosenScore || (key === chosenScore && score > (rootScores.get(chosen) ?? -Infinity))) {
        chosenScore = key;
        chosen = move;
      }
    }
    best = chosen;
  }

  return {
    from: sqToAlg(best.from),
    to: sqToAlg(best.to),
    promo: best.promo,
    depth: depthReached,
  };
}

function negamax(state, depth, alpha, beta, deadline, clock, ply) {
  if (clock() >= deadline) throw TIME_UP;
  if (!state.wild) {
    if (state.half >= 100 || (state.reps.get(positionKey(state)) || 0) >= 3) return 0;
  }
  if (depth === 0) return evaluate(state);

  const moves = legalMoves(state);
  if (!moves.length) return inCheck(state) ? -MATE + ply : 0; // never happens in wild
  // In wild chess the opponent's king may sit right next to us on depth 0;
  // a one-ply snap grab takes it (VALUE.k is 0, so this makes it visible).
  if (depth === 1) {
    const grab = moves.find((move) => move.captured && move.captured.toLowerCase() === 'k');
    if (grab) return MATE - 1000;
  }

  let best = -Infinity;
  for (const move of orderMoves(moves)) {
    make(state, move);
    let score;
    try {
      score = -negamax(state, depth - 1, -beta, -alpha, deadline, clock, ply + 1);
    } finally {
      unmake(state, move);
    }
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

function evaluate(state) {
  const whiteTurn = state.turn === 'w';
  let score = 0;
  const board = state.board;
  for (let sq = 0; sq < 64; sq += 1) {
    const piece = board[sq];
    if (!piece) continue;
    const kind = piece.toLowerCase();
    const white = piece === piece.toUpperCase();
    const table = TABLES[kind];
    const idx = white ? (sq ^ 56) : sq;
    const value = VALUE[kind] + table[idx];
    score += white === whiteTurn ? value : -value;
  }
  return score;
}

function orderMoves(moves, preferred) {
  const ranked = moves.map((move) => ({ move, score: rankMove(move, preferred) }));
  ranked.sort((a, b) => b.score - a.score);
  return ranked.map((item) => item.move);
}

function rankMove(move, preferred) {
  let score = 0;
  if (
    preferred
    && move.from === preferred.from
    && move.to === preferred.to
    && move.promo === preferred.promo
  ) score += 1_000_000;
  if (move.captured) {
    score += 10_000 + VALUE[move.captured.toLowerCase()] * 10 - VALUE[move.moved.toLowerCase()];
  }
  if (move.promo) score += 8_000 + VALUE[move.promo];
  if (move.rookFrom != null) score += 300;
  return score;
}

const inWorker = typeof DedicatedWorkerGlobalScope !== 'undefined'
  && typeof self !== 'undefined'
  && self instanceof DedicatedWorkerGlobalScope;

if (inWorker) {
  self.onmessage = (event) => {
    const data = event.data || {};
    try {
      const move = chooseMove(
        data.fen,
        data.keyLog,
        data.limitMs || 1500,
        undefined,
        data.difficulty || 'medium',
        data.wild || false,
      );
      self.postMessage({ id: data.id, move });
    } catch (error) {
      self.postMessage({ id: data.id, move: null, error: String(error && error.message || error) });
    }
  };
}
