import { chooseMove } from '../src/ai.worker.js';
import { START_FEN, applyAlg, createState, legalAlgebraic, toFen } from '../src/rules.js';

function expect(label, ok) {
  if (!ok) throw new Error(label);
}

const started = performance.now();
const opening = chooseMove(START_FEN, null, 1500);
const elapsed = performance.now() - started;
expect('opening move', opening && opening.from && opening.to);
expect('depth', opening.depth >= 3);
expect('time', elapsed < 2200);

const game = createState();
const before = toFen(game);
const played = applyAlg(game, opening.from, opening.to, opening.promo);
expect('legal opening', played && !played.needsPromo);
expect('search restored', toFen(createState(before)) === before);

const replyState = createState();
applyAlg(replyState, 'e2', 'e4');
const replyStarted = performance.now();
const reply = chooseMove(toFen(replyState), replyState.keyLog, 1500);
const replyElapsed = performance.now() - replyStarted;
const replyLegal = legalAlgebraic(replyState).some((move) => (
  move.from === reply.from && move.to === reply.to && (move.promo || null) === (reply.promo || null)
));
expect('reply', replyLegal);
expect('reply depth', reply.depth >= 2);
expect('reply time', replyElapsed < 2200);

const promo = createState('4k3/8/8/8/8/8/p7/4K3 b - - 0 1');
const under = chooseMove(toFen(promo), promo.keyLog, 800);
expect('promotion square', under && under.to === 'a1' && under.promo === 'q');

console.log(
  `dragon ${opening.from}${opening.to} depth ${opening.depth} in ${Math.round(elapsed)}ms; `
  + `after e4 answers ${reply.from}${reply.to} depth ${reply.depth} in ${Math.round(replyElapsed)}ms`,
);
