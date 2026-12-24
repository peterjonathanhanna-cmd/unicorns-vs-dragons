// Music: a free hall playlist, plus shop tracks bought for this game.
// The hall playlist shuffles every track, plays each once, then shuffles
// again, and keeps that place across games. A bought song plays through
// once, then the hall playlist continues. Playing that song again costs
// Chess Points. A shop Preview is free and does not restart that play.
// A new game clears the purchase.
// The tropical theme is one buffer. A second copy must not start while the
// first is still going, or the ending plays over the start.
// Procedural tracks are generated in the Web Audio API as one buffer.

import { DEFAULT_PLAYLIST, createPlaylistQueue } from './default-playlist.js';

export { DEFAULT_PLAYLIST } from './default-playlist.js';

export const PLAYLIST_LOCK_NOTE = 'The free playlist plays for this game. Buy any song for 1500 Chess Points to change the music.';

export function nextPlaylistIndex(index, count) {
  const total = Number(count) || 0;
  if (total < 1) return 0;
  const current = Math.floor(Number(index) || 0);
  return (current + 1) % total;
}

// The page keeps the hall playlist queue. Node tests and a blocked storage API do not.
function playlistStorage() {
  if (typeof window === 'undefined') return null;
  try {
    if (!window.localStorage) return null;
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

// No paid song yet: the hall playlist is the only music, and switching stays shut.
export function musicIsLocked(snap) {
  const owned = snap && snap.ownedMusic;
  return !owned || owned.length === 0;
}

// Locked, or nothing equipped: the free playlist. Otherwise the equipped song.
export function resolveMusic(snap) {
  if (!snap || musicIsLocked(snap) || !snap.equippedMusic) return { source: 'playlist', track: null };
  return { source: 'track', track: snap.equippedMusic };
}

function assetUrl(file) {
  try {
    const url = new URL(`../assets/audio/${file}`, import.meta.url);
    if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'file:') return url.href;
  } catch (error) {
    // Fall back to the site root below.
  }
  return `/assets/audio/${file}`;
}

const BPM = 103;
const BAR = (60 / BPM) * 4;
const LOOP_START = 0.16;
const LOOP_LENGTH = 32 * BAR;
const LEVEL = 0.8;

const FILE_TRACKS = {
  tropical: {
    file: 'tropical_house_festival_theme.mp3',
    url: assetUrl('tropical_house_festival_theme.mp3'),
    loopStart: LOOP_START,
    loopLength: LOOP_LENGTH,
  },
  'unicorn-revel': { file: 'unicorn-revel.mp3', url: assetUrl('unicorn-revel.mp3') },
  'wyrms-lullaby': { file: 'wyrms-lullaby.mp3', url: assetUrl('wyrms-lullaby.mp3') },
  'castle-lanterns': { file: 'castle-lanterns.mp3', url: assetUrl('castle-lanterns.mp3') },
  'last-light-march': { file: 'last-light-march.mp3', url: assetUrl('last-light-march.mp3') },
  'who-are-you-when-the-board-goes-bare': { file: 'who-are-you-when-the-board-goes-bare.mp3', url: assetUrl('who-are-you-when-the-board-goes-bare.mp3') },
  'crown-the-pawn': { file: 'crown-the-pawn.mp3', url: assetUrl('crown-the-pawn.mp3') },
  'midnight-checkmate': { file: 'midnight-checkmate.mp3', url: assetUrl('midnight-checkmate.mp3') },
  'checkmate-flow': { file: 'checkmate-flow.mp3', url: assetUrl('checkmate-flow.mp3') },
  'midnight-gambit': { file: 'midnight-gambit.mp3', url: assetUrl('midnight-gambit.mp3') },
  'neon-endgame': { file: 'neon-endgame.mp3', url: assetUrl('neon-endgame.mp3') },
  'ballad-of-the-pawn': { file: 'ballad-of-the-pawn.mp3', url: assetUrl('ballad-of-the-pawn.mp3') },
  'velvet-endgame': { file: 'velvet-endgame.mp3', url: assetUrl('velvet-endgame.mp3') },
  'bishop-in-the-rain': { file: 'bishop-in-the-rain.mp3', url: assetUrl('bishop-in-the-rain.mp3') },
  'sonata-of-the-fallen-king': { file: 'sonata-of-the-fallen-king.mp3', url: assetUrl('sonata-of-the-fallen-king.mp3') },
  'grandmasters-concerto': { file: 'grandmasters-concerto.mp3', url: assetUrl('grandmasters-concerto.mp3') },
};

export function createMusic() {
  let audio = null;
  let master = null;
  let buffers = new Map();
  let loading = new Map();
  let wanted = false;
  let volume = 0.85;
  let voices = [];
  let current = null;
  let loops = 0;
  let decoderDelay = 0;
  let lastError = null;
  let trackId = null;
  let source = 'playlist';
  const playlistQueue = createPlaylistQueue({
    length: DEFAULT_PLAYLIST.length,
    storage: playlistStorage(),
  });
  let playlistIndex = 0;
  let playlistEl = null;
  let playlistNode = null;
  let playlistErrors = 0;
  let playToken = 0;
  let gestureArmed = false;
  let previewVoice = null;
  let previewTimer = 0;
  let previewToken = 0;
  let playGen = 0;
  let endedHandler = null;

  armUnlock();

  function context() {
    if (typeof window === 'undefined') return null;
    if (!audio) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      audio = new Context();
      master = audio.createGain();
      master.gain.value = targetGain();
      master.connect(audio.destination);
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
  }

  function ensureGain() {
    if (!master || !audio) return;
    const t = audio.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(targetGain(), t);
  }

  // Browsers block unmuted autoplay until a gesture. One listener covers
  // pointer and key, then removes itself so later clicks do not restart a track.
  function armUnlock() {
    if (gestureArmed || typeof window === 'undefined') return;
    gestureArmed = true;
    const once = () => {
      window.removeEventListener('pointerdown', once, true);
      window.removeEventListener('keydown', once, true);
      const ctx = context();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!wanted) return;
      if (source === 'track' && trackId) {
        if (!current) load(trackId).then(() => begin());
        return;
      }
      if (!isPlaylistPlaying()) startPlaylistAudio(false);
    };
    window.addEventListener('pointerdown', once, true);
    window.addEventListener('keydown', once, true);
  }

  function syncPlaylistIndex() {
    const next = playlistQueue.current();
    playlistIndex = next >= 0 && next < DEFAULT_PLAYLIST.length ? next : 0;
    return playlistIndex;
  }

  syncPlaylistIndex();

  function playlistUrl(index) {
    const item = DEFAULT_PLAYLIST[index];
    if (!item) return '';
    return assetUrl('default_playlist/' + item.file);
  }

  function ensurePlaylist() {
    if (playlistEl) return playlistEl;
    if (typeof Audio === 'undefined') return null;
    playlistEl = new Audio();
    playlistEl.preload = 'auto';
    playlistEl.loop = false;
    playlistEl.addEventListener('ended', onPlaylistEnded);
    playlistEl.addEventListener('error', onPlaylistError);
    return playlistEl;
  }

  function connectPlaylist() {
    const el = ensurePlaylist();
    const ctx = context();
    if (!el || !ctx || playlistNode) return;
    playlistNode = ctx.createMediaElementSource(el);
    playlistNode.connect(master);
    el.volume = 1;
  }

  function isPlaylistPlaying() {
    return Boolean(playlistEl && !playlistEl.paused && !playlistEl.ended && playlistEl.currentTime >= 0 && playlistEl.getAttribute('data-track'));
  }

  function pausePlaylist() {
    if (!playlistEl) return;
    try { playlistEl.pause(); } catch (error) { /* already paused */ }
  }

  function startPlaylistAudio(restart) {
    source = 'playlist';
    trackId = null;
    if (!DEFAULT_PLAYLIST.length) return;
    // restart replays the current queue track from the top. It does not
    // reshuffle or skip ahead, so a new game keeps the saved cycle.
    syncPlaylistIndex();
    const el = ensurePlaylist();
    if (!el) return;
    connectPlaylist();
    ensureGain();
    const url = playlistUrl(playlistIndex);
    const changed = el.getAttribute('data-track') !== url;
    if (changed) {
      el.setAttribute('data-track', url);
      el.src = url;
    } else if (restart) {
      try { el.currentTime = 0; } catch (error) { /* not seekable yet */ }
    }
    el.loop = DEFAULT_PLAYLIST.length === 1;
    const ctx = context();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    const token = ++playToken;
    const pending = el.play();
    if (pending && typeof pending.then === 'function') {
      pending.then(() => {
        if (token === playToken) playlistErrors = 0;
      }).catch(() => {
        if (token !== playToken || !wanted || source !== 'playlist') return;
        armUnlock();
      });
    }
  }

  function onPlaylistEnded() {
    if (!wanted || source !== 'playlist' || DEFAULT_PLAYLIST.length <= 1) return;
    playlistErrors = 0;
    playlistQueue.advance();
    syncPlaylistIndex();
    startPlaylistAudio(false);
  }

  function onPlaylistError() {
    if (!wanted || source !== 'playlist' || !DEFAULT_PLAYLIST.length || !playlistEl) return;
    // Changing src aborts the previous fetch. That is not a broken file.
    if (playlistEl.error && playlistEl.error.code === 1) return;
    playlistErrors += 1;
    if (playlistErrors > DEFAULT_PLAYLIST.length) return;
    playlistQueue.advance();
    syncPlaylistIndex();
    startPlaylistAudio(false);
  }

  function targetGain() {
    return Math.max(0, LEVEL * volume);
  }

  function load(id = trackId) {
    if (buffers.has(id)) return Promise.resolve(buffers.get(id));
    if (loading.has(id)) return loading.get(id);
    const ctx = context();
    if (!ctx) return Promise.resolve(null);
    const job = (FILE_TRACKS[id]
      ? fetchFile(id, ctx)
      : Promise.resolve(makeProcedural(ctx, id))
    ).then((decoded) => {
      if (decoded) buffers.set(id, decoded);
      loading.delete(id);
      if (id === 'tropical' && decoded) decoderDelay = measureDelay(decoded);
      return decoded;
    }).catch((error) => {
      loading.delete(id);
      lastError = String(error && error.message || error);
      console.warn('Music could not load:', lastError);
      return null;
    });
    loading.set(id, job);
    return job;
  }

  function fetchFile(id, ctx) {
    const spec = FILE_TRACKS[id];
    return fetch(spec.url)
      .then((res) => {
        if (!res.ok) throw new Error('music file ' + res.status);
        return res.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data));
  }

  function measureDelay(decoded) {
    const data = decoded.getChannelData(0);
    const limit = Math.min(data.length, Math.floor(decoded.sampleRate * 0.5));
    for (let i = 0; i < limit; i += 1) {
      if (Math.abs(data[i]) > 0.003) {
        const onset = i / decoded.sampleRate;
        const delay = onset - 0.16;
        return Math.abs(delay) < 0.08 ? delay : 0;
      }
    }
    return 0;
  }

  function startOnceVoice(buffer, spec, when) {
    const ctx = audio;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    src.connect(gain);
    gain.connect(master);
    let offset = 0;
    if (spec && spec.loopLength) {
      offset = Math.min(
        Math.max(0, (spec.loopStart || 0) + decoderDelay),
        Math.max(0, buffer.duration - 0.05),
      );
    }
    src.loop = false;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + 0.08);
    const remaining = Math.max(0.05, buffer.duration - offset);
    src.start(when, offset);
    const gen = playGen;
    const voice = { src, gain, start: when, end: when + remaining, kind: spec ? 'file' : 'once' };
    voices.push(voice);
    src.onended = () => {
      voices = voices.filter((v) => v !== voice);
      try { src.disconnect(); gain.disconnect(); } catch (error) { /* already gone */ }
      if (gen !== playGen) return;
      if (current === voice) {
        current = null;
        finishShopTrack();
      }
    };
    return voice;
  }

  function finishShopTrack() {
    source = 'playlist';
    trackId = null;
    if (endedHandler) {
      try { endedHandler(); } catch (error) { /* keep the playlist */ }
      return;
    }
    if (wanted) startPlaylistAudio(false);
  }

  function begin() {
    if (!wanted || !audio || !trackId || source !== 'track') return;
    if (current) return;
    const buffer = buffers.get(trackId);
    if (!buffer) return;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    ensureGain();
    current = startOnceVoice(buffer, FILE_TRACKS[trackId] || null, audio.currentTime + 0.03);
  }

  function stopVoices() {
    playGen += 1;
    current = null;
    if (!audio) return;
    const t = audio.currentTime;
    const oldMaster = master;
    oldMaster.gain.cancelScheduledValues(t);
    oldMaster.gain.setValueAtTime(Math.max(oldMaster.gain.value, 0.0001), t);
    oldMaster.gain.linearRampToValueAtTime(0, t + 0.18);
    const old = voices;
    voices = [];
    setTimeout(() => {
      for (const v of old) {
        try { v.src.stop(); } catch (error) { /* already stopped */ }
      }
      if (master === oldMaster && !current) {
        oldMaster.gain.cancelScheduledValues(audio.currentTime);
        oldMaster.gain.setValueAtTime(targetGain(), audio.currentTime);
      }
    }, 240);
  }

  function play(mode) {
    const on = mode === 'on' || mode === 'fun' || mode === 'calm';
    if (!on) {
      silence();
      return;
    }
    wanted = true;
    if (source === 'track' && trackId) {
      if (current) {
        context();
        ensureGain();
        return;
      }
      const ctx = context();
      if (!ctx) return;
      const id = trackId;
      load(id).then(() => {
        if (wanted && source === 'track' && trackId === id) begin();
      });
      return;
    }
    if (isPlaylistPlaying()) {
      context();
      return;
    }
    startPlaylistAudio(false);
  }

  function playDefault(opts) {
    const restart = Boolean(opts && opts.restart);
    wanted = true;
    stopPreview({ resume: false });
    pausePlaylist();
    if (current || voices.length) stopVoices();
    startPlaylistAudio(restart);
  }

  function selectPlaylist() {
    source = 'playlist';
    trackId = null;
    // Callers pass { restart } when a new game leaves a bought song.
    // The saved queue stays put, so the shuffle cycle continues.
    syncPlaylistIndex();
    pausePlaylist();
  }

  function knownTrack(id) {
    return Boolean(id) && Boolean(FILE_TRACKS[id] || GENERATORS[id]);
  }

  function muteOutput() {
    if (!master || !audio) return;
    const t = audio.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
    master.gain.linearRampToValueAtTime(0, t + 0.08);
  }

  function silence() {
    wanted = false;
    stopPreview({ resume: false });
    pausePlaylist();
    if (source === 'track' && (current || voices.length)) {
      muteOutput();
      return;
    }
    if (current || voices.length) stopVoices();
  }

  function setTrack(id) {
    const next = knownTrack(id) ? id : null;
    if (!next) {
      selectPlaylist();
      if (wanted) startPlaylistAudio(false);
      return;
    }
    if (source === 'track' && next === trackId) {
      if (wanted && !current) play('on');
      return;
    }
    stopPreview({ resume: false });
    source = 'track';
    trackId = next;
    pausePlaylist();
    const resume = wanted;
    if (current || voices.length) stopVoices();
    wanted = resume;
    if (resume) {
      load(next).then(() => {
        if (wanted && source === 'track' && trackId === next) begin();
      });
    }
  }

  function preview(id) {
    const ctx = context();
    if (!ctx) return;
    stopPreview({ resume: false });
    const token = ++previewToken;
    // The hall playlist still pauses for a preview. A shop song that has
    // already started keeps running, including while the Music button has
    // muted it, so the preview cannot replay that song from the top.
    pausePlaylist();
    load(id).then((buffer) => {
      if (token !== previewToken || !buffer || !audio) return;
      const src = audio.createBufferSource();
      src.buffer = buffer;
      const gain = audio.createGain();
      src.connect(gain);
      // Music off leaves the shop voice on a silent master. Send this
      // preview around that mute so the voice can finish on its own clock.
      const apart = Boolean(current) && !wanted;
      let level = null;
      if (apart) {
        level = audio.createGain();
        level.gain.setValueAtTime(targetGain(), audio.currentTime);
        gain.connect(level);
        level.connect(audio.destination);
      } else {
        gain.connect(master);
      }
      const t = audio.currentTime;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(1, t + 0.05);
      gain.gain.setValueAtTime(1, t + 5.1);
      gain.gain.linearRampToValueAtTime(0, t + 5.5);
      const offset = id === 'tropical' ? LOOP_START + decoderDelay : 0;
      src.start(t, offset, 5.55);
      previewVoice = { src, gain, level };
      src.onended = () => {
        if (level) {
          try { level.disconnect(); } catch (error) { /* already gone */ }
        }
        if (previewVoice && previewVoice.src === src) previewVoice = null;
      };
      previewTimer = setTimeout(() => stopPreview(), 5600);
    });
  }

  function stopPreview(opts) {
    const resume = !opts || opts.resume !== false;
    previewToken += 1;
    clearTimeout(previewTimer);
    previewTimer = 0;
    const voice = previewVoice;
    previewVoice = null;
    if (voice) {
      try { voice.src.stop(); } catch (error) { /* already stopped */ }
      try {
        voice.src.disconnect();
        voice.gain.disconnect();
        if (voice.level) voice.level.disconnect();
      } catch (error) { /* already gone */ }
    }
    // begin() would start a shop track from the top. Only the hall
    // playlist resumes after a preview.
    if (resume && wanted && !current && source === 'playlist') {
      if (!isPlaylistPlaying()) startPlaylistAudio(false);
    }
  }

  function setVolume(next) {
    volume = Math.min(1, Math.max(0, next));
    if (playlistEl && !playlistNode) playlistEl.volume = Math.min(1, targetGain());
    if (!master || !audio) return;
    const t = audio.currentTime;
    if (previewVoice && previewVoice.level) {
      previewVoice.level.gain.cancelScheduledValues(t);
      previewVoice.level.gain.setValueAtTime(previewVoice.level.gain.value, t);
      previewVoice.level.gain.linearRampToValueAtTime(targetGain(), t + 0.06);
    }
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(targetGain(), t + 0.06);
  }

  function debug() {
    const now = audio ? audio.currentTime : 0;
    return {
      wanted,
      playing: Boolean(current),
      loaded: buffers.has(trackId),
      bufferDuration: buffers.has(trackId) ? buffers.get(trackId).duration : null,
      decoderDelay,
      contextState: audio ? audio.state : null,
      volume,
      masterGain: master ? master.gain.value : null,
      voices: voices.length,
      loops,
      position: current ? now - current.start : null,
      loopLength: LOOP_LENGTH,
      crossfade: 0,
      error: lastError,
      track: trackId,
      source,
      playlistIndex,
      playlistCursor: playlistQueue.debug().cursor,
      playlistLength: DEFAULT_PLAYLIST.length,
      playlistTitle: DEFAULT_PLAYLIST[playlistIndex] ? DEFAULT_PLAYLIST[playlistIndex].title : null,
      trackUrl: source === 'playlist'
        ? (playlistUrl(playlistIndex) || null)
        : (FILE_TRACKS[trackId] ? FILE_TRACKS[trackId].url : (trackId ? 'procedural:' + trackId : null)),
    };
  }

  return {
    play,
    playDefault,
    selectPlaylist,
    setVolume,
    setTrack,
    silence,
    preview,
    stopPreview,
    unlock: context,
    onEnded(fn) {
      endedHandler = typeof fn === 'function' ? fn : null;
    },
    debug,
  };
}

export function hasTrack(id) {
  return Boolean(FILE_TRACKS[id] || GENERATORS[id]);
}

export function trackFile(id) {
  const spec = FILE_TRACKS[id];
  return spec ? spec.file : null;
}

const GENERATORS = {
  harp: makeHarp,
};

function makeProcedural(ctx, id) {
  const make = GENERATORS[id];
  if (!make) return null;
  return make(ctx);
}

function makeBuffer(ctx, seconds) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  return {
    buffer,
    rate,
    length,
    left: buffer.getChannelData(0),
    right: buffer.getChannelData(1),
    seconds,
  };
}

function finish(left, right) {
  let peak = 1e-6;
  for (let i = 0; i < left.length; i += 1) {
    const a = Math.abs(left[i]);
    const b = Math.abs(right[i]);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  const g = 0.42 / peak;
  for (let i = 0; i < left.length; i += 1) {
    left[i] *= g;
    right[i] *= g;
  }
}

function osc(kind, phase) {
  const p = phase - Math.floor(phase);
  if (kind === 'sine') return Math.sin(p * Math.PI * 2);
  if (kind === 'tri') return 1 - 4 * Math.abs(p - 0.5);
  if (kind === 'sq') return p < 0.5 ? 1 : -1;
  return 2 * p - 1;
}

function addPluck(ch, rate, freq, start, dur, amp) {
  const n0 = Math.max(0, Math.floor(start * rate));
  const n1 = Math.min(ch.length, Math.floor((start + dur) * rate));
  for (let i = n0; i < n1; i += 1) {
    const t = (i - n0) / rate;
    const e = Math.exp(-t * 7.5);
    const s = Math.sin(Math.PI * 2 * freq * t) + 0.22 * Math.sin(Math.PI * 2 * freq * 2 * t);
    ch[i] += s * amp * e;
  }
}

function stereoWrite(left, right, i, sample, pan) {
  const l = (1 - Math.max(0, pan)) * 0.85 + 0.15;
  const r = (1 + Math.min(0, pan)) * -1;
  const rightGain = (1 + pan) * 0.5;
  const leftGain = (1 - pan) * 0.5;
  left[i] += sample * (0.55 + leftGain);
  right[i] += sample * (0.55 + rightGain);
}

function makeHarp(ctx) {
  const { left, right, rate, length, seconds, buffer } = makeBuffer(ctx, 8);
  const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
  const pattern = [0, 2, 4, 7, 4, 2, 3, 5, 7, 5, 4, 2, 0, 4, 7, 4];
  const step = 0.25;
  for (let i = 0; i < length; i += 1) {
    const t = i / rate;
    const pad = osc('sine', 130.81 * t) * 0.07 + osc('sine', 196 * t) * 0.05;
    stereoWrite(left, right, i, pad * (0.7 + 0.3 * Math.sin(t * 0.5)), 0);
  }
  for (let n = 0; n < seconds / step; n += 1) {
    const t = n * step;
    const freq = scale[pattern[n % pattern.length] % scale.length];
    const pan = (n % 4) < 2 ? -0.35 : 0.35;
    const ch = pan < 0 ? left : right;
    const other = pan < 0 ? right : left;
    addPluck(ch, rate, freq, t, 1.4, 0.38);
    addPluck(other, rate, freq, t + 0.03, 1.2, 0.16);
    if (n % 8 === 0) addPluck(left, rate, freq * 0.5, t, 1.8, 0.18);
  }
  finish(left, right);
  return buffer;
}
