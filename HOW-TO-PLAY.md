# How to play on any Windows PC

## Play

Copy this **whole folder** to the other computer. Then double-click:

**Play Unicorns vs Dragons**

A small window says it is starting, then the game opens in your browser.
You do not install the game. You do not need the internet to play.

Leave the minimized window named "Unicorns vs Dragons server" running
while you play. Closing that window stops the game. Closing the browser
tab does not stop the little server; that is fine.

## What that computer needs

Windows, and **one** of these (free):

- **Node.js** — https://nodejs.org — install with the default settings. This is the one to pick.
- **Python 3** — used automatically if Node.js is not there.

If neither is installed, the play button tells you, and waits so you can read it.

## If nothing happens

1. You double-clicked the wrong file. Use **Play Unicorns vs Dragons**, the one that ends in `.bat`. Do not double-click `index.html`. A browser will not run this game straight off the folder.
2. A blue window says Windows protected your PC. Click **More info**, then **Run anyway**.
3. The play window stays open with an error. Read it. It also saves a note at `%TEMP%\uvd-play.log` (paste `%TEMP%` into File Explorer's address bar).

`play.vbs` only exists so an older shortcut still works. It opens the same play button. If double-clicking the `.vbs` file does nothing, that computer has turned off Windows Script Host. Use the `.bat` file instead.
