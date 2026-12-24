// The Genex relay, shaped the way online.js wants it. Hosted build only.
import { copyText, getColyseusAuth, getColyseusUrls, getEntry, share, waitForPlayer } from '@genex-ai/embed-sdk';
import { createPrivate, joinPrivate } from '@genex-ai/multiplayer';
import { collectInviteCode, codeVariants, inviteUrlFromLocation, normalizeRoomCode } from './online.js';

export function makeNet(config) {
  const options = (extra) => ({
    urls: getColyseusUrls(),
    room: config.slug,
    auth: () => getColyseusAuth(),
    ...extra,
  });

  async function ready() {
    await waitForPlayer();
    for (let i = 0; i < 25 && getColyseusUrls().length === 0; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (getColyseusUrls().length === 0) {
      throw new Error('Online play is not ready yet. Wait a moment and try again.');
    }
  }

  return {
    async createPrivate() {
      await ready();
      return createPrivate(options());
    },
    async joinPrivate(code) {
      await ready();
      const wanted = normalizeRoomCode(code) || String(code || '').trim();
      const variants = codeVariants(wanted);
      if (!variants.length) throw new Error('That room code does not look right.');
      const urls = getColyseusUrls();
      let lastError;
      const tried = new Set();
      const attempt = async (roomCode, extra) => {
        const key = String(extra.url || '') + '\0' + roomCode;
        if (tried.has(key)) return null;
        tried.add(key);
        return joinPrivate(roomCode, options(extra));
      };
      for (const variant of variants) {
        try {
          const found = await attempt(variant, {});
          if (found) return found;
        } catch (error) {
          lastError = error;
        }
      }
      for (const url of urls) {
        for (const variant of variants) {
          try {
            const found = await attempt(variant, { url });
            if (found) return found;
          } catch (error) {
            lastError = error;
          }
        }
      }
      throw lastError || new Error('No room with that code is open.');
    },
    // Not async on purpose: share() / copyText() must start inside the player's click.
    share(code) {
      const cleaned = normalizeRoomCode(code) || String(code || '').trim();
      return share({ text: 'Play me at Unicorns vs Dragons!', params: { lobby: cleaned } });
    },
    copy(text) {
      return copyText(String(text || ''));
    },
    inviteUrl(code) {
      const cleaned = normalizeRoomCode(code) || String(code || '').trim();
      return inviteUrlFromLocation(cleaned, globalThis.location);
    },
    entryCode() {
      let parentHref = '';
      try {
        parentHref = globalThis.parent && globalThis.parent !== globalThis ? globalThis.parent.location.href : '';
      } catch {
        parentHref = '';
      }
      try {
        return collectInviteCode({
          entry: getEntry(),
          location: globalThis.location,
          referrer: typeof document !== 'undefined' ? document.referrer : '',
          parentHref,
        });
      } catch (error) {
        return collectInviteCode({
          location: globalThis.location,
          referrer: typeof document !== 'undefined' ? document.referrer : '',
          parentHref,
        });
      }
    },
  };
}
