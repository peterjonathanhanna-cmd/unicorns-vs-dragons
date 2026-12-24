import {
  START_FEN,
  algToSq,
  applyAlg,
  createState,
  drawReason,
  legalAlgebraic,
  legalMoves,
  perft,
  sqToAlg,
  status,
  toFen,
  victor,
} from '../src/rules.js';
import { chooseMove } from '../src/ai.worker.js';

const failures = [];

function check(name, actual, expected) {
  if (actual !== expected) failures.push(`${name}: ${actual} !== ${expected}`);
}

const start = createState();
check('fen', toFen(start), START_FEN);
check('perft1', perft(start, 1), 20);
check('perft2', perft(start, 2), 400);
check('perft3', perft(start, 3), 8902);
check('perft4', perft(start, 4), 197281);
check('fen restored', toFen(start), START_FEN);

const kiwi = createState('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
check('kiwipete1', perft(kiwi, 1), 48);
check('kiwipete2', perft(kiwi, 2), 2039);
check('kiwipete3', perft(kiwi, 3), 97862);
check('kiwipete fen', toFen(kiwi), 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');

const e2 = legalAlgebraic(createState(), 'e2').map((move) => move.to).sort();
check('pawn pushes only', e2.join(','), 'e3,e4');

const diag = createState('8/8/8/3p4/4P3/8/8/4K2k w - - 0 1');
const diagMoves = legalMoves(diag).filter((move) => sqToAlg(move.from) === 'e4');
check('pawn captures the pawn', diagMoves.some((move) => sqToAlg(move.to) === 'd5' && sqToAlg(move.captureSq) === 'd5'), true);
check('no empty diagonal', diagMoves.some((move) => sqToAlg(move.to) === 'f5'), false);

const blocked = createState('8/8/8/8/8/4p3/4P3/4K2k w - - 0 1');
check('no push onto a piece', legalAlgebraic(blocked, 'e2').length, 0);
const mid = createState('8/8/8/8/8/4P3/8/4K2k w - - 0 1');
const midTos = legalAlgebraic(mid, 'e3').map((move) => move.to);
check('single from the third rank', midTos.includes('e4'), true);
check('no second double step', midTos.includes('e5'), false);

const epPos = createState('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
const epMove = legalMoves(epPos).find((move) => sqToAlg(move.from) === 'e5' && sqToAlg(move.to) === 'd6');
check('en passant removes d5', epMove && sqToAlg(epMove.captureSq), 'd5');
check('en passant flag', Boolean(epMove && epMove.epCapture), true);
applyAlg(epPos, 'e5', 'd6');
check('d5 empty after en passant', epPos.board[algToSq('d5')], null);
check('capturer stands on d6', epPos.board[algToSq('d6')], 'P');
let pawns = 0;
for (const piece of epPos.board) if (piece === 'p' || piece === 'P') pawns += 1;
check('only the doubled pawn was removed', pawns, 15);

const afterE4 = createState();
applyAlg(afterE4, 'e2', 'e4');
check('e4 ep', toFen(afterE4), 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');

const ep = createState('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
const epMoves = legalAlgebraic(ep).filter((move) => move.from === 'e5' && move.to === 'd6');
check('en passant exists', epMoves.length, 1);
applyAlg(ep, 'e5', 'd6');
check('en passant capture', toFen(ep).startsWith('rnbqkbnr/ppp1pppp/3P4/8/8/8/PPPP1PPP/RNBQKBNR'), true);

const castle = createState('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
const castleTos = legalAlgebraic(castle, 'e1').map((move) => move.to);
check('castle kingside', castleTos.includes('g1'), true);
check('castle queenside', castleTos.includes('c1'), true);
const through = createState('r3k2r/8/8/8/8/5r2/8/R3K2R w KQkq - 0 1');
const throughTos = legalAlgebraic(through, 'e1').map((move) => move.to);
check('no castle through check', throughTos.includes('g1'), false);
check('queenside still open', throughTos.includes('c1'), true);

const promo = createState('8/P7/8/8/8/8/8/4K2k w - - 0 1');
const promos = legalAlgebraic(promo, 'a7').map((move) => move.promo).sort();
check('four promotions', promos.join(''), 'bnqr');

const mate = createState();
const line = [
  ['e2', 'e4'], ['e7', 'e5'],
  ['d1', 'h5'], ['b8', 'c6'],
  ['f1', 'c4'], ['g8', 'f6'],
  ['h5', 'f7'],
];
for (const [from, to] of line) {
  const played = applyAlg(mate, from, to);
  if (!played || played.needsPromo) failures.push(`line stopped at ${from}${to}`);
}
check('scholars mate', status(mate), 'checkmate');
check('scholars loser to move', mate.turn, 'b');
check('scholars winner', victor(mate.turn), 'w');

const fools = createState();
for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) {
  const played = applyAlg(fools, from, to);
  if (!played || played.needsPromo) failures.push(`fools mate stopped at ${from}${to}`);
}
check('fools mate', status(fools), 'checkmate');
check('fools winner', victor(fools.turn), 'b');

const intoWild = createState('4r3/8/8/8/8/8/8/4K3 w - - 0 1', true);
check('wild steps onto the rook file', legalAlgebraic(intoWild, 'e1').some((move) => move.to === 'e2'), true);
check('wild never says check', status(intoWild), 'playing');
const intoNormal = createState('4r3/8/8/8/8/8/8/4K3 w - - 0 1', false);
check('normal stays off the rook file', legalAlgebraic(intoNormal, 'e1').some((move) => move.to === 'e2'), false);

check('wild keeps castling rights', toFen(createState(undefined, true)).includes(' KQkq '), true);
const wildCastle = createState('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', true);
const wildCastleTos = legalAlgebraic(wildCastle, 'e1').map((move) => move.to);
check('wild castle kingside', wildCastleTos.includes('g1'), true);
check('wild castle queenside', wildCastleTos.includes('c1'), true);
const wildThrough = createState('r3k2r/8/8/8/8/5r2/8/R3K2R w KQkq - 0 1', true);
const wildThroughTos = legalAlgebraic(wildThrough, 'e1').map((move) => move.to);
check('wild no castle through check', wildThroughTos.includes('g1'), false);
check('wild queenside still open', wildThroughTos.includes('c1'), true);
const wildInCheck = createState('4r3/8/8/8/8/8/8/R3K2R w KQ - 0 1', true);
check('wild no castle while in check', legalAlgebraic(wildInCheck, 'e1').some((move) => move.to === 'g1'), false);
check('wild king still steps into that check', legalAlgebraic(wildInCheck, 'e1').some((move) => move.to === 'e2'), true);

const beside = createState('8/8/4k3/8/4K3/8/8/8 w - - 0 1', false);
check('normal king does not step beside the other', legalAlgebraic(beside, 'e4').some((move) => move.to === 'e5'), false);
const besideWild = createState('8/8/4k3/8/4K3/8/8/8 w - - 0 1', true);
check('wild king may step beside the other', legalAlgebraic(besideWild, 'e4').some((move) => move.to === 'e5'), true);
const wildCap = createState('8/8/8/4k3/4K3/8/8/8 w - - 0 1', true);
check('wild king capture is legal', legalAlgebraic(wildCap, 'e4').some((move) => move.to === 'e5'), true);
applyAlg(wildCap, 'e4', 'e5');
check('wild continues after the king falls', status(wildCap), 'playing');
check('wild capturer won', victor(wildCap.turn), 'w');
check('captured king is gone', wildCap.board[algToSq('e5')], 'K');
check('wild has no checkmate status', status(wildCap) === 'check' || status(wildCap) === 'checkmate', false);

function playLine(state, line, label) {
  for (const [from, to] of line) {
    const played = applyAlg(state, from, to);
    if (!played || played.needsPromo) failures.push(`${label} stopped at ${from}${to}`);
  }
}

const bb5 = createState(undefined, true);
playLine(bb5, [['e2', 'e4'], ['d7', 'd6'], ['f1', 'b5']], 'wild bishop check');
check('wild a6 is not legal', legalAlgebraic(bb5, 'a7').some((move) => move.to === 'a6'), false);
check('wild c6 blocks', legalAlgebraic(bb5, 'c7').some((move) => move.to === 'c6'), true);
check('wild bishop d7', legalAlgebraic(bb5, 'c8').some((move) => move.to === 'd7'), true);
check('wild king may step onto the check', legalAlgebraic(bb5, 'e8').some((move) => move.to === 'd7'), true);
check('wild king does not take his own pawn', legalAlgebraic(bb5, 'e8').some((move) => move.to === 'e7'), false);
check('wild king does not take his own queen', legalAlgebraic(bb5, 'e8').some((move) => move.to === 'd8'), false);
check('wild a6 rejected', applyAlg(bb5, 'a7', 'a6'), null);
check('wild c6 accepted', Boolean(applyAlg(bb5, 'c7', 'c6')), true);

const normalBb = createState();
playLine(normalBb, [['e2', 'e4'], ['d7', 'd6'], ['f1', 'b5']], 'normal bishop check');
check('normal king stays off the check line', legalAlgebraic(normalBb, 'e8').some((move) => move.to === 'd7'), false);
check('normal a6 rejected', applyAlg(normalBb, 'a7', 'a6'), null);
check('normal c6 accepted', Boolean(applyAlg(normalBb, 'c7', 'c6')), true);

const pinned = createState('k3r3/8/8/8/8/8/4Q3/4K3 w - - 0 1', true);
check('wild pinned queen cannot leave the file', legalAlgebraic(pinned, 'e2').some((move) => move.to === 'd3'), false);
check('wild pinned queen may stay on the file', legalAlgebraic(pinned, 'e2').some((move) => move.to === 'e4'), true);
const pinnedNormal = createState('k3r3/8/8/8/8/8/4Q3/4K3 w - - 0 1', false);
check('normal pin unchanged', legalAlgebraic(pinnedNormal, 'e2').some((move) => move.to === 'd3'), false);

const boxed = createState('7k/8/8/8/8/8/PPn5/KN6 w - - 0 1', true);
const boxedNormal = createState('7k/8/8/8/8/8/PPn5/KN6 w - - 0 1', false);
check('boxed king is mate in normal chess', status(boxedNormal), 'checkmate');
check('wild boxed king is not announced mate', status(boxed), 'playing');
const boxedMoves = legalAlgebraic(boxed);
check('wild boxed falls back to a pawn push', boxedMoves.some((move) => move.from === 'a2' && move.to === 'a3'), true);
const boxedAi = chooseMove(toFen(boxed), boxed.keyLog, 50, () => 0, 'very-easy', true);
check('wild ai still moves when the king is boxed', Boolean(boxedAi && boxedMoves.some((move) => move.from === boxedAi.from && move.to === boxedAi.to)), true);

const wildFools = createState(undefined, true);
playLine(wildFools, [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']], 'wild fools');
const foolsMoves = legalAlgebraic(wildFools).map((move) => `${move.from}${move.to}`);
check('wild fools only Kf2', foolsMoves.join(','), 'e1f2');
check('wild fools is not check', status(wildFools), 'playing');
const foolsAi = chooseMove(toFen(wildFools), wildFools.keyLog, 50, () => 0, 'very-easy', true);
check('wild ai plays Kf2', Boolean(foolsAi && foolsAi.from === 'e1' && foolsAi.to === 'f2'), true);
check('wild Kf2 played', Boolean(applyAlg(wildFools, 'e1', 'f2')), true);
check('wild no check after Kf2', status(wildFools), 'playing');
const tookKing = applyAlg(wildFools, 'h4', 'f2');
check('queen captured the king', Boolean(tookKing && tookKing.captured === 'K'), true);
check('wild still playing after the king fell', status(wildFools), 'playing');
check('wild fools winner is black', victor(wildFools.turn), 'b');
check('wild fools never checkmate', status(wildFools) === 'check' || status(wildFools) === 'checkmate', false);

const repeat = createState();
const dance = [
  ['g1', 'f3'], ['g8', 'f6'],
  ['f3', 'g1'], ['f6', 'g8'],
  ['g1', 'f3'], ['g8', 'f6'],
  ['f3', 'g1'], ['f6', 'g8'],
];
for (const [from, to] of dance) applyAlg(repeat, from, to);
check('threefold', status(repeat), 'draw');
check('threefold reason', drawReason(repeat), 'threefold');

const fifty = createState('4k3/8/8/8/8/8/8/4K2N w - - 99 1');
applyAlg(fifty, 'e1', 'e2');
check('fifty-move', status(fifty), 'draw');
check('fifty reason', drawReason(fifty), 'fifty');

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('perft start depth 4 = 197281, Kiwipete depth 3 = 97862, rule checks passed');
