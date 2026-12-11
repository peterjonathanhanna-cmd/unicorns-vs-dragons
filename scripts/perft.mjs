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

const wildCastle = createState('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', true);
check('wild cannot castle', legalAlgebraic(wildCastle, 'e1').some((move) => move.to === 'g1' || move.to === 'c1'), false);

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
