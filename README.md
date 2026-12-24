# Lumen — a brilliant white browser mini game

A calm, luminous little arcade game you can play in your browser in under a minute. Sweep a glowing white paddle under falling pastel lights, dodge the dark eclipses, and fill the spectrum bar to set off a brilliant white burst.

No install, no sign-up, no network calls. Plain HTML, CSS and JavaScript.

## Play

Open `index.html` in any modern browser, or serve the folder:

bash
python3 -m http.server 8080
# then open http://localhost:8080


## How to play

| Object | Look | What it does |
| --- | --- | --- |
| Light | gold glow | +10 points × combo, +1 spectrum |
| Star | blue sparkle | +40 points × combo, +2 spectrum |
| Heart | pink heart | restores one lost life (max 3) |
| Eclipse | dark violet orb | costs a life, resets combo, −2 spectrum |

- **Catch** lights to build a combo. The multiplier rises every 4 catches, up to ×5.
- **Miss** a light and your combo resets.
- **Fill the spectrum** (8 charges) to trigger a brilliant white burst: bonus points and every eclipse on screen is cleared.
- Every 150 points raises your level: orbs fall faster, spawn quicker, and eclipses get more common.
- Three lives. Lose them all and the run ends. Your best score is saved in this browser.

**Controls:** ← / → or A / D, or just move your finger / mouse across the playfield. Space pauses; Esc or P also toggles pause. The game auto-pauses if you switch tabs.

## Files


index.html        page shell: HUD, screens, canvas
styles.css        brilliant white theme, mobile-first
js/game.js        pure game logic (no DOM) — scoring, spawning, collisions
js/audio.js       tiny Web Audio synth (no asset files)
js/render.js      canvas renderer
js/app.js         UI wiring: input, HUD, screens, save, game loop
tests/test_game.js  core logic tests (18)
tests/qa_dom.js     static QA: ids, buttons, assets, syntax


## Tests

bash
npm test
# or
node tests/test_game.js && node tests/qa_dom.js


The logic tests need only Node (no dependencies).
