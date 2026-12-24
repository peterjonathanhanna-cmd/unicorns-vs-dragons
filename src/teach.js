// Toddler teaching rules. Pure module: no DOM and no Three.js, so the page,
// the AI worker, and the Node tests can all share it.
// Normal chess is untouched. These helpers only run when a lesson config is passed in.

import {
  createState,
  legalMoves,
  make,
  status,
  unmake,
  sqToAlg,
  toFen,
  positionKey,
} from './rules.js';

export const TEACH_PROGRESS_KEY = 'uvd-teach-progress';

export const PRAISE_LINES = ['Yay! Capture!', 'Awesome!', 'Got it!', 'Nice move!', 'Woohoo!'];

export const PAWN_WARS_CONFIG = {
  id: 'pawn-wars',
  title: 'Pawn Wars',
  goal: 'Reach the far side or capture all pawns!',
  fen: '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1',
  singleStepPawns: true,
  noEnPassant: true,
  noCastling: true,
  enforceCheck: false,
  winOnFarRank: true,
  winOnCaptureAll: true,
  winOnKingCapture: false,
  autoPromote: null,
  opponent: 'ai',
};

export const PROGRESSIVE_STAGES = [
  {
    id: 'prog-0',
    label: '1. Pawns',
    short: 'Pawns',
    fen: '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1',
    goal: 'Reach the far side or capture all pawns!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: true,
    winOnCaptureAll: true,
    winOnKingCapture: false,
    autoPromote: null,
    opponent: 'ai',
  },
  {
    id: 'prog-1',
    label: '2. + Rooks',
    short: 'Pawns + Rooks',
    fen: 'r6r/pppppppp/8/8/8/8/PPPPPPPP/R6R w - - 0 1',
    goal: 'Capture all pieces or get a pawn across!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: true,
    winOnCaptureAll: true,
    winOnKingCapture: false,
    autoPromote: null,
    opponent: 'ai',
  },
  {
    id: 'prog-2',
    label: '3. + Bishops',
    short: '+ Bishops',
    fen: 'r1b2b1r/pppppppp/8/8/8/8/PPPPPPPP/R1B2B1R w - - 0 1',
    goal: 'Capture all pieces or get a pawn across!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: true,
    winOnCaptureAll: true,
    winOnKingCapture: false,
    autoPromote: null,
    opponent: 'ai',
  },
  {
    id: 'prog-3',
    label: '4. + Knights',
    short: '+ Knights',
    fen: 'rnb2bnr/pppppppp/8/8/8/8/PPPPPPPP/RNB2BNR w - - 0 1',
    goal: 'Capture all pieces or get a pawn across!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: true,
    winOnCaptureAll: true,
    winOnKingCapture: false,
    autoPromote: null,
    opponent: 'ai',
  },
  {
    id: 'prog-4',
    label: '5. + Queen',
    short: '+ Queen',
    fen: 'rnbq1bnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQ1BNR w - - 0 1',
    goal: 'Capture all pieces or get a pawn across!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: true,
    winOnCaptureAll: true,
    winOnKingCapture: false,
    autoPromote: null,
    opponent: 'ai',
  },
  {
    id: 'prog-5',
    label: '6. + King (Full)',
    short: 'Full Set',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1',
    goal: 'Capture the Dragon King to win!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: false,
    winOnCaptureAll: false,
    winOnKingCapture: true,
    autoPromote: 'q',
    opponent: 'ai',
  },
];

const START_QUIET = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1';

// One rook, six pawns, and a straight sweep that takes each pawn in turn.
export const SINGLE_DRILLS = [
  {
    id: 'rook-sweep',
    title: 'Rook Sweep',
    short: 'Rook Sweep',
    fen: '8/7p/8/2p2p2/8/8/5p1p/R1p5 w - - 0 1',
    goal: 'Capture all 6 pawns!',
    singleStepPawns: false,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: false,
    winOnCaptureAll: true,
    winOnKingCapture: false,
    autoPromote: null,
    solo: true,
    opponent: 'solo',
    metaMode: 'targets-left',
  },
  {
    id: 'knight-hop',
    title: 'Knight Hop',
    short: 'Knight Hop',
    fen: '1p6/3p4/5p2/8/4p3/2p5/8/1N6 w - - 0 1',
    goal: 'Hop in L-shapes to capture all 5!',
    singleStepPawns: false,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: false,
    winOnCaptureAll: true,
    winOnKingCapture: false,
    autoPromote: null,
    solo: true,
    opponent: 'solo',
    metaMode: 'targets-left',
  },
  {
    id: 'king-safety',
    title: 'King Safety',
    short: 'King Safety',
    fen: 'r3k3/8/3p1p2/2b5/8/8/3PPP2/3RK3 w - - 0 1',
    goal: 'Survive 8 moves or capture the Dragon King!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: false,
    winOnCaptureAll: false,
    winOnKingCapture: true,
    surviveMoves: 8,
    surviveMovesCounts: 'white',
    autoPromote: 'q',
    opponent: 'ai',
    metaMode: 'survive',
  },
];

export const ODDS_OPTIONS = [
  { id: 'full', label: 'Fair (Full Board)', fen: START_QUIET },
  { id: 'no-queen', label: 'No Dragon Queen', fen: 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1' },
  { id: 'no-rook', label: 'No Dragon Rook', fen: '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1' },
  { id: 'no-q-rooks', label: 'No Queen + Rooks', fen: '1nb1kbn1/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1' },
];

export const ARCADE_MODES = [
  {
    id: 'arcade-timer',
    title: '3-Minute Arcade',
    short: '3-Min Timer',
    fen: START_QUIET,
    goal: 'Play for 3 minutes — every move counts!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: false,
    winOnCaptureAll: false,
    winOnKingCapture: true,
    autoPromote: 'q',
    opponent: 'ai',
    timerSeconds: 180,
    metaMode: 'timer',
  },
  {
    id: 'arcade-first3',
    title: 'First to 3 Captures',
    short: 'First to 3',
    fen: START_QUIET,
    goal: 'First side to capture 3 pieces wins!',
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: false,
    winOnCaptureAll: false,
    winOnKingCapture: true,
    captureTarget: 3,
    autoPromote: 'q',
    opponent: 'ai',
    metaMode: 'captures',
  },
];

export const TEACH_CUSTOM_KEY = 'uvd-teach-custom';

const PIECE_LETTERS = new Set(['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p']);
const CUSTOM_GOALS = ['king', 'promote', 'capture-all', 'survive'];
const CUSTOM_OPPONENTS = ['ai', 'solo', 'two'];

const PIECE_VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Kept so a lesson can mint a position without the page reaching into rules.js.
export function teachState(fen, cfg) {
  return createState(fen, !(cfg && cfg.enforceCheck));
}

export function teachFen(state) {
  return toFen(state);
}

export function teachLegalMoves(state, cfg) {
  const config = cfg || {};
  // enforceCheck off: same wild flag, and check does not lock the other pieces.
  const raw = legalMoves(state, !config.enforceCheck, !config.enforceCheck);
  const moves = [];
  const seen = new Set();
  for (const move of raw) {
    const pawn = move.moved === 'P' || move.moved === 'p';
    if (config.singleStepPawns && pawn && Math.abs(move.to - move.from) === 16) continue;
    if (config.noEnPassant && move.epCapture) continue;
    if (config.noCastling && move.rookFrom != null) continue;
    if (config.autoPromote && move.promo && move.promo !== config.autoPromote) continue;
    if (config.winOnFarRank) {
      const key = `${move.from}:${move.to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // The pawn stays a pawn, so reaching the far rank can win before a promo popup.
      if (move.promo) move.promo = null;
    }
    moves.push(move);
  }
  return moves;
}

export function teachLegalAlgebraic(state, cfg, square) {
  return teachLegalMoves(state, cfg)
    .filter((move) => !square || sqToAlg(move.from) === square)
    .map((move) => ({
      from: sqToAlg(move.from),
      to: sqToAlg(move.to),
      promo: move.promo || null,
      capture: Boolean(move.captured),
      castle: move.rookFrom != null,
    }));
}

export function teachApplyAlg(state, cfg, from, to, promo) {
  const config = cfg || {};
  const matches = teachLegalMoves(state, config).filter((move) => (
    sqToAlg(move.from) === from && sqToAlg(move.to) === to
  ));
  if (!matches.length) return null;

  let move = null;
  if (config.winOnFarRank) {
    // One landing, and the pawn is still a pawn when it arrives.
    move = { ...matches[0], promo: null };
  } else if (config.autoPromote) {
    const wanted = String(config.autoPromote).toLowerCase();
    move = matches.find((item) => (item.promo || '') === wanted)
      || matches.find((item) => !item.promo)
      || null;
    if (!move) return matches.some((item) => item.promo) ? { needsPromo: true } : null;
  } else {
    const wanted = String(promo || '').toLowerCase();
    move = matches.find((item) => (item.promo || '') === wanted) || null;
    if (!move) {
      if (matches.some((item) => item.promo)) return { needsPromo: true };
      move = matches[0];
    }
  }
  if (!move) return null;

  const prevTurn = state.turn;
  make(state, move);
  if (config.solo || config.opponent === 'solo') keepTurn(state, prevTurn);
  return move;
}

export function countPieces(state, side) {
  const white = side === 'w';
  let count = 0;
  const board = state.board;
  for (let i = 0; i < 64; i += 1) {
    const piece = board[i];
    if (!piece) continue;
    const isWhite = piece === piece.toUpperCase();
    if (isWhite === white) count += 1;
  }
  return count;
}

export function hasKing(state, side) {
  const king = side === 'w' ? 'K' : 'k';
  const board = state.board;
  for (let i = 0; i < 64; i += 1) if (board[i] === king) return true;
  return false;
}

export function pawnOnFarRank(state, side) {
  const board = state.board;
  if (side === 'w') {
    for (let i = 56; i <= 63; i += 1) if (board[i] === 'P') return true;
    return false;
  }
  for (let i = 0; i <= 7; i += 1) if (board[i] === 'p') return true;
  return false;
}

export function teachStatus(state, cfg, meta) {
  const config = cfg || {};
  const info = meta || null;

  if (config.useStandardStatus) {
    const kind = status(state);
    if (kind === 'checkmate') return finish(state.turn === 'w' ? 'b' : 'w', 'checkmate');
    if (kind === 'stalemate') return finish('draw', 'stalemate');
    if (kind === 'draw') return finish('draw', 'draw');
    return { over: false, winner: null, reason: kind === 'check' ? 'check' : 'playing', message: '' };
  }

  if (config.winOnKingCapture) {
    if (!hasKing(state, 'b')) return finish('w', 'king');
    if (!hasKing(state, 'w')) return finish('b', 'king');
  }
  if (config.winOnCaptureAll) {
    if (countPieces(state, 'b') === 0) return finish('w', 'capture-all');
    if (countPieces(state, 'w') === 0) return finish('b', 'capture-all');
  }
  if (config.winOnFarRank) {
    if (pawnOnFarRank(state, 'w')) return finish('w', 'far-rank');
    if (pawnOnFarRank(state, 'b')) return finish('b', 'far-rank');
  }
  if (config.surviveMoves && info) {
    const done = config.surviveMovesCounts === 'white'
      ? Number(info.whiteMoves) || 0
      : Number(info.plies) || 0;
    if (done >= config.surviveMoves && hasKing(state, 'w')) return finish('w', 'survived');
  }
  if (config.captureTarget && info) {
    const extra = { target: config.captureTarget };
    if (info.capturesW >= config.captureTarget) return finish('w', 'arcade', extra);
    if (info.capturesB >= config.captureTarget) return finish('b', 'arcade', extra);
  }
  if (info && info.timeUp) {
    const white = Number(info.capturesW) || 0;
    const black = Number(info.capturesB) || 0;
    const extra = { capturesW: white, capturesB: black };
    if (white > black) return finish('w', 'time-up', extra);
    if (black > white) return finish('b', 'time-up', extra);
    return finish('draw', 'time-up', extra);
  }
  if (teachLegalMoves(state, config).length === 0) return finish('draw', 'stalemate');
  return { over: false, winner: null, reason: 'playing', message: '' };
}

export function chooseTeachMove(state, cfg, rng) {
  const config = cfg || {};
  if (config.solo || config.opponent === 'solo') return null;
  const rand = typeof rng === 'function' ? rng : Math.random;
  const moves = teachLegalMoves(state, config);
  if (!moves.length) return null;

  const farWins = [];
  const others = [];
  for (const move of moves) {
    if (landsOnFarRank(move) && wouldWin(state, config, move)) farWins.push(move);
    else others.push(move);
  }

  // Leave a far-rank finish on the table most of the time so the child gets another turn.
  let pool = moves;
  if (farWins.length && others.length && rand() < 0.7) pool = others;

  // Most turns are a silly safe step. The rest are a simple "good enough" try.
  if (rand() < 0.65) {
    const safe = [];
    for (const move of pool) {
      if (!wouldWin(state, config, move)) safe.push(move);
    }
    const source = safe.length ? safe : pool;
    const grabs = source.filter((move) => move.captured);
    // A playful grab keeps the dragon in the game without hunting a win.
    if (grabs.length && rand() < 0.72) return packMove(grabs[Math.floor(rand() * grabs.length)]);
    const racing = source.filter((move) => move.moved === 'P' || move.moved === 'p');
    const bag = racing.length ? racing : source;
    let best = bag[0];
    let bestRank = -1;
    const tied = [];
    for (const move of bag) {
      const rank = move.moved === 'p' ? (7 - (move.to >> 3)) : (move.to >> 3);
      if (rank > bestRank) {
        bestRank = rank;
        tied.length = 0;
        best = move;
      }
      if (rank === bestRank) tied.push(move);
    }
    // Half the quiet turns still wander, so the child gets open files to find.
    if (rand() < 0.5) return packMove(source[Math.floor(rand() * source.length)]);
    return packMove(tied[Math.floor(rand() * tied.length)] || best);
  }

  let bestScore = -Infinity;
  const ranked = [];
  for (const move of pool) {
    const score = scoreSimple(state, config, move);
    ranked.push({ move, score });
    if (score > bestScore) bestScore = score;
  }
  const near = ranked.filter((item) => item.score >= bestScore - 12);
  const pick = near[Math.floor(rand() * near.length)] || ranked[0];
  return packMove(pick.move);
}

export function loadTeachProgress(storage) {
  const store = resolveStorage(storage);
  if (!store) return 0;
  try {
    const raw = store.getItem(TEACH_PROGRESS_KEY);
    if (raw == null || raw === '') return 0;
    let value = Number(raw);
    if (!Number.isFinite(value)) {
      try {
        const parsed = JSON.parse(raw);
        value = typeof parsed === 'number' ? parsed : Number(parsed && parsed.unlockedMax);
      } catch (error) {
        value = 0;
      }
    }
    return clampStage(value);
  } catch (error) {
    return 0;
  }
}

export function saveTeachProgress(stageIndex, storage) {
  const value = clampStage(stageIndex);
  const store = resolveStorage(storage);
  if (!store) return value;
  try {
    store.setItem(TEACH_PROGRESS_KEY, String(value));
  } catch (error) {
    // The caller can still keep the returned stage for this visit.
  }
  return value;
}

export function unlockNextStage(currentStageIndex, storage) {
  const unlocked = loadTeachProgress(storage);
  const next = currentStageIndex + 1;
  if (next > unlocked) return saveTeachProgress(Math.min(5, next), storage);
  return unlocked;
}

function finish(winner, reason, extra) {
  return {
    over: true,
    winner,
    reason,
    message: messageFor(winner, reason, extra),
  };
}

function messageFor(winner, reason, extra) {
  if (reason === 'time-up') {
    const white = Number(extra && extra.capturesW) || 0;
    const black = Number(extra && extra.capturesB) || 0;
    return `Great playing! Time is up! Unicorns ${white}, Dragons ${black}.`;
  }
  if (reason === 'arcade') {
    const n = Number(extra && extra.target) || 3;
    if (winner === 'b') return `Great game! Dragons got ${n} first — play again?`;
    return `You got ${n} first! Great game!`;
  }
  if (reason === 'survived') return 'You kept your King safe!';
  if (reason === 'checkmate') {
    return winner === 'w' ? 'Checkmate — unicorns win!' : 'Checkmate — dragons win. Great game!';
  }
  if (winner === 'draw') {
    if (reason === 'draw') return 'Draw! Great game!';
    return 'Stalemate! Great game!';
  }
  if (winner === 'b') return 'Dragons win this round — great try!';
  if (reason === 'far-rank') return 'You made it across!';
  if (reason === 'capture-all') return 'You got them all!';
  if (reason === 'king') return 'You caught the Dragon King!';
  return 'Yay! Unicorns win!';
}

function packMove(move) {
  return {
    from: sqToAlg(move.from),
    to: sqToAlg(move.to),
    promo: move.promo || null,
  };
}

function sideOf(move) {
  return move.moved === move.moved.toUpperCase() ? 'w' : 'b';
}

function landsOnFarRank(move) {
  if (move.moved === 'P') return (move.to >> 3) === 7;
  if (move.moved === 'p') return (move.to >> 3) === 0;
  return false;
}

function wouldWin(state, cfg, move) {
  const side = sideOf(move);
  make(state, move);
  const result = teachStatus(state, cfg, null);
  unmake(state, move);
  return Boolean(result.over && result.winner === side);
}

function scoreSimple(state, cfg, move) {
  let score = 0;
  if (move.captured) {
    const value = PIECE_VALUE[move.captured.toLowerCase()] || 0;
    if (value <= 120) score += 28;
    else if (value <= 340) score += 40;
    else if (value <= 520) score += 22;
    else score += 8;
  }
  if (move.moved === 'P') score += (move.to >> 3) * 3;
  else if (move.moved === 'p') score += (7 - (move.to >> 3)) * 3;
  else score += 2;

  make(state, move);
  const replies = teachLegalMoves(state, cfg);
  const hanging = replies.some((reply) => reply.captured && reply.to === move.to);
  unmake(state, move);
  if (hanging) score -= move.captured ? 16 : 36;
  return score;
}

function keepTurn(state, turn) {
  const old = state.keyLog.pop();
  if (old != null && state.reps) {
    const count = (state.reps.get(old) || 1) - 1;
    if (count <= 0) state.reps.delete(old);
    else state.reps.set(old, count);
  }
  state.turn = turn;
  if (!state.keyLog || !state.reps) return;
  const key = positionKey(state);
  state.keyLog.push(key);
  state.reps.set(key, (state.reps.get(key) || 0) + 1);
}

export function buildFriendlyConfig(oddsId) {
  const odds = ODDS_OPTIONS.find((item) => item.id === oddsId) || ODDS_OPTIONS[0];
  return {
    id: `friendly-${odds.id}`,
    title: 'Friendly Match',
    label: 'Friendly Match',
    short: odds.label,
    fen: odds.fen,
    goal: `${odds.label}. Capture the Dragon King!`,
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnFarRank: false,
    winOnCaptureAll: false,
    winOnKingCapture: true,
    autoPromote: 'q',
    opponent: 'ai',
    oddsId: odds.id,
    metaMode: 'moves',
  };
}

export function buildFamilyConfig(kidMode) {
  const kid = Boolean(kidMode);
  return {
    id: 'family-pass',
    title: 'Family Pass-and-Play',
    short: 'Family 2P',
    label: 'Family Pass-and-Play',
    fen: START_QUIET,
    goal: kid
      ? 'Take turns! Kid Mode ON (easy rules + hints)'
      : 'Take turns! Classic rules + undo & hints',
    singleStepPawns: kid,
    noEnPassant: kid,
    noCastling: kid,
    enforceCheck: !kid,
    winOnFarRank: false,
    winOnCaptureAll: false,
    winOnKingCapture: kid,
    useStandardStatus: !kid,
    autoPromote: kid ? 'q' : null,
    opponent: 'two',
    kidMode: kid,
    metaMode: 'moves',
  };
}

export function boardArrayToFen(cells, turn) {
  const side = turn === 'b' ? 'b' : 'w';
  const source = Array.isArray(cells) ? cells : [];
  const rows = [];
  for (let rank = 7; rank >= 0; rank -= 1) {
    let row = '';
    let empty = 0;
    for (let file = 0; file < 8; file += 1) {
      const piece = cellPiece(source[rank * 8 + file]);
      if (!piece) {
        empty += 1;
      } else {
        if (empty) {
          row += empty;
          empty = 0;
        }
        row += piece;
      }
    }
    if (empty) row += empty;
    rows.push(row || '8');
  }
  return `${rows.join('/')} ${side} - - 0 1`;
}

export function fenToBoardArray(fen) {
  const parts = String(fen || '').trim().split(/\s+/);
  const placement = parts[0] || '';
  const turn = parts[1] === 'b' ? 'b' : 'w';
  const cells = Array(64).fill(null);
  const ranks = placement.split('/');
  for (let r = 0; r < 8 && r < ranks.length; r += 1) {
    let file = 0;
    for (const char of ranks[r]) {
      const empty = Number(char);
      if (empty) {
        file += empty;
      } else {
        if (file < 8) cells[(7 - r) * 8 + file] = cellPiece(char);
        file += 1;
      }
    }
  }
  return { cells, turn };
}

export function validateCustomDrill(drill) {
  if (!drill || typeof drill !== 'object') return { ok: false, error: 'Missing drill.' };
  const name = String(drill.name || '').trim();
  if (!name) return { ok: false, error: 'Name your drill.' };
  if (name.length > 30) return { ok: false, error: 'Name is too long.' };
  const cells = Array.isArray(drill.cells) ? drill.cells : drill.board;
  if (!Array.isArray(cells) || cells.length !== 64) return { ok: false, error: 'Board is not ready.' };
  if (!cells.some((cell) => cellPiece(cell))) return { ok: false, error: 'Add at least one piece.' };
  if (!CUSTOM_GOALS.includes(drill.goal)) return { ok: false, error: 'Pick a goal.' };
  let surviveMoves = 0;
  if (drill.goal === 'survive') {
    surviveMoves = Math.round(Number(drill.surviveMoves));
    if (!Number.isFinite(surviveMoves) || surviveMoves < 3 || surviveMoves > 15) {
      return { ok: false, error: 'Survive moves must be 3 to 15.' };
    }
  }
  if (!CUSTOM_OPPONENTS.includes(drill.opponent)) return { ok: false, error: 'Pick who plays.' };
  return { ok: true, error: '', name, surviveMoves };
}

export function buildCustomDrillConfig(drill) {
  const check = validateCustomDrill(drill);
  if (!check.ok) return null;
  const cells = Array.isArray(drill.cells) ? drill.cells : drill.board;
  const turn = drill.turn === 'b' ? 'b' : 'w';
  const goal = drill.goal;
  const opponent = drill.opponent;
  const solo = opponent === 'solo';
  const surviveMoves = goal === 'survive' ? check.surviveMoves : 0;
  let metaMode = 'moves';
  if (goal === 'survive') metaMode = 'survive';
  else if (goal === 'capture-all') metaMode = 'targets-left';
  const rawId = drill.id ? String(drill.id) : 'now';
  return {
    id: `custom-${rawId}`,
    title: check.name,
    short: check.name,
    label: check.name,
    fen: boardArrayToFen(cells, turn),
    goal: customGoalText(goal, surviveMoves),
    singleStepPawns: true,
    noEnPassant: true,
    noCastling: true,
    enforceCheck: false,
    winOnKingCapture: goal === 'king',
    winOnFarRank: goal === 'promote',
    winOnCaptureAll: goal === 'capture-all',
    surviveMoves,
    surviveMovesCounts: goal === 'survive' ? 'white' : undefined,
    autoPromote: goal === 'promote' ? null : 'q',
    opponent,
    solo,
    metaMode,
    custom: true,
  };
}

export function loadCustomDrills(storage) {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(TEACH_CUSTOM_KEY);
    if (raw == null || raw === '') return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item === 'object');
  } catch (error) {
    return [];
  }
}

export function saveCustomDrills(list, storage) {
  const safe = Array.isArray(list) ? list.slice() : [];
  const store = resolveStorage(storage);
  if (!store) return safe;
  try {
    store.setItem(TEACH_CUSTOM_KEY, JSON.stringify(safe));
  } catch (error) {
    // The caller still has the list for this visit.
  }
  return safe;
}

export function upsertCustomDrill(drill, storage) {
  const list = loadCustomDrills(storage);
  const id = drill && drill.id ? String(drill.id) : `d${Date.now().toString(36)}`;
  const next = { ...(drill || {}), id };
  const index = list.findIndex((item) => item && String(item.id) === id);
  if (index >= 0) list[index] = next;
  else list.push(next);
  saveCustomDrills(list, storage);
  return next;
}

export function deleteCustomDrill(drillId, storage) {
  const list = loadCustomDrills(storage).filter((item) => item && String(item.id) !== String(drillId));
  saveCustomDrills(list, storage);
  return list;
}

function customGoalText(goal, surviveMoves) {
  if (goal === 'king') return 'Capture the Dragon King!';
  if (goal === 'promote') return 'Get a pawn to the far side!';
  if (goal === 'capture-all') return 'Capture every dragon piece!';
  return `Survive ${surviveMoves} moves!`;
}

function cellPiece(value) {
  return PIECE_LETTERS.has(value) ? value : null;
}

function clampStage(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= 5) return 5;
  return n;
}

function resolveStorage(storage) {
  if (storage) return storage;
  if (storage === null) return null;
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) return globalThis.localStorage;
  } catch (error) {
    return null;
  }
  return null;
}
