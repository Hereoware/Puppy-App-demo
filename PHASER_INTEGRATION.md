# Phaser integration

The daily interaction screen mounts a Phaser pet-game scene inside `#phaser-scene-mount`.

## Files

- `vendor/phaser-3.90.0.min.js`: Phaser, self-hosted (same file as on npm; license in `vendor/PHASER-LICENSE.md`).
  It is not loaded with the page. `phaser-bridge.js` downloads it in the background
  (`<link rel="prefetch">`) and runs it when the activity screen opens. The service worker also caches it.
- `phaser-bridge.js`: the playroom scene. It listens for the `puppy:phaser-mount` event.
- `assets/puppy/`: the dog, as layered SVG pictures.
- `assets/playroom/`: props (carrot, fish, bowl, rope, disc, heart, sparkle).
- `app.js`: keeps the HTML interaction cards as a fallback and exposes `PuppyPhaserBridge.complete`.
  It unmounts the game whenever the screen changes.

## Current behavior (study rules, unchanged)

- Participants can pet the dog any time by tapping it.
- Feeding happens bite by bite: tap the snack tray 4 times.
- Tug days need 3 rope pulls (drag the rope left at least 52 px and let go).
- Fetch days need 2 disc throws.
- Completion still goes through `onFoodComplete` / `onActivityComplete` and then `completeInteraction(kind, 8000)`.
  The storage and day logic are unchanged.
- Each finished task is also checked in to the server right away (`POST /api/participants/:id/tasks`).
  It is sent again just before the answers are submitted; the server ignores repeats.
- The tail wag speed comes from the trial's E score: `clamp(1700 - E * 100, 320, 1500)` ms.
- If Phaser cannot be downloaded, the HTML activity cards are shown instead.

## How the file is organized

`phaser-bridge.js` has five sections:

1. Settings and file locations.
2. **The dog** (`DOG_RIG` and `createPuppy`).
3. Room, props, HUD and effects (look only).
4. Game rules (`createScene`): counts, flags, busy guards, hint texts and completion callbacks.
   Change this section only when the study design changes.
5. Loading Phaser and mounting.

All positions are in `layoutFor()`. The colors are in `makePalette()`.

## Swapping the dog

The game rules talk to the dog only through this small interface, which `createPuppy` returns:

| What | Used for |
|---|---|
| `dog` (container) | position; moved left/right while fetching |
| `head` (container) | tilted while the rope is pulled |
| `tongue` | shown briefly after each bite |
| `petZone` | tap area for petting |
| `play(action)` | `"pet"`, `"eat"`, `"tug"`, `"fetch"`, `"happy"` |
| `setRunning(true/false)` | while chasing the disc |
| `anchor("mouth" \| "headTop")` | where food flies to, where the disc is carried, where hearts appear |

The idle loop (breathing, blinking, ear sway, tail wag) starts on its own.

### Option A: new pictures, same rig (easiest)

1. Draw each part as its own layer on the **same canvas size** (now 240 × 260), so the layers line up when stacked.
   The current layers are: tail, body, leg-left, leg-right, head, tongue, ear-left, ear-right, eyes, eyes-happy.
2. Export each layer as SVG (or PNG) into `assets/puppy/` with the same file names.
3. In `DOG_RIG`, update:
   - `feet`: where the dog stands;
   - `neck`: the point the head turns around;
   - each layer's `pivot`: the point it turns around;
   - `anchors`.
4. For PNG files, change `scene.load.svg` to `scene.load.image` in `preloadArt()`.
   Export PNGs at 2–3× size and set `TEX` to match.
5. Bump `CACHE_NAME` in `service-worker.js` and update its file list, so phones pick up the new pictures.

### Option B: frame-by-frame or skeletal animation (Spine, DragonBones)

Keep the interface above and rewrite only `createPuppy`:

- Frame-by-frame: load a sprite sheet or atlas and create one animation per action.
  `play(action)` plays that animation, then returns to idle.
- Spine: add the Spine plugin for Phaser 3.
  `play(action)` sets the matching animation track. `anchor()` reads the position of a bone (for example the mouth bone).

The game rules in section 4 do not need to change.

## Phones

- The canvas uses `touch-action: pan-y`: an up/down swipe scrolls the page, and a sideways drag (the rope) goes to the game.
- On touch-only devices mouse input is turned off, so one tap is not counted twice.
- The scene is drawn at the screen's pixel density (up to 2×) so it stays sharp.
