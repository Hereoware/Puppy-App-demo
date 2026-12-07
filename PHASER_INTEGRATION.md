# Phaser integration

The daily interaction screen now mounts a richer Phaser pet-game scene inside `#phaser-scene-mount`.

## Files

- `index.html` loads Phaser from jsDelivr and then loads `phaser-bridge.js`.
- `phaser-bridge.js` creates the golden retriever room scene and listens for the `puppy:phaser-mount` event.
- `app.js` keeps the existing HTML interaction cards, exposes `PuppyPhaserBridge.complete`, and unmounts the Phaser game whenever the screen changes.

## Current behavior

- The HTML fallback scene still renders first.
- When Phaser is available, the fallback visual is hidden and the canvas takes over.
- Participants can pet the dog any time by tapping on it.
- Feeding now happens bite by bite by tapping the snack tray four times.
- Tug-of-war days require repeated rope pulls.
- Fetch days require repeated disc throws.
- Completion still flows through `completeInteraction`, so the existing storage and day logic stay unchanged.

## Customizing visuals

Start in `phaser-bridge.js` if you want to improve the look further.

- Update `makePalette()` to change the color system.
- Update `drawRoom()` to redesign the play room.
- Update `createGoldenRetriever()` to adjust the dog design.
- Update `feedOneBite()`, tug handling, and `throwDisc()` to tune the touch interactions.

If the CDN script fails to load, the existing HTML interaction UI still works.
