// Dragon opponent. Runs off the main thread so the board stays responsive.
// Search: negamax, alpha-beta, captures first, piece-square tables.
// Very easy: random legal move, sometimes a playful capture. No search.
// Easy: one-ply greedy look with frequent imperfect picks and blunders.
// Medium: two plies, club-casual, with human-like inaccuracies.
// Hard: three plies, solid chess with a little noise so a decent player can win.
// A hanging king in wild chess is always taken. A forced mate stops early.

import {
  createState,
  inCheck,
  legalMoves,
  make,
  positionKey,
  sqToAlg,
  unmake,
} from './rules.js';
import { chooseTeachMove, teachLegalMoves } from './teach.js';

const TIME_UP = Object.freeze({ time: true });
const MATE = 100000;
// One search at a time. Cleared at the start of chooseMove.
let table = new Map();
let evalScale = 1;
let queenWalkPenalty = 70;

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
  table = new Map();
  const state = createState(fen, wild);
  if (Array.isArray(keyLog) && keyLog.length) {
    state.keyLog = keyLog.slice();
    state.reps = new Map();
    for (const key of state.keyLog) state.reps.set(key, (state.reps.get(key) || 0) + 1);
  }

  const rootMoves = legalMoves(state).filter((move) => !move.promo || move.promo === 'q');
  if (!rootMoves.length) return null;

  const level = levelFor(difficulty, limitMs);
  evalScale = level.evalScale;
  queenWalkPenalty = level.queenWalk;

  // A legal capture of the king ends the game. Take it on every level.
  const kingGrab = rootMoves.find((move) => move.captured && move.captured.toLowerCase() === 'k');
  if (kingGrab) {
    return packMove(kingGrab, Math.max(level.depth, 1));
  }

  if (level.depth === 0) {
    return packMove(playfulPick(rootMoves), 0);
  }

  if (level.depth === 1) {
    const scored = [];
    for (const move of rootMoves) {
      make(state, move);
      const score = -evaluate(state);
      unmake(state, move);
      scored.push({ move, score });
    }
    return packMove(pickImperfect(scored, level).move, 1);
  }

  const deadline = clock() + level.limit;
  let best = rootMoves[0];
  let depthReached = 0;
  let lastIterMs = 0;
  let scored = rootMoves.map((move) => ({ move, score: -Infinity }));

  for (let depth = 1; depth <= level.depth; depth += 1) {
    // The next ply costs several times the last one. Skip it when it cannot finish.
    if (lastIterMs > 0 && clock() + lastIterMs * 4 > deadline) break;
    const iterStart = clock();
    const ordered = orderMoves(rootMoves, best);
    let localBest = ordered[0];
    let localScore = -Infinity;
    let finished = true;
    const round = [];

    for (let i = 0; i < ordered.length; i += 1) {
      const move = ordered[i];
      if (clock() >= deadline) {
        finished = false;
        break;
      }
      make(state, move);
      let score;
      try {
        if (depth === 1) {
          score = -evaluate(state);
        } else if (i === 0 || localScore === -Infinity) {
          score = -negamax(state, depth - 1, -Infinity, Infinity, deadline, clock, 1);
        } else {
          // A cutoff only proves "not better". Search again before trusting a higher score,
          // so a bound from a shallow window cannot outrank the real best move.
          score = -negamax(state, depth - 1, -localScore - 1, -localScore, deadline, clock, 1);
          if (score > localScore) {
            score = -negamax(state, depth - 1, -Infinity, Infinity, deadline, clock, 1);
          }
        }
      } catch (error) {
        if (error !== TIME_UP) throw error;
        finished = false;
        score = null;
      } finally {
        unmake(state, move);
      }
      if (!finished) break;
      round.push({ move, score });
      if (score > localScore) {
        localScore = score;
        localBest = move;
      }
    }

    if (!finished) break;
    best = localBest;
    scored = round;
    depthReached = depth;
    lastIterMs = clock() - iterStart;
    // Mate is settled. Deeper plies cannot change the winning move.
    if (localScore >= MATE - 400) break;
  }

  const chosen = pickImperfect(scored, level);
  return packMove((chosen && chosen.move) || best, depthReached);
}

function levelFor(difficulty, limitMs) {
  if (difficulty === 'very-easy') {
    return { depth: 0, limit: 40, blunder: 1, topK: 99, noise: 1, window: 99999, evalScale: 0, queenWalk: 0 };
  }
  if (difficulty === 'easy') {
    return { depth: 1, limit: Math.min(limitMs, 90), blunder: 0.38, topK: 5, noise: 0.55, window: 520, evalScale: 0.4, queenWalk: 20 };
  }
  if (difficulty === 'hard') {
    return { depth: 3, limit: Math.min(limitMs, 700), blunder: 0.07, topK: 2, noise: 0.1, window: 90, evalScale: 0.92, queenWalk: 70 };
  }
  return { depth: 2, limit: Math.min(limitMs, 280), blunder: 0.16, topK: 3, noise: 0.22, window: 180, evalScale: 0.72, queenWalk: 45 };
}

function packMove(move, depth) {
  return {
    from: sqToAlg(move.from),
    to: sqToAlg(move.to),
    promo: move.promo,
    depth,
  };
}

function playfulPick(moves) {
  const captures = moves.filter((move) => move.captured);
  if (captures.length && Math.random() < 0.28) {
    return captures[Math.floor(Math.random() * captures.length)];
  }
  return moves[Math.floor(Math.random() * moves.length)];
}

function pickImperfect(scored, level) {
  if (!scored.length) return { move: null, score: 0 };
  const ranked = scored.slice().sort((a, b) => b.score - a.score);
  const bestScore = ranked[0].score;
  const close = ranked.filter((item) => bestScore - item.score <= level.window);
  const pool = close.length ? close : ranked.slice(0, 1);
  if (Math.random() < level.blunder && pool.length > 2) {
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const top = pool.slice(0, Math.min(level.topK, pool.length));
  if (level.noise <= 0 || top.length === 1) return top[0];
  const best = top[0].score;
  const temp = 80 + level.noise * 240;
  let sum = 0;
  const weights = top.map((item) => {
    const weight = Math.exp((item.score - best) / temp);
    sum += weight;
    return Number.isFinite(weight) ? weight : 0;
  });
  if (!(sum > 0)) return top[0];
  let roll = Math.random() * sum;
  for (let i = 0; i < top.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return top[i];
  }
  return top[0];
}

function packScore(score, ply) {
  if (score >= MATE - 400) return score + ply;
  if (score <= -MATE + 400) return score - ply;
  return score;
}

function unpackScore(score, ply) {
  if (score >= MATE - 400) return score - ply;
  if (score <= -MATE + 400) return score + ply;
  return score;
}

function cacheKey(state) {
  const key = positionKey(state);
  const seen = state.reps.get(key) || 0;
  // Repetition and the fifty-move rule depend on the path, not the board alone.
  if (seen >= 2 || state.half >= 80) return `${key}|${seen}|${state.half}`;
  return key;
}

function rememberScore(key, depth, score, ply, flag, move) {
  const hit = table.get(key);
  if (hit && hit.depth > depth) return;
  table.set(key, { depth, score: packScore(score, ply), flag, move: move || null });
}

function negamax(state, depth, alpha, beta, deadline, clock, ply) {
  if (clock() >= deadline) throw TIME_UP;
  if (!state.wild) {
    if (state.half >= 100 || (state.reps.get(positionKey(state)) || 0) >= 3) return 0;
  }
  if (depth === 0) return evaluate(state);

  const key = cacheKey(state);
  const hit = table.get(key);
  if (hit && hit.depth >= depth) {
    const known = unpackScore(hit.score, ply);
    if (hit.flag === 'exact') return known;
    if (hit.flag === 'lower' && known >= beta) return known;
    if (hit.flag === 'upper' && known <= alpha) return known;
  }

  const moves = legalMoves(state);
  // Same list the board uses, including the wild fallback. An empty list
  // in wild is not mate: the game ends only when a king is captured.
  if (!moves.length) {
    const score = state.wild ? 0 : (inCheck(state) ? -MATE + ply : 0);
    rememberScore(key, depth, score, ply, 'exact', null);
    return score;
  }
  if (moves.some((move) => move.captured && move.captured.toLowerCase() === 'k')) {
    const score = MATE - ply;
    rememberScore(key, depth, score, ply, 'exact', null);
    return score;
  }

  const ordered = orderMoves(moves, hit && hit.move);
  const alphaStart = alpha;
  let best = -Infinity;
  let bestMove = null;
  for (let i = 0; i < ordered.length; i += 1) {
    const move = ordered[i];
    make(state, move);
    let score;
    try {
      if (i === 0) {
        score = -negamax(state, depth - 1, -beta, -alpha, deadline, clock, ply + 1);
      } else {
        score = -negamax(state, depth - 1, -alpha - 1, -alpha, deadline, clock, ply + 1);
        if (score > alpha && score < beta) {
          score = -negamax(state, depth - 1, -beta, -alpha, deadline, clock, ply + 1);
        }
      }
    } finally {
      unmake(state, move);
    }
    if (score > best) {
      best = score;
      bestMove = move;
    }
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }

  const flag = best <= alphaStart ? 'upper' : best >= beta ? 'lower' : 'exact';
  rememberScore(key, depth, best, ply, flag, bestMove);
  return best;
}

function evaluate(state) {
  const whiteTurn = state.turn === 'w';
  let score = 0;
  let whiteMinors = 0;
  let blackMinors = 0;
  let whiteQueen = false;
  let blackQueen = false;
  let whiteQueenHome = false;
  let blackQueenHome = false;
  const board = state.board;
  for (let sq = 0; sq < 64; sq += 1) {
    const piece = board[sq];
    if (!piece) continue;
    const kind = piece.toLowerCase();
    const white = piece === piece.toUpperCase();
    const table = TABLES[kind];
    const idx = white ? (sq ^ 56) : sq;
    const value = VALUE[kind] + table[idx] * evalScale;
    score += white === whiteTurn ? value : -value;
    const rank = sq >> 3;
    if (kind === 'n' || kind === 'b') {
      if (white && rank > 0) whiteMinors += 1;
      else if (!white && rank < 7) blackMinors += 1;
    } else if (piece === 'Q') {
      whiteQueen = true;
      if (sq === 3) whiteQueenHome = true;
    } else if (piece === 'q') {
      blackQueen = true;
      if (sq === 59) blackQueenHome = true;
    }
  }
  // A queen walk before the minor pieces are out is how the easy habits start.
  if (queenWalkPenalty) {
    if (whiteQueen && !whiteQueenHome && whiteMinors < 2) score += whiteTurn ? -queenWalkPenalty : queenWalkPenalty;
    if (blackQueen && !blackQueenHome && blackMinors < 2) score += whiteTurn ? queenWalkPenalty : -queenWalkPenalty;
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
      if (data.teach) {
        const cfg = data.teach;
        const state = createState(data.fen, !cfg.enforceCheck);
        const move = cfg.solo || cfg.opponent === 'solo' || !teachLegalMoves(state, cfg).length
          ? null
          : chooseTeachMove(state, cfg);
        self.postMessage({ id: data.id, move });
        return;
      }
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
