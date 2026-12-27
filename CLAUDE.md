# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

RAVEN FIGHT is a Japanese-language browser battle game shipped as one self-contained `index.html` that must keep working offline from `file://`. There is no framework, bundler, linter or `package.json`.

## Commands

```sh
python3 build.py                     # src/ + assets/ -> index.html (standard library only)
python3 tools/optimize_images.py     # after adding or changing a PNG, before build.py (needs cwebp)

# Tests need Google Chrome and playwright-core, which is not vendored. Install it outside the repo:
npm install --prefix /path/to/dir playwright-core
export NODE_PATH=/path/to/dir/node_modules
node tests/battle.cjs                                # one test
ls tests/*.cjs | xargs -P 2 -I{} node {}             # all tests
```

- Run everything from the repository root. Some tests open `index.html` relative to the working directory.
- Tests load the generated `index.html`, not `src/`. Always build first.
- Input is judged in real time, and pages have load timeouts. On a busy machine a `page.goto` timeout says nothing about the game: rerun that test alone.
- On Apple Silicon, Playwright may start Chrome under Rosetta, which makes page scripts over ten times slower. `DEBUG=pw:browser` then logs a line with `Rosetta`. Run `arch -arm64 /path/to/real/node tests/<name>.cjs` with the Node binary itself, not an asdf shim. Never judge frame rates under Rosetta.
- Some tests save screenshots when `SCREENSHOT=<path>` or `PREVIEW=1` is set.

## Build

`index.html` is generated and committed; never edit it by hand. `build.py` inlines `src/battle.css`, `src/battle.js` and all media into `src/template.html` by replacing `@TOKEN` strings.

- Each image token must occur exactly once across the three sources, or the build fails. Reuse an image by cloning a sprite in JS, not by repeating its token.
- Replacement is by plain text in dictionary order, so a longer token must come before its prefix (`@HORIZONTAL` before `@H`).
- PNGs are the masters. The build embeds `assets/webp/<token>.webp` and checks the source hash in `manifest.json`, so a stale conversion fails the build. `break-*.webp` files are embedded as they are.
- `レイブン.png` and `モルグラン.png` have a white background that `sprite()` turns into alpha at load time. They must stay lossless.

## Deployment

`.github/workflows/pages.yml` publishes only `index.html`, and only when a push to `main` changes it. `src/` changes reach players after `build.py` runs and the new `index.html` is committed. `check.yml` fails a pull request whose `index.html` is out of date. To publish again without a change: `gh workflow run pages.yml`.

## Battle architecture (`src/battle.js`)

One classic script with top-level state and functions, sharing state through globals. CSS reacts to classes and `data-*` attributes on `<main>` (`data-view`, `data-encounter`, `data-heat`, `boss`, `night`, `wings` and so on).

A turn flows through these functions:

1. `start(encounter)` resets per-encounter state, scales enemy HP and mounts sprites.
2. `forecast()` rolls the next enemy turn once. `draw(msg)` derives `hits` and `damage` from that state and refreshes the HUD, so set state first and then call `draw`.
3. `act(i)` runs the player command. `timing()` resolves the ring input and updates heat, charge and statistics; `strike()` applies damage and break.
4. `enemyTurn()` handles each hit and any counter. A break can cancel the remaining hits or the whole turn.
5. `end(win)` handles rating, trophies, rewards, rank and the next encounter.

- `encounter` is `gald`, `duel`, `vesper` or `boss`. `w` is 1 only for the boss, so `w === 0` does not mean the duel; use `gald()`, `vampire()` and `duel()`.
- `fullRoute` has four battles and `shortRoute` has two. `?route=classic` selects the short one.
- `act(i)` uses the button index, which differs from the key: 0 attack, 1 guard, 2 Black Feather, 3 potion, 4 ultimate, 5 low skill (key 6). Chains and break power use the same index.
- The player is Raven or Wolf (`wolfPlayer()`), and the other one is the duel opponent. Check skill, sprite and label changes for both.
- `sprites` is indexed by position in the `Promise.all` list at the end of the file. Append new poses after the existing ones and before `downPoses`.
- `pose()` does not decode images. `warm()` decodes the player's and the enemy's poses one at a time at the title and at `start()`, so their first use does not stall. Add new poses to `heroPoses()` or `foePoses()`.
- After a change to images, canvas, filters or animation, run `node tools/ios_check.cjs` and look at the video it saves. The tests only use Chrome, which stays smooth where Safari drops to 10 fps or leaves a fighter blank.
- Progress is stored in `localStorage` under `raven.moonbridge.v1`. Validation and defaults near the top keep old saves loading; new fields need a default there.
- Animations must respect `reducedMotion`. If a phone shows fewer effects than a PC, ask about the OS "Reduce Motion" setting first; no effect is removed by device or screen size.

## Tests

Tests drive the page through its globals: they reassign `roll*`, `enemyEvades` and `timing`, call `act`, `start` and `end`, and read variables such as `hp`, `life`, `t` and `stagger`. Renaming one of these, or making it `const`, breaks tests. New randomness should go through its own `roll*` function so that tests can disable it.

`README.md` is the player-facing specification for numbers, odds and rules; update it with balance changes. `docs/encounter-plan.md` is an early proposal, not the current behavior.
