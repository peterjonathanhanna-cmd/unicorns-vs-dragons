// One line swaps a procedural piece for a GLB.
// Example: king: 'assets/models/unicorn/king.glb',
// A model should rest on y = 0 and face +Z. MODEL_YAW turns a pack that faces another way.

export const PIECE_TYPES = ['king', 'queen', 'bishop', 'knight', 'rook', 'pawn'];

export const TARGET_HEIGHT = {
  king: 1.28,
  queen: 1.09,
  bishop: 0.93,
  knight: 0.8,
  rook: 0.8,
  pawn: 0.61,
};

// Rigged pieces, measured from skinned vertices in the idle pose.
// Unicorns: pawn 0.62, rook/knight 0.80, bishop 0.88, queen 0.97, king 1.15.
// Dragons share those ranks. The dragon queen stands at 0.95 and the dragon
// king at 1.15, same idle-pose fit as the other rigged dragons.
export const UNICORN_HEIGHT = {
  king: 1.15,
  queen: 0.97,
  bishop: 0.88,
  knight: 0.8,
  rook: 0.8,
  pawn: 0.62,
};

export const DRAGON_HEIGHT = {
  king: 1.15,
  queen: 0.95,
  bishop: 0.88,
  knight: 0.8,
  rook: 0.8,
  pawn: 0.62,
};

export const MODEL_YAW = 0;

// Phones and tablets. Each browser global is checked first so a Node test
// can import this module when window or navigator does not exist.
export function isTouchDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  try {
    const coarse = typeof window.matchMedia === 'function'
      && window.matchMedia('(pointer: coarse)').matches;
    const userAgent = typeof navigator.userAgent === 'string' ? navigator.userAgent : '';
    const mobileUa = /Mobi|Android|iPad|iPhone|Tablet/i.test(userAgent);
    const screen = window.screen;
    const shortSide = screen ? Math.min(screen.width, screen.height) : Infinity;
    const smallTouch = navigator.maxTouchPoints > 1 && shortSide <= 1024;
    return !!(coarse || mobileUa || smallTouch);
  } catch {
    return false;
  }
}

export const PIECE_MODELS = {
  white: {
    king: 'assets/models/unicorn_anim/king.glb',
    queen: 'assets/models/unicorn_anim/queen.glb',
    bishop: 'assets/models/unicorn_anim/bishop.glb',
    knight: 'assets/models/unicorn_anim/knight.glb',
    rook: 'assets/models/unicorn_anim/rook.glb',
    pawn: 'assets/models/unicorn_anim/pawn.glb',
  },
  black: {
    king: 'assets/models/dragon/king.glb',
    queen: 'assets/models/dragon/queen.glb',
    bishop: 'assets/models/dragon/bishop.glb',
    knight: 'assets/models/dragon/knight.glb',
    rook: 'assets/models/dragon/rook.glb',
    pawn: 'assets/models/dragon/pawn.glb',
  },
};
