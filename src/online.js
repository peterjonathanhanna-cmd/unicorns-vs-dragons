// Online 1v1 over the Genex relay: a private room, an invite link, and moves
// carried between the two players. The board, rules and animations stay in
// play.js; this file only decides who may move and delivers moves.
//
// Everything lives in the room's shared key/value store (plain JSON):
//   white          uid of the room's creator, who plays the Unicorns
//   black          uid of the guest, who plays the Dragons
//   game           { id, wild }  the current game; a new id starts a fresh board
//   mv:<id>:<ply>  { from, to, promo? }  written by whoever made that move
//   end:<id>       { side }  that side resigned
//   rm:<id>:<w|b>  true  that side wants a rematch
//
// Both browsers check every move with rules.js (play.js refuses an illegal one),
// so a broken or hostile client cannot make a move that chess does not allow.

export const CODE_RE = /^[\w-]{1,32}$/;
export const INVITE_KEYS = ['lobby', 'room', 'code'];
const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-';
const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
const SHARE_LEN = 11;
const ROOM_ID_LEN = 9;
const NAME = { w: 'Unicorns', b: 'Dragons' };
const CSS = [
  '#online[hidden],#levels[hidden]{display:none}',
  '#online{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:10px;',
  'background:rgba(8,6,12,.45);border:1px solid rgba(232,204,148,.28)}',
  '#online .row{display:flex;gap:6px}',
  '#online .row>*{flex:1;min-width:0}',
  '#online input{box-sizing:border-box;font:inherit;font-size:15px;color:#f6edd9;background:#1b1428;',
  'border:1px solid rgba(232,204,148,.42);border-radius:8px;padding:8px 10px}',
  '#online p{margin:0;font-size:14px;line-height:1.35;color:#e9dcc0}',
  '#online .code{font-size:20px;letter-spacing:.12em;color:#ffe7b8;',
  'font-family:ui-monospace,Consolas,monospace;user-select:all}',
  '#online #online-link{font-size:12px;letter-spacing:0}',
  '#online .note{color:#c8b48a;font-size:13px}',
].join('');

function codeFromSearchParams(params) {
  if (!params || typeof params.get !== 'function') return '';
  for (const key of INVITE_KEYS) {
    const value = params.get(key);
    if (value == null) continue;
    const trimmed = String(value).trim();
    if (CODE_RE.test(trimmed)) return trimmed;
  }
  return '';
}

function codeFromUrlish(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  if (text.startsWith('#')) {
    const body = text.slice(1).replace(/^\?/, '');
    return codeFromUrlish('?' + body);
  }
  try {
    const url = new URL(text);
    const fromQuery = codeFromSearchParams(url.searchParams);
    if (fromQuery) return fromQuery;
    if (url.hash) {
      const fromHash = codeFromUrlish(url.hash);
      if (fromHash) return fromHash;
    }
  } catch {
    // Not an absolute URL — try relative / query / hash next.
  }
  try {
    const url = new URL(text, 'https://preview.invalid/');
    const fromQuery = codeFromSearchParams(url.searchParams);
    if (fromQuery) return fromQuery;
    if (url.hash) {
      const fromHash = codeFromUrlish(url.hash);
      if (fromHash) return fromHash;
    }
  } catch {
    // Ignore.
  }
  if (text.includes('=')) {
    try {
      const params = new URLSearchParams(text.startsWith('?') ? text.slice(1) : text);
      const fromQuery = codeFromSearchParams(params);
      if (fromQuery) return fromQuery;
    } catch {
      // Ignore.
    }
  }
  return '';
}

export function parseInviteText(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  if (CODE_RE.test(raw)) return raw;
  const extracted = codeFromUrlish(raw);
  if (extracted) return extracted;
  const compact = raw.replace(/\s+/g, '');
  if (CODE_RE.test(compact)) return compact;
  return '';
}

export function normalizeRoomCode(text) {
  return parseInviteText(text);
}

export function encodeShareCode(roomId) {
  const id = String(roomId || '');
  if (!id) return '';
  const radix = BigInt(B64.length);
  let n = 0n;
  for (const ch of id) {
    const index = B64.indexOf(ch);
    if (index < 0) return id;
    n = n * radix + BigInt(index);
  }
  let out = '';
  if (n === 0n) out = '0';
  while (n > 0n) {
    out = B36[Number(n % 36n)] + out;
    n = n / 36n;
  }
  return out.padStart(SHARE_LEN, '0');
}

export function decodeShareCode(code) {
  const raw = String(code || '').trim().toLowerCase();
  if (!raw || raw.length < 8 || raw.length > 16 || /[^0-9a-z]/.test(raw)) return '';
  let n = 0n;
  for (const ch of raw) {
    const index = B36.indexOf(ch);
    if (index < 0) return '';
    n = n * 36n + BigInt(index);
  }
  const radix = BigInt(B64.length);
  let out = '';
  if (n === 0n) out = '0';
  while (n > 0n) {
    out = B64[Number(n % radix)] + out;
    n = n / radix;
  }
  if (out.length < ROOM_ID_LEN) out = out.padStart(ROOM_ID_LEN, '0');
  return out;
}

function shareDisplay(roomId) {
  const raw = String(roomId || '');
  const encoded = encodeShareCode(raw);
  if (!encoded || encoded === raw) return raw;
  return encoded.toUpperCase();
}

export function codeVariants(code) {
  const wanted = String(code || '');
  const out = [];
  const add = (value) => {
    if (value && CODE_RE.test(value) && !out.includes(value)) out.push(value);
  };
  const lower = wanted.toLowerCase();
  if (lower.length === SHARE_LEN && /^[0-9a-z]+$/.test(lower)) {
    add(decodeShareCode(lower));
    if (out.length) return out;
  }
  add(wanted);
  return out;
}

export function inviteUrlFromLocation(code, loc) {
  const cleaned = normalizeRoomCode(code) || String(code || '').trim();
  if (!cleaned || !CODE_RE.test(cleaned)) return '';
  try {
    const href = loc && loc.href;
    const url = href ? new URL(href) : new URL('https://preview.invalid/');
    for (const key of [...url.searchParams.keys()]) {
      if (key === 'embed' || key.startsWith('genex_') || key === 'ref' || key === 's' || key === 'from' || key === 'remix' || key === 'slug') {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.set('lobby', cleaned);
    url.hash = '';
    if (!href) return '?lobby=' + encodeURIComponent(cleaned);
    return url.toString();
  } catch {
    return '';
  }
}

export function collectInviteCode(sources) {
  const box = sources || {};
  const texts = [];
  const takeParams = (params) => {
    const found = codeFromSearchParams(params);
    if (found) texts.push(found);
  };
  if (box.entry) {
    takeParams(box.entry.params);
    if (box.entry.search) texts.push(box.entry.search);
    if (box.entry.hash) texts.push(box.entry.hash);
  }
  const loc = box.location;
  if (loc) {
    try { if (loc.href) texts.push(loc.href); } catch { /* ignore */ }
    try { if (loc.search) texts.push(loc.search); } catch { /* ignore */ }
    try { if (loc.hash) texts.push(loc.hash); } catch { /* ignore */ }
  }
  if (box.search) texts.push(box.search);
  if (box.hash) texts.push(box.hash);
  if (box.referrer) texts.push(box.referrer);
  if (box.parentHref) texts.push(box.parentHref);
  for (const text of texts) {
    const code = parseInviteText(text);
    if (code) return code;
  }
  return '';
}

// The hosted build registers the relay here before the game starts. The local
// copy (no internet, no build step) has none, and Online says so politely.
export function onlineNet() {
  return globalThis.__uvdNet || null;
}

export function createOnline(host, mount, netOverride) {
  const net = netOverride || onlineNet();
  let lobby = null;
  let session = null;
  let creator = false;
  let side = null;
  let code = '';
  let gameId = 0;
  let wild = false;
  let applied = 0;
  let over = false;
  let connecting = false;
  let reconnecting = false;
  let panelOpen = false;
  let note = '';
  let ticker = 0;
  let offs = [];
  let pending = new Map();
  let shareUrl = '';
  let lastSignature = '';

  const ui = mount ? buildPanel() : null;

  const api = {
    get available() { return Boolean(net); },
    get active() { return Boolean(session); },
    get side() { return side; },
    get panelOpen() { return panelOpen; },
    get code() { return code; },
    get gameId() { return gameId; },
    toggle,
    create,
    join,
    leave,
    resign,
    rematch,
    setWild,
    sendMove,
    pump,
    paint,
    canMove,
    statusLine,
    autoJoin,
    get inviteUrl() { return shareUrl; },
  };
  return api;

  function toggle() {
    if (session) return;
    panelOpen = !panelOpen;
    note = '';
    paint();
  }

  function setNote(text) {
    note = text || '';
    paint();
  }

  function uid() {
    const me = session && session.players.get(session.id);
    return String((me && me.uid) || (session && session.id) || '');
  }

  function opponentHere() {
    if (!session) return false;
    for (const [id, player] of session.players) {
      if (id !== session.id && player.connected !== false) return true;
    }
    return false;
  }

  function canMove() {
    return Boolean(session) && !over && !reconnecting && opponentHere();
  }

  async function create(wildOn) {
    if (!net || session || connecting) return false;
    connecting = true;
    setNote('Making your room…');
    try {
      lobby = await net.createPrivate();
      attach(lobby, true);
      wild = Boolean(wildOn);
      const rawId = String((lobby && lobby.code) || '').trim();
      if (!CODE_RE.test(rawId)) throw new Error('The relay did not give this room a code.');
      code = shareDisplay(rawId);
      session.shared.set('white', uid());
      session.shared.set('game', { id: 1, wild });
      side = 'w';
      shareUrl = localInvite(code);
      begin(1, wild);
      note = 'Share the room code or invite link with your friend.';
      return true;
    } catch (error) {
      leaveQuietly();
      return fail("Couldn't open a room. " + reason(error));
    } finally {
      connecting = false;
      paint();
    }
  }

  async function join(text) {
    const wanted = normalizeRoomCode(text);
    if (!net || session || connecting) return false;
    if (!wanted) {
      setNote('That room code does not look right. Paste the code or the invite link.');
      return false;
    }
    connecting = true;
    setNote('Joining…');
    if (ui) ui.code.value = wanted;
    try {
      lobby = await joinExact(wanted);
      attach(lobby, false);
      const joinedId = String((lobby && lobby.code) || '');
      code = shareDisplay(joinedId || wanted);
      shareUrl = localInvite(code);
      const game = await waitForShared('game', 12000);
      const white = session.shared.get('white') || await waitForShared('white', 4000);
      if (!game || !white) throw new Error('That room is not ready yet. Ask your friend to stay in the room.');
      if (white === uid()) {
        side = 'w';
      } else {
        const black = session.shared.get('black');
        if (black && black !== uid()) {
          leaveQuietly();
          return fail('That room already has two players.');
        }
        session.shared.set('black', uid());
        side = 'b';
      }
      begin(game.id, Boolean(game.wild));
      note = '';
      return true;
    } catch (error) {
      leaveQuietly();
      return fail(joinFailReason(error));
    } finally {
      connecting = false;
      paint();
    }
  }

  async function joinExact(wanted) {
    let lastError;
    for (const variant of codeVariants(wanted)) {
      try {
        return await net.joinPrivate(variant);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error('No room with that code is open.');
  }

  function readInvite() {
    if (net && typeof net.entryCode === 'function') {
      const fromNet = net.entryCode();
      const cleaned = normalizeRoomCode(fromNet);
      if (cleaned) return cleaned;
    }
    let parentHref = '';
    try { parentHref = globalThis.parent && globalThis.parent !== globalThis ? globalThis.parent.location.href : ''; } catch { parentHref = ''; }
    return collectInviteCode({
      location: globalThis.location,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
      parentHref,
    });
  }

  function autoJoin() {
    if (!net) return;
    const attempt = () => {
      if (session || connecting) return true;
      const invited = readInvite();
      if (!invited) return false;
      panelOpen = true;
      if (ui) ui.code.value = invited;
      setNote('Joining your friend’s room…');
      Promise.resolve(join(invited)).then((ok) => {
        if (ok || !ui) return;
        ui.code.value = invited;
        if (!note) setNote('Could not join automatically. Press Join, or check the room code.');
        paint();
      });
      return true;
    };
    if (attempt()) return;
    [400, 1200, 3000].forEach((ms) => setTimeout(attempt, ms));
  }

  function localInvite(roomCode) {
    if (net && typeof net.inviteUrl === 'function') {
      const built = net.inviteUrl(roomCode);
      if (built) return built;
    }
    return inviteUrlFromLocation(roomCode, globalThis.location);
  }

  function waitForShared(key, ms) {
    if (!session) return Promise.resolve(null);
    const already = session.shared.get(key);
    if (already != null) return Promise.resolve(already);
    return new Promise((resolve) => {
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        try { off(); } catch { /* already gone */ }
        resolve(value);
      };
      const off = session.on('shared', (name, value) => {
        if (name === key && value != null) finish(value);
      });
      setTimeout(() => finish(session ? session.shared.get(key) : null), ms);
    });
  }

  function attach(handle, asCreator) {
    creator = asCreator;
    session = handle.session;
    over = false;
    reconnecting = false;
    offs = [
      session.on('shared', (key, value) => onShared(key, value)),
      session.on('join', () => {
        if (creator && gameId) {
          try {
            session.shared.set('white', uid());
            session.shared.set('game', { id: gameId, wild });
          } catch { /* room is closing */ }
        }
        paint();
      }),
      session.on('leave', () => paint()),
      session.on('change', () => paint()),
      session.on('reconnecting', () => {
        reconnecting = true;
        paint();
      }),
      session.on('reconnected', () => {
        reconnecting = false;
        scanAll();
        paint();
      }),
      session.on('disconnect', (closeCode) => {
        const taken = closeCode === 4409;
        leaveQuietly();
        host.left();
        note = taken ? 'This game was opened in another tab or device.' : 'You were disconnected from the room.';
        paint();
      }),
    ];
    ticker = setInterval(() => {
      pump();
      paint();
    }, 250);
  }

  function begin(id, wildOn) {
    gameId = id;
    wild = wildOn;
    applied = 0;
    pending = new Map();
    over = false;
    host.begin({ side, wild, id });
    scanAll();
    paint();
    pump();
  }

  function scanAll() {
    if (!session) return;
    for (const key of session.shared.keys()) scan(key, session.shared.get(key));
  }

  function onShared(key, value) {
    if (!session || value == null) return;
    if (key === 'game') {
      if (value.id > gameId && side) begin(value.id, Boolean(value.wild));
      return;
    }
    scan(key, value);
    paint();
  }

  function scan(key, value) {
    if (value == null || typeof key !== 'string') return;
    const parts = key.split(':');
    if (Number(parts[1]) !== gameId) return;
    if (parts[0] === 'mv') {
      const ply = Number(parts[2]);
      if (Number.isInteger(ply) && ply >= applied) pending.set(ply, value);
    } else if (parts[0] === 'end') {
      if (!over && value.side && value.side !== side) {
        over = true;
        host.resigned(value.side);
      }
    } else if (parts[0] === 'rm') {
      checkRematch();
    }
    pump();
  }

  // Hand the opponent's next move to the board, one at a time, when it is idle.
  function pump() {
    if (!session || over || !side || !host.idle()) return;
    const next = pending.get(applied);
    if (!next) return;
    // Only the opponent's turn can take a remote move.
    if (host.turn() === side) {
      pending.delete(applied);
      return;
    }
    pending.delete(applied);
    const ok = host.move(String(next.from), String(next.to), next.promo ? String(next.promo) : undefined);
    if (!ok) {
      note = 'A move from your opponent did not fit the board. Leave and rejoin the room.';
      paint();
      return;
    }
    applied += 1;
  }

  function sendMove(move) {
    if (!session || over) return;
    const body = { from: move.from, to: move.to };
    if (move.promo) body.promo = move.promo;
    session.shared.set('mv:' + gameId + ':' + applied, body);
    applied += 1;
  }

  function resign() {
    if (!session || over) return false;
    over = true;
    session.shared.set('end:' + gameId, { side });
    return true;
  }

  function rematch() {
    if (!session || !host.over()) return false;
    session.shared.set('rm:' + gameId + ':' + side, true);
    checkRematch();
    paint();
    return true;
  }

  function checkRematch() {
    if (!session || !side) return;
    if (!session.shared.get('rm:' + gameId + ':w') || !session.shared.get('rm:' + gameId + ':b')) return;
    const next = { id: gameId + 1, wild };
    begin(next.id, next.wild);
    session.shared.set('game', next);
  }

  // The creator may flip Wild chess until the first move is played.
  function setWild(next) {
    if (!session) return false;
    if (!creator || applied > 0 || over) {
      setNote('Only the room creator can change Wild chess, and only before the first move.');
      return false;
    }
    const game = { id: gameId + 1, wild: Boolean(next) };
    begin(game.id, game.wild);
    session.shared.set('game', game);
    return true;
  }

  function leave() {
    const wasActive = Boolean(session);
    leaveQuietly();
    panelOpen = false;
    note = '';
    if (wasActive) host.left();
    paint();
  }

  function leaveQuietly() {
    clearInterval(ticker);
    ticker = 0;
    for (const off of offs) {
      try { off(); } catch (error) { /* already gone */ }
    }
    offs = [];
    try {
      if (lobby && lobby.cancel) lobby.cancel();
      else if (session) session.leave();
    } catch (error) {
      // The room is closing anyway.
    }
    lobby = null;
    session = null;
    side = null;
    code = '';
    gameId = 0;
    applied = 0;
    over = false;
    reconnecting = false;
    pending = new Map();
    shareUrl = '';
  }

  function fail(text) {
    note = text;
    session = null;
    paint();
    return false;
  }

  function statusLine() {
    if (connecting) return 'Connecting…';
    if (!session) return '';
    if (reconnecting) return 'Connection lost — reconnecting…';
    if (!opponentHere()) {
      return over ? 'Your opponent left.' : (creator ? 'Waiting for your friend to join…' : 'Your opponent left — waiting for them…');
    }
    return 'You play the ' + NAME[side] + '.';
  }

  function invite() {
    shareUrl = shareUrl || localInvite(code);
    // Must start inside the click, before any await.
    const pendingShare = net && net.share ? net.share(code) : null;
    Promise.resolve(pendingShare).then((result) => {
      const status = result && result.status;
      if (result && result.url) shareUrl = result.url;
      if (status === 'copied') setNote('Invite link copied — send it to your friend.');
      else if (status === 'shared') setNote('Invite sent.');
      else setNote(shareUrl ? 'Copy this link and send it to your friend.' : 'Send your friend the room code.');
      paint();
    }).catch(() => {
      setNote(shareUrl ? 'Copy this link and send it to your friend.' : 'Send your friend the room code.');
      paint();
    });
  }

  // The turn line in the main panel reads statusLine(); tell play.js when it would change.
  function paint() {
    const signature = statusLine() + '|' + canMove() + '|' + Boolean(session);
    if (signature !== lastSignature) {
      lastSignature = signature;
      if (host.changed) host.changed();
    }
    if (!ui) return;
    mount.hidden = !(panelOpen || session);
    const inRoom = Boolean(session);
    ui.menu.hidden = inRoom;
    ui.room.hidden = !inRoom;
    ui.create.disabled = !net || connecting;
    ui.join.disabled = !net || connecting;
    ui.code.disabled = !net || connecting;
    ui.codeLine.textContent = code;
    ui.status.textContent = statusLine();
    ui.rematch.hidden = !(inRoom && host.over());
    const flagged = inRoom && side && session.shared.get('rm:' + gameId + ':' + side);
    ui.rematch.disabled = Boolean(flagged);
    ui.rematch.textContent = flagged ? 'Waiting for rematch…' : 'Rematch';
    ui.link.hidden = !inRoom;
    ui.link.value = shareUrl || localInvite(code);
    ui.note.textContent = net ? note : 'Online play works from the shared game link. This local copy has no relay.';
  }

  function buildPanel() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    const el = (tag, attrs, text) => {
      const node = document.createElement(tag);
      Object.assign(node, attrs || {});
      if (text) node.textContent = text;
      return node;
    };
    const menu = el('div');
    menu.className = 'menu';
    menu.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    const createBtn = el('button', { type: 'button', id: 'online-create' }, 'Create room');
    const row = el('div');
    row.className = 'row';
    const input = el('input', { id: 'online-code', placeholder: 'Room code or invite link', maxLength: 256, autocomplete: 'off', spellcheck: false });
    input.setAttribute('aria-label', 'Room code');
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('enterkeyhint', 'go');
    const joinBtn = el('button', { type: 'button', id: 'online-join' }, 'Join');
    row.append(input, joinBtn);
    menu.append(createBtn, row);

    const room = el('div');
    room.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    const label = el('p', {}, 'Room code');
    const codeLine = el('p', { id: 'online-room-code' });
    codeLine.className = 'code';
    const copy = el('button', { type: 'button', id: 'online-copy' }, 'Copy invite link');
    const link = el('input', { id: 'online-link', readOnly: true });
    link.style.textTransform = 'none';
    link.hidden = true;
    const status = el('p', { id: 'online-status' });
    const row2 = el('div');
    row2.className = 'row';
    const rematchBtn = el('button', { type: 'button', id: 'online-rematch' }, 'Rematch');
    rematchBtn.hidden = true;
    const leaveBtn = el('button', { type: 'button', id: 'online-leave' }, 'Leave room');
    row2.append(rematchBtn, leaveBtn);
    room.append(label, codeLine, copy, link, status, row2);
    room.hidden = true;

    const noteEl = el('p', { id: 'online-note' });
    noteEl.className = 'note';
    noteEl.setAttribute('aria-live', 'polite');
    mount.append(menu, room, noteEl);
    mount.hidden = true;

    createBtn.addEventListener('click', () => create(host.wild()));
    joinBtn.addEventListener('click', () => join(input.value));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') join(input.value);
    });
    input.addEventListener('paste', (event) => {
      const pasted = event.clipboardData ? event.clipboardData.getData('text') : '';
      const extracted = normalizeRoomCode(pasted);
      if (!extracted || extracted === pasted.trim()) return;
      event.preventDefault();
      input.value = extracted;
    });
    input.addEventListener('input', () => {
      const extracted = normalizeRoomCode(input.value);
      if (extracted && extracted !== input.value.trim()) input.value = extracted;
    });
    copy.addEventListener('click', () => invite());
    codeLine.addEventListener('click', () => {
      if (!code) return;
      if (!net || !net.copy) {
        setNote('Select the room code and copy it.');
        return;
      }
      Promise.resolve(net.copy(code)).then((result) => {
        if (result && result.ok === false) setNote('Select the room code and copy it.');
        else setNote('Room code copied.');
      }).catch(() => setNote('Select the room code and copy it.'));
    });
    link.addEventListener('focus', () => link.select());
    rematchBtn.addEventListener('click', () => rematch());
    leaveBtn.addEventListener('click', () => leave());
    return { menu, room, create: createBtn, join: joinBtn, code: input, codeLine, status, rematch: rematchBtn, link, note: noteEl };
  }

}

function reason(error) {
  const text = String((error && error.message) || error || '').slice(0, 120);
  return text ? text + (/[.!?]$/.test(text) ? '' : '.') : '';
}

function joinFailReason(error) {
  const text = String((error && error.message) || error || '');
  const low = text.toLowerCase();
  if (/full|max.?players|too many|already has two/.test(low)) return 'That room already has two players.';
  if (/not found|no room|unknown|does not exist|not exist|422|421/.test(low)) {
    return 'No room with that code is open. Check the code and that your friend is still waiting.';
  }
  if (/not ready/.test(low)) return text.endsWith('.') ? text : text + '.';
  return "Couldn't join that room. " + reason(error);
}
