// Test-only stand-in for the Genex relay: two browser tabs (or two Node
// "players") on the same machine share a room through BroadcastChannel.
// It mimics the parts of @genex-ai/multiplayer that online.js uses: a private
// lobby with an invite code, a shared key/value store, players, and events.
(function () {
  const g = globalThis;
  if (!g.__uvdFakeRooms) g.__uvdFakeRooms = new Map();
  g.__makeFakeNet = function makeFakeNet(opts) {
    const options = opts || {};
    const sessions = [];
    const rooms = g.__uvdFakeRooms;
    function open(codeIn) {
      const id = 'c' + Math.random().toString(36).slice(2, 8);
      const uid = options.uid || 'u-' + id;
      const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-';
      let generated = '';
      while (generated.length < 9) generated += alphabet[Math.floor(Math.random() * alphabet.length)];
      const code = codeIn || generated;
      const channel = new BroadcastChannel('uvd-fake:' + code);
      const kv = new Map();
      const players = new Map([[id, { uid, connected: true }]]);
      const handlers = {};
      const emit = (name, ...args) => (handlers[name] || []).slice().forEach((fn) => fn(...args));
      const post = (message) => channel.postMessage(Object.assign({ from: id, uid }, message));
      let gone = false;
      channel.onmessage = (event) => {
        const m = event.data;
        if (gone || m.from === id) return;
        if (m.t === 'hello') {
          players.set(m.from, { uid: m.uid, connected: true });
          post({ t: 'snap', to: m.from, kv: [...kv] });
          emit('join', m.from, {});
        } else if (m.t === 'snap' && m.to === id) {
          for (const [k, v] of m.kv) if (!kv.has(k)) { kv.set(k, v); emit('shared', k, v); }
          players.set(m.from, { uid: m.uid, connected: true });
          emit('join', m.from, {});
        } else if (m.t === 'set') {
          kv.set(m.k, m.v);
          emit('shared', m.k, m.v);
        } else if (m.t === 'bye') {
          players.delete(m.from);
          emit('leave', m.from);
        }
      };
      const session = {
        id,
        players,
        shared: {
          get: (k) => kv.get(k),
          keys: () => [...kv.keys()],
          set: (k, v) => {
            kv.set(k, v);
            post({ t: 'set', k, v });
            if (options.echo) emit('shared', k, v);
          },
        },
        on(name, fn) {
          (handlers[name] = handlers[name] || []).push(fn);
          return () => { handlers[name] = (handlers[name] || []).filter((x) => x !== fn); };
        },
        send() {},
        leave() {
          if (gone) return;
          gone = true;
          post({ t: 'bye' });
          channel.close();
        },
        // test hooks
        __emit: emit,
        __kv: kv,
      };
      sessions.push(session);
      return { session, code, cancel: () => session.leave(), __post: post };
    }
    return {
      sessions,
      async createPrivate() {
        const lobby = open();
        rooms.set(String(lobby.code).toLowerCase(), lobby.code);
        return lobby;
      },
      async joinPrivate(code) {
        const wanted = String(code || '').trim();
        const canonical = rooms.get(wanted.toLowerCase());
        if (!canonical) throw new Error('room not found');
        const lobby = open(canonical);
        lobby.__post({ t: 'hello' });
        return lobby;
      },
      share(code) {
        const origin = typeof location !== 'undefined' && location.origin ? location.origin : 'https://preview--unicorns-vs-dragons.genex.technology';
        const path = typeof location !== 'undefined' && location.pathname ? location.pathname : '/';
        return Promise.resolve({ status: 'copied', url: origin + path + (path.indexOf('?') >= 0 ? '&' : '?') + 'lobby=' + encodeURIComponent(code) });
      },
      inviteUrl(code) {
        const origin = typeof location !== 'undefined' && location.origin ? location.origin : 'https://preview--unicorns-vs-dragons.genex.technology';
        const path = typeof location !== 'undefined' && location.pathname ? location.pathname : '/';
        return origin + path.replace(/\?.*$/, '') + '?lobby=' + encodeURIComponent(code);
      },
      entryCode() {
        if (typeof location === 'undefined') return null;
        try {
          const href = location.href || '';
          const search = location.search || '';
          const hash = location.hash || '';
          const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
          const fromQuery = params.get('lobby') || params.get('room') || params.get('code');
          if (fromQuery) return fromQuery;
          if (hash) {
            const body = hash.replace(/^#/, '').replace(/^\?/, '');
            const hp = new URLSearchParams(body);
            const fromHash = hp.get('lobby') || hp.get('room') || hp.get('code');
            if (fromHash) return fromHash;
          }
          if (href) {
            const url = new URL(href, 'https://preview.invalid/');
            return url.searchParams.get('lobby') || url.searchParams.get('room') || url.searchParams.get('code');
          }
        } catch (error) {
          return null;
        }
        return null;
      },
    };
  };
})();
