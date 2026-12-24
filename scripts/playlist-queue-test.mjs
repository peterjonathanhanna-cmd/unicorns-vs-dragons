// The free hall playlist is 12 tracks. Each cycle shuffles all 12, plays
// each once, then shuffles again. Progress is stored so a new game or a
// later visit continues that cycle. A save from the old 35-track list is
// discarded because its length does not match.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PLAYLIST,
  PLAYLIST_QUEUE_KEY,
  createPlaylistQueue,
  fisherYates,
} from '../src/default-playlist.js';
import { createMusic } from '../src/music.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const EXPECTED = [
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

assert.equal(DEFAULT_PLAYLIST.length, 12);
assert.deepEqual(DEFAULT_PLAYLIST, EXPECTED);
assert.deepEqual(DEFAULT_PLAYLIST.map((item) => item.file), EXPECTED.map((item) => item.file));

const manifest = JSON.parse(readFileSync(join(root, 'assets', 'audio', 'default_playlist', 'manifest.json'), 'utf8'));
assert.deepEqual(manifest.tracks, EXPECTED);
assert.deepEqual(manifest.tracks.map((item) => item.file), DEFAULT_PLAYLIST.map((item) => item.file));
assert.deepEqual(manifest.tracks.map((item) => item.title), DEFAULT_PLAYLIST.map((item) => item.title));

const sample = [0, 1, 2];
assert.deepEqual(fisherYates(sample, () => 0), [1, 2, 0]);
assert.deepEqual(sample, [0, 1, 2]);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function memoryStorage(seed) {
  const map = new Map();
  if (seed) {
    for (const [key, value] of Object.entries(seed)) map.set(key, value);
  }
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

function assertPermutation(actual, count) {
  const expect = [];
  for (let i = 0; i < count; i += 1) expect.push(i);
  assert.equal(actual.length, count);
  assert.deepEqual([...actual].sort((a, b) => a - b), expect);
}

function hear(queue, count) {
  const heard = [];
  for (let i = 0; i < count; i += 1) {
    heard.push(queue.current());
    queue.advance();
  }
  return heard;
}

let rolls = 0;
const random = () => {
  rolls += 1;
  return mulberry32.shared();
};
mulberry32.shared = mulberry32(1);

const storage = memoryStorage();
const queue = createPlaylistQueue({ length: 12, random, storage });
assert.equal(rolls, 11, 'Fisher-Yates shuffles all 12 on a fresh queue');
assert.equal(queue.debug().cursor, 0);
assert.equal(queue.debug().length, 12);
assert.equal(queue.debug().phase, undefined);

const first = hear(queue, 12);
assertPermutation(first, 12);
assert.equal(rolls, 11 + 11, 'the next cycle is shuffled only after all 12 finish');
assert.equal(queue.debug().cursor, 0);
assert.ok(first.every((index) => index >= 0 && index < 12));

const second = hear(queue, 12);
assertPermutation(second, 12);
assert.equal(rolls, 11 + 11 + 11, 'a finished cycle shuffles all 12 again');
assert.equal(queue.debug().cursor, 0);
assert.notDeepEqual(second, first);

const third = hear(queue, 12);
assertPermutation(third, 12);
assert.notDeepEqual(third, second);
assert.equal(queue.debug().cursor, 0);
assert.equal(rolls, 11 * 4);

const saved = JSON.parse(storage.getItem(PLAYLIST_QUEUE_KEY));
assert.equal(saved.length, 12);
assert.equal(saved.cursor, 0);
assert.equal(Object.hasOwn(saved, 'phase'), false);
assertPermutation(saved.order, 12);

const resumed = createPlaylistQueue({
  length: 12,
  random: () => {
    throw new Error('a saved cycle must not be reshuffled');
  },
  storage,
});
assert.equal(resumed.current(), queue.current());
assert.equal(resumed.debug().cursor, 0);
assert.deepEqual(resumed.debug().order, queue.debug().order);

const midStorage = memoryStorage();
const mid = createPlaylistQueue({ length: 12, random: mulberry32(4), storage: midStorage });
const midOrder = mid.debug().order.slice();
mid.advance();
mid.advance();
mid.advance();
assert.equal(mid.debug().cursor, 3);
const place = mid.current();
assert.ok(place >= 0 && place < 12);

const later = createPlaylistQueue({
  length: 12,
  random: () => {
    throw new Error('continuing a game must keep the shuffled order');
  },
  storage: midStorage,
});
assert.equal(later.debug().cursor, 3);
assert.equal(later.current(), place);
assert.deepEqual(later.debug().order, midOrder);
const already = midOrder.slice(0, 3);
const rest = [];
for (let i = 0; i < 9; i += 1) {
  rest.push(mid.current());
  mid.advance();
}
assertPermutation(already.concat(rest), 12);
assert.equal(mid.debug().cursor, 0);
assert.equal(mid.debug().order.length, 12);
assert.notDeepEqual(mid.debug().order, midOrder);

const oldTail = [];
for (let i = 15; i < 35; i += 1) oldTail.push(i);
const broken = memoryStorage({
  [PLAYLIST_QUEUE_KEY]: JSON.stringify({
    version: 1,
    length: 35,
    phase: 'tail',
    order: oldTail,
    cursor: 3,
  }),
});
const repaired = createPlaylistQueue({ length: 12, random: mulberry32(8), storage: broken });
assert.equal(repaired.debug().cursor, 0);
assert.equal(repaired.debug().length, 12);
assertPermutation(repaired.debug().order, 12);
assert.ok(repaired.current() >= 0 && repaired.current() < 12);
const replaced = JSON.parse(broken.getItem(PLAYLIST_QUEUE_KEY));
assert.equal(replaced.length, 12);
assert.equal(replaced.version, 1);
assert.equal(Object.hasOwn(replaced, 'phase'), false);
assertPermutation(replaced.order, 12);

const oldHead = [];
for (let i = 0; i < 15; i += 1) oldHead.push(i);
const stale = memoryStorage({
  [PLAYLIST_QUEUE_KEY]: JSON.stringify({
    version: 1,
    length: 35,
    phase: 'head',
    order: oldHead,
    cursor: 4,
  }),
});
const rebuilt = createPlaylistQueue({ length: 12, random: mulberry32(9), storage: stale });
assert.equal(rebuilt.debug().cursor, 0);
assert.equal(rebuilt.debug().order.length, 12);
assertPermutation(rebuilt.debug().order, 12);

const shortList = memoryStorage({
  [PLAYLIST_QUEUE_KEY]: JSON.stringify({
    version: 1,
    length: 10,
    order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    cursor: 4,
  }),
});
const fromShort = createPlaylistQueue({ length: 12, random: mulberry32(10), storage: shortList });
assert.equal(fromShort.debug().cursor, 0);
assertPermutation(fromShort.debug().order, 12);

const kept = memoryStorage();
const finishing = createPlaylistQueue({ length: 12, random: mulberry32(11), storage: kept });
hear(finishing, 7);
assert.equal(finishing.debug().cursor, 7);
const now = finishing.current();
const continued = createPlaylistQueue({
  length: 12,
  random: () => {
    throw new Error('a cycle in progress must not be reshuffled');
  },
  storage: kept,
});
assert.equal(continued.debug().cursor, 7);
assert.equal(continued.current(), now);
assertPermutation(continued.debug().order, 12);

const music = createMusic();
const info = music.debug();
assert.equal(info.source, 'playlist');
assert.equal(info.track, null);
assert.equal(info.playlistCursor, 0);
assert.equal(info.playlistLength, 12);
assert.equal(info.playlistLength, DEFAULT_PLAYLIST.length);
assert.ok(info.playlistIndex >= 0 && info.playlistIndex < 12);
assert.equal(info.playlistTitle, DEFAULT_PLAYLIST[info.playlistIndex].title);
assert.equal(Object.hasOwn(info, 'playlistPhase'), false);

music.playDefault({ restart: true });
assert.equal(music.debug().playlistIndex, info.playlistIndex);
assert.equal(music.debug().playlistCursor, 0);
assert.equal(music.debug().wanted, true);

music.setTrack('tropical');
assert.equal(music.debug().source, 'track');
music.playDefault({ restart: true });
assert.equal(music.debug().source, 'playlist');
assert.equal(music.debug().playlistIndex, info.playlistIndex);
music.selectPlaylist({ restart: true });
assert.equal(music.debug().source, 'playlist');
assert.equal(music.debug().playlistCursor, 0);
music.silence();
assert.equal(music.debug().wanted, false);
assert.equal(music.debug().playlistCursor, 0);

console.log('playlist queue ok');
