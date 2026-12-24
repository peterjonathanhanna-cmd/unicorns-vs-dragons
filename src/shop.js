// Profile panel, shop (music / effects / settings), HUD chip, and win toast.
// The shop spends Chess Points for this game only. Golden points stay on the profile.

import { AVATARS, COLORS, avatarGlyph } from './profiles.js';
import { MUSIC_PRICE, MUSIC_REPLAY_PRICE, SETTING_PRICE, freeShopUnlocked, unlockFreeShop } from './chess-points.js';
import { PLAYLIST_LOCK_NOTE, musicIsLocked } from './music.js';

export { PLAYLIST_LOCK_NOTE };

export const MUSIC_ITEMS = [
  {
    id: 'tropical',
    name: 'Tropical House',
    price: MUSIC_PRICE,
    blurb: 'The festival theme. Bought for this game only.',
  },
  {
    id: 'unicorn-revel',
    name: 'Unicorn Revel',
    price: MUSIC_PRICE,
    blurb: 'A bright reel for the white side of the hall.',
  },
  {
    id: 'wyrms-lullaby',
    name: "Wyrm's Lullaby",
    price: MUSIC_PRICE,
    blurb: 'Low voices and a slow wingbeat.',
  },
  {
    id: 'castle-lanterns',
    name: 'Castle Lanterns',
    price: MUSIC_PRICE,
    blurb: 'Warm lights along the castle walk.',
  },
  {
    id: 'last-light-march',
    name: 'Last Light March',
    price: MUSIC_PRICE,
    blurb: 'A long step toward the last rank.',
  },
  {
    id: 'who-are-you-when-the-board-goes-bare',
    name: 'Who Are You When the Board Goes Bare',
    genre: 'Melodic Dubstep',
    price: MUSIC_PRICE,
    blurb: 'The pieces are gone, and the hall still knows your name.',
  },
  {
    id: 'crown-the-pawn',
    name: 'Crown the Pawn',
    genre: 'Melodic Dubstep',
    price: MUSIC_PRICE,
    blurb: 'The last rank, and a crown for the one who walked it.',
  },
  {
    id: 'midnight-checkmate',
    name: 'Midnight Checkmate',
    genre: 'Melodic Dubstep',
    price: MUSIC_PRICE,
    blurb: 'A quiet mate while the castle lanterns burn low.',
  },
  {
    id: 'checkmate-flow',
    name: 'Checkmate Flow',
    genre: 'Rap / Hip-Hop',
    price: MUSIC_PRICE,
    blurb: 'A confident rap about gambits, knight forks, and checkmate.',
  },
  {
    id: 'midnight-gambit',
    name: 'Midnight Gambit',
    genre: 'Jazz / Lo-Fi',
    price: MUSIC_PRICE,
    blurb: 'A late-night groove about quiet traps and patient strategy.',
  },
  {
    id: 'neon-endgame',
    name: 'Neon Endgame',
    genre: 'EDM / Synthwave',
    price: MUSIC_PRICE,
    blurb: 'A driving hook about blitz clocks and the last winning move.',
  },
  {
    id: 'ballad-of-the-pawn',
    name: 'Ballad of the Pawn',
    genre: 'Country / Folk',
    price: MUSIC_PRICE,
    blurb: 'A pawn walks the files, square by square, and becomes a queen.',
  },
  {
    id: 'velvet-endgame',
    name: 'Velvet Endgame',
    genre: 'Jazz / Lo-Fi',
    price: MUSIC_PRICE,
    blurb: 'A smoky piano endgame, soft as velvet, after the hall goes quiet.',
  },
  {
    id: 'bishop-in-the-rain',
    name: 'Bishop in the Rain',
    genre: 'Jazz / Lo-Fi',
    price: MUSIC_PRICE,
    blurb: 'A dark bishop on the long diagonal, and rain on the midnight window.',
  },
  {
    id: 'sonata-of-the-fallen-king',
    name: 'Sonata of the Fallen King',
    genre: 'Classical Piano',
    price: MUSIC_PRICE,
    blurb: 'A minor-key piano sonata for the moment the king falls.',
  },
  {
    id: 'grandmasters-concerto',
    name: "Grandmaster's Concerto",
    genre: 'Classical Piano',
    price: MUSIC_PRICE,
    blurb: 'Sparkling piano runs and a dramatic cadence for the grandmaster.',
  },
  {
    id: 'harp',
    name: 'Unicorn Harp',
    price: MUSIC_PRICE,
    blurb: 'Plucked pentatonic figures over a quiet pad.',
  },
];

export const EFFECT_ITEMS = [
  {
    id: 'classic',
    name: 'Classic Burst',
    price: 300,
    blurb: 'Pink glitter when a unicorn takes, a fire blast when a dragon does.',
  },
  {
    id: 'rainbow',
    name: 'Rainbow Burst',
    price: 600,
    blurb: 'A colour wheel on captures, a prism trail on moves.',
  },
  {
    id: 'stars',
    name: 'Star Sparkles',
    price: 800,
    blurb: 'Gold stars on a take, stardust along the path.',
  },
  {
    id: 'fire',
    name: 'Dragon Fire',
    price: 1000,
    blurb: 'Embers on the capture, a fire wake behind every step.',
  },
  {
    id: 'lightning',
    name: 'Lightning Strike',
    price: 1500,
    blurb: 'A bolt from the hall roof, sparks on every move.',
  },
];

export const SETTING_ITEMS = [
  {
    id: 'christmas',
    name: 'Snowy Christmas',
    price: SETTING_PRICE,
    blurb: 'Ice and pearl squares, falling snow, and pines wrapped in colored lights.',
  },
  {
    id: 'forest',
    name: 'Enchanted Forest',
    price: SETTING_PRICE,
    blurb: 'Moss and birch squares, glowing mushrooms, and fireflies at twilight.',
  },
  {
    id: 'island',
    name: 'Tropical Island',
    price: SETTING_PRICE,
    blurb: 'Sand and lagoon squares, swaying palms, and sunlit water.',
  },
  {
    id: 'volcano',
    name: 'Volcanic Caldera',
    price: SETTING_PRICE,
    blurb: 'Obsidian and ember-ash squares, a glowing lava moat, and rising sparks.',
  },
  {
    id: 'neon',
    name: 'Neon City',
    price: SETTING_PRICE,
    blurb: 'Dark slate and holographic squares, a cyberpunk skyline, and neon rain.',
  },
  {
    id: 'oasis',
    name: 'Desert Oasis',
    price: SETTING_PRICE,
    blurb: 'Sandstone and ochre squares, distant pyramids, pools, and drifting sand.',
  },
  {
    id: 'cosmic',
    name: 'Cosmic Nebula',
    price: SETTING_PRICE,
    blurb: 'Starlit indigo squares, floating crystals, a ringed planet, and a starfield.',
  },
  {
    id: 'sakura',
    name: 'Sakura Garden',
    price: SETTING_PRICE,
    blurb: 'Blossom-pink and cedar squares, cherry trees, lanterns, and drifting petals.',
  },
  {
    id: 'atlantis',
    name: 'Underwater Atlantis',
    price: SETTING_PRICE,
    blurb: 'Coral marble and ocean-teal squares, glowing columns, kelp, and bubbles.',
  },
  {
    id: 'gothic',
    name: 'Haunted Gothic Castle',
    price: SETTING_PRICE,
    blurb: 'Moonlit stone arches, iron fences, dead oaks, flickering candles, mist, and glowing bats.',
  },
  {
    id: 'candy',
    name: 'Candy Wonderland',
    price: SETTING_PRICE,
    blurb: 'Striped candy canes, swirled lollipops, gumdrop hills, gingerbread arches, and sugar sparkles.',
  },
  {
    id: 'steampunk',
    name: 'Steampunk Clockwork',
    price: SETTING_PRICE,
    blurb: 'Turning brass gears, copper steam pipes, Victorian lamps, riveted arches, and amber embers.',
  },
  {
    id: 'egypt',
    name: 'Ancient Egyptian Temple',
    price: SETTING_PRICE,
    blurb: 'Gold-tipped obelisks, carved pylons, palm silhouettes, bronze braziers, and desert dust.',
  },
  {
    id: 'arctic',
    name: 'Arctic Aurora Glacier',
    price: SETTING_PRICE,
    blurb: 'Faceted icebergs, glacier spires, emerald-violet aurora, snowdrifts, and ice-crystal snow.',
  },
  {
    id: 'cloud',
    name: 'Cloud Sky Kingdom',
    price: SETTING_PRICE,
    blurb: 'Sunlit cloud banks, marble pillars with golden rings, sky-islands, sunbeams, and stardust.',
  },
  {
    id: 'halloween_pumpkin_patch',
    name: 'Halloween Pumpkin Patch',
    price: SETTING_PRICE,
    blurb: 'Glowing jack-o-lanterns, bubbling green witch cauldrons, ghosts, bats, cobwebbed iron fences, and a harvest blood moon.',
  },
  {
    id: 'easter_spring_garden',
    name: 'Easter Spring Garden',
    price: SETTING_PRICE,
    blurb: 'Spring meadow grass, patterned Easter eggs in woven baskets, bunnies, tulips, butterflies, blossom trees, and a white picket fence.',
  },
  {
    id: 'autumn_golden_forest',
    name: 'Autumn Golden Forest',
    price: SETTING_PRICE,
    blurb: 'A fallen-leaf forest floor, golden-hour sunset, autumn oaks and maples, brass lanterns, pumpkins, mushrooms, and drifting leaves.',
  },
];

export function attachMeta({ profiles, wallet, music, effects, onSync, onLoadout, onEquipped }) {
  const profileOpen = document.getElementById('profile-open');
  const shopOpen = document.getElementById('shop-open');
  const profileSheet = document.getElementById('profile-sheet');
  const shopSheet = document.getElementById('shop-sheet');
  const confirmSheet = document.getElementById('confirm-sheet');
  let previewing = null;
  let previewTimer = 0;
  let toastTimer = 0;
  let secretToastTimer = 0;
  let confirmYes = null;
  let secretStreak = 0;

  bind('profile-open', () => toggleSheet(profileSheet, shopSheet, profileOpen, shopOpen));
  bind('shop-open', () => {
    toggleSheet(shopSheet, profileSheet, shopOpen, profileOpen);
    paintShop();
  });
  document.addEventListener('click', (event) => {
    const node = event.target;
    const el = node instanceof Element ? node : node && node.parentElement;
    if (!el) return;
    if (el.closest('#shop-tabs [data-shop-tab="settings"]')) return;
    if (el.closest('button, a, input, select, textarea, summary, label, [role="button"], [data-act], [data-shop-tab]')) {
      secretStreak = 0;
    }
  }, true);
  bind('profile-close', () => closeSheets());
  bind('shop-close', () => closeSheets());
  bind('confirm-no', () => hideConfirm());
  bind('confirm-yes', () => {
    const fn = confirmYes;
    hideConfirm();
    if (fn) fn();
  });
  bind('profile-create', () => {
    const name = valueOf('profile-name');
    const avatar = selectedChoice('profile-avatars', 'data-avatar') || 'unicorn';
    const color = selectedChoice('profile-colors', 'data-color') || COLORS[0];
    profiles.create(name, avatar, color);
    const input = document.getElementById('profile-name');
    if (input) input.value = '';
  });

  const avatars = document.getElementById('profile-avatars');
  if (avatars) {
    avatars.replaceChildren();
    for (const item of AVATARS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.avatar = item.id;
      button.title = item.label;
      button.textContent = item.glyph;
      button.setAttribute('aria-pressed', String(item.id === 'unicorn'));
      button.addEventListener('click', () => pressGroup(avatars, '[data-avatar]', button));
      avatars.append(button);
    }
  }
  const colors = document.getElementById('profile-colors');
  if (colors) {
    colors.replaceChildren();
    for (const hex of COLORS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.color = hex;
      button.title = hex;
      button.style.background = hex;
      button.setAttribute('aria-pressed', String(hex === COLORS[0]));
      button.addEventListener('click', () => pressGroup(colors, '[data-color]', button));
      colors.append(button);
    }
  }

  const tabs = document.getElementById('shop-tabs');
  if (tabs) {
    tabs.addEventListener('click', (event) => {
      const button = event.target.closest('[data-shop-tab]');
      if (!button) return;
      if (button.dataset.shopTab === 'settings' && !freeShopUnlocked()) {
        secretStreak += 1;
        if (secretStreak >= 9) {
          secretStreak = 0;
          unlockFreeShop();
          paintShop();
          showSecretUnlock();
        }
      }
      showTab(button.dataset.shopTab);
    });
  }

  const list = document.getElementById('profile-list');
  if (list) {
    list.addEventListener('click', (event) => {
      const row = event.target.closest('[data-profile]');
      if (!row) return;
      const id = row.dataset.profile;
      const action = event.target.closest('[data-act]');
      if (!action) {
        profiles.select(id);
        return;
      }
      if (action.dataset.act === 'select') profiles.select(id);
      else if (action.dataset.act === 'rename') startRename(row, id);
      else if (action.dataset.act === 'delete') {
        askConfirm('Delete this profile? The name and golden points go with it.', () => {
          profiles.remove(id);
        });
      }
    });
  }

  bindSlider('volume-bar', 'volume-label', 'Volume', (value) => {
    profiles.patchActive({ volume: value });
    try { localStorage.setItem('uvd-volume', String(value)); } catch (error) { /* visit-only */ }
  });
  bindSlider('music-volume-bar', 'music-volume-label', 'Music', (value) => {
    profiles.patchActive({ musicVolume: value });
  });
  bindSlider('effects-volume-bar', 'effects-volume-label', 'Effects', (value) => {
    profiles.patchActive({ effectsVolume: value });
  });

  const shopMusic = document.getElementById('shop-music');
  const shopEffects = document.getElementById('shop-effects');
  const shopThemes = document.getElementById('shop-themes');
  if (shopMusic) shopMusic.addEventListener('click', (event) => onShopClick(event, 'music'));
  if (shopEffects) shopEffects.addEventListener('click', (event) => onShopClick(event, 'effect'));
  if (shopThemes) shopThemes.addEventListener('click', (event) => onShopClick(event, 'setting'));

  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    secretStreak = 0;
    if (!confirmSheet?.hidden) {
      hideConfirm();
      event.preventDefault();
      return;
    }
    if (!profileSheet?.hidden || !shopSheet?.hidden) {
      closeSheets();
      event.preventDefault();
    }
  });

  profiles.subscribe(() => {
    paintHud();
    paintProfiles();
    paintShop();
    paintSliders();
    if (onSync) onSync(profiles.active());
  });
  if (wallet) {
    wallet.subscribe((snap, reason) => {
      // wallet.reset() runs for every new game and locks the shop again.
      const newGame = reason === 'reset';
      if (newGame) secretStreak = 0;
      paintCp(snap);
      if (!newGame || (shopSheet && !shopSheet.hidden)) paintShop();
      if (onLoadout) onLoadout(snap);
    });
  }

  paintHud();
  paintProfiles();
  paintShop();
  paintSliders();
  showTab('music');
  if (onSync) onSync(profiles.active());

  return { celebrate, closeSheets, paintHud, gainPoints };

  function gainPoints(amount) {
    paintCp();
    const pop = document.getElementById('cp-pop');
    if (!pop || !amount) return;
    pop.textContent = `+${amount}`;
    pop.classList.remove('show');
    void pop.offsetWidth;
    pop.classList.add('show');
  }

  function paintCp(snap) {
    const points = snap ? snap.points : (wallet ? wallet.points() : 0);
    const value = document.getElementById('cp-value');
    const shopCp = document.getElementById('shop-cp');
    if (value) value.textContent = String(points);
    if (shopCp) shopCp.textContent = String(points);
  }

  function celebrate() {
    const toast = document.getElementById('gold-toast');
    if (!toast) return;
    toast.hidden = false;
    toast.classList.remove('show');
    void toast.offsetWidth;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      toast.hidden = true;
    }, 2800);
  }

  function toggleSheet(target, other, targetBtn, otherBtn) {
    const opening = target && target.hidden;
    if (other) other.hidden = true;
    if (otherBtn) otherBtn.setAttribute('aria-pressed', 'false');
    if (target) target.hidden = !opening;
    if (targetBtn) targetBtn.setAttribute('aria-pressed', String(opening));
    if (opening && target === profileSheet) paintProfiles();
    if (opening && target === shopSheet) paintShop();
  }

  function closeSheets() {
    if (profileSheet) profileSheet.hidden = true;
    if (shopSheet) shopSheet.hidden = true;
    if (profileOpen) profileOpen.setAttribute('aria-pressed', 'false');
    if (shopOpen) shopOpen.setAttribute('aria-pressed', 'false');
    stopPreview();
  }

  function showTab(id) {
    for (const button of document.querySelectorAll('#shop-tabs [data-shop-tab]')) {
      button.setAttribute('aria-pressed', String(button.dataset.shopTab === id));
    }
    for (const pane of document.querySelectorAll('[data-shop-pane]')) {
      pane.hidden = pane.dataset.shopPane !== id;
    }
    if (id !== 'music') stopPreview();
  }

  function paintHud() {
    const p = profiles.active();
    const name = document.getElementById('hud-name');
    const gold = document.getElementById('hud-gold-n');
    const mark = document.getElementById('hud-mark');
    if (name) name.textContent = p.name;
    if (gold) gold.textContent = String(p.goldenPoints);
    if (mark) {
      mark.textContent = avatarGlyph(p.avatar);
      mark.style.background = p.color;
    }
    const chip = document.getElementById('hud-chip');
    if (chip) chip.style.setProperty('--accent', p.color);
  }

  function paintProfiles() {
    const mount = document.getElementById('profile-list');
    if (!mount) return;
    const activeId = profiles.activeId();
    mount.replaceChildren();
    for (const profile of profiles.list()) {
      const row = document.createElement('div');
      row.className = 'sheet-row';
      row.dataset.profile = profile.id;
      if (profile.id === activeId) row.classList.add('active');

      const mark = document.createElement('span');
      mark.className = 'avatar';
      mark.textContent = avatarGlyph(profile.avatar);
      mark.style.background = profile.color;

      const body = document.createElement('div');
      body.className = 'sheet-row-body';
      const title = document.createElement('strong');
      title.textContent = profile.name;
      const meta = document.createElement('span');
      meta.className = 'muted';
      meta.textContent = `${profile.goldenPoints} golden point${profile.goldenPoints === 1 ? '' : 's'}`;
      body.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'row-actions';
      const del = makeBtn('delete', 'Delete', false);
      if (profiles.list().length <= 1) del.disabled = true;
      actions.append(
        makeBtn('select', profile.id === activeId ? 'Using' : 'Use', profile.id === activeId),
        makeBtn('rename', 'Rename', false),
        del,
      );
      row.append(mark, body, actions);
      mount.append(row);
    }
  }

  function startRename(row, id) {
    const body = row.querySelector('.sheet-row-body');
    if (!body || body.querySelector('input')) return;
    const current = profiles.list().find((p) => p.id === id);
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 20;
    input.value = current ? current.name : '';
    input.className = 'sheet-input';
    const save = () => {
      profiles.rename(id, input.value);
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        save();
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        paintProfiles();
      }
    });
    input.addEventListener('blur', save);
    body.replaceChildren(input);
    input.focus();
    input.select();
  }

  function paintShop() {
    const snap = wallet ? wallet.snapshot() : {
      points: 0,
      ownedMusic: [],
      ownedEffects: [],
      ownedSettings: [],
      equippedMusic: null,
      equippedEffect: null,
      equippedSetting: null,
    };
    fillCatalog(document.getElementById('shop-music'), MUSIC_ITEMS, 'music', snap);
    fillCatalog(document.getElementById('shop-effects'), EFFECT_ITEMS, 'effect', snap);
    fillCatalog(document.getElementById('shop-themes'), SETTING_ITEMS, 'setting', snap);
    paintCp(snap);
    const gold = document.getElementById('shop-gold');
    if (gold) gold.textContent = String(profiles.active().goldenPoints);
  }

  function fillCatalog(mount, items, kind, snap) {
    if (!mount) return;
    mount.replaceChildren();
    if (kind === 'music') {
      mount.append(musicLockNote(snap), playlistCard(snap));
    }
    if (kind === 'setting') {
      mount.append(themeNote(), defaultThemeCard(snap));
    }
    for (const item of items) {
      const owned = ownedIds(kind, snap).includes(item.id);
      const equipped = equippedId(kind, snap) === item.id;
      const card = document.createElement('article');
      card.className = 'shop-card';
      card.dataset.item = item.id;
      const head = document.createElement('div');
      head.className = 'shop-card-head';
      const titleWrap = document.createElement('div');
      titleWrap.className = 'shop-card-title';
      const title = document.createElement('strong');
      title.textContent = item.name;
      titleWrap.append(title);
      if (item.genre) {
        const genre = document.createElement('span');
        genre.className = 'genre';
        genre.textContent = item.genre;
        titleWrap.append(genre);
      }
      const price = document.createElement('span');
      price.className = 'price';
      const free = freeShopUnlocked();
      price.textContent = free ? 'Free' : `${item.price} CP`;
      head.append(titleWrap, price);
      const blurb = document.createElement('p');
      blurb.textContent = item.blurb;
      const actions = document.createElement('div');
      actions.className = 'row-actions';
      if (kind === 'music') {
        const locked = musicIsLocked(snap);
        const preview = makeBtn('preview', previewing === item.id ? 'Stop' : 'Preview', previewing === item.id);
        if (locked) {
          preview.disabled = true;
          preview.title = PLAYLIST_LOCK_NOTE;
        }
        actions.append(preview);
      }
      if (!owned) {
        const charge = free ? 0 : item.price;
        const short = !free && snap.points < charge;
        const buy = makeBtn('buy', short ? 'Need more Chess Points' : (free ? 'Buy · Free' : `Buy · ${item.price} CP`), false);
        buy.disabled = short;
        if (short) {
          const more = item.price - snap.points;
          buy.title = `You have ${snap.points} Chess Points. This costs ${item.price}.`;
          const need = document.createElement('p');
          need.className = 'need';
          need.textContent = `Not enough Chess Points. You need ${more} more.`;
          card.append(head, blurb, need, actions);
        } else {
          card.append(head, blurb, actions);
        }
        actions.append(buy);
      } else {
        if (kind === 'music') {
          if (equipped) {
            const playing = makeBtn('playing', 'Playing', true);
            playing.disabled = true;
            actions.append(playing);
          } else {
            const charge = free ? 0 : MUSIC_REPLAY_PRICE;
            const short = !free && snap.points < charge;
            const replay = makeBtn(
              'replay',
              short ? 'Need more Chess Points' : (free ? 'Play again - Free' : 'Play again - 600 CP'),
              false,
            );
            replay.disabled = short;
            if (short) {
              replay.title = `You have ${snap.points} Chess Points. Playing again costs ${MUSIC_REPLAY_PRICE}.`;
            }
            actions.append(replay);
          }
        } else {
          actions.append(makeBtn('equip', equipped ? 'Equipped' : 'Equip', equipped));
        }
        card.append(head, blurb, actions);
      }
      mount.append(card);
    }
  }

  function onShopClick(event, kind) {
    const card = event.target.closest('[data-item]');
    const act = event.target.closest('[data-act]');
    if (!card || !act) return;
    const id = card.dataset.item;
    if (kind === 'music' && id === '__playlist') {
      if (!wallet || musicIsLocked(wallet.snapshot())) {
        flashShopNote(PLAYLIST_LOCK_NOTE);
        return;
      }
      stopPreview();
      if (wallet.useDefaultPlaylist() && onEquipped) onEquipped('playlist', null);
      return;
    }
    if (kind === 'setting' && id === '__default') {
      if (!wallet) return;
      wallet.useDefaultSetting();
      if (onEquipped) onEquipped('setting', null);
      return;
    }
    const items = kind === 'music' ? MUSIC_ITEMS : kind === 'setting' ? SETTING_ITEMS : EFFECT_ITEMS;
    const item = items.find((entry) => entry.id === id);
    if (!item) return;
    if (act.dataset.act === 'preview') {
      if (kind === 'music' && wallet && musicIsLocked(wallet.snapshot())) {
        flashShopNote(PLAYLIST_LOCK_NOTE);
        return;
      }
      if (previewing === id) stopPreview();
      else startPreview(id);
      paintShop();
      return;
    }
    if (act.dataset.act === 'buy') {
      if (!wallet) return;
      const charge = freeShopUnlocked() ? 0 : item.price;
      const result = wallet.buy(kind, id, charge);
      if (!result.ok && result.reason === 'points') {
        flashShopNote(`Not enough Chess Points. You need ${item.price}, and you have ${wallet.points()}.`);
      }
      if (result.ok) {
        if (kind === 'music') stopPreview();
        if (onEquipped) onEquipped(kind, id);
      }
      return;
    }
    if (act.dataset.act === 'replay') {
      if (kind !== 'music' || !wallet) return;
      const snap = wallet.snapshot();
      if (equippedId('music', snap) === id) return;
      const result = wallet.replayMusic(id);
      if (!result.ok && result.reason === 'points') {
        flashShopNote(`Not enough Chess Points. You need ${MUSIC_REPLAY_PRICE}, and you have ${wallet.points()}.`);
      }
      if (result.ok) {
        stopPreview();
        if (onEquipped) onEquipped('music', id);
      }
      return;
    }
    if (act.dataset.act === 'equip') {
      if (!wallet || kind === 'music') return;
      const snap = wallet.snapshot();
      const already = equippedId(kind, snap) === id;
      if (!wallet.equip(kind, id)) return;
      if (!already && onEquipped) onEquipped(kind, id);
    }
  }

  function startPreview(id) {
    stopPreview();
    previewing = id;
    music.unlock?.();
    music.preview?.(id);
    previewTimer = setTimeout(() => {
      previewing = null;
      paintShop();
    }, 5600);
  }

  function stopPreview() {
    previewing = null;
    clearTimeout(previewTimer);
    music.stopPreview?.();
  }

  function paintSliders() {
    const p = profiles.active();
    setSlider('volume-bar', 'volume-label', 'Volume', p.volume);
    setSlider('music-volume-bar', 'music-volume-label', 'Music', p.musicVolume);
    setSlider('effects-volume-bar', 'effects-volume-label', 'Effects', p.effectsVolume);
  }

  function flashShopNote(text) {
    const note = document.getElementById('shop-note');
    if (!note) return;
    note.textContent = text;
    note.hidden = false;
    setTimeout(() => {
      if (note.textContent === text) note.hidden = true;
    }, 2400);
  }

  function showSecretUnlock() {
    const text = 'Secret unlocked: everything in the shop is free!';
    flashShopNote(text);
    if (shopSheet && !shopSheet.hidden) return;
    const toast = document.createElement('p');
    toast.setAttribute('role', 'status');
    toast.textContent = text;
    toast.style.cssText = [
      'position:fixed',
      'left:50%',
      'bottom:18%',
      'transform:translateX(-50%)',
      'z-index:12',
      'margin:0',
      'padding:10px 16px',
      'border-radius:10px',
      'background:rgba(20,14,28,.92)',
      'color:#f6edd9',
      'border:1px solid rgba(232,204,148,.45)',
      'font:16px/1.35 Palatino Linotype,Palatino,Georgia,serif',
      'pointer-events:none',
    ].join(';');
    document.body.append(toast);
    clearTimeout(secretToastTimer);
    secretToastTimer = setTimeout(() => toast.remove(), 2800);
  }

  function askConfirm(text, fn) {
    const label = document.getElementById('confirm-text');
    if (label) label.textContent = text;
    confirmYes = fn;
    if (confirmSheet) confirmSheet.hidden = false;
  }

  function hideConfirm() {
    confirmYes = null;
    if (confirmSheet) confirmSheet.hidden = true;
  }
}

function bindSlider(id, labelId, word, onChange) {
  const bar = document.getElementById(id);
  if (!bar) return;
  bar.addEventListener('input', () => {
    const next = Number(bar.value);
    if (!Number.isFinite(next)) return;
    const value = Math.min(100, Math.max(0, Math.round(next)));
    setSlider(id, labelId, word, value);
    onChange(value);
  });
}

function setSlider(id, labelId, word, value) {
  const bar = document.getElementById(id);
  const label = document.getElementById(labelId);
  if (label) label.textContent = `${word} ${value}`;
  if (!bar) return;
  bar.value = String(value);
  bar.style.setProperty('--fill', `${value}%`);
}

function pressGroup(root, sel, button) {
  for (const item of root.querySelectorAll(sel)) {
    item.setAttribute('aria-pressed', String(item === button));
  }
}

function selectedChoice(id, attr) {
  const pressed = document.querySelector(`#${id} [${attr}][aria-pressed="true"]`);
  if (!pressed) return null;
  if (attr === 'data-avatar') return pressed.dataset.avatar;
  if (attr === 'data-color') return pressed.dataset.color;
  return pressed.getAttribute(attr);
}

function valueOf(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}

function makeBtn(act, label, pressed) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.act = act;
  button.textContent = label;
  if (pressed) button.setAttribute('aria-pressed', 'true');
  return button;
}

function musicLockNote(snap) {
  const note = document.createElement('p');
  note.className = 'note lock-note';
  note.id = 'music-lock-note';
  if (musicIsLocked(snap)) note.textContent = PLAYLIST_LOCK_NOTE;
  else note.textContent = 'Choose a song you bought, or switch back to the free playlist. A new game clears both.';
  return note;
}

function ownedIds(kind, snap) {
  if (kind === 'music') return snap.ownedMusic || [];
  if (kind === 'setting') return snap.ownedSettings || [];
  return snap.ownedEffects || [];
}

function equippedId(kind, snap) {
  if (kind === 'music') return snap.equippedMusic;
  if (kind === 'setting') return snap.equippedSetting;
  return snap.equippedEffect;
}

function themeNote() {
  const note = document.createElement('p');
  note.className = 'note';
  note.textContent = 'Board themes swap the hall, the squares, and the sky without starting over. A new game returns to the castle.';
  return note;
}

function defaultThemeCard(snap) {
  const using = !snap.equippedSetting;
  const card = document.createElement('article');
  card.className = 'shop-card';
  card.dataset.item = '__default';
  const head = document.createElement('div');
  head.className = 'shop-card-head';
  const title = document.createElement('strong');
  title.textContent = 'Castle Hall';
  const price = document.createElement('span');
  price.className = 'price';
  price.textContent = 'Free';
  head.append(title, price);
  const blurb = document.createElement('p');
  blurb.textContent = 'The original stone hall and board. Always here to switch back.';
  const actions = document.createElement('div');
  actions.className = 'row-actions';
  const button = makeBtn('use-default', using ? 'Using' : 'Use', using);
  button.disabled = using;
  actions.append(button);
  card.append(head, blurb, actions);
  return card;
}

function playlistCard(snap) {
  const locked = musicIsLocked(snap);
  const playing = !snap.equippedMusic;
  const card = document.createElement('article');
  card.className = 'shop-card';
  card.dataset.item = '__playlist';
  const head = document.createElement('div');
  head.className = 'shop-card-head';
  const title = document.createElement('strong');
  title.textContent = 'Hall Playlist';
  const price = document.createElement('span');
  price.className = 'price';
  price.textContent = 'Free';
  head.append(title, price);
  const blurb = document.createElement('p');
  blurb.textContent = 'Piano pieces, one after another, for the whole game.';
  const actions = document.createElement('div');
  actions.className = 'row-actions';
  const button = makeBtn('playlist', playing ? 'Playing' : 'Play playlist', playing);
  button.disabled = playing;
  if (locked) button.title = PLAYLIST_LOCK_NOTE;
  actions.append(button);
  card.append(head, blurb, actions);
  return card;
}

function bind(id, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', fn);
}
