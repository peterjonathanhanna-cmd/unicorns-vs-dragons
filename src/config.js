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

export const MODEL_YAW = 0;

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
