// Local profiles: name, avatar, colour, golden points, and volume.
// Chess Points and anything bought with them belong to the current game
// and are not stored here. A reload restores the last profile.

export const KEY = 'uvd-profiles';

export const AVATARS = [
  { id: 'unicorn', label: 'Unicorn', glyph: '🦄' },
  { id: 'dragon', label: 'Dragon', glyph: '🐉' },
  { id: 'crown', label: 'Crown', glyph: '👑' },
  { id: 'star', label: 'Star', glyph: '✦' },
];

export const COLORS = ['#e8cc94', '#ff8ec8', '#7ec8ff', '#a78bfa', '#34d399', '#fb7185'];

export function createProfiles() {
  const listeners = new Set();
  let data = load();

  const api = {
    list: () => data.profiles.map(copy),
    active: () => copy(current()),
    activeId: () => data.activeId,
    create,
    select,
    rename,
    remove,
    awardWin,
    patchActive,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return api;

  function current() {
    return data.profiles.find((p) => p.id === data.activeId) || data.profiles[0];
  }

  function emit() {
    save(data);
    for (const fn of listeners) {
      try { fn(copy(current())); } catch (error) { /* listener failed */ }
    }
  }

  function create(name, avatar, color) {
    const profile = makeProfile({
      name: cleanName(name) || uniqueName(data.profiles),
      avatar: validAvatar(avatar),
      color: validColor(color),
    });
    data.profiles.push(profile);
    data.activeId = profile.id;
    emit();
    return copy(profile);
  }

  function select(id) {
    const found = data.profiles.find((p) => p.id === id);
    if (!found) return false;
    data.activeId = found.id;
    emit();
    return true;
  }

  function rename(id, name) {
    const found = data.profiles.find((p) => p.id === id);
    const next = cleanName(name);
    if (!found || !next) return false;
    found.name = next;
    emit();
    return true;
  }

  function remove(id) {
    if (data.profiles.length <= 1) return false;
    const index = data.profiles.findIndex((p) => p.id === id);
    if (index < 0) return false;
    data.profiles.splice(index, 1);
    if (data.activeId === id) data.activeId = data.profiles[0].id;
    emit();
    return true;
  }

  function awardWin() {
    const profile = current();
    profile.goldenPoints += 1;
    emit();
    return 1;
  }

  function patchActive(patch) {
    const profile = current();
    if (patch.name != null) {
      const next = cleanName(patch.name);
      if (next) profile.name = next;
    }
    if (patch.avatar != null) profile.avatar = validAvatar(patch.avatar);
    if (patch.color != null) profile.color = validColor(patch.color);
    if (patch.volume != null) profile.volume = clamp(patch.volume, 0, 100);
    if (patch.musicVolume != null) profile.musicVolume = clamp(patch.musicVolume, 0, 100);
    if (patch.effectsVolume != null) profile.effectsVolume = clamp(patch.effectsVolume, 0, 100);
    emit();
  }
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = normalize(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch (error) {
    // Start a fresh store.
  }
  const first = makeProfile({ name: 'Player' });
  try {
    const raw = localStorage.getItem('uvd-volume');
    const value = Number(raw);
    if (Number.isFinite(value)) first.volume = clamp(value, 0, 100);
  } catch (error) {
    // Keep the default volume.
  }
  return { version: 1, activeId: first.id, profiles: [first] };
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    localStorage.setItem('uvd-volume', String(currentVolume(data)));
  } catch (error) {
    // Private mode still keeps the in-memory profile for this visit.
  }
}

function currentVolume(data) {
  const profile = data.profiles.find((p) => p.id === data.activeId) || data.profiles[0];
  return profile ? profile.volume : 85;
}

function normalize(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.profiles) || !raw.profiles.length) return null;
  const profiles = raw.profiles.map((item) => makeProfile(item)).filter(Boolean);
  if (!profiles.length) return null;
  const activeId = profiles.some((p) => p.id === raw.activeId) ? raw.activeId : profiles[0].id;
  return { version: 1, activeId, profiles };
}

function makeProfile(raw = {}) {
  const id = typeof raw.id === 'string' && raw.id ? raw.id : uid();
  return {
    id,
    name: cleanName(raw.name) || 'Player',
    avatar: validAvatar(raw.avatar),
    color: validColor(raw.color),
    goldenPoints: Math.max(0, Math.round(Number(raw.goldenPoints) || 0)),
    volume: clamp(raw.volume == null ? 85 : raw.volume, 0, 100),
    musicVolume: clamp(raw.musicVolume == null ? 100 : raw.musicVolume, 0, 100),
    effectsVolume: clamp(raw.effectsVolume == null ? 100 : raw.effectsVolume, 0, 100),
  };
}

function cleanName(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 20);
}

function uniqueName(profiles) {
  const used = new Set(profiles.map((p) => p.name));
  let n = profiles.length + 1;
  let name = `Player ${n}`;
  while (used.has(name)) {
    n += 1;
    name = `Player ${n}`;
  }
  return name;
}

function validAvatar(id) {
  return AVATARS.some((item) => item.id === id) ? id : 'unicorn';
}

function validColor(value) {
  const hex = String(value || '').toLowerCase();
  return COLORS.includes(hex) ? hex : COLORS[0];
}

function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.round(Math.min(max, Math.max(min, n)));
}

function uid() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function copy(profile) {
  return { ...profile };
}

export function avatarGlyph(id) {
  const found = AVATARS.find((item) => item.id === id);
  return found ? found.glyph : '🦄';
}
