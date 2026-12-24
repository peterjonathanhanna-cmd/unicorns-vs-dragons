# Genex embed SDK

`@genex-ai/embed-sdk` connects a game to player identity, saves, shared
collections, commerce and player-funded generation. Initialize it with your
game's slug, API URL and trusted dashboard origins before using player APIs. See
[the play-identity contract](../../CLI_INTEGRATION.md#6-durable-game-state--leaderboards--play-identity)
for identity and storage.

## Share what players make

Since 0.30.0 a signed-in player can publish objects every player of the game
can list and read — a robot, a level, a deck — and append small records anyone
reads back in order, like match results. No game server needed.

```ts
import { putShared, listShared, getShared, appendEvent, listEvents } from "@genex-ai/embed-sdk";

// Publish (or replace) this player's own robot. `meta` is the small card a
// list shows, so a list screen never downloads every body.
const saved = await putShared("robots", "grinder", robot, { meta: { name: "Grinder", elo: 1200 } });
if (saved.guest) showSignInToPublish();
if (saved.quota) showTooManyRobots(saved.quota.limit);

// Browse everyone's, newest first, then load one. Passing the listed version
// makes the read cacheable: that exact version never changes.
const page = await listShared("robots", { limit: 20 });
const rival = await getShared<Robot>("robots", page.items[0].id, { version: page.items[0].version });

// An ordered public record: append, then tail it with `after: next`.
await appendEvent("matches", { winner: "grinder", loser: rival?.id });
let cursor: string | undefined;
const { items, next } = await listEvents("matches", { after: cursor });
cursor = next ?? cursor;
```

Writes need an account: a guest's resolves `{ guest: true }` and is never
queued. Reads are public on a published game, guests included. On a preview
build the game's owner writes a separate test partition the live game never
sees; anyone else there resolves `{ staging: true }`. Names match
`^[a-z0-9_-]{1,64}$`. Limits, quotas and endpoints:
[§6a](../../CLI_INTEGRATION.md#6a-shared-collections--event-streams).

## Entry URL and shells

SDK **0.32.0+**. The link a visitor opened is the game's: an invite
(`?room=abc`), a seed, a route (`#lobby`). The SDK keeps it across sign-in and
gives it back the same way wherever the game runs.

```ts
import { getEntry, getShell, onShellClosing, savePlayerState } from "@genex-ai/embed-sdk";

const entry = getEntry();              // safe before initEmbed()
const room = entry.params.get("room"); // ?room=abc      -> "abc"
const route = entry.hash;              // #lobby         -> "#lobby"
const from = entry.referrer;           // "https://example.com", or null

if (getShell() === "app") hideInstallBanner();
onShellClosing(() => void savePlayerState(progress));
```

`getShell()` answers which of the four shells the page is in. It is a fact
about the page, not a permission and not who is signed in.

| `getShell()` | The game is | `search` and `hash` are | `referrer` is |
| --- | --- | --- | --- |
| `page` | in a frame: its Genex game page, or any other page that embeds it | the frame's own address | the origin the game page passed on the frame's address |
| `standalone` | on its own address in a browser tab | its own address, with the fragment restored after the sign-in round trip | the origin carried through that round trip |
| `app` | inside the Genex mobile app | the address the app opened | `null`: the app passes none |
| `local` | on a dev server (`localhost`), in local test mode | the URL you typed | `document.referrer`'s origin |

`page` means a frame, whoever made it. Framed by another site, a game still
reads `page`, and the calls that need Genex around the frame
(`openExternal()`, `saveFile()`) resolve `unsupported`. `app` is read off the
WebView the Genex app runs games in (a top-level page with
`window.ReactNativeWebView`), whichever way the app opened the game; any other
React Native WebView reads the same, and the `app` answers below are the Genex
app's: in another wrapper `keepAwake(true)` still resolves `ok` without holding
the screen on.

**Read your link from `getEntry()`, not from `location` or
`document.referrer`.** A standalone visit goes through one sign-in round trip
(`/play/authorize`) and comes back with Genex's own fragment in the address
bar. `initEmbed()` removes it and puts the game's fragment back, but that
rewrite fires no `hashchange`, so code that read `location.hash` first saw the
wrong value and is never told. After the round trip `document.referrer` is
Genex, and inside the game page it always is. `getEntry()` gives the same
answer before and after `initEmbed()`.

What survives, and what does not:

- **Query.** The same pairs, in order and byte for byte (`?film` stays `?film`,
  `%20` stays `%20`). Up to 1024 characters, not counting the `?`; a longer
  query is dropped whole, never cut.
- **Fragment.** Up to 4096 characters.
- **Referrer.** The origin only, `http` or `https`, never a path or a query.
  It is resolved once per browser tab and kept in the tab's `sessionStorage`,
  so a reload answers the same; a second arrival in the same tab keeps the
  first answer. Where the browser withholds that storage from the game (site
  data blocked), nothing is kept and a reload answers `null`, or Genex's own
  origin, not the site the visitor first came from. Treat it as attribution,
  not proof: a link can claim any origin.
- **Reserved names.** `embed` and every key that starts with `genex_` belong to
  the platform everywhere, in the query and in the fragment. `getEntry()`
  leaves them out, and a fragment that contains `genex_` is not carried at
  all. On a link to the game's page on Genex, and in the Genex app, `ref`,
  `s`, `from`, `remix` and `slug` are the platform's too and do not reach the
  game, though they do on the game's own address. On the game page the
  fragment `#credits` opens Genex's own settings and is not carried either. A
  link that has to work everywhere uses other names.

The platform is updated separately from your game. Where the game page, the
app or the sign-in round trip does not pass a value yet, `getEntry()` returns
`''` or `null` for it, never an error. A game published on an SDK older than
0.32.0 does not get its fragment or referrer back: republish to pick this up.
On the game's own address Genex decides that from the range in the game's
`package.json` as `genex preview` / `genex publish` recorded it for the build:
`^0.32.0` counts, `^0.31.0` does not even when 0.32 is what got installed, and
`workspace:*` or `latest` do not.

`onShellClosing(cb)` runs `cb` when the page is being taken away: the
browser's `pagehide` (tab closed, reloaded, navigated away) and the Genex app
closing the game. It is called once per closing and returns an unsubscribe
function. On the browser's `pagehide` a small `savePlayerState()` started
there still lands. In the app that is not verified: the app takes the game
away a moment after the call. So it is the last chance to save, not the only
one, and a phone can also drop a backgrounded tab without telling the page:
save as the game goes. A game cannot block the close or ask the player to
confirm it.

## Multiplayer servers

After `await waitForPlayer()`, pass these to `@genex-ai/multiplayer`. Read the credential
fresh at each join (`auth: () => getColyseusAuth()`; tokens rotate) and never log it.

- `getColyseusUrls()`: the relay servers, for `connect()` and `matchmake()`.
- `getAuthorityUrls()` (SDK **0.35.0+**): the server-authoritative room servers, for
  `connectAuthority()`. Empty when the stand serves none.
- `getAuthorityRegions()`: the same servers by region (`{ region, urls }`), for `connectAuthority()`'s
  `regions`: the nearest region is joined, and each region is its own matchmaking pool. Empty when the
  stand names no regions, and in local test mode.
- `getAuthorityHome()` (SDK **0.36.0+**): the region of those nearest the player by geography (from the country the player
  connects from), for `connectAuthority()`'s `home`: it is joined and created in first. `undefined` when
  the stand names none or the country is unknown, and in local test mode.

In local test mode both lists are empty and `getColyseusAuth()` is `undefined`, except for a
local authority server: a loopback page opened with `?genex_authority_url=ws://127.0.0.1:<port>`
(a plain `ws://` url on `localhost`, `127.0.0.1` or `[::1]`, nothing after the port) gets that
one url from `getAuthorityUrls()`, and `getColyseusAuth()` answers a fixed local placeholder that
no real server accepts. Any other value is ignored.

## Platform capabilities

SDK **0.32.0+**. The browser gives a page different powers in each shell. The
Genex game page frames a game in a sandbox that withholds new windows,
downloads and navigating the page around it, and the Genex app is one WebView
that never leaves the game. So `window.open()` or a click on `<a download>`
works on the game's own link and silently does nothing on Genex. Use these
instead: one call each, the same in every shell.

```ts
import { share, copyText, openExternal, saveFile, setFullscreen, keepAwake, haptic, supports } from "@genex-ai/embed-sdk";

inviteButton.addEventListener("click", async () => {
  const { status, url } = await share({ text: "Join my room", params: { room } });
  if (status === "copied") toast("Link copied");
  if (status === "unavailable") showLink(url);
});

discordButton.addEventListener("click", async () => {
  const result = await openExternal("https://discord.gg/my-server");
  if (!result.ok && result.error !== "dismissed") showLink("discord.gg/my-server");
});
```

**Call them from a click or tap handler, before any `await`.** The browser
lets a page share, copy, open a tab or go fullscreen only while a click is
being handled, and one click buys one action. Inside the game page that same
click is what lets Genex act for the game, so the SDK sends its request before
the call returns.

Every function resolves. None rejects, so there is nothing to `catch`. A call
that waits for Genex waits against a timer (`timeout` below). `share()` is the
one wait without a timer: it resolves when the player picks a target in the
system share sheet or closes it, however long they keep it open. `share()`
resolves `{ status, url }`; the others resolve `{ ok: true }` or
`{ ok: false, error }`; `haptic()` returns nothing.

| Function | On the Genex game page (`page`) | On its own address (`standalone`, `local`) | In the Genex app (`app`) |
| --- | --- | --- | --- |
| `share({ text?, params? })` | the system share sheet where the browser offers one, else the link is copied | the same | the same |
| `copyText(text)` | the clipboard | the clipboard | the clipboard, where the app's web view has one |
| `keepAwake(on)` | a screen wake lock | a screen wake lock | `ok`: the app already keeps the screen on |
| `haptic(kind)` | a vibration where the browser has one | the same | nothing |
| `openExternal(url)` | Genex asks the player, then opens a new tab | a new tab | `unsupported` |
| `saveFile(blob, name)` | Genex asks the player, then saves the file | a download | `unsupported` |
| `setFullscreen(on)` | the game page's own fullscreen | the browser's fullscreen | `unsupported`: the game already has the whole screen |

- **`share()`** builds the link itself; a game never supplies it. It is the
  game's page on Genex where Genex serves the live build or frames the game,
  and otherwise the address the game is on: a creator's domain, a preview
  address, a dev server, or a frame on another site. Your `params` are added
  to it, and whoever opens the link reads them back with `getEntry().params`.
  `embed`, `ref`, `s`, `from`, `remix`, `slug` and every name starting
  `genex_` are reserved and left out, and params that would make the query
  longer than 1024 characters (not counting the `?`) are left out whole (one
  console warning says so). `text` goes to the share sheet only. `status` is
  `shared`, `copied`, `dismissed` (the player closed the sheet) or
  `unavailable` (show `url` yourself). In local test mode the sheet is never
  opened, so an automated browser is not left waiting on it: the link is
  copied.
- **`openExternal()`** takes an absolute `https://` URL of at most 2048
  characters. On the game page Genex shows the player where the link goes and
  opens it on their click; `dismissed` is their no.
- **`saveFile()`** takes a `Blob` of at most 50 MB whose `type` is PNG, JPEG,
  WebP, WebM, MP4, JSON or plain text, and a file name of 1 to 128 characters
  with no `/` or `\` in it. The same bounds apply in every shell, so a save
  that works on the game's own link works on Genex. The saved file's extension
  follows the type: `saveFile(pngBlob, "boss fight")` saves `boss fight.png`.
- **`setFullscreen()`** on the game page is the page's fullscreen, the one its
  own button gives, with the page's controls on top of the game. A game's own
  `requestFullscreen()` still works there for the frame's document. Entering
  needs the player's click, tap or key press inside the game, and a click on
  the page around the game in the five seconds before does not count; leaving
  needs nothing. Nothing stays fullscreen while Genex shows the player a sheet
  (a link, a file, a purchase): a fullscreen asked for in the same tick as one
  of those is left again and answers `busy`.
- **`keepAwake(true)`** holds until `keepAwake(false)`. The browser drops the
  lock whenever the tab is hidden, and the SDK takes it again when the player
  comes back.
- **`haptic(kind)`** takes `selection`, `light`, `medium`, `heavy`, `success`,
  `warning` or `error`. It buzzes on Android browsers after the player's first
  tap, and does nothing on an iPhone or in the Genex app. Never make it the
  only signal that something happened.

**Pointer lock.** Genex asks the player on a sheet drawn around the game, and
the player needs a cursor to answer. A game that holds the pointer (mouse
look) keeps it, hidden, until the lock ends, and only the game's own document
can end it. So on the game page the SDK calls `document.exitPointerLock()`
before it asks for a link (`openExternal()`), a file (`saveFile()`), a
purchase (`buy()`), a generation approval or a budget. The game hears
`pointerlockchange`, as it does when the player presses Escape: take the lock
again on the next click. `setFullscreen()` does not release it. A game built
on an SDK older than 0.32.0 does not do this: its lock stays until the player
presses Escape.

`supports(name)` answers, synchronously, whether a call can do its job here:
`share`, `copy` (`copyText`), `awake` (`keepAwake`), `haptic`, `open`
(`openExternal`), `save` (`saveFile`), `fullscreen` (`setFullscreen`). Use it
to decide whether to draw a button. On the game page the answer for `open`,
`save` and the page's fullscreen arrives with the identity handshake, so ask
after `waitForPlayer()`. It is a hint; the call's own result is the truth.

Why a call did not happen, as `error`:

| `error` | It means | What to do |
| --- | --- | --- |
| `unsupported` | this shell or this browser cannot do it | hide the button, or show the link or the data another way |
| `needs_gesture` | the browser wants a click or a tap behind the call. On the game page `setFullscreen(true)` also answers it when no click, tap or key press of the player's INSIDE the game stands behind it, which includes the five seconds after they clicked or typed on the page around the game | call it straight from the handler, before any `await`, and keep the button up: the player's next click in the game works |
| `dismissed` | the player said no | nothing; it is not an error |
| `busy` | another request is still waiting for the player's answer, or a `setFullscreen(true)` the browser has not answered yet | ignore the extra click |
| `rate_limited` | the game asked too often | do not call these on a timer |
| `invalid_request` | the arguments are outside the bounds above | fix the call |
| `too_large` | the file is over 50 MB | save something smaller |
| `timeout` | Genex did not answer: within 3 seconds for fullscreen, three minutes for a link or a file, which wait for the player | treat it like `unsupported` for this click |

`unsupported` and `timeout` are normal answers, not bugs. The platform is
updated separately from your game: on a game page that does not take these
requests yet, `openExternal()` and `saveFile()` resolve `unsupported` without
asking, and `setFullscreen()` fullscreens the frame's own document as a game
could before.

What has no call here, on purpose. `alert()`, `confirm()`, `prompt()` and
"Leave site?" prompts show nothing on the game page: draw dialogs in the game,
and save from `onShellClosing()`. Reading the clipboard is not available: listen
for the `paste` event. Sign-in popups for other services, notifications and
the tab's title are not available to a framed game.

## Analytics

SDK **0.39.0+**. The SDK counts how a game is played and lets a game count what
it cares about; the creator reads both in Genex Studio. There is nothing to set
up: the automatic events below are sent by `initEmbed()` on its own, and a game
adds its own with one call.

```ts
import { track, setPlayer } from "@genex-ai/embed-sdk";

track("level_complete", { level: 3, perfect: true, mode: "story" });
setPlayer({ plan: "pro", clan: "red" });
```

`track(name, props?)` records one event. `props` is flat: each value is text, a
number or `true`/`false`. `setPlayer(props)` says what the game knows about
this player, such as a plan or a level: the newest value of each property wins,
and it is sent with the next batch, and only when it changed. Both are
synchronous, return nothing and never throw, whatever they are given, so
analytics can never be the reason a game breaks. Both are safe to call before
`initEmbed()` or before the player's identity settles: the call is kept in
memory and sent once there is a token. Neither waits, and neither opens
anything for the player.

**Genex judges an event, the SDK only bounds it.** Nothing is dropped in the
page because it looks wrong. A name over 200 characters is cut to 200, an event
keeps its first 50 properties, a text value (and a property's name) over 1000
characters is cut to 1000, and a value that is not text, a number or
`true`/`false` is sent as `null`. Genex then keeps or refuses each event on its
own with its own, tighter limits, and the creator sees every refused event in
Studio with the reason, beside the name and, where one is at fault, the
property. A misspelled name costs that event and nothing else. A name Genex
counts itself (`play_start`, `game_ready`, `play_end`, `share`, and the
server's `purchase`, `install` and `first_open`) is refused from `track()`.

### What the SDK counts itself

Each is sent once with the properties below, flagged as Genex's own.

| Event | When | Properties |
| --- | --- | --- |
| `play_start` | Once per page load, when identity first settles (signed in or guest). | `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` as the link wrote them; `click`: which of `gclid`, `fbclid` or `ttclid` the link had, never its value; `referrer`: the site's origin; `shell`: `getShell()`; `place` and `surface`: the values of the `genex_place` and `genex_surface` keys the Genex app puts on a link; `tz`: minutes the player's clock is ahead of UTC |
| `game_ready` | Once: identity settled, the window's `load` fired, and two animation frames have run after both. | `ms`: milliseconds from the page's start |
| `play_end` | When the page is hidden or closed (`visibilitychange`, `pagehide`), and again, greater, each later time it is hidden. | `seconds`: time the game was in front (the clock stops while it is hidden); `fps`: the median of the frames each second held, sampled with `requestAnimationFrame` while the game is in front; `slow`: the share of those seconds under 30 frames; `errors`: window `error` and `unhandledrejection` events so far. `fps` and `slow` are left out until a whole second was sampled |
| `share` | When `share()` ends `shared` or `copied`. | `status` |

The standalone flow leaves the page and comes back through Genex to sign the
player in, and the platform's own keys do not survive that round trip. The SDK
keeps the link's tags in the tab's `sessionStorage` before it leaves, uses them
once on the way back and only for that trip, and a different link opened in
the same tab reads its own address. `getEntry()` is unchanged: it still hides
every `genex_` key from the game.

### How events are sent

A batch leaves every 5 seconds while there is something to send, and at once
when 50 events are queued. When the page is hidden or closed the queue is sent
in the same task with `keepalive`, in requests of at most 16 KB, and analytics
asks the browser to keep at most half of the 64 KB a page may hold alive: the
rest waits for the next load.

An event leaves the queue only when Genex has taken it. A batch that fails on
the network, or is answered with a 5xx or a 429, stays queued and is sent again
after a growing wait, and Genex keys each event by its id, so a retry counts
once. The queue holds 500 events (the oldest are dropped past that), and it is
kept in the game's own `localStorage` whenever the page is hidden or a send
fails, so events survive a reload; each is sent under the session of the page
load it happened in, apart from the new load's own. A browser that refuses
storage keeps the queue in memory only. A `player` id is sent only where the
browser keeps storage.

Analytics never changes how identity, saves or commerce behave and never
surfaces to the game: it emits no `error` event. A server that does not serve
analytics yet (a 404, 405 or 501) is asked once and left alone for the page
load, with at most one `console.debug` line. A 400 discards that batch and
never retries it. A 401 waits for the SDK's own token refresh and sends the
same events under the new token. A 403 stops analytics for the page load. A
game built with an older SDK keeps working against a server that has this
route, and this SDK keeps working against one that does not.

### Local preview stream

In local test mode (a dev server on `localhost`, and Studio's preview) there
is no credential, so analytics sends nothing and keeps nothing on the device.
Each event is shown on the page instead, twice, with the same four fields:

```ts
console.info('[genex-analytics] ' + JSON.stringify({ name, props, auto, at }))
window.dispatchEvent(new CustomEvent('genex:analytics', { detail: { name, props, auto, at } }))
```

`name` is the event's name, `props` its bounded properties (`{}` when it has
none), `auto` is `true` for the events above and `false` for a game's own, and
`at` is the ISO 8601 time it happened. The console line is one string argument,
so a capture of the console reads it whole; the window event is dispatched only
where the window has `CustomEvent`. Events a game tracked before `initEmbed()`
are shown first, in order. `setPlayer()` is not an event: it is shown as
`[genex-analytics:player] ` followed by `JSON.stringify({ props, at })`, and as
a `genex:analytics:player` window event with the same detail.

## Request a Nex payment

Nex is Genex's own currency: players buy it with real money and spend it in the
Genex store (the API and the SDK's fields keep its internal name, coin:
`amountCoins`, `priceCoins`). SDK **0.33.0+**. Use `requestPayment()` when an
action needs payment of an amount decided while playing: an extra turn, access
to a room, a custom upgrade. A fixed-price item is a store item instead (below).
No product registration or shop card is required. Pass
the title, optional description and Nex amount; Genex freezes those terms,
shows its own confirmation with the real-money equivalent, and charges only
after the player agrees. The game never confirms a charge itself.

```ts
import { requestPayment, getPayment, getPayments } from '@genex-ai/embed-sdk';

// Your game saves the order ID AND its terms before enabling the button.
// Keep this order after a reload or timeout; don't generate a new ID on retry.
const order = await loadOrCreateOrderForCurrentAction();

payButton.addEventListener('click', async () => {
  // Call before any await in the click handler, so the popup can open.
  const result = await requestPayment({
    orderId: order.id,
    title: 'Open the secret room',
    description: 'Access for this run',
    amountCoins: order.amountCoins,
  });
  if (result.status === 'succeeded' && result.payment) {
    await deliverOrderOnce(result.payment.orderId); // Your game's saved state.
  }
  if (result.status === 'pending') showPaymentPending(order.id);
});

// Recover an uncertain payment without asking for another charge.
const payment = await getPayment(order.id);
if (payment?.status === 'succeeded') await deliverOrderOnce(payment.orderId);

// Or reconcile all successful payments, following every nextCursor.
let cursor: string | undefined;
do {
  const page = await getPayments({ cursor, limit: 50 });
  for (const paid of page.payments) await deliverOrderOnce(paid.orderId);
  cursor = page.nextCursor ?? undefined;
} while (cursor);
```

`loadOrCreateOrderForCurrentAction`, `deliverOrderOnce` and the UI helpers above
are your game code. Delivery must be idempotent by `orderId` and recorded with
the saved effect. A payment receipt does not create an inventory item or apply
an effect for you. Delivering from a success message alone loses the action if
the game closes after payment; reconcile from receipts on boot too.

`orderId` is 1–128 characters, cannot be exactly `.` or `..`, and belongs to
this player and game. Repeating
the same ID with the same terms returns the same payment, including a canceled
or expired one. Changing its terms returns `payment_conflict`. A new purchase
gets a new ID. `title` must be 1–80 characters after trimming; `description` is optional
and at most 1000 characters after trimming, and `amountCoins` is a whole number
from 1 to 100000, further limited by the platform's payment settings. Text is
plain text. The recipient and revenue split are chosen by Genex, not the game.

`requestPayment()` returns `{ status, payment?, message? }`. `succeeded` means
the server recorded the charge; `canceled` and `expired` are terminal server
outcomes. `insufficient_balance` or `failed` explain a refusal. **`pending`
means the result is uncertain**, including a timeout or lost response: read
`getPayment(orderId)` and reuse that order when retrying. A closed popup is not
proof of cancellation. `timeoutMs` defaults to three minutes and only limits
how long this call waits; it does not cancel a payment.

`getPayment()` returns a `PaymentReceipt` or `null` for a missing order; a read
failure throws, so never interpret it as an unpaid order. `getPayments()` lists
only successful payments with `{ payments, nextCursor }`. Each receipt has
`id`, `orderId`, `title`, `description`, `amountCoins`,
`priceDisplayUsdCents`, `status`, `failureCode`, `createdAt`, `paidAt` and
`expiresAt`. All timestamps are ISO strings; `paidAt` is null until paid.

Payments require a signed-in player in a published game. On the Genex game page
the platform opens a sheet outside the game frame and releases the game's
pointer lock. On the game's own address the SDK opens a separate platform
window; call directly from a click or tap. Local test mode and the native app
do not support payments. Older platforms without this endpoint return a
failure; the SDK does not silently create a catalog item instead. Existing
`getShop()` / `buy()` / entitlement APIs remain available for catalog games.

## Sell catalog items

`getShop()`, `buy()` and the entitlement calls predate 0.34.0; the store fields
below are SDK **0.34.0+**. Items come from `genex shop add` (or, made by another
creator, from `genex items add`). The game reads the catalog and never writes it
or sets a price.

```ts
import { getShop, buy, getEntitlements, consumeEntitlement, ItemState } from '@genex-ai/embed-sdk';

// Every boot: deliver what the player owns. Skip a skuId this game does not know.
const applyOwned = async () => {
  for (const owned of await getEntitlements({ excludeConsumed: true })) {
    if (!knowsItem(owned.skuId)) continue;
    if (owned.skuType === 'durable') {
      applyItem(owned.skuId); // owned forever: apply on every boot, never consume
      continue;
    }
    // A consumable: consume FIRST, then apply, and only if this call consumed it.
    const { alreadyConsumed } = await consumeEntitlement(owned.id);
    if (!alreadyConsumed) applyItem(owned.skuId);
  }
};
await applyOwned();

for (const item of await getShop()) {
  const card = drawCard(item.name, item.iconUrl, item.priceCoins, item.priceDisplayUsdCents);
  if (item.state === ItemState.Draft) card.badge('New'); // the owner's staging build only
  card.onclick = async () => {
    const result = await buy({ skuId: item.id }); // first await in the click
    if (result.status === 'succeeded' || result.status === 'already_owned') await applyOwned();
    if (result.status === 'insufficient_balance') showNotEnoughNex(); // nothing was charged
  };
}
```

`knowsItem`, `applyItem`, `drawCard` and `showNotEnoughNex` are your game
code. `ShopItem` gains optional `description`, `modelUrl`, `tags`, `shared`,
`homeGame` and `state`; `Entitlement` gains optional `shared`, `iconUrl`,
`description` and `tags`. An older platform sends none of them, so read each as
possibly absent. `shared` means the author lets other games use the item, or
it reached this game through an allowance, so this game's own shareable items
are `shared` too. `homeGame` is sent for every item, this game's own included:
to tell another game's item, compare `homeGame.slug` with your game's slug (the
one you passed to `initEmbed`). The player may have bought such an item in
another game, and this game decides how it looks and what it does. Tags are
search words, never a type. Show `priceDisplayUsdCents` beside every Nex
price. `buy()` resolves `already_owned` when the player already owns the item,
and `insufficient_balance` when they were short of Nex at Confirm; nothing is
charged either way. An SDK before 0.34.0 reports both as `failed`. A durable is
applied on every boot and never consumed; a consumable is consumed with
`consumeEntitlement(id)` before its effect is applied, once.

## Generate during play

Runtime generation requires a signed-in player in a published game and an
enabled Genex runtime service. Each player approves their own payment on Genex.
The game never handles an OpenRouter key or confirms a charge itself.

**Test builds.** On the build `genex preview` ships, the game's OWNER can use
every call below before any player sees it: the same approval sheet (marked
"test build"), the same terms, billed to the owner's own credits or plan. Anyone
else signed in on a test build, and every guest on any build, is refused with
`player_wallet_required`; `waitForPlayer().guest` tells the two apart, and from
SDK 0.29.0 `generationErrorMessage('player_wallet_required')` names both.

```ts
import { generate, getGenerationModels } from '@genex-ai/embed-sdk';

// After initEmbed() and player sign-in, populate your model picker from Genex.
// The list is featured-first: show the featured models unless the user asked to
// see more, and never a label that differs from the model you bill.
const { models, featuredCount } = await getGenerationModels();
const shortlist = featuredCount ? models.filter((m) => m.featured) : models;
const model = shortlist[0];

generateButton.addEventListener('click', async () => {
  if (!model) return;
  const result = await generate({
    modelId: model.id,
    maxCredits: 5, // This call's ceiling in the player's credits — benchmark it (genex llm bench).
    prompt: 'Invent a friendly creature. Return its name and color as JSON.',
    outputFormat: 'json',
    schema: {
      type: 'object',
      properties: { name: { type: 'string' }, color: { type: 'string' } },
      required: ['name', 'color'],
      additionalProperties: false,
    },
    allowExternal: true,
  });
  if (result.status === 'succeeded') {
    // Validate the shape your game expects before rendering it as data.
    showCreature(result.output);
  }
});
```

Call `generate()` directly inside the click handler: a standalone game must
reserve a confirmation popup before asynchronous work. Embedded games ask the
trusted Genex parent to show its modal. Native WebViews return
`native_unsupported`; a dev server (local test mode) returns
`local_test_unsupported` unless you practise there, below.

### Practise on your dev server

On `localhost` there is no player, no wallet and no Genex sheet, so model calls
answer `local_test_unsupported`. To watch them work before you publish, run the
practice helper beside your dev server and open the game with the key it prints:

```bash
npx genex llm practice
# genex llm practice listening on 127.0.0.1:41234 — open your game on its dev server with ?genex_llm_practice=41234.<token>
```

With that key in the page's URL, `getGenerationModels()`, `generate()`,
`generateStream()`, `judge()`, `requestSpendGrant()`, the budget helpers and the
voice calls (`getVoiceCatalog()`, `transcribe()`, `speak()`) are
answered by the helper on your machine, in the same shapes, statuses and error
codes the published lane returns, so the code you write against it runs
unchanged when published. Answers are made up and free: text starts with
`[practice]`, JSON is generated from your `schema`, a stream arrives in pieces,
a spoken line is a babble about as long as the real one, a recording is heard
as a stock line, and a budget is approved by the helper and counts a pretend
credit a call.
Flags stage the hard cases: `--decline`, `--limit-credits <n>`,
`--fail <code>`, `--latency <ms>`, `--calls-per-minute <n>`, and
`--answers <file>` for exact answers (`npx genex llm --help`).

Every practice result is marked — `source: 'practice'` on a generation (with
`modelProvenance: 'unverified'`), a budget, a judge answer and the model list —
and **authorizes nothing**: never grant a reward, a purchase or a score on it,
and never read it as what a real model would say or cost. The key works only on
a page served from `localhost`, `127.0.0.1` or `[::1]`; on a published or test
build it does nothing. Workflows are not practised.

`GenerateOptions` requires `maxCredits` (SDK **0.27.0+**; an integer from 1 to
1,000,000 — the call's ceiling in the player's credits; `estimateCoins`, its old
name, is still accepted as the same number), `modelId`, `prompt` (or a `messages` conversation, see
*A system instruction, a conversation and controls*), `outputFormat: 'text' | 'json'`,
optional bounded `schema`, `maxOutputTokens` (SDK **0.28.0+**, see *How long a
call may be*), `allowExternal` (default false), `idempotencyKey`,
`timeoutMs` (default twenty minutes since 0.28.0; ten before) and `grantId` — a standing budget the player
already approved, which removes the popup entirely (see *Standing budgets*). Reuse an idempotency key only for the same
operation; store it if you need retries to survive a reload. Only models returned
by Genex are accepted. This first adapter generates text and JSON, including
creature descriptions, dialogue, rules and other structured game data.

### How long a call may be

SDK **0.28.0+**. A call's size is the stand's, served by
`getGenerationModels()` as `limits`: `maxPromptBytes` and `maxSchemaBytes`
(UTF-8 bytes), `defaultOutputTokens` (the answer's budget when you name none),
`maxOutputTokens` (the most you may ask for) and `maxOutputBytes` (the answer,
JSON-encoded). Read them; do not copy numbers into the game. A game that writes
long answers — generated code, a whole scene — asks for room:

```ts
const { limits } = await getGenerationModels();
const reply = await generate({
  ...request,                                   // modelId, prompt, outputFormat
  maxOutputTokens: Math.min(24_000, limits?.maxOutputTokens ?? 24_000),
  maxCredits: benchmarkedCeiling,               // must FUND that length
  grantId,
});
```

`maxOutputTokens` is a ceiling, not a purchase: the call is quoted on it, and
the answer gets only as many tokens as `maxCredits` funds (the ceiling also
buys the length). Under a budget the call's ceiling still may not pass the
`perCallMaxCredits` the player approved. Benchmark with the same
`maxOutputTokens` (`developmentGenerate({ request: { maxOutputTokens } })`).
Over a limit the call fails before anything is quoted or charged:
`prompt_too_large`, `schema_too_large` or `output_tokens_too_large`; a malformed
`maxOutputTokens` is `invalid_max_output_tokens` before the network. The server
gives a call time in proportion to the output it may write (minutes for the
longest answers), so the default wait is twenty minutes; answers that take
minutes are best streamed (`generateStream()`).

### A system instruction, a conversation and controls

A call may be more than one prompt: your game's own `system` instruction, a
`messages` conversation, and controls for the model.

```ts
const reply = await generate({
  modelId, outputFormat: 'text', maxCredits: benchmarkedCeiling, grantId,
  system: 'You are Marn, the gate guard. Short, wary answers.',
  messages: history,              // [{ role: 'user' | 'assistant', content }, …]
  prompt: playerLine,             // the last user turn
  temperature: 0.8,
  reasoningEffort: 'low',
  cacheSystem: true,
});
```

- `messages` are `user` / `assistant` turns of plain text, alternating from
  `user`. With a `prompt` they end on an assistant turn (the prompt is the last
  user turn); without one they end on a user turn. Anything else — another
  role, a content part, an extra key — is `invalid_messages`, refused before
  the popup and the network.
- `temperature` (0–2), `topP` (0–1), `stop` (a few short strings), `seed` and
  `reasoningEffort` (`'none' | 'low' | 'medium' | 'high'`) each need a model
  that takes them: `getGenerationModels().models[i].controls` lists them (and
  `reasoningEfforts` the values), and one the model does not list is
  `unsupported_parameter` — nothing is charged. Reasoning tokens count against
  the answer's length: if a thinking model is cut off (`provider_token_limit`),
  ask for `'low'` or `'none'`, or a larger ceiling.
- `cacheSystem: true` marks a long, unchanging `system` as a cacheable prefix
  where the vendor needs to be told; it does nothing elsewhere. Calls are billed
  as used, so a cached read simply costs less.
- Everything you send — prompt, system and every turn — fits
  `limits.maxPromptBytes` together, and is part of what the call costs:
  benchmark the real call (`genex llm bench --system … --messages …`).

**It works on every stand.** A stand accepts these fields when
`getGenerationModels().features?.messages` is `true`. Where it is not — an
older stand, or one with the feature off — the SDK still runs the call: it
folds `system`, `messages` and `prompt` into one prompt and drops the controls.
`foldGenerationRequest({ system, messages, prompt })` returns that exact text
(`Instructions:` … `Conversation:` … `Answer the last User message as the
Assistant.`); it is also what a player's own Claude or ChatGPT plan is handed,
where the controls are likewise not used (`ignoredControls` on the view says
which). Do not reuse an idempotency key across the two shapes.

SDK **0.21.0+** returns the execution `status`, optional `generationId`, and
`output` plus `source` on success. Cancellation is a normal `canceled` result,
but it does not imply that consumed work was free. `pending` with
`error: 'wait_timeout'` means the SDK stopped waiting; it does not cancel or charge
again. Persist `generationId` and resume with `waitForGeneration(id)`, or inspect
the current server state with `getGeneration(id)`. Results also carry the
server's `billingStatus: 'pending'|'final'`, `currency`, `chargedCredits`,
`reservedCredits`, `maxCredits`, `chargedDisplayUsdCents` and
`reservedDisplayUsdCents` when available, including on failures (`chargedCoins`
and `reservedCoins` stay present, and 0, on a credit receipt, for code written
before credits). These USD amounts use the frozen credit value;
never derive them from an estimate or the current catalog. An execution can end
while billing remains pending. `waitForGeneration()` waits for execution;
continue reading `getGeneration(id)` for later billing settlement. Missing
receipt fields mean unavailable information, not zero cost.

**In-game calls are paid from the player's Genex credits and billed as used.**
The Genex modal shows the game, the frozen request and "billed as used, up to N
credits" with its USD equivalent before approval. New quotes carry
`quote.billingPolicy: 'metered-credits-v1'`, `kind: 'metered'`, `currency:
'credits'` and `quote.maxCredits` — the call's quoted maximum with the Genex
fee, never above your `maxCredits`. Approval holds that many credits; when the
call settles it is charged its REAL model cost plus the Genex fee, rounded up
to a whole credit (so a very small one-time call costs one credit), and the rest
is released. Model work that fails or is canceled is still charged for what it
used; a request the provider refused before any work, or verified zero model
cost, is free. `maxCredits` is a ceiling, not a price: it caps what one call
may reach and funds how long its answer may be. Every Genex API model needs a
positive ceiling, including Gemini and GLM. A player who has not verified their
email is refused (`credits_unverified`), one short of credits sees
`insufficient_credits`, and Genex may pause paid generation platform-wide
(`generation_paused`). Personal funding chosen in the trusted approval modal
costs nothing on Genex. Quotes issued before 0.27's server change — `declared-v1`,
a fixed Nex price per started attempt — keep their terms.

The provider hard budget is derived from that ceiling after the frozen platform
fee, then capped by operator limits. Output is clipped to remaining funding;
an input that cannot fit is refused before a call. Unresolved provider expense
keeps billing pending and the reservation held until verified. The trusted UI
must acknowledge the quote's exact `billingPolicy` at confirmation; an old UI
cannot approve new terms. Previously issued `consumed-v1` quotes keep actual-
usage billing and quotes without a policy keep their original promise.
Already-approved zero-price API requests retain their saved terms. An old
unconfirmed zero-price API quote needs a fresh price review before Nex approval;
never silently replace its price or start a paid request during recovery.

With `allowExternal: true`, Genex can offer the configured personal plan matching
the selected model alongside credits: Claude for `anthropic/` models, ChatGPT for
`openai/` models, and neither for other models. This choice appears only in the
trusted Genex approval modal; never add a "Your Plan" model row in the game.
Each personal choice costs nothing on Genex and its own plan and usage limits apply.
New quotes freeze the matching choices; connector metadata stays server-owned.
Old unapproved quotes are narrowed to the matching provider before confirmation;
approved personal requests retain their connector for recovery. Once chosen,
funding never switches providers or falls back to paid generation. Historical
personal-only offerings never gain free Nex execution. Genex neither collects
nor hosts subscription credentials.

`source: 'external'` means user-supplied output, not proof that a particular model
generated it; `modelProvenance: 'unverified'` makes that explicit. Treat every generated output as data. Never execute returned code
or use a claimed model/source as authority to mint Nex, rewards or items.

## Standing budgets

SDK **0.24.0+**. A one-time `generate()` asks the player once per call. When a
feature calls the model continuously — a thinking NPC, a director rewriting
the next encounter — ask for a **standing budget** instead: the player approves
once, sets their own limit on a Genex slider, and the game then calls the model
with no popup at all until the limit, a stop, or the budget's expiry.

```ts
import { requestSpendGrant, generate, getSpendGrant, stopSpendGrant, generationErrorMessage } from '@genex-ai/embed-sdk';

let grantId: string | undefined;

// Call it from the click, before awaiting: the approval surface is reserved
// synchronously, exactly like generate().
talkButton.addEventListener('click', async () => {
  if (!grantId) {
    const budget = await requestSpendGrant({
      models: [model.id],
      perCallMaxCredits: 8,      // Hard ceiling per call. The server refuses a call asking more.
      perCallEstimateCredits: 2, // The honest per-call estimate, benchmarked first.
      disclosure: { periodLabel: 'minute', estimatedCallsPerPeriod: 4, estimatedCreditsPerPeriod: 8 },
      maxConcurrent: 2,
      idempotencyKey: 'npc-conversation-budget',
    });
    if (budget.status !== 'active') return showNotice(generationErrorMessage(budget.error));
    grantId = budget.grantId;
  }
  const reply = await generate({ ...request, grantId });
  if (reply.status === 'succeeded') applyGeneration(reply);
  else showNotice(generationErrorMessage(reply.error));
});
```

`requestSpendGrant()` resolves `active` once the budget can serve calls,
`canceled` when the player closes the sheet or stops it, `expired` when the
approval window passes, `pending` with `error: 'wait_timeout'` when the SDK
stopped waiting (the sheet may still be open), and `failed` with a server code.
The successful result carries `grantId` and the full server `grant` view.

**One live budget per player per game, and the newest approval wins.** Genex
never runs two budgets of one game for one player (per payment door). If you
ask while one is already running, the Genex sheet tells the player before they
approve that the new budget replaces the running one (and what it has used);
approving it stops the old budget and starts the new one in one step. Calls
the old budget already started still finish and are charged to it; a game
still holding the old id is refused `grant_stopped`, and `getSpendGrant(oldId)`
reads `stopped` with `stopReason: 'replaced'`. So don't ask every session —
reuse the running budget first (SDK **0.31.0+**):

```ts
import { getActiveSpendGrant } from '@genex-ai/embed-sdk';

// On boot, or after `grant_stopped`: the player's live budget in THIS game.
const running = await getActiveSpendGrant(); // RuntimeGrantView | null
if (running) grantId = running.id;
else grantId = (await requestSpendGrant(budgetRequest)).grantId; // from a click
```

`getActiveSpendGrant()` (SDK **0.31.0+**) returns the same view as
`getSpendGrant(id)`, or `null` when the player has no live budget in this game.
"Live" means it can run calls now or once its reason clears (`active`,
`suspended_insufficient_funds`, `waiting_for_plan`); a stopped, expired or
used-up budget is `null`, like one that never existed. It is scoped by the
player's token to this player and this game, so it never finds another game's
budget or another player's. A guest rejects with `no_player_session`, and any
other refusal rejects with the server's code, like `getSpendGrant()`. It is a
read: it never asks the player anything, so a game may call it on boot with no
click behind it — and, since only `requestSpendGrant()` needs a click, the one
prompt a returning player sees is the one their running budget does not cover. The development lane (`@genex-ai/embed-sdk/development`) has
no budgets, so there is no counterpart there.

`generate({ grantId })` runs one call under that budget. It opens **no window,
posts no parent message and needs no user gesture**, so it works from a game
loop or a timer. Every other guard is unchanged: the published game (or its
owner on a test build), a signed-in player, a trusted parent origin, and no
native or local-test surface. The
funding door was chosen once in the sheet, so `allowExternal` is ignored on a
budget call. Every call is **billed as used on the budget**: its real model
cost plus the Genex fee accrues there, and the player's credits move one whole
credit at a time as calls add up — a call's own receipt carries
`metered.chargedUsdPicos` (what it added) and `chargedCredits: 0`, and when the
budget ends any remainder is one credit. The per-call ceiling is `maxCredits`,
at most the budget's `perCallMaxCredits`.

`getSpendGrant(id)` is the readout to draw in the game: `limitCredits`,
`spentCredits`, `heldCredits` (what the budget holds for calls not settled yet,
and for a remainder under one credit), `remainingCredits`, `limitCalls`,
`callCount`, `status` and the frozen `terms` (a budget approved before credits
reports the same in `limitCoins`/`spentCoins`/…, and a credit budget keeps
those at 0). Poll it on the
cadence your HUD needs — never derive the remaining budget from your own count
of calls, and never show a figure the server did not send. Store `grantId` the
way you store a `generationId`; `getSpendGrant()` recovers the budget after a
reload, `getActiveSpendGrant()` finds it when the id is lost, and a budget
whose status is no longer live simply needs a new approval. `stopSpendGrant(id)` releases it when your feature ends. Stopping is
prospective: calls already started finish and are charged. The player has the
same lever on Genex, on every page, and theirs always outranks the game's.

**The disclosure is a promise, not a guess.** `disclosure` is what the Genex
sheet shows the player, attributed to your game — Genex prints a server-computed
worst case beside it, so an optimistic number is visible as one. Declare the
rate you actually expect, benchmark `perCallEstimateCredits` before you declare
it (see *Benchmark your own costs* below), and keep `perCallMaxCredits` a real
ceiling. The server refuses a call whose ceiling passes it
(`grant_price_unreasonable`) — that check is what replaces the popup, so a
budget is never a blank cheque. `perCallMaxCoins`, `perCallEstimateCoins` and
`estimatedCoinsPerPeriod` (before 0.27) are accepted as the same credit numbers.
The slider's bounds, the credit value, the fee and the recommended headroom all
come from the server; read them from `getGenerationModels()`
(`standingCreditGrant`, `usdCentsPerCredit`, `feeBps`,
`recommendedDeclaredHeadroomBps`) rather than typing any of them into the game.

**Handle the refusals as game states.** A budget ends for ordinary reasons and
the game should have believable copy for each:
`grant_limit_reached` (the player's limit is spent), `grant_stopped`,
`grant_expired`, `grant_not_active`, `grant_concurrency` and
`grant_rate_limited` (your own declared ceilings), `grant_insufficient_funds`
(the player's credits ran low — the budget resumes when they top up),
`credits_unverified` (verify the email on Genex), `generation_paused` (Genex
paused paid generation; retry later),
`waiting_for_plan` (a personal plan's own rate limit; it resumes by itself),
`grant_price_unreasonable`, `external_grant_active` and
`invalid_grant_limit`. `generationErrorMessage(code)` returns a player-facing
sentence for every one of these and for every one-time code as well; show it, or
write your own in-fiction line keyed off the same code. Never show the raw code,
and never treat `unknown` as failure — it means the outcome is not settled yet.

**When what was said isn't allowed.** A stand can check what a game sends to a
model and what the model answers (`(await getGenerationModels()).features?.moderation`
is `'enforce'` where it blocks; absent or `'off'`/`'log'` where it does not). A
blocked call resolves `failed` with `error: 'content_blocked'` and
`contentBlocked: 'input' | 'output'` — one-time, budget and streamed calls
alike:

```ts
const reply = await generate({ ...request, grantId });
if (reply.error === 'content_blocked') {
  // 'input': what the player (or the game) sent was refused before the model
  // ran, at no charge. 'output': the model's answer was withheld; the attempt
  // is charged like any failed one.
  showNotice(generationErrorMessage(reply.error));   // or your own in-fiction line
  if (reply.contentBlocked === 'input') clearTheTextBox();
}
```

Do not resend the same text: it will be refused again. Violence and dark themes
inside a game's fiction are not blocked. In a stream, pieces may stop arriving
before the result says so — as always, the resolved result decides what the
game keeps, never the pieces.

**The receiver pattern.** Persistence is the game's job, and it is what decides
whether a generated thing survives a reload:

- Write exactly one function, `applyGeneration(result)`, that turns an output
  into game state and saves it through the SDK's player-state API.
- In the click path, save the `generationId` (and `grantId`) into player state
  **before** awaiting, then call `applyGeneration`.
- On boot, call `waitForGeneration(savedId)` for any stored id and call the
  *same* `applyGeneration`.

One writer, two entry points: the difference between something that works once
and something that survives a reload. Validate `result.output` against the shape
your game expects before using it, always. It is data, never authority for
Nex, rewards or items.

## Budgets the game's creator pays for

A standing budget is normally the player's money, so the player approves it.
A game whose **creator** has set an allowance aside (`genex llm sponsor set`,
their own credits, for this one game) can ask for a budget the creator pays
instead — and then nobody is asked anything:

```ts
import { requestSpendGrant, generate } from '@genex-ai/embed-sdk';

// No click needed and no Genex sheet: nobody playing is paying.
const sponsored = await requestSpendGrant({
  sponsored: true,
  models: ['google/gemini-2.5-flash-lite'],
  perCallMaxCredits: 3,
});
if (sponsored.status === 'active') {
  const line = await generate({ grantId: sponsored.grantId, maxCredits: 3, modelId: 'google/gemini-2.5-flash-lite', prompt, outputFormat: 'text' });
} else if (sponsored.status === 'unavailable') {
  // The creator's allowance cannot serve this player right now. Nothing was
  // asked of the player and nothing is charged. Fall back — your choice:
  // authored content, or the player-paid request above (from a click).
}
```

- The answer is **`active`** or **`unavailable`** (`failed` only for a
  malformed request). `unavailable` carries `error`, a code:
  `sponsor_not_available` (this game has no live allowance, or the stand does
  not serve them), `sponsor_terms_mismatch` (you asked for a model or a
  ceiling the creator did not allow), `sponsor_player_limit_reached` (this
  player's allowance for today is used; it resets at 00:00 UTC),
  `sponsor_exhausted`, `sponsor_rate_limited`, `sponsor_sign_in_required` (a
  guest, where guests are not served), `sponsor_email_unverified`. A player is
  **never** switched to paying: falling back to a player-paid budget is a
  decision your game makes, in the open, from a click.
- It works on an older stand too: the SDK reads the stand's `features` (served
  by `getGenerationModels()`) and answers `unavailable` itself, without a
  network error, where sponsored budgets are not served.
- Ask for only what the game needs: `models` and `perCallMaxCredits` (and
  `judge: { enabled: true, … }`, `maxCallsPerMinute`). The limit is the
  server's — what is left of this player's day — and the pace is at most the
  creator's. The other budget options are accepted and ignored, so the same
  options object can serve the fallback.
- Asking again returns the budget already running, so ask on every load; there
  is nothing to store. `getActiveSpendGrant()` is the player's OWN budget and
  never returns a sponsored one.
- Calls then run exactly like any budget's — `generate({ grantId })`,
  `generateStream()`, `judge()` — and can still be refused: by the budget's
  own limits (`grant_limit_reached` is this player's day used up), and when
  the allowance ends (`sponsor_exhausted`, `sponsor_stopped`,
  `sponsor_expired`). Treat any of them as "fall back".
- Credits only: a sponsored budget is never offered the player's own Claude or
  ChatGPT plan, and never falls back to the player's credits.
- Guests (no account) are served only where the stand allows it
  (`features.sponsorGuests`) and the creator opted in; elsewhere the answer is
  `unavailable` with `sponsor_sign_in_required`.
## Shared AI in a multiplayer room

A server-authoritative room module can ask a model itself (`ctx.models` in
`@genex-ai/multiplayer/authority/module`): an AI referee, an NPC's decision, a
storyteller the whole room hears. It runs on the server, so no player's tab
has to stay open and no client can forge the answer. The server carries no key
and no wallet. Its calls are paid from the budgets the players in the room
**lend** it (SDK **0.37.0+**):

```ts
import { getGenerationModels, requestSpendGrant, lendSpendGrantToRoom, returnSpendGrantFromRoom } from '@genex-ai/embed-sdk';
import { connectAuthority } from '@genex-ai/multiplayer/authority';

// Only where this stand has it: ask, never assume.
const { features } = await getGenerationModels();
const shared = features?.roomCalls === true;

// From a click, as always. `shareWithRooms` adds one sentence to the sheet.
const budget = await requestSpendGrant({
  models: ['your-configured-model-id'],
  perCallMaxCredits: 3,
  disclosure: { periodLabel: 'hour', estimatedCallsPerPeriod: 60, estimatedCreditsPerPeriod: 120 },
  ...(shared ? { shareWithRooms: true } : {}),
});

const session = await connectAuthority({ room: 'my-game', name: 'Blue' });
if (shared && budget.status === 'active' && budget.grantId) {
  await lendSpendGrantToRoom(budget.grantId, session.code); // this room, this player's budget
}
```

- A budget approved **without** `shareWithRooms` can never be spent by a
  server: `lendSpendGrantToRoom()` rejects with `grant_not_shareable`. On a
  stand without room calls, `requestSpendGrant({ shareWithRooms: true })`
  resolves `failed` with `room_calls_unavailable` and shows the player nothing.
- Every call the room makes is an ordinary call of that budget: the same
  per-call ceiling, limit and pace the player approved, billed as used, on
  their receipts, marked there as asked for by the game's server.
- The room spreads its calls across the players who lent a budget. A player
  who lends nothing pays nothing, and a room nobody lends to reads `no_budget`
  in the module, which must have a rule of its own for that.
- A lend ends when the player leaves the room, stops the budget or signs out;
  `returnSpendGrantFromRoom(grantId, session.code)` ends it on a switch of
  yours. A deploy moves a seat to a new room by itself: lend again there,
  `session.on('rejoined', ({ code }) => lendSpendGrantToRoom(grantId, code))`.
- A budget on the player's own Claude or ChatGPT plan cannot be lent
  (`room_funding_unsupported`).

## Streaming replies

SDK **0.26.0+**. `generateStream()` is `generate({ grantId })` answered as it is
written: the text arrives in pieces while the model writes it, instead of all at
once after the call. Use it for **dialogue and narration** a player watches
appear — an NPC's reply, a story beat. Keep `generate()` for answers the game
only acts on as a whole (a quest object, a list), and `judge()` for decisions.

```ts
import { generateStream, generationErrorMessage } from '@genex-ai/embed-sdk';

const reply = await generateStream({
  ...request,                          // the same options generate() takes
  grantId,                             // required: only a standing budget streams
  onDelta: (_piece, soFar) => bubble.setText(soFar),
});
if (reply.status === 'succeeded') applyGeneration(reply);   // the answer
else showNotice(generationErrorMessage(reply.error));
```

It resolves to **the same result `generate()` gives** — status, output, receipt
— and that result, not the pieces, is the answer. Pieces are provisional: a call
can still fail after text has arrived (the model broke off, or a JSON answer
did not match the schema), so let the resolved status decide what the game
keeps. It is billed exactly as a budget `generate()` call is — as used, on the
budget — whether it succeeds, fails, or the player walks away mid-sentence.

For `outputFormat: 'json'`, `onPartialField(name, partialText)` reports the
**first top-level string property of `schema`** as far as the model has written
it — put the NPC's line first in the schema and it can appear word by word while
the rest of the object is still arriving. The object itself is parsed and
checked against the schema only once it is complete.

- **Grant-only.** Without `grantId` it resolves `failed` with
  `stream_requires_grant` before the network: a one-time request waits on the
  player's approval sheet, so there is nothing to stream. Every other guard is
  a budget `generate()`'s — production play, a signed-in player, a trusted
  parent, no popup and no user gesture — and so are the refusals
  (`grant_concurrency`, `grant_limit_reached`, …). A stream holds one of the
  budget's `maxConcurrent` slots until it has settled.
- **Sometimes it arrives whole.** A call the stand cannot start at once, a
  retry of a call already running (the same `idempotencyKey`), or a budget on
  the player's own plan is answered in one piece: the SDK waits for it the way
  `generate()` does and calls `onDelta` once with the whole text.
- **`signal` stops the reading, not the call.** The model still finishes and the
  call is charged; the result is `pending` with `stream_aborted` and the
  `generationId` — `waitForGeneration(generationId)` recovers the answer. A
  dropped connection is recovered the same way, automatically: Genex keeps
  reading the model's reply after a client leaves and settles it either way.

The wire, for other clients: `POST /api/runtime/grants/:id/generations/stream`
with the embed token as a bearer answers `text/event-stream` — `start`
`{ generationId }`, `delta` `{ text }` (batched, at most every ~50 ms) and a
final `done` carrying the same view `GET /generations/:id` returns. EventSource
cannot send a POST or the token, so the SDK reads `fetch()`'s body.

## Judge during play

SDK **0.25.0+**. `generate()` writes; `judge()` decides. A game that needs to
KNOW something about its own state — which mood the player is in, how
threatening a scene is on a scale, whether an NPC is lying — asks the budget's
classifier typed questions and gets calibrated probabilities back, typically in
about a third of a second. It writes no prose and invents no numbers, which is
exactly what makes it a steadier referee than a chat model asked to classify.

It is **grant-only** and **billed as used**, on the same budget as its
generations: a call costs a small fraction of a credit, so it is never charged
a credit of its own. Calls add up on the budget, and a whole credit is taken
each time they reach one; when the budget ends, a remainder is one credit and
anything still held goes back. Ask for it when you request the budget:

```ts
import { requestSpendGrant, judge, generationErrorMessage } from '@genex-ai/embed-sdk';

const budget = await requestSpendGrant({
  models: [model.id],                 // or [] for a judge-only budget
  perCallMaxCredits: 8, perCallEstimateCredits: 2,
  disclosure: { periodLabel: 'minute', estimatedCallsPerPeriod: 4, estimatedCreditsPerPeriod: 8 },
  judge: { enabled: true, estimatedCallsPerPeriod: 30 },  // honest checks per period
});

const verdict = await judge({
  grantId: budget.grantId!,
  state: { npc: 'Mara', said: 'I never touched the key', evidence: ['key in her pocket'] },
  questions: {
    lying: { type: 'noul', instructions: 'Is the NPC lying about the key?' },
    mood: { type: 'choice', instructions: 'What is the NPC\'s mood?',
      criteria: { calm: 'Relaxed and cooperative', defensive: { what: 'Guarded, deflecting', not_for: 'Openly hostile' } } },
    threat: { type: 'score', instructions: 'How dangerous is the NPC right now?', criteria: ['harmless', 'wary', 'dangerous'] },
  },
});
if (verdict.status === 'succeeded') {
  const lying = verdict.answers!.lying;          // { type: 'noul', noul: 0.87 }
  if (lying.type === 'noul' && lying.noul > 0.7) accuse();
} else showNotice(generationErrorMessage(verdict.error));
```

The sheet tells the player the game also uses a fast classifier billed as used,
with Genex's own worst case for your declared calls per period beside your
estimate. Up to 64 questions per call: `choice` (2–255 named options, each a
description or `{ what, not_for?, examples? }`), `score` (2–10 levels, lowest
first) and `noul` (yes/no, `criteria: { true, false }` optional); every text
field is at most 2000 characters and `state` any JSON up to 96 KB. Each answer
has the type its question asked: `{ choice, probabilities }`,
`{ score, probabilities }` or `{ noul }` (a probability, not a boolean — pick
your own threshold).

`judge()` needs the budget and applies every guard a budget `generate()` does;
it opens no window. The answer arrives in the same response; reuse an
`idempotencyKey` to retry the same call without paying twice. A call that times
out (`timeoutMs`, 1000–20000) is `unknown` and billed at its maximum, because
the work may have run. The refusals to handle as game states:
`judge_requires_grant` (no budget), `judge_not_enabled` (the budget was approved
without the judge — request a new one), `judge_requires_credits` (and, on a
budget approved before credits, `judge_requires_coins`),
`judge_period_limit` (the checks reached the per-period ceiling the player was
shown — it rolls, so try again shortly), `judge_busy` and `judge_paused` (the
platform's, retry later), `request_too_large` (state and questions over the
byte bound), and every budget code above — `grant_concurrency` now also means
"fits once calls in flight land", never an ended budget. The receipt is on `verdict.billing` (`chargedCredits` and `chargedCoins` are
always 0; `chargedUsdPicos` is what this call added; `billingPolicy` is
`metered-credits-v1`); the budget's `spentCredits` and `heldCredits` are the
numbers to show.

Benchmark on your own credits with `developmentJudge()` from
`@genex-ai/embed-sdk/development` (same shape, `{ maxCredits, request }`). It is
billed one whole credit a call — a player's budget, which meters, spends far
less for the same calls.

## Voice

SDK **0.38.0+**. The game can **hear the player** and **talk back**. `transcribe()` turns a
recording into words; `speak()` says a line in one of Genex's voices, streamed
while it is made; `createSpeaker()` plays lines back to back, and can speak a
model's reply while `generateStream()` is still writing it. Each is a call
under a standing budget, billed as used on its meter like `judge()` (never a
credit of its own), so voice is **grant-only**: ask for it when you request the
budget. A voice budget is paid from the player's Genex credits, and the sheet
names every company the player's voice or the game's lines are sent to.
**Genex stores no audio**: a recording is passed to the transcription provider
and dropped, and a spoken line is streamed and never kept.

```ts
import { getVoiceCatalog, requestSpendGrant, createVoiceRecorder, transcribe, generateStream, createSpeaker,
  generationErrorMessage } from '@genex-ai/embed-sdk';

const catalog = await getVoiceCatalog();
if (!catalog.enabled) return useTypedInput();       // no voice here: typing still works

// From the player's click, as every budget request.
const tier = catalog.speech.models[0]!.tier;         // tiers and voices come from the catalog
const voice = catalog.speech.voices.find((v) => v.tiers.includes(tier))!.id;
const budget = await requestSpendGrant({
  models: [model.id],
  perCallMaxCredits: 8, perCallEstimateCredits: 2,
  disclosure: { periodLabel: 'minute', estimatedCallsPerPeriod: 4, estimatedCreditsPerPeriod: 8 },
  voice: {
    speech: { tiers: [tier], estimatedCharactersPerPeriod: 1200 },   // the game speaks
    transcription: { estimatedSecondsPerPeriod: 60 },                // the game listens
  },
});
const grantId = budget.grantId!;

const recorder = createVoiceRecorder({ onLevel: (level) => micMeter.set(level) });
const speaker = createSpeaker({ grantId, voice, maxCharacters: catalog.limits.speech.maxCharacters,
  onLineStart: (line) => subtitle.show(line.text),
  onLineEnd: (line) => { if (line.error) showNotice(generationErrorMessage(line.error)); } });

talk.onpointerdown = () => recorder.start().catch((error) => showNotice(generationErrorMessage(error.code)));
talk.onpointerup = async () => {
  const audio = await recorder.stop().catch(() => null);  // `not_recording`: the start was refused
  if (!audio) return;
  const heard = await transcribe({ grantId, audio });
  if (heard.status !== 'succeeded') return showNotice(generationErrorMessage(heard.error));
  if (!heard.text) return;                              // nobody spoke
  await generateStream({ grantId, modelId: model.id, prompt: heard.text, outputFormat: 'text', maxCredits: 8,
    onDelta: (piece) => speaker.feed(piece) });          // each sentence is spoken as it closes
  await speaker.end();                                  // the rest, then wait until it has played
};
```

- **Cast from the catalog.** `getVoiceCatalog()` lists the voices (a one-line
  description to cast from, a gender, and the tiers that can speak each), one
  speech model per tier (`premium`, `standard`, `economy`: a game names a
  tier, never a vendor), the transcription models, the limits (characters per
  line, seconds per recording) and estimated prices. Never type a voice id or a
  tier from memory. It answers `{ enabled: false }` wherever voice cannot run (a
  stand without it, local test mode without the practice helper, the app, an
  untrusted frame, no player) and never throws. Keep typed input as the
  fallback: a player may refuse the microphone, have none, or play where voice
  is off.
- **Push to talk.** `createVoiceRecorder({ maxSeconds?, onLevel?, deviceId? })`:
  `start()` on the press asks for the microphone, `stop()` on the release
  resolves a 16 kHz mono WAV `Blob`, `cancel()` throws it away. It stops itself
  at `maxSeconds` (default 30, at most 60) and the next `stop()` returns that
  recording. A failure rejects with `error.code` `microphone_denied`,
  `microphone_unavailable` or `not_recording`. The microphone and the audio
  graph are let go on stop, cancel and the cut-off. On its Genex page a game is
  given the microphone only when its build declares it: add
  `"genex": { "capabilities": ["microphone"] }` to `package.json`.
- **`transcribe({ grantId, audio, language?, model?, idempotencyKey?, signal? })`**
  takes one 16-bit PCM WAV (anything else is `audio_invalid`, before the
  network) and resolves `text` (`''` when nobody spoke), `language`,
  `durationMs` and `billing`. Reuse `idempotencyKey` to retry the same recording
  without paying twice; `pending` with `wait_timeout` means that call is still
  running: send it again with the same key to read its answer.
- **`speak({ grantId, text, voice, tier?, style?, language?, onStart?, onAudio?, signal? })`**
  streams 16-bit PCM (24 kHz mono; `onStart` names the format) and resolves the
  line's receipt with all of its audio (`audio`, `wav()`). A spoken line is
  never replayed: its key is used once, and a reused one is
  `idempotency_conflict`. A stream that is cut resolves `unknown` with
  `provider_outcome_unknown` and the audio that arrived; `signal` stops the
  reading (`request_aborted`), and the line is still made and charged.
- **`createSpeaker({ grantId, voice, tier?, style?, language?, onLineStart?, onLineEnd?, maxCharacters? })`**
  queues lines (`say(text)`) or a streamed reply (`feed(delta)` then `end()`),
  one request at a time and in order, each made while the one before it plays,
  so speech has no gaps. A line past `maxCharacters` is split at sentence ends,
  then at spaces. A line that fails (`grant_limit_reached`, `voice_busy`, …) is
  reported through `onLineEnd` and the queue moves on; `stop()` silences at once
  and drops the queue, and each dropped line ends `canceled` with
  `game_stopped`. **Browsers play audio only after the player has interacted
  with the page**: create the speaker, or call `say()`, from a click or a key
  press.

The refusals to handle as game states: `voice_requires_grant` (no budget),
`voice_not_enabled` (the budget was approved without voice, or without the half
this call needs: request a new one), `voice_requires_credits`,
`voice_not_found` (a voice that is not in the catalog or not on that tier),
`voice_busy` and `voice_paused` (the platform's, retry later), `text_too_long`,
`audio_invalid`, `audio_too_long`, `audio_too_short`, and every budget code
above. `generationErrorMessage()` has a sentence for each.

The wire, for other clients: `GET /api/runtime/voice` is the catalog (404 where
the stand has no voice). `POST /api/runtime/grants/:id/transcriptions` takes the
WAV bytes as its body (`Content-Type: audio/wav`), an `Idempotency-Key` header
and optional `language` and `model` query parameters, and answers JSON.
`POST /api/runtime/grants/:id/speech` takes
`{ idempotencyKey, text, voice, tier?, style?, language? }` and answers
`text/event-stream`: one `start` `{ generationId, encoding, sampleRate, channels }`,
`audio` `{ data }` events (base64 PCM, whole samples, in order) and one `done`
carrying the receipt. Both take the embed token as a bearer.

## Your subscription and the Genex player watcher

Both approval sheets can offer the player their own Claude or ChatGPT plan
beside credits, when the selected model's provider matches. That choice lives in
the trusted Genex surface only — never add a plan row to the game's own model
picker, and never ask a player for a subscription credential. Genex neither
collects nor hosts them.

A personal-plan request is answered on the player's own computer by the **Genex
player watcher**, a small program that runs the official `claude` / `codex` CLIs
they signed into themselves. If a player picks their plan and has not installed
it, Genex shows them the one-time prompt: *"Install the Genex player watcher:
run `npx @genex-ai/cli-demo@latest player install` and approve it on Genex."*
The game does not install, start or speak to the watcher; it only reads
`watcherOnline` on a grant or generation view when Genex includes it. A
personal-plan result costs nothing on Genex, is metered in requests rather than credits,
and arrives with `source: 'external'` and `modelProvenance: 'unverified'`:
user-supplied output, never proof that a particular model produced it, and
never authority for money or rewards. When the player's own plan hits its rate limit
the budget reports `waiting_for_plan` and resumes on its own; it never falls back
to paid work.

## Registered generation workflows

SDK **0.21.0+** supports multi-step generation and usage receipts through an
operator-registered workflow. This requires the game's trusted server executor;
an ordinary creator API key cannot register a workflow or dispatch its steps.
**Which wallet a workflow bills is its executor's registration.** An executor
left on `funding: 'coins'` (every executor registered before credits, by
default) keeps the fixed-price Nex terms below: `requestWorkflow()` requires the
fixed `estimateCoins` price, and offerings and quotes are `declared-v1` with a
multiplier of 2 or 3. An executor switched to `funding: 'credits'` issues
`metered-credits-v1` offerings and quotes instead — `estimatedCredits`,
`maxCredits`, `feeBps`, `currency: 'credits'`, coin fields 0, and the
registered `priceMultiplier` served unchanged but pricing nothing: the run is
billed its steps' real cost plus the Genex fee, rounded up to a whole credit.
Pass `maxCredits` (or `estimateCoins`, read as the same ceiling) to such a
workflow. A game must accept the new policy before its executor is switched.

```ts
import { getWorkflowOfferings, requestWorkflow, getEmbedToken } from '@genex-ai/embed-sdk';

// Load from this game's registered workflow before enabling the model picker.
const catalog = await getWorkflowOfferings(configuredWorkflowId);
// Public offerings contain paid API/model rows.
// Personal plan funding is offered only by the trusted Genex approval modal.
// Keep the complete selected offering: availability, funding, model and prices.
renderModelPicker(catalog.offerings);

createButton.addEventListener('click', async () => {
  // Save the selected offering, exact input and benchmarked fixed price together.
  const { offeringId, input, estimateCoins, idempotencyKey } = pendingCreation;
  const approval = await requestWorkflow({
    workflowId: catalog.workflowId, offeringId, input, estimateCoins, allowExternal: true, idempotencyKey,
  });
  if (approval.generationId) saveGenerationId(approval.generationId);
  if (approval.status !== 'authorized' || !approval.generationId) return;
  // Application-specific endpoint: the game backend verifies and claims the
  // approved Genex run, binds it to one durable job, and enqueues its executor.
  await enqueueApprovedWorkflow({
    generationId: approval.generationId, embedToken: getEmbedToken(), input,
  });
});
```

Call `requestWorkflow()` directly from the click, before an earlier `await`, so
the SDK can reserve the standalone popup. It returns **approval**, not the
finished creature: `{ status: 'authorized'|'canceled'|'expired'|'failed'|'pending',
generationId?, funding?, error? }`, plus available billing receipt fields.
Waiting for completion before the backend
claims and enqueues the run would deadlock. Authorized replay also covers an
already-completed run, allowing the backend to recover the same job or artifact.
Personal-provider instructions remain open after authorization.

`input` is `{ operation: 'create'|'refactor', description, bundleId, creatureId?,
revisionDigest? }`; refactors require both creature identity and its revision
digest. Persist this input, offering and idempotency key before submission; reuse
them only for the same operation after sign-in or reload. Persist the returned
generation ID. Read with `getGeneration(id)` and wait with
`waitForGeneration(id)` after enqueueing. A wait timeout does not cancel work.
Recovering local state never starts a fresh charge without another player click.
Read a fresh embed token when sending an approved run to the game backend; never
persist or log the token.

On a COIN executor, the catalog's `estimatedCoins` and `priceCoins` are suggested price aliases,
and its maximum describes operator limits. Choose the game's fixed attempt price
after development benchmarks, pass it as `estimateCoins`, and show Nex plus USD.
The player's final approval always uses the server quote. Preserve the selected
model, bundle, funding, availability and operator-owned tariff; the game cannot
change provider prices, dispatch costs or settlement.

For a coin executor's new public workflow quotes, `maxCoins` is the same fixed amount as
`priceCoins`, not a promise to bill actual usage. The operator-owned multiplier
(2 or 3, default 3) determines how much model work that fixed price can fund.
The whole started attempt is charged once, including failed or canceled work;
no model work is zero and unknown expense keeps the hold pending. Only the
selected model is admitted. The trusted executor validates and delivers the
artifact; the browser cannot settle it.

Use `resumeWorkflow(generationId, { timeoutMs? })` directly from a click to
reopen a saved approval. It reads the original request without creating a quote
or requiring a new price, including pre-0.21 consumed and legacy approvals.
Use `requestWorkflow()` with `estimateCoins` (a coin executor) or `maxCredits` (a credit executor) for new operations.

Legacy quotes without `billingPolicy` retain their original fixed-price and
refund terms. Never replace a saved quote's policy with the current catalog's
policy, infer a missing multiplier, or reprice an approved operation.

All API-backed Genex offerings are paid, including `google/gemini-3.8-flash` and
`z-ai/glm-5.3-flash`. Airena's free access to those models is game-funded through
its own direct OpenRouter path, outside the Genex runtime API.
Personal Claude/ChatGPT funding choices in the Genex approval modal cost
**0 Nex** and use the player's own account through Genex-owned
MCP connectors. Claude uses `/player/mcp`; ChatGPT uses `/player/chatgpt/mcp`.
ChatGPT connector availability depends on account and workspace policy. One
external request may be active per player across both providers. Follow the
trusted instructions to fetch and submit each exact stage and attempt; no
subscription credentials pass through the game and no paid fallback is allowed.
Submitted results remain user-supplied; the executor must validate them before
delivery. Both APIs restrict personal funding to the selected model's provider.

These workflow endpoints still require signed-in production play, including
personal funding. Airena's sponsored direct guest path is separate;
do not weaken the workflow's player/session checks to reproduce it.

The [runtime API contract](../../CLI_INTEGRATION.md#10-player-funded-runtime-generation)
describes both APIs, executor authorization, recovery and connector endpoints.


## Benchmark your own costs on the server

`npx genex llm bench` is the CLI door onto this lane: it runs the real model
against your own credits, reports what it actually cost and charged, and
recommends the per-call ceiling to declare. Reach for the API below when you want the samples in your
own script.

SDK **0.21.0+** provides `@genex-ai/embed-sdk/development`. Use it only in a
local Node script or trusted server with your own full creator bearer credential
and an owned `projectId`. It needs no production play token and cannot choose a
player wallet. Restricted API keys and personal-only offerings are refused.
Keep the credential out of game code, browser environment variables and logs;
the subpath is disabled for browser resolution and rejects browser execution.

`maxCredits` (SDK 0.27.0+; `maxCoins` is the same number under its old name) is
an explicit positive maximum from your own credits. Development uses
`metered-credits-v1`: actual model usage plus the Genex fee, rounded up to a
whole credit per call, including failed usage, up to that maximum (a workflow
whose executor still bills Nex uses `consumed-v1` on your Nex wallet).
Gemini/GLM models are paid too. Actual zero cost is free; unknown expense
remains held. No personal or paid fallback occurs.

```ts
import { developmentGenerate } from '@genex-ai/embed-sdk/development';

const receipt = await developmentGenerate({
  apiUrl: process.env.GENEX_API_URL!,
  creatorToken: process.env.GENEX_CREATOR_TOKEN!,
  projectId: process.env.GENEX_PROJECT_ID!,
  maxCredits: 5,
  request: {
    modelId: 'your-configured-model-id',
    prompt: 'Invent a friendly creature name.',
    outputFormat: 'text',
    // maxOutputTokens: 24_000,  // 0.28.0+: bench exactly what the game will ask for
    // system, messages, temperature, reasoningEffort, …: sent as given — a stand
    // without `features.messages` answers `invalid_request` rather than
    // measuring a different call.
    idempotencyKey: 'calibration-sample-001',
  },
});
// A 5-credit maximum can return chargedCredits: 1 for a small call. Use the
// actual cost of repeated samples (usage.costUsdPicos) and usage.fitCredits to
// choose the ceiling your game declares as maxCredits.
if (receipt.billingStatus === 'final') useForCalibration(receipt.chargedCredits, receipt.usage);
```

The full receipt includes execution status, output on success, charged/reserved
credits and USD, plus development-only `usage: { costUsdPicos, costUsd,
maxProviderUsdPicos, unknownProviderUsdPicos }`. Unknown cost is null rather
than zero; workflow cost aggregates known actual step costs and reports remaining
unknown exposure separately. No token counts are inferred: SDK 0.24.3+ types the
counts the provider REPORTED (`usage.inputTokens`, `usage.outputTokens`, null
when none), the call's own `usage.maxOutputTokens`, and `usage.fitCredits` (SDK
0.27.0+; `usage.fitCoins` on a coin row) — the smallest per-call ceiling whose
funded output allowance holds that answer plus the stand's headroom. The
ceiling also decides how long the answer may be, so declare at least the p95
`fitCredits` of your settled samples, not the charged credits alone.
`usage.truncated` marks an answer the model had to stop writing (`error:
'provider_token_limit'`, still charged: re-run with a higher `maxCredits`), and
`usage.fitExceedsCap` an answer longer than the output cap the call asked for
(its `maxOutputTokens`, else the stand's default): ask for more room, up to
`limits.maxOutputTokens`, or for a shorter answer. When the provider
refused the request before running it (a rejected key, an unknown model, a rate
limit — `error: 'provider_http_<status>'`), nothing is charged, the hold is
released, and SDK 0.24.2+ types `providerMessage`: the provider's own words,
sanitized, on development rows only — a player-facing view never carries them.
The same SDK types `providerKey` on the models response (`'ok' | 'rejected' |
'unknown'`): a stand whose key the provider refuses says so in that one word,
and every in-game call there answers `provider_http_401` until an operator
replaces it — check it before a benchmark, not after.

For a registered workflow, call `developmentRequestWorkflow({ apiUrl,
creatorToken, projectId, workflowId, maxCredits, request: { offeringId, input,
idempotencyKey? } })` (on a coin executor the same number is its Nex cap). It returns the accepted, claimed workflow immediately so
your trusted executor can enqueue it. After enqueueing, call
`waitForDevelopmentGeneration(config, id, timeoutMs?)`. Both generic and workflow
benchmarks are recoverable with `getDevelopmentGeneration(config, id)` and
`cancelDevelopmentGeneration(config, id)`. The wait ends at execution plus final
billing, or returns the latest server view at timeout; timeout does not cancel
or claim a refund. Save the operation ID and idempotency key for recovery.
