// Legal chess: moves, check, mate, stalemate, castling, en passant,
// promotion, and threefold / fifty-move draws.
// Wild mode: the only exception is the king, who may step into check.
// Every other piece, and castling, follows normal chess. If that leaves
// no move, any non-castle pseudo-legal move is allowed so the side can
// still play and the other side can take the king. No check or mate is
// announced; the game ends only when a king is captured.

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const FILES = 'abcdefgh';
const WK = 1;
const WQ = 2;
const BK = 4;
const BQ = 8;

const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const QUEEN = BISHOP.concat(ROOK);

export function createState(fen = START_FEN, wild = false) {
  const state = parseFen(fen);
  state.reps = new Map();
  state.keyLog = [];
  state.wild = Boolean(wild);
  remember(state);
  return state;
}

export function toFen(state) {
  const rows = [];
  for (let rank = 7; rank >= 0; rank -= 1) {
    let row = '';
    let empty = 0;
    for (let file = 0; file < 8; file += 1) {
      const piece = state.board[rank * 8 + file];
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
    rows.push(row);
  }
  return `${rows.join('/')} ${state.turn} ${castleString(state.castle)} ${state.ep == null ? '-' : sqToAlg(state.ep)} ${state.half} ${state.full}`;
}

export function sqToAlg(index) {
  return FILES[index & 7] + ((index >> 3) + 1);
}

export function algToSq(text) {
  const file = FILES.indexOf(text[0]);
  const rank = Number(text[1]) - 1;
  if (file < 0 || rank < 0 || rank > 7) return -1;
  return rank * 8 + file;
}

export function positionKey(state) {
  let key = '';
  for (let i = 0; i < 64; i += 1) key += state.board[i] || '.';
  return `${key} ${state.turn} ${state.castle} ${state.ep == null ? '-' : state.ep}`;
}

export function inCheck(state, white = state.turn === 'w') {
  const king = findKing(state.board, white);
  if (king < 0) return true;
  return isAttacked(state.board, king, !white);
}

export function legalMoves(state, wild = state && state.wild, ignoreCheck = false) {
  const pseudo = pseudoMoves(state);
  // Teaching lessons pass ignoreCheck so a check does not freeze every other piece.
  // Normal and wild chess leave this false and follow the path below unchanged.
  if (ignoreCheck) return pseudo;
  const legal = [];
  for (const move of pseudo) {
    // A king step may walk into check. Castling is not a free king step.
    const kingStep = move.moved === 'K' || move.moved === 'k';
    if (wild && kingStep && move.rookFrom == null) {
      legal.push(move);
      continue;
    }
    make(state, move);
    const safe = !inCheck(state, state.turn === 'b');
    unmake(state, move);
    if (safe) legal.push(move);
  }
  // Boxed king, nothing answers the check: let the side move anyway.
  if (wild && legal.length === 0) {
    return pseudo.filter((move) => move.rookFrom == null);
  }
  return legal;
}

export function legalAlgebraic(state, square) {
  return legalMoves(state)
    .filter((move) => !square || sqToAlg(move.from) === square)
    .map(describe);
}

export function status(state) {
  if (state.wild) return 'playing'; // never announce check, mate, stalemate, or a draw
  const check = inCheck(state);
  const moves = legalMoves(state);
  if (moves.length === 0) return check ? 'checkmate' : 'stalemate';
  if (state.half >= 100) return 'draw';
  if ((state.reps.get(positionKey(state)) || 0) >= 3) return 'draw';
  return check ? 'check' : 'playing';
}

// After a finishing move, `turn` is the side that lost. The other side won.
export function victor(turn) {
  return turn === 'w' ? 'b' : 'w';
}

export function drawReason(state) {
  if (status(state) !== 'draw') return null;
  if (state.half >= 100) return 'fifty';
  return 'threefold';
}

// Applies a legal move. Returns the move, { needsPromo: true }, or null.
export function applyAlg(state, from, to, promo) {
  const ended = status(state);
  if (ended === 'checkmate' || ended === 'stalemate' || ended === 'draw') return null;
  const matches = legalMoves(state).filter((move) => sqToAlg(move.from) === from && sqToAlg(move.to) === to);
  if (!matches.length) return null;
  const wanted = (promo || '').toLowerCase();
  const move = matches.find((item) => (item.promo || '') === wanted);
  if (!move) return { needsPromo: true };
  make(state, move);
  return move;
}

export function perft(state, depth) {
  if (depth === 0) return 1;
  const moves = legalMoves(state);
  if (depth === 1) return moves.length;
  let count = 0;
  for (const move of moves) {
    make(state, move);
    count += perft(state, depth - 1);
    unmake(state, move);
  }
  return count;
}

export function make(state, move) {
  const board = state.board;
  move.prev = {
    turn: state.turn,
    castle: state.castle,
    ep: state.ep,
    half: state.half,
    full: state.full,
  };
  board[move.from] = null;
  if (move.epCapture) board[move.captureSq] = null;
  if (move.rookFrom != null) {
    board[move.rookTo] = board[move.rookFrom];
    board[move.rookFrom] = null;
  }
  board[move.to] = move.promo
    ? (state.turn === 'w' ? move.promo.toUpperCase() : move.promo)
    : move.moved;
  state.castle = nextCastle(state.castle, move);
  state.ep = null;
  if ((move.moved === 'P' || move.moved === 'p') && Math.abs(move.to - move.from) === 16) {
    state.ep = (move.from + move.to) >> 1;
  }
  if (move.moved === 'P' || move.moved === 'p' || move.captured) state.half = 0;
  else state.half += 1;
  if (state.turn === 'b') state.full += 1;
  state.turn = state.turn === 'w' ? 'b' : 'w';
  remember(state);
}

export function unmake(state, move) {
  const board = state.board;
  forget(state);
  board[move.to] = null;
  board[move.from] = move.moved;
  if (move.epCapture) board[move.captureSq] = move.captured;
  else if (move.captured) board[move.to] = move.captured;
  if (move.rookFrom != null) {
    board[move.rookFrom] = board[move.rookTo];
    board[move.rookTo] = null;
  }
  state.turn = move.prev.turn;
  state.castle = move.prev.castle;
  state.ep = move.prev.ep;
  state.half = move.prev.half;
  state.full = move.prev.full;
}

function remember(state) {
  const key = positionKey(state);
  state.keyLog.push(key);
  state.reps.set(key, (state.reps.get(key) || 0) + 1);
}

function forget(state) {
  const key = state.keyLog.pop();
  const count = (state.reps.get(key) || 1) - 1;
  if (count <= 0) state.reps.delete(key);
  else state.reps.set(key, count);
}

function parseFen(fen) {
  const [placement, turn, castle, ep, half, full] = fen.trim().split(/\s+/);
  const board = Array(64).fill(null);
  const ranks = placement.split('/');
  for (let r = 0; r < 8; r += 1) {
    let file = 0;
    for (const char of ranks[r]) {
      const empty = Number(char);
      if (empty) {
        file += empty;
      } else {
        board[(7 - r) * 8 + file] = char;
        file += 1;
      }
    }
  }
  let bits = 0;
  if (castle && castle !== '-') {
    if (castle.includes('K')) bits |= WK;
    if (castle.includes('Q')) bits |= WQ;
    if (castle.includes('k')) bits |= BK;
    if (castle.includes('q')) bits |= BQ;
  }
  return {
    board,
    turn: turn === 'b' ? 'b' : 'w',
    castle: bits,
    ep: !ep || ep === '-' ? null : algToSq(ep),
    half: Number(half) || 0,
    full: Number(full) || 1,
  };
}

function castleString(bits) {
  let text = '';
  if (bits & WK) text += 'K';
  if (bits & WQ) text += 'Q';
  if (bits & BK) text += 'k';
  if (bits & BQ) text += 'q';
  return text || '-';
}

function nextCastle(bits, move) {
  if (move.moved === 'K') bits &= ~(WK | WQ);
  else if (move.moved === 'k') bits &= ~(BK | BQ);
  const corners = [
    [0, WQ],
    [7, WK],
    [56, BQ],
    [63, BK],
  ];
  for (const [square, flag] of corners) {
    if (move.from === square || move.to === square || move.captureSq === square) bits &= ~flag;
  }
  return bits;
}

function pseudoMoves(state) {
  const moves = [];
  const white = state.turn === 'w';
  for (let index = 0; index < 64; index += 1) {
    const piece = state.board[index];
    if (!piece || isWhite(piece) !== white) continue;
    const kind = piece.toLowerCase();
    if (kind === 'p') pawnMoves(state, index, moves);
    else if (kind === 'n') leap(state, index, KNIGHT, moves);
    else if (kind === 'b') slide(state, index, BISHOP, moves);
    else if (kind === 'r') slide(state, index, ROOK, moves);
    else if (kind === 'q') slide(state, index, QUEEN, moves);
    else if (kind === 'k') {
      leap(state, index, KING, moves);
      castleMoves(state, index, moves);
    }
  }
  return moves;
}

function pawnMoves(state, index, moves) {
  const white = state.turn === 'w';
  const dir = white ? 8 : -8;
  const startRank = white ? 1 : 6;
  const rank = index >> 3;
  const file = index & 7;
  const one = index + dir;
  if (!state.board[one]) {
    addPawn(state, index, one, null, false, moves);
    if (rank === startRank && !state.board[index + dir * 2]) {
      moves.push(baseMove(state, index, index + dir * 2, null, false));
    }
  }
  for (const df of [-1, 1]) {
    if (file + df < 0 || file + df > 7) continue;
    const target = one + df;
    const occupant = state.board[target];
    if (occupant && isWhite(occupant) !== white) {
      addPawn(state, index, target, occupant, false, moves);
    } else if (state.ep === target) {
      const captureSq = target + (white ? -8 : 8);
      moves.push(baseMove(state, index, target, state.board[captureSq], true, captureSq));
    }
  }
}

function addPawn(state, from, to, captured, epCapture, moves) {
  const rank = to >> 3;
  if (rank === 0 || rank === 7) {
    for (const promo of ['q', 'r', 'b', 'n']) {
      const move = baseMove(state, from, to, captured, epCapture);
      move.promo = promo;
      moves.push(move);
    }
    return;
  }
  moves.push(baseMove(state, from, to, captured, epCapture));
}

function leap(state, index, deltas, moves) {
  const white = state.turn === 'w';
  const file = index & 7;
  const rank = index >> 3;
  for (const [df, dr] of deltas) {
    const nextFile = file + df;
    const nextRank = rank + dr;
    if (nextFile < 0 || nextFile > 7 || nextRank < 0 || nextRank > 7) continue;
    const target = nextRank * 8 + nextFile;
    const occupant = state.board[target];
    if (occupant && isWhite(occupant) === white) continue;
    moves.push(baseMove(state, index, target, occupant, false));
  }
}

function slide(state, index, deltas, moves) {
  const white = state.turn === 'w';
  const file = index & 7;
  const rank = index >> 3;
  for (const [df, dr] of deltas) {
    let nextFile = file + df;
    let nextRank = rank + dr;
    while (nextFile >= 0 && nextFile < 8 && nextRank >= 0 && nextRank < 8) {
      const target = nextRank * 8 + nextFile;
      const occupant = state.board[target];
      if (!occupant) moves.push(baseMove(state, index, target, null, false));
      else {
        if (isWhite(occupant) !== white) moves.push(baseMove(state, index, target, occupant, false));
        break;
      }
      nextFile += df;
      nextRank += dr;
    }
  }
}

function castleMoves(state, index, moves) {
  const white = state.turn === 'w';
  const home = white ? 4 : 60;
  if (index !== home) return;
  if (isAttacked(state.board, home, !white)) return;
  const rights = white
    ? [[WK, 7, 6, 5, [5, 6]], [WQ, 0, 2, 3, [1, 2, 3]]]
    : [[BK, 63, 62, 61, [61, 62]], [BQ, 56, 58, 59, [57, 58, 59]]];
  for (const [flag, rookFrom, kingTo, rookTo, empty] of rights) {
    if (!(state.castle & flag)) continue;
    const rook = white ? 'R' : 'r';
    if (state.board[rookFrom] !== rook) continue;
    if (empty.some((square) => state.board[square])) continue;
    const passed = white
      ? (kingTo === 6 ? [5, 6] : [3, 2])
      : (kingTo === 62 ? [61, 62] : [59, 58]);
    if (passed.some((square) => isAttacked(state.board, square, !white))) continue;
    const move = baseMove(state, index, kingTo, null, false);
    move.rookFrom = rookFrom;
    move.rookTo = rookTo;
    moves.push(move);
  }
}

function baseMove(state, from, to, captured, epCapture, captureSq) {
  return {
    from,
    to,
    moved: state.board[from],
    captured: captured || null,
    epCapture: Boolean(epCapture),
    captureSq: epCapture ? captureSq : to,
    promo: null,
    rookFrom: null,
    rookTo: null,
  };
}

function describe(move) {
  return {
    from: sqToAlg(move.from),
    to: sqToAlg(move.to),
    promo: move.promo,
    capture: Boolean(move.captured),
    castle: move.rookFrom != null,
  };
}

function findKing(board, white) {
  const king = white ? 'K' : 'k';
  for (let i = 0; i < 64; i += 1) if (board[i] === king) return i;
  return -1;
}

function isWhite(piece) {
  return piece === piece.toUpperCase();
}

export function isAttacked(board, target, byWhite) {
  const tf = target & 7;
  const pawnSources = byWhite ? [target - 7, target - 9] : [target + 7, target + 9];
  const pawn = byWhite ? 'P' : 'p';
  for (const source of pawnSources) {
    if (source < 0 || source > 63) continue;
    if (Math.abs((source & 7) - tf) !== 1) continue;
    if (board[source] === pawn) return true;
  }
  if (leapHits(board, target, KNIGHT, byWhite ? 'N' : 'n')) return true;
  if (leapHits(board, target, KING, byWhite ? 'K' : 'k')) return true;
  const queen = byWhite ? 'Q' : 'q';
  if (rayHits(board, target, BISHOP, byWhite ? 'B' : 'b', queen)) return true;
  if (rayHits(board, target, ROOK, byWhite ? 'R' : 'r', queen)) return true;
  return false;
}

function leapHits(board, target, deltas, piece) {
  const file = target & 7;
  const rank = target >> 3;
  for (const [df, dr] of deltas) {
    const nextFile = file + df;
    const nextRank = rank + dr;
    if (nextFile < 0 || nextFile > 7 || nextRank < 0 || nextRank > 7) continue;
    if (board[nextRank * 8 + nextFile] === piece) return true;
  }
  return false;
}

function rayHits(board, target, deltas, piece, queen) {
  const file = target & 7;
  const rank = target >> 3;
  for (const [df, dr] of deltas) {
    let nextFile = file + df;
    let nextRank = rank + dr;
    while (nextFile >= 0 && nextFile < 8 && nextRank >= 0 && nextRank < 8) {
      const occupant = board[nextRank * 8 + nextFile];
      if (occupant) {
        if (occupant === piece || occupant === queen) return true;
        break;
      }
      nextFile += df;
      nextRank += dr;
    }
  }
  return false;
}
