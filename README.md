# Pocket Rally

[Play Pocket Rally](https://noorawael.github.io/pocket-rally/) · [Report a bug](https://github.com/NooraWael/pocket-rally/issues)

Two friends, one board. Play an 80-second Word Trail round or a 60-second Letter Mix round. A mobile-first progressive web app that works across iPhone, Android and desktop browsers. No accounts or app store downloads.

## Play together

Enter a nickname and tap the animal to choose one of 12 characters. This browser remembers both automatically. Clear the name to play as Player.

1. Pick **Word Trail** or **Letter Mix** and choose **Create live room**.
2. Share the link or read out the six-character room code. Your friend opens the link and taps **Join**, or enters the code on the home screen.
3. Keep both tabs open. The host taps **Start together**. Watch the scores change as you play, then compare word lists. The host can tap **Play again** for a fresh board. Either player can switch games before starting or after both scores arrive. The host taps **Start together** in the same room. No new link is needed.

**Switching apps to send a link?** Return to the same Safari tab. The guest keeps trying while the host is away. The game reconnects on return or when internet access resumes. Tap **Retry now** if needed. A reload can recover the same seat, board and submitted words from that tab’s session storage for up to 30 minutes since the last save. The host sets one end time for both players. Reconnecting never restarts the clock. Keep automatic time enabled on both devices. If either player leaves mid-round, the other can finish and see their own words and score immediately. The comparison appears if both players submit final scores. You can also share the finished board as a challenge or leave the room. Leaving the room clears the saved seat.

Playing later? Choose **Play solo & share**. Send your friend the challenge link after the round. They play the same board and tap **Send result back**. The link contains the letters and scores. Anyone with the link can read, replay or change them.

## Rules

| Game | How to play |
| --- | --- |
| Word Trail | Swipe across a 4×4 grid of neighboring letters, including diagonals. Lift to submit. You can also tap each tile and press Enter. |
| Letter Mix | Tap any of seven letters in any order and press Enter. |

Use each tile at most once per word. Words must be unique and contain at least three letters. Word Trail awards 100, 400, 800, 1,400, 1,800, 2,200 and 2,600 points for 3 through 9 letters, then adds 400 per extra letter. Letter Mix scores the word length minus two, squared.

[Try a sample Word Trail board](https://noorawael.github.io/pocket-rally/#board-codsaserttewharh). Trace CASTERS from the top left for 1,800. Valid words light up green. A repeated word turns amber and earns no extra points.

The bundled English dictionary includes uncommon words and may omit some valid ones.

## Install and play offline

Open the site in Safari on iPhone and choose Share → Add to Home Screen. On Android, use Chrome’s Install app or Add to Home screen option. After the service worker finishes caching the game, solo rounds work offline. Live rooms require internet access.

## Run locally

The static site lives in `docs/`. Serve it with Python 3 from the repository root.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 -d docs
```

Open [localhost](http://127.0.0.1:8080/). The compiled site is checked in for GitHub Pages. For your own deployment, replace the project URL and browser publishable key in `src/app.ts` with those of your Supabase project. Enable public Realtime channels. Never put a secret or service role key in this site.

## TypeScript development

Use Node 24, npm and Chrome. Run the browser check with the preview server above still running. The test command compiles the TypeScript before testing.

```sh
npm ci
npm run typecheck
npm test
node check.mjs
node swipe-check.mjs
node touch-check.mjs
node navigation-check.mjs
node reconnect-check.mjs
node finish-check.mjs
node deadline-check.mjs
```

Edit `src/app.ts` for screen transitions and live play, `src/games/game.ts` for scoring and boards, `src/lib/protocol.ts` for room event validation, and `src/components/player.ts` for the local guest picker. Run `npm run build` and commit the generated JavaScript under `docs/` alongside your source changes. The HTML, CSS, service worker and assets live directly in `docs/`.

The browser smoke test needs the local server running and internet access. Run `node wood.mjs` to regenerate the maple texture. Run `node assets.js` to regenerate the icons and dictionary. Deploy through GitHub Pages from the main branch’s docs directory. Increment the cache version in `docs/sw.js` when changing cached files.

## How rooms work

[Supabase Realtime](https://supabase.com/docs/guides/realtime/broadcast) relays events on a temporary public channel named after the room code. The host generates a board. Each browser runs its own timer and checks words locally. Scores travel over the room channel, followed by both word lists at the end. Nicknames and characters are saved in local storage and shared in the live room. The app creates no accounts, player tables or match records.

Only share codes with trusted friends. Anyone with the code can listen to or spoof room events. Use a nickname and avoid personal details. Rooms are temporary, the first guest takes the seat, and closing a tab can end the match. Network restrictions or mobile backgrounding can interrupt play. Recovery depends on both players returning to their original tabs. Closing the tab, clearing its storage or opening a new browser may lose your seat. There is no server-side score verification or saved match history. Use the challenge link if a live connection fails.

## Credits

The site includes [Fredoka](docs/font-license.txt), [an-array-of-english-words](docs/words-license.txt) and [Supabase JS](docs/supabase-license.txt). Third-party licenses are bundled with the site.
