// Free hall playlist. Files live in assets/audio/default_playlist/.
// Numbered names match the YouTube playlist order. A missing upload is omitted.
// Playback shuffles every track, plays each once, then shuffles again.
// The queue is stored so a new game or a later visit continues that cycle.
// A save from the old 35-track list fails the length check and starts over.

export const DEFAULT_PLAYLIST = [
  { file: '01.mp3', title: 'Twinkle, Twinkle, Little Star — Variation A' },
  { file: '02.mp3', title: 'Twinkle, Twinkle, Little Star — Variation B' },
  { file: '03.mp3', title: 'Twinkle, Twinkle, Little Star — Variation C' },
  { file: '04.mp3', title: 'Twinkle, Twinkle, Little Star — Variation D' },
  { file: '05.mp3', title: 'London Bridge' },
  { file: '06.mp3', title: 'French Children\'s Song' },
  { file: '07.mp3', title: 'Lightly Row' },
  { file: '08.mp3', title: 'Cuckoo' },
  { file: '09.mp3', title: 'The Honeybee' },
  { file: '10.mp3', title: 'Lightly Row (reprise)' },
  { file: '16.mp3', title: 'Go Tell Aunt Rhody' },
  { file: '17.mp3', title: 'Mary Had a Little Lamb' },
];

export const PLAYLIST_QUEUE_KEY = 'uvd-playlist-queue';
const QUEUE_VERSION = 1;

// Fisher–Yates. `random` returns a number in [0, 1). The input list is copied.
export function fisherYates(items, random = Math.random) {
  const list = items.slice();
  for (let i = list.length - 1; i > 0; i -= 1) {
    const roll = Number(random());
    const span = i + 1;
    const j = Math.max(0, Math.min(i, Math.floor((Number.isFinite(roll) ? roll : 0) * span)));
    const swap = list[i];
    list[i] = list[j];
    list[j] = swap;
  }
  return list;
}

function indexRange(count) {
  const out = [];
  for (let i = 0; i < count; i += 1) out.push(i);
  return out;
}

function isPermutation(order, count) {
  if (!Array.isArray(order) || order.length !== count) return false;
  const seen = new Set();
  for (const value of order) {
    if (!Number.isInteger(value) || value < 0 || value >= count || seen.has(value)) return false;
    seen.add(value);
  }
  return true;
}

// One shuffled pass of the whole list, then another, and so on.
// `storage` (localStorage, or a mock with getItem/setItem) keeps the place
// across games and visits. A broken save, including one stored for a
// different list length, starts a fresh shuffle.
export function createPlaylistQueue(options = {}) {
  const length = Math.max(0, Math.floor(Number(options.length) || 0));
  const random = typeof options.random === 'function' ? options.random : Math.random;
  const storage = options.storage || null;

  function fresh() {
    return {
      version: QUEUE_VERSION,
      length,
      order: length > 0 ? fisherYates(indexRange(length), random) : [],
      cursor: 0,
    };
  }

  function valid(data) {
    if (!data || data.version !== QUEUE_VERSION || data.length !== length) return false;
    if (!Number.isInteger(data.cursor) || data.cursor < 0) return false;
    if (!isPermutation(data.order, length)) return false;
    return length === 0 ? data.cursor === 0 : data.cursor < length;
  }

  function read() {
    if (!storage || typeof storage.getItem !== 'function') return null;
    try {
      const raw = storage.getItem(PLAYLIST_QUEUE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return valid(data) ? data : null;
    } catch (error) {
      return null;
    }
  }

  function write(state) {
    if (!storage || typeof storage.setItem !== 'function') return;
    try {
      storage.setItem(PLAYLIST_QUEUE_KEY, JSON.stringify(state));
    } catch (error) {
      // Private mode and a full disk both leave the in-memory queue running.
    }
  }

  let state = read() || fresh();
  write(state);

  function current() {
    const index = state.order[state.cursor];
    return Number.isInteger(index) ? index : 0;
  }

  // The track that just finished leaves the queue. The next pass is shuffled
  // only after every index has been returned once.
  function advance() {
    if (length <= 1) return current();
    state.cursor += 1;
    if (state.cursor >= state.order.length) state = fresh();
    write(state);
    return current();
  }

  function debug() {
    return {
      cursor: state.cursor,
      order: state.order.slice(),
      length,
    };
  }

  return { current, advance, debug };
}
