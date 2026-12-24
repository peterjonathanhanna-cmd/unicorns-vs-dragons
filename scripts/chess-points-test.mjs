// Headless check: capture values, a 1500 purchase, a 600 board theme,
// reset on a new game, the free playlist staying locked until a song
// purchase, and that each shop effect actually changes what the effect player draws.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { CAPTURE_POINTS, MUSIC_PRICE, MUSIC_REPLAY_PRICE, SETTING_PRICE, SETTING_THEME_IDS, captureValue, clearFreeShop, clearLegacyFreeShop, createWallet, earnsCapture, freeShopUnlocked, unlockFreeShop } from '../src/chess-points.js';
import { createProfiles } from '../src/profiles.js';
import { createMusic, hasTrack, trackFile, DEFAULT_PLAYLIST, nextPlaylistIndex, musicIsLocked, resolveMusic, PLAYLIST_LOCK_NOTE } from '../src/music.js';
import { EFFECT_ITEMS, MUSIC_ITEMS, SETTING_ITEMS } from '../src/shop.js';
import { chooseMove } from '../src/ai.worker.js';
import { START_FEN, applyAlg, createState, legalAlgebraic, toFen } from '../src/rules.js';
import { readFileSync, statSync } from 'node:fs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

assert.deepEqual(captureValue('p'), CAPTURE_POINTS.p);
assert.equal(captureValue('P'), 100);
assert.equal(captureValue('n'), 300);
assert.equal(captureValue('N'), 300);
assert.equal(captureValue('b'), 300);
assert.equal(captureValue('B'), 300);
assert.equal(captureValue('r'), 500);
assert.equal(captureValue('R'), 500);
assert.equal(captureValue('q'), 1000);
assert.equal(captureValue('Q'), 1000);
assert.equal(captureValue('k'), 0);
assert.equal(captureValue('K'), 0);
assert.equal(captureValue(''), 0);

const wallet = createWallet();
assert.equal(wallet.points(), 0);
assert.equal(wallet.award('p'), 100);
assert.equal(wallet.award('n'), 300);
assert.equal(wallet.award('b'), 300);
assert.equal(wallet.award('r'), 500);
assert.equal(wallet.award('q'), 1000);
assert.equal(wallet.award('k'), 0);
assert.equal(wallet.points(), 2200);

const broke = createWallet();
assert.equal(broke.award('p'), 100);
const tooSoon = broke.buy('music', 'tropical', MUSIC_PRICE);
assert.equal(tooSoon.ok, false);
assert.equal(tooSoon.reason, 'points');
assert.equal(tooSoon.need, 1400);
assert.equal(broke.points(), 100);
assert.deepEqual(broke.snapshot().ownedMusic, []);

const shopper = createWallet();
shopper.award('q');
shopper.award('r');
assert.equal(shopper.points(), 1500);
const bought = shopper.buy('music', 'tropical', 1500);
assert.equal(bought.ok, true);
assert.equal(shopper.points(), 0);
assert.equal(shopper.snapshot().equippedMusic, 'tropical');
assert.deepEqual(shopper.snapshot().ownedMusic, ['tropical']);
assert.equal(shopper.buy('music', 'tropical', 1500).reason, 'owned');
shopper.reset();
const after = shopper.snapshot();
assert.equal(after.points, 0);
assert.deepEqual(after.ownedMusic, []);
assert.deepEqual(after.ownedEffects, []);
assert.deepEqual(after.ownedSettings, []);
assert.equal(after.equippedMusic, null);
assert.equal(after.equippedEffect, null);
assert.equal(after.equippedSetting, null);
assert.equal(shopper.buy('music', 'tropical', 1500).ok, false);

{
  const blocked = createWallet();
  assert.equal(blocked.buy('effect', 'classic', 0).ok, false);
  assert.equal(blocked.buy('effect', 'classic', 0).reason, 'price');
  assert.equal(freeShopUnlocked(), false);
  const memory = {};
  const sessionMemory = {};
  const localStub = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(memory, k) ? memory[k] : null),
    setItem: (k, v) => { memory[k] = String(v); },
    removeItem: (k) => { delete memory[k]; },
  };
  const sessionStub = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(sessionMemory, k) ? sessionMemory[k] : null),
    setItem: (k, v) => { sessionMemory[k] = String(v); },
    removeItem: (k) => { delete sessionMemory[k]; },
  };
  const hadLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const hadSession = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: localStub });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: sessionStub });
  try {
    memory['uvd-free-shop'] = '1';
    sessionMemory['uvd-free-shop'] = '1';
    assert.equal(freeShopUnlocked(), false);
    assert.equal(createWallet().buy('music', 'tropical', 0).reason, 'price');

    clearLegacyFreeShop();
    assert.equal(Object.prototype.hasOwnProperty.call(memory, 'uvd-free-shop'), false);
    assert.equal(freeShopUnlocked(), false);
    assert.equal(sessionMemory['uvd-free-shop'], '1');

    memory['uvd-free-shop'] = '1';
    unlockFreeShop();
    assert.equal(freeShopUnlocked(), true);
    assert.equal(memory['uvd-free-shop'], '1');
    assert.equal(sessionMemory['uvd-free-shop'], '1');

    const free = createWallet();
    assert.equal(free.buy('effect', 'classic', 0).ok, true);
    assert.equal(free.points(), 0);
    assert.equal(free.snapshot().equippedEffect, 'classic');
    assert.deepEqual(free.snapshot().ownedEffects, ['classic']);
    assert.equal(free.buy('music', 'tropical', 0).ok, true);
    assert.equal(free.points(), 0);
    free.useDefaultPlaylist();
    assert.equal(free.replayMusic('tropical').ok, true);
    assert.equal(free.points(), 0);
    assert.equal(free.snapshot().equippedMusic, 'tropical');

    const resetReasons = [];
    free.subscribe((_snap, reason) => resetReasons.push(reason));
    assert.deepEqual(resetReasons, [undefined]);
    free.reset();
    assert.equal(resetReasons.at(-1), 'reset');
    assert.equal(freeShopUnlocked(), false);
    assert.equal(free.points(), 0);
    assert.deepEqual(free.snapshot().ownedMusic, []);
    assert.deepEqual(free.snapshot().ownedEffects, []);
    assert.equal(free.snapshot().equippedMusic, null);
    assert.equal(free.snapshot().equippedEffect, null);
    assert.equal(free.buy('music', 'tropical', 0).reason, 'price');
    assert.equal(free.buy('effect', 'classic', 0).reason, 'price');
    assert.equal(memory['uvd-free-shop'], '1');

    free.award('q');
    free.award('r');
    assert.equal(free.points(), 1500);
    assert.equal(free.buy('music', 'tropical', MUSIC_PRICE).ok, true);
    assert.equal(free.points(), 0);
    free.useDefaultPlaylist();
    free.award('r');
    free.award('p');
    assert.equal(free.points(), MUSIC_REPLAY_PRICE);
    assert.equal(free.replayMusic('tropical').ok, true);
    assert.equal(free.points(), 0);
    assert.equal(freeShopUnlocked(), false);
  } finally {
    clearFreeShop();
    if (hadLocal) Object.defineProperty(globalThis, 'localStorage', hadLocal);
    else delete globalThis.localStorage;
    if (hadSession) Object.defineProperty(globalThis, 'sessionStorage', hadSession);
    else delete globalThis.sessionStorage;
  }
  assert.equal(createWallet().buy('music', 'harp', 0).reason, 'price');
}

const gear = createWallet();
gear.award('r');
assert.equal(gear.buy('effect', 'lightning', 1500).reason, 'points');
gear.award('q');
assert.equal(gear.points(), 1500);
assert.equal(gear.buy('effect', 'lightning', 1500).ok, true);
assert.equal(gear.snapshot().equippedEffect, 'lightning');
assert.equal(gear.points(), 0);
assert.equal(gear.snapshot().equippedSetting, null);

assert.equal(SETTING_PRICE, 600);
assert.equal(SETTING_THEME_IDS.length, 18);
assert.deepEqual(SETTING_ITEMS.map((item) => item.id), SETTING_THEME_IDS);
assert.equal(SETTING_ITEMS.length, 18);
for (const item of SETTING_ITEMS) assert.equal(item.price, 600, item.id);
const THEME_NAMES = {
  gothic: 'Haunted Gothic Castle',
  candy: 'Candy Wonderland',
  steampunk: 'Steampunk Clockwork',
  egypt: 'Ancient Egyptian Temple',
  arctic: 'Arctic Aurora Glacier',
  cloud: 'Cloud Sky Kingdom',
};
for (const [id, name] of Object.entries(THEME_NAMES)) {
  const item = SETTING_ITEMS.find((entry) => entry.id === id);
  assert.ok(item, id);
  assert.equal(item.name, name, id);
}

const catalog = createWallet();
for (let i = 0; i < 12; i += 1) catalog.award('q');
assert.equal(catalog.points(), 12000);
for (const item of SETTING_ITEMS) {
  assert.equal(catalog.buy('setting', item.id, SETTING_PRICE).ok, true, item.id);
}
assert.equal(catalog.points(), 1200);
assert.deepEqual(catalog.snapshot().ownedSettings, SETTING_THEME_IDS);
assert.equal(catalog.snapshot().equippedSetting, 'autumn_golden_forest');
assert.equal(catalog.useDefaultSetting(), true);
assert.equal(catalog.snapshot().equippedSetting, null);
assert.equal(catalog.equip('setting', 'volcano'), true);
assert.equal(catalog.snapshot().equippedSetting, 'volcano');
catalog.reset();
assert.equal(catalog.points(), 0);
assert.deepEqual(catalog.snapshot().ownedSettings, []);
assert.equal(catalog.snapshot().equippedSetting, null);
assert.equal(catalog.buy('setting', 'cloud', SETTING_PRICE).ok, false);

const themes = createWallet();
assert.equal(themes.useDefaultSetting(), true);
assert.equal(themes.snapshot().equippedSetting, null);
assert.equal(themes.buy('setting', 'christmas', SETTING_PRICE).reason, 'points');
themes.award('q');
themes.award('r');
assert.equal(themes.points(), 1500);
assert.equal(themes.buy('setting', 'christmas', SETTING_PRICE).ok, true);
assert.equal(themes.points(), 900);
assert.equal(themes.snapshot().equippedSetting, 'christmas');
assert.deepEqual(themes.snapshot().ownedSettings, ['christmas']);
assert.equal(themes.snapshot().equippedEffect, null);
assert.deepEqual(themes.snapshot().ownedEffects, []);
assert.equal(themes.buy('setting', 'christmas', SETTING_PRICE).reason, 'owned');
assert.equal(themes.buy('setting', 'forest', SETTING_PRICE).ok, true);
assert.equal(themes.snapshot().equippedSetting, 'forest');
assert.equal(themes.equip('setting', 'christmas'), true);
assert.equal(themes.snapshot().equippedSetting, 'christmas');
assert.equal(themes.equip('setting', 'island'), false);
assert.equal(themes.useDefaultSetting(), true);
assert.equal(themes.snapshot().equippedSetting, null);
assert.deepEqual(themes.snapshot().ownedSettings, ['christmas', 'forest']);
assert.equal(themes.equip('setting', 'forest'), true);

const undoneTheme = createWallet();
undoneTheme.award('q');
undoneTheme.award('q');
assert.equal(undoneTheme.buy('setting', 'christmas', 600).ok, true);
assert.equal(undoneTheme.buy('setting', 'forest', 600).ok, true);
assert.equal(undoneTheme.points(), 800);
assert.equal(undoneTheme.refund(1000), 400);
assert.deepEqual(undoneTheme.snapshot().ownedSettings, ['christmas']);
assert.equal(undoneTheme.snapshot().equippedSetting, 'christmas');
undoneTheme.reset();
assert.equal(undoneTheme.points(), 0);
assert.deepEqual(undoneTheme.snapshot().ownedSettings, []);
assert.equal(undoneTheme.snapshot().equippedSetting, null);
assert.equal(undoneTheme.buy('setting', 'island', 600).ok, false);

// Undoing the capture that paid for a song takes the song back.
const undone = createWallet();
undone.award('q');
undone.award('r');
assert.equal(undone.buy('music', 'tropical', 1500).ok, true);
assert.equal(undone.points(), 0);
assert.equal(undone.refund(500), 1000);
assert.deepEqual(undone.snapshot().ownedMusic, []);
assert.equal(undone.snapshot().equippedMusic, null);

assert.equal(earnsCapture({ mode: 'unicorns', moved: 'Q' }), true);
assert.equal(earnsCapture({ mode: 'unicorns', moved: 'q' }), false);
assert.equal(earnsCapture({ mode: 'dragons', moved: 'q' }), true);
assert.equal(earnsCapture({ mode: 'dragons', moved: 'Q' }), false);
assert.equal(earnsCapture({ mode: 'two', moved: 'q' }), true);
assert.equal(earnsCapture({ mode: 'two', moved: 'N' }), true);
assert.equal(earnsCapture({ mode: 'online', onlineSide: 'w', moved: 'Q' }), true);
assert.equal(earnsCapture({ mode: 'online', onlineSide: 'w', moved: 'q' }), false);
assert.equal(earnsCapture({ mode: 'online', onlineSide: 'b', moved: 'q' }), true);
assert.equal(earnsCapture({ mode: 'online', onlineSide: 'b', moved: 'Q' }), false);
assert.equal(earnsCapture({ mode: 'online', onlineSide: null, moved: 'Q' }), false);

const profiles = createProfiles();
assert.equal(profiles.active().goldenPoints, 0);
assert.equal(profiles.awardWin(), 1);
assert.equal(profiles.active().goldenPoints, 1);
assert.equal(profiles.buy, undefined);
assert.equal(shopper.points(), 0);

assert.ok(MUSIC_ITEMS.length >= 8);
for (const item of MUSIC_ITEMS) {
  assert.equal(item.price, 1500, item.id);
  assert.equal(hasTrack(item.id), true, item.id);
  const file = trackFile(item.id);
  if (file) assert.equal(existsSync(join(root, 'assets', 'audio', file)), true, file);
}
const procedural = MUSIC_ITEMS.filter((item) => !trackFile(item.id)).map((item) => item.id);
assert.deepEqual(procedural.sort(), ['harp']);
assert.ok(MUSIC_ITEMS.some((item) => item.id === 'harp' && item.name === 'Unicorn Harp'));

const removedSongs = [
  { id: 'requiem-on-the-64th-square', name: 'Requiem on the 64th Square', file: 'requiem-on-the-64th-square.mp3' },
  { id: 'coffeehouse-fork', name: 'Coffeehouse Fork', file: 'coffeehouse-fork.mp3' },
  { id: 'iron-rook', name: 'Iron Rook', file: 'iron-rook.mp3' },
  { id: 'crown-on-the-64', name: 'Crown on the 64', file: 'crown-on-the-64.mp3' },
  { id: 'lofi', name: 'Meadow Lo-Fi' },
  { id: 'epic', name: 'Dragon March' },
];
for (const song of removedSongs) {
  assert.equal(MUSIC_ITEMS.some((item) => item.id === song.id), false, song.id);
  assert.equal(MUSIC_ITEMS.some((item) => item.name === song.name), false, song.name);
  assert.equal(hasTrack(song.id), false, song.id);
  if (song.file) {
    assert.equal(existsSync(join(root, 'assets', 'audio', song.file)), false, song.file);
  }
}

for (const item of EFFECT_ITEMS) {
  assert.ok(item.price >= 300 && item.price <= 1500, item.id);
  assert.ok(item.price > 0, item.id);
}
assert.deepEqual(EFFECT_ITEMS.map((item) => item.id), ['classic', 'rainbow', 'stars', 'fire', 'lightning']);

const addedSongs = ['unicorn-revel', 'wyrms-lullaby', 'castle-lanterns', 'last-light-march'];
for (const id of addedSongs) {
  assert.ok(MUSIC_ITEMS.some((item) => item.id === id), id);
}

const dubstepSongs = [
  { id: 'who-are-you-when-the-board-goes-bare', name: 'Who Are You When the Board Goes Bare', file: 'who-are-you-when-the-board-goes-bare.mp3' },
  { id: 'crown-the-pawn', name: 'Crown the Pawn', file: 'crown-the-pawn.mp3' },
  { id: 'midnight-checkmate', name: 'Midnight Checkmate', file: 'midnight-checkmate.mp3' },
];
for (const song of dubstepSongs) {
  const item = MUSIC_ITEMS.find((entry) => entry.id === song.id);
  assert.ok(item, song.id);
  assert.equal(item.name, song.name);
  assert.equal(item.genre, 'Melodic Dubstep');
  assert.equal(item.price, 1500);
  assert.equal(hasTrack(song.id), true);
  assert.equal(trackFile(song.id), song.file);
  assert.equal(existsSync(join(root, 'assets', 'audio', song.file)), true, song.file);
}

const chessSongs = [
  { id: 'checkmate-flow', name: 'Checkmate Flow', genre: 'Rap / Hip-Hop', file: 'checkmate-flow.mp3' },
  { id: 'midnight-gambit', name: 'Midnight Gambit', genre: 'Jazz / Lo-Fi', file: 'midnight-gambit.mp3' },
  { id: 'neon-endgame', name: 'Neon Endgame', genre: 'EDM / Synthwave', file: 'neon-endgame.mp3' },
  { id: 'ballad-of-the-pawn', name: 'Ballad of the Pawn', genre: 'Country / Folk', file: 'ballad-of-the-pawn.mp3' },
  { id: 'velvet-endgame', name: 'Velvet Endgame', genre: 'Jazz / Lo-Fi', file: 'velvet-endgame.mp3' },
  { id: 'bishop-in-the-rain', name: 'Bishop in the Rain', genre: 'Jazz / Lo-Fi', file: 'bishop-in-the-rain.mp3' },
  { id: 'sonata-of-the-fallen-king', name: 'Sonata of the Fallen King', genre: 'Classical Piano', file: 'sonata-of-the-fallen-king.mp3' },
  { id: 'grandmasters-concerto', name: "Grandmaster's Concerto", genre: 'Classical Piano', file: 'grandmasters-concerto.mp3' },
];
for (const song of chessSongs) {
  const item = MUSIC_ITEMS.find((entry) => entry.id === song.id);
  assert.ok(item, song.id);
  assert.equal(item.name, song.name);
  assert.equal(item.genre, song.genre);
  assert.equal(item.price, 1500);
  assert.equal(hasTrack(song.id), true);
  assert.equal(trackFile(song.id), song.file);
  const bytes = statSync(join(root, 'assets', 'audio', song.file)).size;
  assert.ok(bytes >= 600 * 1024 && bytes <= Math.round(1.2 * 1024 * 1024), `${song.file} ${bytes}`);
  const buyer = createWallet();
  assert.equal(buyer.buy('music', song.id, 1500).reason, 'points');
  buyer.award('q');
  buyer.award('r');
  assert.equal(buyer.points(), 1500);
  assert.equal(buyer.buy('music', song.id, MUSIC_PRICE).ok, true);
  assert.equal(buyer.points(), 0);
  assert.equal(buyer.snapshot().equippedMusic, song.id);
  assert.deepEqual(buyer.snapshot().ownedMusic, [song.id]);
  assert.equal(musicIsLocked(buyer.snapshot()), false);
  assert.deepEqual(resolveMusic(buyer.snapshot()), { source: 'track', track: song.id });
  assert.equal(buyer.equip('music', song.id), true);
  assert.equal(buyer.snapshot().equippedMusic, song.id);
  buyer.reset();
  assert.equal(buyer.points(), 0);
  assert.deepEqual(buyer.snapshot().ownedMusic, []);
  assert.deepEqual(buyer.snapshot().ownedEffects, []);
  assert.deepEqual(buyer.snapshot().ownedSettings, []);
  assert.equal(buyer.snapshot().equippedMusic, null);
  assert.equal(musicIsLocked(buyer.snapshot()), true);
  assert.deepEqual(resolveMusic(buyer.snapshot()), { source: 'playlist', track: null });
  assert.equal(buyer.buy('music', song.id, 1500).ok, false);
}
const songPlayer = createMusic();
songPlayer.setTrack('checkmate-flow');
assert.equal(songPlayer.debug().track, 'checkmate-flow');
assert.equal(songPlayer.debug().source, 'track');
songPlayer.setTrack('ballad-of-the-pawn');
assert.equal(songPlayer.debug().track, 'ballad-of-the-pawn');
songPlayer.playDefault({ restart: true });
assert.equal(songPlayer.debug().source, 'playlist');
assert.equal(songPlayer.debug().playlistLength, DEFAULT_PLAYLIST.length);
assert.ok(songPlayer.debug().playlistIndex >= 0 && songPlayer.debug().playlistIndex < DEFAULT_PLAYLIST.length);
songPlayer.silence();

assert.match(PLAYLIST_LOCK_NOTE, /free playlist/i);
assert.match(PLAYLIST_LOCK_NOTE, /1500/);
assert.ok(DEFAULT_PLAYLIST.length >= 1);
const seenFiles = new Set();
for (const item of DEFAULT_PLAYLIST) {
  assert.match(item.file, /^\d{2}\.mp3$/);
  assert.equal(seenFiles.has(item.file), false, item.file);
  seenFiles.add(item.file);
  const full = join(root, 'assets', 'audio', 'default_playlist', item.file);
  assert.equal(existsSync(full), true, item.file);
  assert.ok(statSync(full).size > 8000, item.file);
}
const manifest = JSON.parse(readFileSync(join(root, 'assets', 'audio', 'default_playlist', 'manifest.json'), 'utf8'));
assert.deepEqual(manifest.tracks.map((item) => item.file), DEFAULT_PLAYLIST.map((item) => item.file));
assert.deepEqual(manifest.tracks.map((item) => item.title), DEFAULT_PLAYLIST.map((item) => item.title));
assert.equal(nextPlaylistIndex(0, DEFAULT_PLAYLIST.length), 1 % DEFAULT_PLAYLIST.length);
assert.equal(nextPlaylistIndex(DEFAULT_PLAYLIST.length - 1, DEFAULT_PLAYLIST.length), 0);
assert.equal(nextPlaylistIndex(0, 1), 0);

const fresh = createWallet();
assert.equal(musicIsLocked(fresh.snapshot()), true);
assert.deepEqual(resolveMusic(fresh.snapshot()), { source: 'playlist', track: null });
assert.equal(fresh.useDefaultPlaylist(), false);
fresh.award('q');
fresh.award('r');
assert.equal(musicIsLocked(fresh.snapshot()), true);
assert.equal(fresh.buy('music', 'unicorn-revel', 1500).ok, true);
assert.equal(musicIsLocked(fresh.snapshot()), false);
assert.deepEqual(resolveMusic(fresh.snapshot()), { source: 'track', track: 'unicorn-revel' });
assert.equal(fresh.useDefaultPlaylist(), true);
assert.equal(fresh.snapshot().equippedMusic, null);
assert.deepEqual(fresh.snapshot().ownedMusic, ['unicorn-revel']);
assert.equal(musicIsLocked(fresh.snapshot()), false);
assert.deepEqual(resolveMusic(fresh.snapshot()), { source: 'playlist', track: null });
assert.equal(fresh.equip('music', 'unicorn-revel'), true);
assert.deepEqual(resolveMusic(fresh.snapshot()), { source: 'track', track: 'unicorn-revel' });
assert.equal(fresh.equip('music', 'harp'), false);
fresh.reset();
assert.equal(fresh.points(), 0);
assert.deepEqual(fresh.snapshot().ownedMusic, []);
assert.deepEqual(fresh.snapshot().ownedEffects, []);
assert.deepEqual(fresh.snapshot().ownedSettings, []);
assert.equal(fresh.snapshot().equippedMusic, null);
assert.equal(fresh.snapshot().equippedSetting, null);
assert.equal(musicIsLocked(fresh.snapshot()), true);
assert.deepEqual(resolveMusic(fresh.snapshot()), { source: 'playlist', track: null });

assert.equal(MUSIC_REPLAY_PRICE, 600);
{
  const player = createWallet();
  player.award('q');
  player.award('r');
  assert.equal(player.points(), 1500);
  assert.equal(player.buy('music', 'tropical', MUSIC_PRICE).ok, true);
  assert.equal(player.points(), 0);
  assert.equal(player.snapshot().equippedMusic, 'tropical');
  assert.deepEqual(player.snapshot().ownedMusic, ['tropical']);
  assert.equal(player.useDefaultPlaylist(), true);
  assert.equal(player.snapshot().equippedMusic, null);
  const tooPoor = player.replayMusic('tropical');
  assert.equal(tooPoor.ok, false);
  assert.equal(tooPoor.reason, 'points');
  assert.equal(tooPoor.cost, 600);
  assert.equal(player.points(), 0);
  assert.equal(player.snapshot().equippedMusic, null);
  player.award('r');
  player.award('p');
  assert.equal(player.points(), 600);
  const once = player.replayMusic('tropical');
  assert.equal(once.ok, true);
  assert.equal(player.points(), 0);
  assert.equal(player.snapshot().equippedMusic, 'tropical');
  assert.deepEqual(player.snapshot().ownedMusic, ['tropical']);
  assert.equal(player.useDefaultPlaylist(), true);
  player.award('r');
  player.award('p');
  assert.equal(player.points(), 600);
  const twice = player.replayMusic('tropical');
  assert.equal(twice.ok, true);
  assert.equal(player.points(), 0);
  assert.equal(player.snapshot().equippedMusic, 'tropical');
  assert.deepEqual(player.snapshot().ownedMusic, ['tropical']);
  player.reset();
  assert.equal(player.points(), 0);
  assert.deepEqual(player.snapshot().ownedMusic, []);
  assert.equal(player.snapshot().equippedMusic, null);
  assert.equal(player.replayMusic('tropical').ok, false);
  assert.equal(player.replayMusic('tropical').reason, 'item');
}

{
  const refundReplay = createWallet();
  refundReplay.award('q');
  refundReplay.award('r');
  assert.equal(refundReplay.buy('music', 'tropical', 1500).ok, true);
  refundReplay.useDefaultPlaylist();
  refundReplay.award('r');
  refundReplay.award('p');
  assert.equal(refundReplay.replayMusic('tropical').ok, true);
  assert.equal(refundReplay.points(), 0);
  assert.equal(refundReplay.refund(600), 0);
  assert.deepEqual(refundReplay.snapshot().ownedMusic, ['tropical']);
}

const music = createMusic();
const before = music.debug();
assert.equal(before.source, 'playlist');
assert.equal(before.track, null);
assert.equal(before.wanted, false);
assert.equal(before.playing, false);
assert.equal(before.playlistLength, DEFAULT_PLAYLIST.length);
music.play('on');
const started = music.debug();
assert.equal(started.wanted, true);
assert.equal(started.source, 'playlist');
assert.equal(started.track, null);
assert.equal(started.playing, false);
music.setTrack('not-a-song');
assert.equal(music.debug().source, 'playlist');
assert.equal(music.debug().track, null);
music.setTrack('epic');
assert.equal(music.debug().source, 'playlist');
assert.equal(music.debug().track, null);
music.setTrack('lofi');
assert.equal(music.debug().source, 'playlist');
assert.equal(music.debug().track, null);
music.setTrack('tropical');
assert.equal(music.debug().source, 'track');
assert.equal(music.debug().track, 'tropical');
assert.equal(music.debug().playing, false);
music.playDefault({ restart: true });
assert.equal(music.debug().source, 'playlist');
assert.equal(music.debug().wanted, true);
assert.equal(music.debug().playlistCursor, 0);
assert.ok(music.debug().playlistIndex >= 0 && music.debug().playlistIndex < DEFAULT_PLAYLIST.length);
music.silence();
assert.equal(music.debug().wanted, false);
assert.equal(music.debug().source, 'playlist');
music.play('off');
assert.equal(music.debug().wanted, false);

const dir = mkdtempSync(join(tmpdir(), 'uvd-fx-'));
const outfile = join(dir, 'effect-check.mjs');
try {
  await esbuild.build({
    stdin: {
      contents: `
        import * as THREE from 'three';
        import { createEffects } from ${JSON.stringify(join(root, 'src', 'effects.js'))};
        const styles = ['plain', 'classic', 'rainbow', 'fire', 'stars', 'lightning'];
        const origin = () => new THREE.Vector3(1, 0.4, -1);
        function tally(scene) {
          let instances = 0;
          let rings = 0;
          let bolts = 0;
          let fire = false;
          for (const obj of scene.children) {
            if (obj.isInstancedMesh) instances += obj.count;
            if (obj.geometry && obj.geometry.type === 'RingGeometry' && obj.visible) rings += 1;
            if (obj.isLine && obj.visible && obj.material && obj.material.opacity > 0) bolts += 1;
            const radius = obj.geometry && obj.geometry.parameters && obj.geometry.parameters.radius;
            if (obj.isMesh && obj.visible && radius > 0.4 && obj.material && obj.material.opacity > 0.2) fire = true;
          }
          return { instances, rings, bolts, fire };
        }
        function boot(style) {
          const scene = new THREE.Scene();
          const fx = createEffects(scene);
          fx.setStyle(style);
          if (fx.style !== style) throw new Error('style not applied: ' + style + ' got ' + fx.style);
          return { scene, fx };
        }
        for (const style of styles) {
          const { scene, fx } = boot(style);
          if (!fx.play('glitter', origin(), null)) throw new Error(style + ' glitter did not play');
          fx.tick(1000);
          const glitter = tally(scene);
          if (glitter.instances < 1) throw new Error(style + ' glitter drew nothing');
          if (!fx.play('explosion', origin(), null)) throw new Error(style + ' explosion did not play');
          fx.tick(1016);
          const both = tally(scene);
          if (style === 'classic' && !both.fire) throw new Error('classic explosion has no fireball');
          if (style === 'fire' && !both.fire) throw new Error('fire effect has no fireball');
          if (style === 'rainbow' && glitter.rings < 1) throw new Error('rainbow has no ring');
          if (style === 'stars' && glitter.rings < 1) throw new Error('stars has no ring');
          if (style === 'lightning' && both.bolts < 1) throw new Error('lightning has no bolt');
          if ((style === 'plain' || style === 'classic') && glitter.rings !== 0) throw new Error(style + ' should not draw a ring on glitter');
          if (style === 'plain' && both.fire) throw new Error('plain should not draw the fireball');
        }
        for (const style of styles) {
          const { scene, fx } = boot(style);
          const mesh = new THREE.Object3D();
          mesh.position.set(0, 0.2, 0);
          fx.follow(mesh);
          fx.tick(2000);
          fx.tick(2100);
          const trailed = tally(scene).instances;
          const expectTrail = style === 'rainbow' || style === 'fire' || style === 'stars' || style === 'lightning';
          if (expectTrail && trailed < 1) throw new Error(style + ' move trail did not draw');
          if (!expectTrail && trailed !== 0) throw new Error(style + ' should not trail, drew ' + trailed);
          fx.unfollow();
        }
        const fallback = boot('plain');
        fallback.fx.setStyle('nope');
        if (fallback.fx.style !== 'plain') throw new Error('unknown style should fall back to plain');
        console.log('effects ok');
      `,
      resolveDir: root,
      sourcefile: 'effect-check.mjs',
      loader: 'js',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    logLevel: 'warning',
    plugins: [{
      name: 'three-vendor',
      setup(build) {
        build.onResolve({ filter: /^three$/ }, () => ({ path: join(root, 'vendor', 'three.module.js') }));
      },
    }],
  });
  await import(pathToFileURL(outfile).href);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const themeDir = mkdtempSync(join(tmpdir(), 'uvd-theme-'));
const themeOut = join(themeDir, 'theme-check.mjs');
try {
  await esbuild.build({
    stdin: {
      contents: `
        // headless canvas stub so procedural canvas-texture themes can build in Node
        if (typeof globalThis.document === 'undefined') {
          const ctxStub = () => new Proxy({}, {
            get(target, prop) {
              if (prop in target) return target[prop];
              if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createPattern') return () => ({ addColorStop() {} });
              if (prop === 'getImageData' || prop === 'createImageData') return (w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(4, (w | 0) * (h | 0) * 4)), width: w, height: h });
              if (prop === 'measureText') return () => ({ width: 0 });
              return () => {};
            },
            set(target, prop, value) { target[prop] = value; return true; },
          });
          globalThis.document = { createElement: () => ({ width: 300, height: 150, style: {}, getContext: ctxStub }) };
        }
        import * as THREE from 'three';
        import { SETTING_THEME_IDS } from ${JSON.stringify(join(root, 'src', 'chess-points.js'))};
        import { createEnvironments, SETTING_IDS } from ${JSON.stringify(join(root, 'src', 'environments.js'))};
        const SLAB = 4.15;
        function harness() {
          const scene = new THREE.Scene();
          scene.background = new THREE.Color(0x110c16);
          scene.fog = new THREE.Fog(0x110c16, 13, 30);
          scene.environmentIntensity = 0.42;
          const hemi = new THREE.HemisphereLight(0xc9c2e4, 0x3a2618, 0.55);
          hemi.name = 'light-hemi';
          const key = new THREE.DirectionalLight(0xffd2a8, 2.45);
          key.name = 'light-key';
          scene.add(hemi, key);
          const hall = new THREE.Group();
          hall.name = 'hall';
          scene.add(hall);
          const board = new THREE.Group();
          board.name = 'board';
          const light = new THREE.MeshStandardMaterial({ color: 0xfff8f1, roughness: 0.22, metalness: 0.04 });
          const dark = new THREE.MeshStandardMaterial({ color: 0xb9c0cc, roughness: 0.16, metalness: 0.42 });
          const gold = new THREE.MeshStandardMaterial({ color: 0xd4b483, roughness: 0.28, metalness: 0.86 });
          const stone = new THREE.MeshStandardMaterial({ color: 0x4a453f });
          const stoneDark = new THREE.MeshStandardMaterial({ color: 0x2a2624 });
          const wood = new THREE.MeshStandardMaterial({ color: 0xffffff });
          const under = new THREE.MeshStandardMaterial({ color: 0x14110f });
          board.userData.materials = { light, dark, gold, stone, stoneDark, wood, under };
          const square = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.92), light);
          square.position.set(0, 0.12, 0);
          square.name = 'square';
          board.add(square);
          scene.add(board);
          return { scene, hall, light, dark, gold, key, square };
        }
        function sceneryInBoard(theme) {
          const hits = [];
          theme.updateWorldMatrix(true, true);
          theme.traverse((obj) => {
            if (!obj.isMesh || obj.userData.role !== 'scenery') return;
            obj.geometry.computeBoundingBox();
            const box = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
            const overlap = box.max.x > -SLAB && box.min.x < SLAB && box.max.z > -SLAB && box.min.z < SLAB && box.max.y > 0.02 && box.min.y < 2.6;
            if (overlap) hits.push(box.min.x.toFixed(2) + ',' + box.min.z.toFixed(2));
          });
          return hits;
        }
        function blocksSight(theme, from, to) {
          const dir = to.clone().sub(from);
          const dist = dir.length();
          dir.normalize();
          const ray = new THREE.Raycaster(from, dir);
          ray.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80);
          theme.traverse((obj) => { if (obj.raycast) delete obj.raycast; });
          const hits = ray.intersectObjects(theme.children, true);
          return hits.find((hit) => hit.distance < dist - 0.2 && hit.object.userData.role === 'scenery') || null;
        }
        function particleSample(theme) {
          const samples = [];
          theme.traverse((obj) => {
            if (!obj.isPoints) return;
            samples.push(Array.from(obj.geometry.attributes.position.array.slice(0, 12)));
          });
          return samples;
        }
        function particlesMoved(before, theme) {
          let index = 0;
          let changed = false;
          theme.traverse((obj) => {
            if (!obj.isPoints) return;
            const prev = before[index++];
            const now = obj.geometry.attributes.position.array;
            if (!prev) return;
            for (let i = 0; i < prev.length; i += 1) {
              if (Math.abs(now[i] - prev[i]) > 0.0001) changed = true;
            }
          });
          return changed;
        }
        const { scene, hall, light, dark, gold, key, square } = harness();
        const env = createEnvironments(scene);
        if (env.id !== 'default') throw new Error('expected default');
        if (env.apply('nope') !== 'default') throw new Error('unknown theme should stay default');
        const dark0 = dark.color.getHex();
        const fog0 = scene.fog.color.getHex();
        const seen = new Set();
        if (SETTING_IDS.length !== 18) throw new Error('expected 18 themes, got ' + SETTING_IDS.length);
        if (SETTING_IDS.join(',') !== SETTING_THEME_IDS.join(',')) throw new Error('theme ids drifted from chess-points');
        for (const id of SETTING_IDS) {
          env.apply(id);
          if (env.id !== id) throw new Error('apply failed ' + id);
          if (!scene.getObjectByName('theme')) throw new Error(id + ' added no theme');
          if (hall.visible) throw new Error(id + ' left the hall visible');
          const info = env.debug();
          if (info.liveGeometries < 4) throw new Error(id + ' built too little geometry');
          if (info.particles < 1) throw new Error(id + ' has no particles');
          let skies = 0;
          let hardParticles = false;
          scene.getObjectByName('theme').traverse((obj) => {
            if (obj.userData.role === 'sky') skies += 1;
            if (obj.isPoints && !obj.material.map) hardParticles = true;
          });
          if (!skies) throw new Error(id + ' has no sky dome');
          if (hardParticles) throw new Error(id + ' particles are hard squares');
          const before = particleSample(scene.getObjectByName('theme'));
          env.tick(0);
          env.tick(1600);
          if (!particlesMoved(before, scene.getObjectByName('theme'))) throw new Error(id + ' particles did not move');
          const inside = sceneryInBoard(scene.getObjectByName('theme'));
          if (inside.length) throw new Error(id + ' scenery enters the board: ' + inside.slice(0, 4).join(' | '));
          const theme = scene.getObjectByName('theme');
          const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
          ray.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80);
          const muted = ray.intersectObjects(scene.children, true);
          if (!muted.length || muted[0].object !== square) throw new Error(id + ' raycast did not reach the square');
          if (muted.some((hit) => hit.object.parent && hit.object.parent.name === 'theme')) throw new Error(id + ' theme mesh stole the ray');
          for (const eye of [new THREE.Vector3(0, 7.6, 9.6), new THREE.Vector3(0, 7.6, -9.6)]) {
            for (let file = 0; file < 8; file += 1) {
              for (let rank = 0; rank < 8; rank += 1) {
                const target = new THREE.Vector3(file - 3.5, 0.16, 3.5 - rank);
                const block = blocksSight(theme, eye, target);
                if (block) throw new Error(id + ' blocks ' + file + ',' + rank + ' from ' + eye.z);
              }
            }
          }
          seen.add(dark.color.getHex());
          if (dark.color.getHex() === dark0) throw new Error(id + ' did not recolor the board');
          if (scene.fog.color.getHex() === fog0) throw new Error(id + ' did not recolor the fog');
        }
        if (seen.size !== SETTING_IDS.length) throw new Error('themes share one board color: ' + seen.size);
        const live = env.debug().liveGeometries;
        const disposed = env.debug().disposedGeometries;
        env.apply('christmas');
        if (env.debug().disposedGeometries <= disposed) throw new Error('switching did not dispose');
        env.apply('christmas');
        const held = env.debug().disposedGeometries;
        env.apply('christmas');
        if (env.debug().disposedGeometries !== held) throw new Error('reapplying the same theme rebuilt it');
        if (env.debug().liveGeometries < 1) throw new Error('theme lost its geometry');
        env.apply('default');
        if (env.id !== 'default') throw new Error('default apply failed');
        if (scene.getObjectByName('theme')) throw new Error('default left a theme in the scene');
        if (!hall.visible) throw new Error('default hid the hall');
        if (env.debug().liveGeometries !== 0) throw new Error('default still holds geometries');
        if (dark.color.getHex() !== dark0) throw new Error('board color did not restore');
        if (light.color.getHex() !== 0xfff8f1) throw new Error('light squares did not restore');
        if (gold.color.getHex() !== 0xd4b483) throw new Error('trim did not restore');
        if (scene.fog.color.getHex() !== fog0) throw new Error('fog did not restore');
        if (scene.background.getHex() !== 0x110c16) throw new Error('sky did not restore');
        if (key.color.getHex() !== 0xffd2a8) throw new Error('key light did not restore');
        if (live < 1) throw new Error('expected a built theme before reset');
        env.apply('island');
        env.tick(2400);
        let waterHigh = -1;
        const theme = scene.getObjectByName('theme');
        theme.updateWorldMatrix(true, true);
        theme.traverse((obj) => {
          if (obj.userData.role !== 'water') return;
          obj.geometry.computeBoundingBox();
          const box = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
          waterHigh = Math.max(waterHigh, box.max.y);
        });
        if (!(waterHigh < -0.2)) throw new Error('water rises into the board: ' + waterHigh);
        env.apply('default');
        console.log('themes ok');
      `,
      resolveDir: root,
      sourcefile: 'theme-check.mjs',
      loader: 'js',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: themeOut,
    logLevel: 'warning',
    plugins: [{
      name: 'three-vendor',
      setup(build) {
        build.onResolve({ filter: /^three$/ }, () => ({ path: join(root, 'vendor', 'three.module.js') }));
        build.onResolve({ filter: /^three\/addons\// }, (args) => ({
          path: join(root, 'vendor', 'jsm', args.path.slice('three/addons/'.length)),
        }));
      },
    }],
  });
  await import(pathToFileURL(themeOut).href);
} finally {
  rmSync(themeDir, { recursive: true, force: true });
}

const LEVELS = ['very-easy', 'easy', 'medium', 'hard'];
for (const difficulty of LEVELS) {
  for (const wild of [false, true]) {
    const game = createState(START_FEN, wild);
    const started = performance.now();
    const move = chooseMove(toFen(game), game.keyLog, 400, undefined, difficulty, wild);
    const elapsed = performance.now() - started;
    assert.ok(move && move.from && move.to, `${difficulty} wild=${wild} produced a move`);
    const legal = legalAlgebraic(game).some((entry) => (
      entry.from === move.from && entry.to === move.to && (entry.promo || null) === (move.promo || null)
    ));
    assert.equal(legal, true, `${difficulty} wild=${wild} illegal ${move.from}${move.to}`);
    assert.ok(elapsed < 2500, `${difficulty} wild=${wild} too slow ${Math.round(elapsed)}ms`);
    const played = applyAlg(game, move.from, move.to, move.promo);
    assert.ok(played && !played.needsPromo, `${difficulty} wild=${wild} apply failed`);
  }
}

const wildKing = createState('4k3/8/8/8/8/8/8/4K2r b - - 0 1', true);
for (const difficulty of LEVELS) {
  const grab = chooseMove(toFen(wildKing), wildKing.keyLog, 200, undefined, difficulty, true);
  assert.ok(grab, `${difficulty} missed a wild move`);
  assert.equal(grab.to, 'e1', `${difficulty} missed the hanging king`);
}

console.log('chess points ok');
