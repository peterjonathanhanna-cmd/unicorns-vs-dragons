// One line swaps a procedural piece for a GLB.
// Example: king: 'assets/models/unicorn/king.glb',
// A model should rest on y = 0 and face +Z. MODEL_YAW turns a pack that faces another way.

export const PIECE_TYPES = ['king', 'queen', 'bishop', 'knight', 'rook', 'pawn'];

export const TARGET_HEIGHT = {
  king: 0.96,
  queen: 0.82,
  bishop: 0.7,
  knight: 0.6,
  rook: 0.6,
  pawn: 0.46,
};

export const MODEL_YAW = 0;

export const PIECE_MODELS = {
  white: {
    king: null,
    queen: null,
    bishop: null,
    knight: null,
    rook: null,
    pawn: null,
  },
  black: {
    king: null,
    queen: null,
    bishop: null,
    knight: null,
    rook: null,
    pawn: null,
  },
};
