// Chess Points are earned by captures and spent in the shop.
// They live only for the current game. Golden points stay on the profile.

export const CAPTURE_POINTS = {
  p: 100,
  n: 300,
  b: 300,
  r: 500,
  q: 1000,
};

export const MUSIC_PRICE = 1500;
export const MUSIC_REPLAY_PRICE = 600;
export const SETTING_PRICE = 600;

// Purchasable board themes. Castle Hall is free and is not in this list.
export const SETTING_THEME_IDS = [
  'christmas',
  'forest',
  'island',
  'volcano',
  'neon',
  'oasis',
  'cosmic',
  'sakura',
  'atlantis',
  'gothic',
  'candy',
  'steampunk',
  'egypt',
  'arctic',
  'cloud',
  'halloween_pumpkin_patch',
  'easter_spring_garden',
  'autumn_golden_forest',
];

export function captureValue(piece) {
  const key = String(piece || '').toLowerCase();
  return CAPTURE_POINTS[key] || 0;
}

// Online, only the side this browser is playing earns a capture.
// A local 2-player game shares one shop, so both sides earn.
// Against the computer, only the human side earns.
export function earnsCapture({ mode, onlineSide, moved }) {
  if (!moved || typeof moved !== 'string') return false;
  const side = moved === moved.toUpperCase() ? 'w' : 'b';
  if (mode === 'online') return Boolean(onlineSide) && side === onlineSide;
  if (mode === 'two') return true;
  if (mode === 'dragons') return side === 'b';
  return side === 'w';
}

// Free shop lasts only for this game, in memory. An older build stored the
// unlock forever under uvd-free-shop. Drop that key at startup and never
// read it, or write localStorage or sessionStorage for this flag again.
const LEGACY_FREE_SHOP_KEY = 'uvd-free-shop';
let freeShopMemory = false;

export function clearLegacyFreeShop() {
  try {
    globalThis.localStorage?.removeItem(LEGACY_FREE_SHOP_KEY);
  } catch {
    /* storage unavailable */
  }
}

clearLegacyFreeShop();

export function freeShopUnlocked() {
  return freeShopMemory;
}

export function unlockFreeShop() {
  freeShopMemory = true;
}

export function clearFreeShop() {
  freeShopMemory = false;
}

export function createWallet() {
  let points = 0;
  let ownedMusic = [];
  let ownedEffects = [];
  let ownedSettings = [];
  let equippedMusic = null;
  let equippedEffect = null;
  let equippedSetting = null;
  const purchases = [];
  const listeners = new Set();

  function snapshot() {
    return {
      points,
      ownedMusic: ownedMusic.slice(),
      ownedEffects: ownedEffects.slice(),
      ownedSettings: ownedSettings.slice(),
      equippedMusic,
      equippedEffect,
      equippedSetting,
    };
  }

  function emit(reason) {
    const snap = snapshot();
    for (const fn of listeners) {
      try { fn(snap, reason); } catch (error) { /* listener failed */ }
    }
  }

  function listFor(kind) {
    if (kind === 'music') return ownedMusic;
    if (kind === 'effect') return ownedEffects;
    if (kind === 'setting') return ownedSettings;
    return null;
  }

  function unown(entry) {
    // A replay only charged points. The earlier buy still owns the song.
    if (entry.kind === 'music-replay') return;
    const list = listFor(entry.kind);
    if (!list) return;
    const index = list.indexOf(entry.itemId);
    if (index >= 0) list.splice(index, 1);
    if (entry.kind === 'music' && equippedMusic === entry.itemId) {
      equippedMusic = ownedMusic.length ? ownedMusic[ownedMusic.length - 1] : null;
    }
    if (entry.kind === 'effect' && equippedEffect === entry.itemId) {
      equippedEffect = ownedEffects.length ? ownedEffects[ownedEffects.length - 1] : null;
    }
    if (entry.kind === 'setting' && equippedSetting === entry.itemId) {
      equippedSetting = ownedSettings.length ? ownedSettings[ownedSettings.length - 1] : null;
    }
  }

  return {
    snapshot,
    points: () => points,
    subscribe(fn) {
      listeners.add(fn);
      try { fn(snapshot()); } catch (error) { /* listener failed */ }
      return () => listeners.delete(fn);
    },
    reset() {
      points = 0;
      ownedMusic = [];
      ownedEffects = [];
      ownedSettings = [];
      equippedMusic = null;
      equippedEffect = null;
      equippedSetting = null;
      purchases.length = 0;
      clearFreeShop();
      emit('reset');
    },
    award(piece) {
      const gained = captureValue(piece);
      if (gained <= 0) return 0;
      points += gained;
      emit();
      return gained;
    },
    // Undo of a capture. If those points were already spent, the newest
    // purchase is returned until the debt fits, then the points come off.
    refund(amount) {
      let debt = Math.max(0, Math.round(Number(amount) || 0));
      if (!debt) return points;
      while (debt > points && purchases.length) {
        const last = purchases.pop();
        unown(last);
        points += last.price;
      }
      points = Math.max(0, points - debt);
      emit();
      return points;
    },
    buy(kind, itemId, price) {
      const list = listFor(kind);
      if (!list || typeof itemId !== 'string' || !itemId) return { ok: false, reason: 'item' };
      if (list.includes(itemId)) return { ok: false, reason: 'owned' };
      const cost = Math.max(0, Math.round(Number(price) || 0));
      if (cost <= 0 && !freeShopUnlocked()) return { ok: false, reason: 'price' };
      if (points < cost) return { ok: false, reason: 'points', need: cost - points, have: points, cost };
      points -= cost;
      list.push(itemId);
      purchases.push({ kind, itemId, price: cost });
      if (kind === 'music') equippedMusic = itemId;
      else if (kind === 'effect') equippedEffect = itemId;
      else equippedSetting = itemId;
      emit();
      return { ok: true, equipped: itemId };
    },
    replayMusic(itemId, price) {
      if (typeof itemId !== 'string' || !itemId || !ownedMusic.includes(itemId)) {
        return { ok: false, reason: 'item' };
      }
      if (equippedMusic === itemId) return { ok: false, reason: 'playing' };
      const listed = price == null ? MUSIC_REPLAY_PRICE : price;
      const cost = freeShopUnlocked() ? 0 : Math.max(0, Math.round(Number(listed) || 0));
      if (points < cost) return { ok: false, reason: 'points', need: cost - points, have: points, cost };
      points -= cost;
      purchases.push({ kind: 'music-replay', itemId, price: cost });
      equippedMusic = itemId;
      emit();
      return { ok: true, equipped: itemId };
    },
    equip(kind, itemId) {
      if (kind === 'music') {
        if (!ownedMusic.includes(itemId)) return false;
        equippedMusic = itemId;
      } else if (kind === 'effect') {
        if (!ownedEffects.includes(itemId)) return false;
        equippedEffect = itemId;
      } else if (kind === 'setting') {
        if (!ownedSettings.includes(itemId)) return false;
        equippedSetting = itemId;
      } else return false;
      emit();
      return true;
    },
    // The castle hall is always free, including before any theme is bought.
    useDefaultSetting() {
      if (equippedSetting !== null) {
        equippedSetting = null;
        emit();
      }
      return true;
    },
    // Back to the free playlist. Only after a song has been bought this game,
    // so a locked player cannot treat this as a music change.
    useDefaultPlaylist() {
      if (!ownedMusic.length) return false;
      if (equippedMusic !== null) {
        equippedMusic = null;
        emit();
      }
      return true;
    },
  };
}
