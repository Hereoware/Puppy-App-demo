// Puppy playroom (feeding + play) drawn with Phaser.
//
// File map:
//   1. Settings and file locations
//   2. THE DOG: layer list, pivots, anchors and actions (swap the dog here)
//   3. Room, props, HUD and effects (look only)
//   4. Game rules (createScene): counts, flags, completion callbacks; unchanged
//   5. Loading Phaser and mounting the scene
//
// Section 4 keeps Ningzhi's rules (4 bites, 3 tugs, 2 throws, the same
// completion callbacks) and adds the daily sequence around them:
//   home: both snack bags -> Start -> today's bag lifted -> hand teases the
//   dog -> tap 4 times to feed  =>  park: both toys held up -> Start ->
//   today's toy raised -> tug / fetch  =>  "Today's puppy tasks are done".
// See PHASER_INTEGRATION.md, "Swapping the dog".
(() => {
  const ACTIVE = {
    game: null,
    mount: null,
    resizeObserver: null,
  };

  const FOOD_REQUIRED = 4;
  const TUG_REQUIRED = 4; // same as the 4 bites
  const FETCH_REQUIRED = 4; // same as the 4 bites

  // ---------------------------------------------------------------------------
  // 1. Settings and file locations (paths are relative to index.html)
  // ---------------------------------------------------------------------------
  const PHASER_SRC = "vendor/phaser-3.90.0.min.js";
  const DOG_DIR = "assets/puppy/";
  const PROP_DIR = "assets/playroom/";
  const PROP_FILES = ["carrot", "fish", "bowl", "rope", "disc", "heart", "sparkle", "hand"];
  // hand.svg is 100 x 150; the held item sits at its pinch point (50, 22).
  const HAND = { width: 100, height: 150, gripY: 22 };
  const FONT = '"Avenir Next", Inter, "Segoe UI", system-ui, sans-serif';

  // Set per mount: DPR = screen pixel density (max 2); TEX = how sharp the SVGs
  // are rendered. Pictures are shown at scale 1 / TEX so 1 SVG unit = 1 scene px.
  let DPR = 1;
  let TEX = 1;

  // ---------------------------------------------------------------------------
  // 2. THE DOG
  //
  // Every layer is a full-size picture with the same canvas, so the layers
  // line up when stacked. All numbers below (pivots, anchors, feet, neck) are
  // in rig units: 240 x 260. Drawn art can be bigger: set artScale to how many
  // pixels one rig unit is (PNG at 960 x 1040 => artScale 4).
  // To swap in new art: put the files in assets/puppy/, edit the file names,
  // then move pivots and anchors to match. Open the playroom with ?rig=1 in
  // the address to see every pivot (red) and anchor (blue) on the dog.
  //   pivot    = the point the layer turns around
  //   inHead   = the layer moves with the head (tilts, chews, tug pulls)
  //   hidden   = starts hidden (shown by actions)
  //   file: null = not drawn yet; the dog works without it
  // Expressions: only one layer of each group shows at a time.
  //   eyes:  eyes (normal), eyesHappy (^ ^), eyesWide (excited), eyesClosed (blink)
  //   mouth: none (the mouth drawn on the face), mouthOpen, mouthChew
  // ---------------------------------------------------------------------------
  const DOG_RIG = {
    size: { width: 240, height: 260 },
    artScale: 4, // drawn PNGs at 960 x 1040 (art-source/ has the sheets they were cut from;
    // head parts: 3/4 left-facing sheet 05, see art-source/tools/assemble_head_34.py)
    feet: { x: 120, y: 250 }, // stands on the floor here
    neck: { x: 124, y: 100 }, // the head turns around here (under the chin)
    layers: [
      { key: "tail", file: "tail.png", pivot: [192, 226] },
      { key: "body", file: "body.png" },
      { key: "legLeft", file: "leg-left.png", pivot: [91, 171] },
      { key: "legRight", file: "leg-right.png", pivot: [153, 169] },
      { key: "face", file: "head.png", inHead: true },
      { key: "mouthOpen", file: "mouth-open.png", inHead: true, hidden: true },
      { key: "mouthChew", file: null, inHead: true, hidden: true },
      { key: "tongue", file: "tongue.png", inHead: true, hidden: true },
      { key: "earLeft", file: "ear-left.png", inHead: true, pivot: [80, 29.6] },
      { key: "earRight", file: "ear-right.png", inHead: true, pivot: [156.8, 32] },
      { key: "eyes", file: "eyes.png", inHead: true, pivot: [108.6, 49] },
      { key: "eyesHappy", file: "eyes-happy.png", inHead: true, hidden: true },
      { key: "eyesWide", file: null, inHead: true, hidden: true },
      { key: "eyesClosed", file: null, inHead: true, hidden: true },
    ],
    // Points other things attach to: food flies to the mouth, the disc is
    // carried in the mouth, hearts rise from the top of the head.
    anchors: { mouth: [102.6, 99.2], headTop: [125.6, 10.9] },
  };

  function getPhaser() {
    return window.Phaser;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function colorHex(value) {
    return `#${value.toString(16).padStart(6, "0")}`;
  }

  function destroyActiveGame() {
    ACTIVE.resizeObserver?.disconnect();
    if (ACTIVE.game) {
      ACTIVE.game.destroy(true);
    }
    if (ACTIVE.mount?.isConnected) {
      ACTIVE.mount.dataset.phaserPending = "true";
      ACTIVE.mount.classList.remove("is-phaser-ready");
      ACTIVE.mount.closest(".activity-screen")?.classList.remove("has-phaser-scene");
    }
    ACTIVE.game = null;
    ACTIVE.mount = null;
    ACTIVE.resizeObserver = null;
  }

  function makePalette(trial) {
    return {
      wallTop: 0xfff6ea,
      wallBottom: 0xf8e1c8,
      wallStripe: 0xffffff,
      skirting: 0xf0d0ad,
      floorTop: 0xe2c497,
      floorBottom: 0xcfa776,
      floorLine: 0xc38f57,
      skyTop: 0xaacde2,
      skyBottom: 0xe9f0ee,
      hill: 0xaed096,
      hillDark: 0x92bb7d,
      windowFrame: 0xfffaf2,
      frameShadow: 0xe4cdb6,
      curtain: 0xeec3a5,
      curtainShadow: 0xd9a585,
      plantLeaf: 0x6ca66f,
      wood: 0xc38b5c,
      woodDark: 0x9a6640,
      rugOuter: 0xa3c9c0,
      rugInner: 0xdeede7,
      bowlFood: trial?.t === 1 ? 0xf6923d : 0x85a0bc,
      text: 0x5a4637,
      textSoft: 0x8a7565,
      bubble: 0xfffbf6,
      bubbleBorder: 0xeed9c6,
      accent: trial?.a === 1 ? 0xd9895a : 0x7f95cf,
      heart: 0xec8c9a,
      sparkle: 0xffee98,
      progressFill: 0x9fc787,
      activeChip: 0xffe1c7,
      idleChip: 0xf1ede8,
    };
  }

  // Where everything sits. Visual only: the rules in createScene read these.
  function layoutFor(width, height) {
    const playH = height - 150; // the bottom 150px hold the hint and the dock
    return {
      playH,
      floorY: playH * 0.62,
      dog: { x: width * 0.52, y: playH * 0.86 },
      dogScale: clamp((width * 0.42) / DOG_RIG.size.width, 0.5, 1.05),
      bowl: { x: width * 0.15, y: playH * 0.75 },
      tray: { x: width * 0.85, y: playH * 0.67 },
      rope: { x: width * 0.36, y: playH * 0.95 },
      disc: { x: width * 0.82, y: playH * 0.95 },
      fetchLand: { x: width * 0.16, y: playH * 0.93 },
      bag: { x: width * 0.85, y: playH * 0.79 },
      speech: { x: width * 0.76, y: playH * 0.52 },
      hintY: height - 142,
      dockY: height - 88,
    };
  }

  function text(scene, x, y, value, style = {}) {
    return scene.add.text(x, y, value, {
      fontFamily: FONT,
      fontSize: "13px",
      fontStyle: "700",
      color: "#5a4637",
      resolution: DPR,
      ...style,
    });
  }

  function art(scene, x, y, key, size = 1) {
    return scene.add.image(x, y, key).setScale(size / TEX);
  }

  function preloadArt(scene) {
    const Phaser = getPhaser();
    for (const layer of DOG_RIG.layers) {
      if (!layer.file) continue;
      if (/\.svg$/i.test(layer.file)) scene.load.svg(`dog:${layer.key}`, `${DOG_DIR}${layer.file}`, { scale: TEX * DOG_RIG.artScale });
      else scene.load.image(`dog:${layer.key}`, `${DOG_DIR}${layer.file}`);
    }
    for (const name of PROP_FILES) {
      scene.load.svg(`prop:${name}`, `${PROP_DIR}${name}.svg`, { scale: TEX });
    }
    scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file) => console.warn("Playroom art did not load:", file?.src));
  }

  function worldPoint(container, x, y) {
    const point = container.getWorldTransformMatrix().transformPoint(x, y, { x: 0, y: 0 });
    return { x: point.x, y: point.y };
  }

  // Builds the dog from DOG_RIG and gives it a fixed set of actions:
  //   idle (always running): breathing, blinking, ear sway, tail wag
  //     (tail speed comes from the trial's E score, same formula as before)
  //   play("pet" | "eat" | "tug" | "fetch" | "happy" | "excited")
  //   look(x) turns head and eyes toward x (look(null) resets)
  //   setRunning(true / false) while chasing the disc
  //   anchor("mouth" | "headTop") gives a point in scene coordinates
  // New art (frame-by-frame sheets or a skeleton) only has to provide the same
  // actions and anchors; the game rules call nothing else.
  function createPuppy(scene, x, y, palette, energyScore, scale) {
    const { size, feet, neck } = DOG_RIG;
    const dog = scene.add.container(x, y);
    const rig = scene.add.container(0, 0).setScale(scale);
    const head = scene.add.container(neck.x - feet.x, neck.y - feet.y);
    const parts = { head };

    rig.add(scene.add.ellipse(0, 2, 196, 26, 0x6b4a2b, 0.16));
    for (const layer of DOG_RIG.layers) {
      // Layers not drawn yet (or that failed to load) are skipped.
      if (!layer.file || !scene.textures.exists(`dog:${layer.key}`)) continue;
      const [px, py] = layer.pivot || [size.width / 2, size.height / 2];
      const base = layer.inHead ? neck : feet;
      // SVGs are rasterised at TEX x artScale; PNGs come at artScale.
      const pictureScale = /\.svg$/i.test(layer.file) ? 1 / (TEX * DOG_RIG.artScale) : 1 / DOG_RIG.artScale;
      const image = scene.add.image(px - base.x, py - base.y, `dog:${layer.key}`)
        .setOrigin(px / size.width, py / size.height)
        .setScale(pictureScale)
        .setVisible(!layer.hidden);
      image.baseScale = pictureScale;
      if (layer.inHead && !head.parentContainer) rig.add(head);
      (layer.inHead ? head : rig).add(image);
      parts[layer.key] = image;
    }
    if (!head.parentContainer) rig.add(head);

    const petZone = scene.add.zone(0, -size.height / 2 + 6, 210, 250).setOrigin(0.5);
    petZone.setInteractive({ cursor: "pointer" });
    rig.add(petZone);
    dog.add(rig);

    const restHeadY = head.y;

    // Expression groups: only one picture per group is visible.
    const EYES = ["eyes", "eyesHappy", "eyesWide", "eyesClosed"].filter((key) => parts[key]);
    const MOUTHS = ["mouthOpen", "mouthChew"].filter((key) => parts[key]);
    const showOnly = (group, key) => group.forEach((name) => parts[name].setVisible(name === key));

    // ?rig=1 in the address: show pivots (red), neck/feet (green), anchors (blue).
    if (new URLSearchParams(window.location.search).has("rig")) {
      const mark = (container, x, y, color, r = 4) => {
        const g = scene.add.graphics();
        g.lineStyle(2, color, 1);
        g.strokeCircle(x, y, r);
        g.lineBetween(x - r - 3, y, x + r + 3, y);
        g.lineBetween(x, y - r - 3, x, y + r + 3);
        container.add(g);
      };
      for (const layer of DOG_RIG.layers) {
        if (!layer.pivot || !parts[layer.key]) continue;
        const base = layer.inHead ? neck : feet;
        mark(layer.inHead ? head : rig, layer.pivot[0] - base.x, layer.pivot[1] - base.y, 0xff3b30);
      }
      mark(rig, 0, 0, 0x22c55e, 6);
      mark(rig, neck.x - feet.x, neck.y - feet.y, 0x22c55e, 6);
      for (const [ax, ay] of Object.values(DOG_RIG.anchors)) mark(head, ax - neck.x, ay - neck.y, 0x3b82f6);
    }

    // Motion. Actions only change the numbers in `pose`; every frame they are
    // added together (with breathing, ear follow-through and easing toward
    // where the dog is looking), so reactions blend instead of snapping.
    // The tail wag keeps its own tween: its speed comes from the trial's
    // E score, same formula as before.
    const tailTween = scene.tweens.add({
      targets: parts.tail,
      angle: { from: -14, to: 18 },
      duration: clamp(1700 - ((energyScore ?? 6) * 100), 320, 1500),
      ease: "Sine.InOut",
      yoyo: true,
      repeat: -1,
    });

    const pose = {
      hop: 0,      // body lifted off the floor (rig units)
      squash: 0,   // + flattens (crouch, landing), - stretches (take-off)
      tilt: 0,     // head tilt from reactions (degrees)
      dip: 0,      // head lowered (chewing)
      flap: 0,     // both ears lifted outward (degrees)
      pawL: 0,     // front paw lifted (rig units); legs stay upright, they only lift
      pawR: 0,
      lean: 0,     // head pulled by the tug rope (degrees)
      idleTilt: 0, // slow curious head tilts while nothing else happens
    };
    const gaze = { tilt: 0, eyes: 0, shift: 0, toTilt: 0, toEyes: 0, toShift: 0 };
    const restHeadX = head.x;
    const flop = { x: 0, v: 0 };  // ears swing out / in when the body goes up / down
    const lag = { x: 0, v: 0 };   // ears trail behind a head turn
    const prev = { y: null, vy: 0, angle: 0, va: 0 };
    const legY = { left: parts.legLeft.y, right: parts.legRight.y };
    const eyeBaseX = Object.fromEntries(EYES.map((key) => [key, parts[key].x]));
    let clock = 0;

    function spring(s, force, dt) {
      s.v += (force - (170 * s.x) - (11 * s.v)) * dt;
      s.x = clamp(s.x + (s.v * dt), -24, 24);
    }

    function frame(time, delta) {
      if (!rig.active) return;
      const dt = Math.min(delta, 50) / 1000;
      if (dt <= 0) return;
      clock += dt;
      const breathe = Math.sin(clock * Math.PI * 2 / 2.8);
      const follow = 1 - Math.exp(-dt * 9);
      gaze.tilt += (gaze.toTilt - gaze.tilt) * follow;
      gaze.eyes += (gaze.toEyes - gaze.eyes) * follow;
      gaze.shift += (gaze.toShift - gaze.shift) * follow;

      rig.y = -pose.hop;
      rig.scaleY = scale * (1 + (breathe * 0.009) - pose.squash);
      rig.scaleX = scale * (1 + (pose.squash * 0.55));
      head.y = restHeadY + pose.dip + (breathe * 0.6);
      head.x = restHeadX + gaze.shift;
      head.angle = pose.tilt + pose.idleTilt + pose.lean + gaze.tilt;
      EYES.forEach((key) => { parts[key].x = eyeBaseX[key] + gaze.eyes; });
      parts.legLeft.y = legY.left - pose.pawL;
      parts.legLeft.angle = pose.pawL * 0.6;
      parts.legRight.y = legY.right - pose.pawR;
      parts.legRight.angle = -pose.pawR * 0.6;

      // Follow-through: the ears are floppy, so they react to how the head moves.
      const y = rig.y + (head.y * rig.scaleY / scale);
      if (prev.y === null) { prev.y = y; prev.angle = head.angle; }
      const vy = (y - prev.y) / dt;
      const va = (head.angle - prev.angle) / dt;
      spring(flop, clamp((vy - prev.vy) / dt, -1500, 1500) * 2.6, dt);
      spring(lag, -clamp((va - prev.va) / dt, -6000, 6000) * 0.25, dt);
      Object.assign(prev, { y, vy, angle: head.angle, va });

      // The head is turned 3/4 to the left: the far (left) ear moves less, and
      // both stay within a range where nothing behind them shows.
      const sway = 2.5 * Math.sin(clock * Math.PI * 2 / 4.2);
      const swing = sway + pose.flap + flop.x;
      parts.earLeft.angle = clamp((swing + lag.x) * 0.6, -7, 7);
      parts.earRight.angle = clamp(-swing + lag.x, -11, 11);
    }
    scene.events.on("update", frame);
    dog.once("destroy", () => scene.events.off("update", frame));

    // Blinks and idle head tilts come at uneven times, like a real pet.
    function blink() {
      if (!parts.eyes.visible) return;
      if (parts.eyesClosed) {
        showOnly(EYES, "eyesClosed");
        scene.time.delayedCall(110, () => { if (parts.eyesClosed.visible) showOnly(EYES, "eyes"); });
      } else {
        scene.tweens.add({ targets: parts.eyes, scaleY: parts.eyes.baseScale * 0.1, duration: 70, hold: 40, yoyo: true, ease: "Sine.InOut" });
      }
    }
    (function nextBlink() {
      scene.time.delayedCall(2200 + (Math.random() * 3000), () => {
        if (!rig.active) return;
        blink();
        if (Math.random() < 0.25) scene.time.delayedCall(260, blink);
        nextBlink();
      });
    })();
    (function nextIdleTilt() {
      scene.time.delayedCall(3500 + (Math.random() * 3500), () => {
        if (!rig.active) return;
        const side = Math.random() < 0.5 ? -1 : 1;
        scene.tweens.add({ targets: pose, idleTilt: side * (4 + (Math.random() * 3)), duration: 420, hold: 700, yoyo: true, ease: "Sine.InOut" });
        nextIdleTilt();
      });
    })();

    // One chain of steps per "channel" (body, head, ears, paws). A new
    // reaction replaces the old one on that channel and starts from wherever
    // the old one was, so nothing jumps. Every chain ends back at rest.
    const channels = {};
    const timers = {};
    function channel(name, steps) {
      channels[name]?.stop();
      channels[name] = scene.tweens.chain({ targets: pose, tweens: steps });
    }
    function later(name, ms, fn) {
      timers[name]?.remove(false);
      timers[name] = scene.time.delayedCall(ms, fn);
    }
    const repeatSteps = (times, steps) => Array.from({ length: times }, () => steps).flat();

    // Crouch, take off stretched, fall, squash on landing, settle.
    function hop(height, times, air = 160) {
      channel("body", repeatSteps(times, [
        { squash: 0.06, duration: 80, ease: "Sine.Out" },
        { hop: height, squash: -0.05, duration: air, ease: "Quad.Out" },
        { hop: 0, squash: -0.02, duration: air * 0.85, ease: "Quad.In" },
        { squash: 0.07, duration: 60, ease: "Sine.Out" },
        { squash: 0, duration: 150, ease: "Back.Out" },
      ]));
    }
    function headTilts(angles, step) {
      channel("head", [...angles, 0].map((tilt) => ({ tilt, duration: step, ease: "Sine.InOut" })));
    }
    function flapEars(angle, times) {
      channel("ears", repeatSteps(times, [
        { flap: angle, duration: 120, ease: "Sine.Out" },
        { flap: 0, duration: 170, ease: "Sine.InOut" },
      ]));
    }
    function paws(lift, times, step = 120) {
      channel("paws", [
        ...repeatSteps(times, [
          { pawL: lift, pawR: 0, duration: step, ease: "Sine.InOut" },
          { pawL: 0, pawR: lift, duration: step, ease: "Sine.InOut" },
        ]),
        { pawL: 0, pawR: 0, duration: step, ease: "Sine.InOut" },
      ]);
    }
    // Show an expression for a while, then go back to normal. Does nothing
    // if that picture has not been drawn.
    function setEyes(key, ms) {
      if (!parts[key]) return;
      showOnly(EYES, key);
      later("face", ms, () => showOnly(EYES, "eyes"));
    }
    function setMouth(key, ms) {
      if (!parts[key]) return;
      showOnly(MOUTHS, key);
      later("mouth", ms, () => showOnly(MOUTHS, null));
    }
    function chew(ms) {
      if (!MOUTHS.length) return;
      let flip = 0;
      const timer = scene.time.addEvent({ delay: 110, repeat: Math.max(0, Math.floor(ms / 110) - 1), callback: () => {
        flip += 1;
        showOnly(MOUTHS, flip % 2 ? (parts.mouthChew ? "mouthChew" : null) : (parts.mouthOpen ? "mouthOpen" : null));
      } });
      later("mouth", ms, () => { timer.remove(false); showOnly(MOUTHS, null); });
    }
    function happyFace(ms) {
      setEyes("eyesHappy", ms);
    }
    function tongue(ms) {
      if (!parts.tongue) return;
      parts.tongue.setVisible(true);
      later("tongue", ms, () => parts.tongue.setVisible(false));
    }
    function wagFaster(ms, speed = 3.2) {
      tailTween.timeScale = speed;
      later("wag", ms, () => { tailTween.timeScale = 1; });
    }

    const ACTIONS = {
      // Leans into the hand.
      pet() {
        headTilts([9, -4], 180);
        hop(6, 1, 140);
        flapEars(10, 1);
        happyFace(800);
        setMouth("mouthOpen", 500);
        tongue(500);
        wagFaster(900);
      },
      // Head dips with each chew.
      eat() {
        channel("head", [
          { dip: 4, tilt: 3, duration: 100, ease: "Sine.Out" },
          { dip: 1, tilt: -3, duration: 100, ease: "Sine.InOut" },
          { dip: 4, tilt: 2, duration: 100, ease: "Sine.InOut" },
          { dip: 0, tilt: 0, duration: 150, ease: "Sine.InOut" },
        ]);
        happyFace(520);
        chew(520);
        wagFaster(600, 2.4);
      },
      tug() {
        headTilts([-10, 8, -5], 120);
        paws(5, 1, 110);
        flapEars(10, 1);
        wagFaster(800);
      },
      fetch() {
        hop(14, 1, 180);
        paws(6, 1, 110);
        flapEars(14, 1);
        happyFace(700);
        setMouth("mouthOpen", 600);
        tongue(600);
        wagFaster(1000);
      },
      // Watching the food go round: two hops, paws going, fast wag.
      excited() {
        hop(10, 2, 150);
        paws(5, 2, 110);
        flapEars(12, 2);
        setEyes("eyesWide", 1800);
        setMouth("mouthOpen", 1400);
        tongue(1400);
        wagFaster(1800, 4);
      },
      happy() {
        hop(12, 2, 160);
        headTilts([-6, 10, -4], 160);
        paws(6, 2, 120);
        flapEars(16, 2);
        happyFace(1300);
        setMouth("mouthOpen", 1100);
        tongue(1100);
        wagFaster(1500, 4);
      },
    };

    let running = null;
    return {
      dog,
      rig,
      head,
      tongue: parts.tongue || { setVisible() { return this; } }, // optional layer
      tail: parts.tail,
      earLeft: parts.earLeft,
      earRight: parts.earRight,
      eyes: parts.eyes,
      frontLeg: parts.legLeft,
      rearLeg: parts.legRight,
      petZone,
      play(action) {
        (ACTIONS[action] || ACTIONS.pet)();
      },
      // While chasing the disc: a quick bounding bob with paws going.
      setRunning(on) {
        running?.forEach((tween) => tween.stop());
        running = null;
        channels.body?.stop();
        channels.paws?.stop();
        if (!on) {
          scene.tweens.add({ targets: pose, hop: 0, squash: 0, pawL: 0, pawR: 0, duration: 160, ease: "Sine.Out" });
          return;
        }
        tongue(1400);
        wagFaster(1400, 4);
        running = [
          scene.tweens.add({ targets: pose, hop: 7, squash: -0.03, duration: 130, ease: "Sine.Out", yoyo: true, repeat: -1 }),
          scene.tweens.add({ targets: pose, pawL: { from: 0, to: 6 }, duration: 130, ease: "Sine.InOut", yoyo: true, repeat: -1,
            onUpdate: () => { pose.pawR = 6 - pose.pawL; } }),
        ];
      },
      // Turn the head and eyes toward a point in the scene; look(null) resets.
      // (the head eases there over a few frames instead of snapping)
      look(x) {
        const dx = x == null ? 0 : x - worldPoint(head, 0, 0).x;
        // The whole face turns (tilt + a small shift); the eyes add only a
        // little on top, so they stay with the face instead of sliding off it.
        gaze.toTilt = clamp(dx / 9, -10, 10);
        gaze.toShift = clamp(dx / 40, -3, 3);
        gaze.toEyes = clamp(dx / 80, -1.2, 1.2);
      },
      // Head pulled by the tug rope (degrees); pull(0) lets go.
      pull(angle) {
        pose.lean = angle;
      },
      anchor(name) {
        const [ax, ay] = DOG_RIG.anchors[name] || DOG_RIG.anchors.mouth;
        return worldPoint(head, ax - neck.x, ay - neck.y);
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 3. Room, props, HUD and effects
  // ---------------------------------------------------------------------------
  function drawRoundedPanel(scene, x, y, width, height, radius, fillColor, fillAlpha = 1, strokeColor = null, strokeWidth = 0) {
    const graphics = scene.add.graphics();
    if (strokeColor !== null && strokeWidth > 0) {
      graphics.lineStyle(strokeWidth, strokeColor, 1);
    }
    graphics.fillStyle(fillColor, fillAlpha);
    graphics.fillRoundedRect(x, y, width, height, radius);
    if (strokeColor !== null && strokeWidth > 0) {
      graphics.strokeRoundedRect(x, y, width, height, radius);
    }
    return graphics;
  }

  function burstHearts(scene, x, y, palette, count = 5) {
    for (let index = 0; index < count; index += 1) {
      const size = 0.55 + ((index % 3) * 0.12);
      const heart = art(scene, x + ((index - ((count - 1) / 2)) * 15), y, "prop:heart", size).setAlpha(0.95);
      scene.tweens.add({
        targets: heart,
        y: y - 44 - (index * 6),
        x: heart.x + (index % 2 === 0 ? -10 : 10),
        alpha: 0,
        scale: heart.scale * 1.25,
        duration: 950,
        delay: index * 40,
        ease: "Cubic.Out",
        onComplete: () => heart.destroy(),
      });
    }
  }

  function sparkleBurst(scene, x, y, palette, count = 4) {
    for (let index = 0; index < count; index += 1) {
      const sparkle = art(scene, x, y, "prop:sparkle", 0.5);
      const angle = ((Math.PI * 2) / count) * index - Math.PI / 2;
      scene.tweens.add({
        targets: sparkle,
        x: x + Math.cos(angle) * 26,
        y: y + Math.sin(angle) * 22 - 8,
        alpha: 0,
        scale: sparkle.scale * 1.5,
        angle: 90,
        duration: 620,
        ease: "Quad.Out",
        onComplete: () => sparkle.destroy(),
      });
    }
  }

  function createFoodBag(scene, x, y, title, trialFood, bagColor, textColor, palette) {
    const bag = scene.add.container(x, y);
    const g = scene.add.graphics();
    g.fillStyle(bagColor, 1);
    g.fillRoundedRect(-24, -34, 48, 68, 8);
    g.fillStyle(0x000000, 0.07);
    g.fillRect(14, -26, 8, 60);
    g.lineStyle(1.6, 0x6b4a2b, 0.35);
    g.lineBetween(-24, -24, 24, -24); // folded top
    g.strokeRoundedRect(-24, -34, 48, 68, 8);
    bag.add([
      g,
      text(scene, 0, -12, title, { fontSize: "9px", fontStyle: "900", color: textColor }).setOrigin(0.5),
      createFoodPiece(scene, trialFood, 0, 12, palette, 0.9),
    ]);
    return bag;
  }

  function drawRoom(scene, width, height, palette, layout) {
    const { floorY } = layout;
    const g = scene.add.graphics();
    // Wall with soft stripes.
    g.fillGradientStyle(palette.wallTop, palette.wallTop, palette.wallBottom, palette.wallBottom, 1);
    g.fillRect(0, 0, width, floorY);
    g.fillStyle(palette.wallStripe, 0.32);
    for (let x = 8; x < width; x += 30) g.fillRect(x, 0, 12, floorY);
    // Floor boards.
    g.fillGradientStyle(palette.floorTop, palette.floorTop, palette.floorBottom, palette.floorBottom, 1);
    g.fillRect(0, floorY, width, height - floorY);
    g.lineStyle(2, palette.floorLine, 0.22);
    for (let row = 1; row < 9; row += 1) {
      const y = floorY + ((height - floorY) * ((row / 9) ** 1.35));
      g.lineBetween(0, y, width, y);
      const offset = (row % 2) * 60;
      for (let x = offset + 40; x < width; x += 120) {
        const nextY = floorY + ((height - floorY) * (((row + 1) / 9) ** 1.35));
        g.lineBetween(x, y, x, nextY);
      }
    }
    // Skirting board.
    g.fillStyle(palette.skirting, 1);
    g.fillRect(0, floorY - 10, width, 12);
    g.fillStyle(palette.floorLine, 0.35);
    g.fillRect(0, floorY + 2, width, 3);

    // Window with sky, clouds and hills.
    const wx = width * 0.07;
    const wy = layout.playH * 0.15;
    const ww = width * 0.34;
    const wh = layout.playH * 0.3;
    drawRoundedPanel(scene, wx - 6, wy - 6, ww + 12, wh + 12, 18, palette.windowFrame, 1, palette.frameShadow, 3);
    const glass = scene.add.graphics();
    glass.fillGradientStyle(palette.skyTop, palette.skyTop, palette.skyBottom, palette.skyBottom, 1);
    glass.fillRoundedRect(wx, wy, ww, wh, 13);
    glass.fillStyle(0xffffff, 0.9);
    glass.fillEllipse(wx + ww * 0.3, wy + wh * 0.3, ww * 0.32, wh * 0.13);
    glass.fillEllipse(wx + ww * 0.42, wy + wh * 0.24, ww * 0.22, wh * 0.14);
    glass.fillEllipse(wx + ww * 0.75, wy + wh * 0.45, ww * 0.22, wh * 0.09);
    glass.fillStyle(palette.hillDark, 1);
    glass.fillEllipse(wx + ww * 0.25, wy + wh * 0.98, ww * 0.9, wh * 0.42);
    glass.fillStyle(palette.hill, 1);
    glass.fillEllipse(wx + ww * 0.8, wy + wh * 1.0, ww * 0.95, wh * 0.36);
    glass.fillStyle(palette.windowFrame, 1);
    glass.fillRect(wx + ww / 2 - 3, wy, 6, wh);
    glass.fillRect(wx, wy + wh * 0.5 - 3, ww, 6);
    const mask = scene.make.graphics({ add: false });
    mask.fillStyle(0xffffff);
    mask.fillRoundedRect(wx, wy, ww, wh, 13);
    glass.setMask(mask.createGeometryMask());
    // Curtains and rail.
    const curtains = scene.add.graphics();
    curtains.fillStyle(palette.woodDark, 1);
    curtains.fillRoundedRect(wx - 22, wy - 18, ww + 44, 7, 3);
    for (const side of [-1, 1]) {
      const cx = side < 0 ? wx - 16 : wx + ww - 10;
      curtains.fillStyle(palette.curtain, 1);
      curtains.fillRoundedRect(cx, wy - 14, 26, wh + 34, { tl: 4, tr: 4, bl: 13, br: 13 });
      curtains.fillStyle(palette.curtainShadow, 0.5);
      curtains.fillRect(cx + 7, wy - 12, 3, wh + 28);
      curtains.fillRect(cx + 16, wy - 12, 3, wh + 28);
    }

    // Framed paw picture.
    const fx = width * 0.64;
    const fy = layout.playH * 0.17;
    const fw = width * 0.22;
    const fh = layout.playH * 0.17;
    drawRoundedPanel(scene, fx, fy, fw, fh, 10, palette.wood, 1, palette.woodDark, 3);
    drawRoundedPanel(scene, fx + 7, fy + 7, fw - 14, fh - 14, 6, 0xfff8ee, 1);
    const paw = scene.add.graphics();
    const pcx = fx + fw / 2;
    const pcy = fy + fh / 2 + 4;
    const pr = Math.min(fw, fh) * 0.13;
    paw.fillStyle(0xf2a48c, 1);
    paw.fillEllipse(pcx, pcy + pr * 0.4, pr * 2.3, pr * 1.9);
    for (const [dx, dy] of [[-1.25, -0.9], [-0.45, -1.55], [0.45, -1.55], [1.25, -0.9]]) {
      paw.fillCircle(pcx + dx * pr, pcy + dy * pr, pr * 0.48);
    }

    // "GOOD DOG" sign.
    const sx = width * 0.75;
    const sy = layout.playH * 0.44;
    const sign = scene.add.graphics();
    sign.lineStyle(2, palette.woodDark, 1);
    sign.lineBetween(sx - 22, sy - 26, sx, sy - 38);
    sign.lineBetween(sx + 22, sy - 26, sx, sy - 38);
    sign.fillStyle(palette.woodDark, 1);
    sign.fillCircle(sx, sy - 38, 3);
    drawRoundedPanel(scene, sx - width * 0.11, sy - 26, width * 0.22, 28, 9, 0x7a5a4b, 1, 0x5f4438, 2);
    text(scene, sx, sy - 12, "GOOD DOG", { fontSize: `${Math.round(clamp(width * 0.03, 10, 14))}px`, fontStyle: "900", color: "#fff7e9" }).setOrigin(0.5);

    // Rug under the dog.
    const rug = scene.add.graphics();
    rug.fillStyle(palette.rugOuter, 1);
    rug.fillEllipse(layout.dog.x, layout.dog.y + 2, width * 0.66, layout.playH * 0.12);
    rug.fillStyle(palette.rugInner, 1);
    rug.fillEllipse(layout.dog.x, layout.dog.y + 2, width * 0.54, layout.playH * 0.08);
  }

  // Park for the play part: sky, hills, trees, grass, path, bench, flowers.
  function drawPark(scene, width, height, layout) {
    const horizon = layout.playH * 0.58;
    const g = scene.add.graphics();
    g.fillGradientStyle(0xaacde2, 0xaacde2, 0xe9f0ee, 0xe9f0ee, 1);
    g.fillRect(0, 0, width, horizon + 4);
    g.fillStyle(0xf3e6bd, 1);
    g.fillCircle(width * 0.84, layout.playH * 0.2, 26);
    g.fillStyle(0xf3e6bd, 0.25);
    g.fillCircle(width * 0.84, layout.playH * 0.2, 40);
    g.fillStyle(0xfaf8f1, 0.9);
    for (const [cx, cy, s] of [[0.2, 0.2, 1], [0.55, 0.13, 0.8], [0.62, 0.3, 0.6]]) {
      g.fillEllipse(width * cx, layout.playH * cy, 70 * s, 22 * s);
      g.fillEllipse(width * cx + 16 * s, layout.playH * cy - 8 * s, 44 * s, 22 * s);
    }
    // Far hills.
    g.fillStyle(0xc4dcaa, 1);
    g.fillEllipse(width * 0.2, horizon + 6, width * 0.9, 90);
    g.fillStyle(0xb4d39c, 1);
    g.fillEllipse(width * 0.85, horizon + 10, width * 0.8, 74);
    // Trees.
    const tree = (x, y, s) => {
      g.fillStyle(0x9a6a45, 1);
      g.fillRoundedRect(x - 5 * s, y - 34 * s, 10 * s, 40 * s, 4 * s);
      g.fillStyle(0x86ad72, 1);
      g.fillCircle(x, y - 54 * s, 26 * s);
      g.fillCircle(x - 20 * s, y - 40 * s, 19 * s);
      g.fillCircle(x + 20 * s, y - 40 * s, 19 * s);
      g.fillStyle(0x97bb82, 0.8);
      g.fillCircle(x - 8 * s, y - 62 * s, 12 * s);
    };
    tree(width * 0.1, horizon + 6, 1.15);
    tree(width * 0.3, horizon - 2, 0.75);
    tree(width * 0.92, horizon + 8, 1.05);
    // Grass.
    g.fillGradientStyle(0xb4d393, 0xb4d393, 0x98bd7b, 0x98bd7b, 1);
    g.fillRect(0, horizon, width, height - horizon);
    // Path curving away.
    g.fillStyle(0xe8d7b4, 1);
    g.beginPath();
    g.moveTo(width * 0.46, horizon);
    g.lineTo(width * 0.56, horizon);
    g.lineTo(width * 0.98, height);
    g.lineTo(width * 0.62, height);
    g.closePath();
    g.fillPath();
    // Bench.
    const bx = width * 0.66;
    const by = horizon + 18;
    g.fillStyle(0x8a5d3c, 1);
    g.fillRect(bx - 30, by - 18, 60, 6);
    g.fillRect(bx - 30, by - 8, 60, 6);
    g.fillRect(bx - 26, by - 2, 5, 14);
    g.fillRect(bx + 21, by - 2, 5, 14);
    // Bushes and flowers.
    g.fillStyle(0x8ab478, 1);
    for (const [x, s] of [[0.03, 1], [0.97, 0.9], [0.42, 0.6]]) {
      g.fillCircle(width * x, horizon + 14, 18 * s);
      g.fillCircle(width * x + 16 * s, horizon + 18, 14 * s);
    }
    const flowers = [[0.08, 0.72], [0.22, 0.9], [0.35, 0.68], [0.9, 0.7], [0.75, 0.98], [0.12, 1.0]];
    for (const [fx, fy] of flowers) {
      const x = width * fx;
      const y = layout.playH * fy;
      g.fillStyle(fx > 0.5 ? 0xeebcc4 : 0xf1e2ad, 1);
      for (let i = 0; i < 5; i += 1) g.fillCircle(x + Math.cos(i * 1.26) * 4, y + Math.sin(i * 1.26) * 4, 3);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x, y, 2);
    }
    // Soft shadow under the dog.
    g.fillStyle(0x4f8a3d, 0.18);
    g.fillEllipse(layout.dog.x, layout.dog.y + 2, width * 0.5, layout.playH * 0.07);
  }

  // A faint paper grain laid over the whole scene, for a matte, printed look.
  function addPaperGrain(scene, width, height) {
    if (!scene.textures.exists("paper-grain")) {
      const size = 192;
      const texture = scene.textures.createCanvas("paper-grain", size, size);
      const ctx = texture.getContext();
      const image = ctx.createImageData(size, size);
      for (let i = 0; i < image.data.length; i += 4) {
        const v = 235 + Math.floor(Math.random() * 20);
        image.data[i] = v;
        image.data[i + 1] = v - 3;
        image.data[i + 2] = v - 8;
        image.data[i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
      // A few soft fibres.
      ctx.globalAlpha = 0.08;
      ctx.strokeStyle = "#8a6a4a";
      for (let i = 0; i < 40; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.random() * 10, y + Math.random() * 6, x + 6 + Math.random() * 14, y + Math.random() * 8 - 4);
        ctx.stroke();
      }
      texture.refresh();
    }
    return scene.add.tileSprite(0, 0, width, height, "paper-grain")
      .setOrigin(0)
      .setDepth(100)
      .setAlpha(0.55)
      .setBlendMode(getPhaser().BlendModes.MULTIPLY);
  }

  // Runs draw(), returns everything it added so it can be shown or hidden.
  function captureLayer(scene, draw) {
    const before = new Set(scene.children.list);
    draw();
    const objects = scene.children.list.filter((object) => !before.has(object));
    return {
      objects,
      setVisible(visible) {
        objects.forEach((object) => object.setVisible(visible));
      },
    };
  }

  // A hand that can hold one item at its pinch point.
  function createHand(scene, x, y, size = 0.72) {
    const hand = scene.add.container(x, y);
    const holder = scene.add.container(0, 0);
    const picture = scene.add.image(0, 0, "prop:hand").setOrigin(0.5, HAND.gripY / HAND.height).setScale(size / TEX);
    hand.add([holder, picture]);
    hand.holder = holder;
    hand.hold = (item, offsetY = -6) => {
      holder.removeAll(true);
      if (item) holder.add(item.setPosition(0, offsetY));
      return hand;
    };
    return hand;
  }

  // Dimmed overlay with a title, a subtitle and a Start button. The two
  // options are added on top by the caller. waitForStart() resolves on tap.
  function createIntroCard(scene, width, layout, palette, title, subtitle) {
    const depth = 50;
    const shade = scene.add.rectangle(width / 2, layout.playH / 2, width, layout.playH, 0x3b2a1f, 0.42).setDepth(depth);
    shade.setInteractive(); // blocks taps on the dog behind it
    const titleText = text(scene, width / 2, layout.playH * 0.2, title, {
      fontSize: "26px", fontStyle: "900", color: "#fffaf2",
    }).setOrigin(0.5).setDepth(depth + 2);
    const subText = text(scene, width / 2, layout.playH * 0.2 + 32, subtitle, {
      fontSize: "15px", fontStyle: "700", color: "#fff1df", align: "center", wordWrap: { width: width - 60 },
    }).setOrigin(0.5).setDepth(depth + 2);

    const bw = 168;
    const bh = 52;
    const button = scene.add.container(width / 2, layout.playH * 0.86).setDepth(depth + 3);
    const bg = scene.add.graphics();
    bg.fillStyle(0x6b4a2b, 0.25);
    bg.fillRoundedRect(-bw / 2, -bh / 2 + 4, bw, bh, bh / 2);
    bg.fillStyle(0xdc9264, 1);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, bh / 2);
    bg.lineStyle(2, 0xb06f45, 1);
    bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, bh / 2);
    button.add([bg, text(scene, 0, 0, "Start", { fontSize: "19px", fontStyle: "900", color: "#fffaf2" }).setOrigin(0.5)]);
    button.setSize(bw, bh);
    // Container hit areas start at the top-left corner (see the tray fix).
    button.setInteractive(new (getPhaser()).Geom.Rectangle(0, 0, bw, bh), (area, px, py) => area.contains(px, py));
    const pulse = scene.tweens.add({ targets: button, scale: 1.06, duration: 650, yoyo: true, repeat: -1, ease: "Sine.InOut" });

    return {
      depth,
      waitForStart() {
        return new Promise((resolve) => {
          button.once("pointerdown", () => {
            pulse.stop();
            button.disableInteractive();
            scene.tweens.add({ targets: button, alpha: 0, scale: 0.9, duration: 200, onComplete: () => button.destroy() });
            resolve();
          });
        });
      },
      setSubtitle(message) {
        subText.setText(message);
        subText.setScale(0.8);
        scene.tweens.add({ targets: subText, scale: 1, duration: 220, ease: "Back.Out" });
      },
      close() {
        return new Promise((resolve) => {
          scene.tweens.add({
            targets: [shade, titleText, subText],
            alpha: 0,
            duration: 320,
            onComplete: () => {
              shade.destroy();
              titleText.destroy();
              subText.destroy();
              if (button.active) button.destroy();
              resolve();
            },
          });
        });
      },
    };
  }

  function createBowl(scene, x, y, palette) {
    const bowl = scene.add.container(x, y);
    bowl.add(art(scene, 0, 0, "prop:bowl", 0.8));
    return bowl;
  }

  function createFoodPiece(scene, trial, x, y, palette, scale = 1) {
    const piece = scene.add.container(x, y);
    piece.add(art(scene, 0, 0, trial?.t === 1 ? "prop:carrot" : "prop:fish", 0.5));
    piece.setScale(scale);
    return piece;
  }

  function createRopeToy(scene, x, y, palette) {
    const rope = scene.add.container(x, y);
    rope.add(art(scene, 0, 0, "prop:rope", 0.85));
    rope.setSize(150, 90); // bigger than the picture: easy to grab with a finger
    rope.setInteractive({ cursor: "grab" });
    return rope;
  }

  function createDisc(scene, x, y, palette) {
    const disc = scene.add.container(x, y);
    disc.add(art(scene, 0, 0, "prop:disc", 0.85));
    disc.setSize(70, 70);
    disc.setInteractive({ cursor: "pointer" });
    return disc;
  }

  function createSpeechBubble(scene, x, y, palette) {
    const bubble = scene.add.container(x, y);
    const bg = scene.add.graphics();
    const label = text(scene, 0, 0, "", { fontSize: "13px", fontStyle: "800", color: colorHex(palette.text) }).setOrigin(0.5);
    bubble.add([bg, label]);
    // Same calls the game rules used on the old text bubble.
    bubble.setText = (message) => {
      label.setText(message);
      const w = label.width + 24;
      const h = label.height + 14;
      bg.clear();
      bg.fillStyle(0x6b4a2b, 0.08);
      bg.fillRoundedRect(-w / 2 + 2, -h / 2 + 3, w, h, h / 2);
      bg.fillStyle(palette.bubble, 1);
      bg.lineStyle(2, palette.bubbleBorder, 1);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      bg.fillTriangle(-w / 2 + 16, h / 2 - 2, -w / 2 + 30, h / 2 - 2, -w / 2 + 10, h / 2 + 10);
      return bubble;
    };
    return bubble;
  }

  function createStatusHud(scene, width, height, palette, detail = {}) {
    // Top bar: only the puppy's name and study day. (Coins, heart and level
    // were game decoration the study does not use, so they are not shown.)
    const top = 12;
    const pillH = 40;
    const nameW = Math.min(width - 24, 260);
    const nameX = (width - nameW) / 2;
    drawRoundedPanel(scene, nameX, top, nameW, pillH, pillH / 2, palette.bubble, 1, palette.bubbleBorder, 2);
    const title = text(scene, width / 2, top + pillH / 2, detail.puppyName ? `${detail.puppyName} · Day ${detail.studyDay || 1}` : `Golden Retriever · Day ${detail.studyDay || 1}`, {
      fontSize: "14px",
      fontStyle: "800",
      color: colorHex(palette.text),
    }).setOrigin(0.5);
    if (title.width > nameW - 20) title.setScale((nameW - 20) / title.width);

    const hintY = height - 142;
    const bubble = drawRoundedPanel(scene, 14, hintY, width - 28, 48, 18, palette.bubble, 0.97, palette.bubbleBorder, 2);
    const hint = text(scene, width / 2, hintY + 24, "", {
      fontSize: `${Math.round(clamp(width * 0.034, 12, 15))}px`,
      color: colorHex(palette.text),
      align: "center",
      wordWrap: { width: width - 60 },
    }).setOrigin(0.5);

    return {
      bubble,
      hint,
      updateProgress() {}, // no level or coins on screen any more
      setHint(message) {
        hint.setText(message);
      },
    };
  }

  function createActionDock(scene, width, height, palette, activityIsTug, fedDone, trial) {
    const dockY = height - 88;
    const dock = drawRoundedPanel(scene, width * 0.08, dockY, width * 0.84, 58, 22, palette.bubble, 1, palette.bubbleBorder, 2);
    const divider = scene.add.rectangle(width * 0.5, dockY + 29, 2, 36, palette.bubbleBorder).setAlpha(0.8);
    const chipW = width * 0.36;
    const feedIconBg = drawRoundedPanel(scene, width * 0.11, dockY + 7, chipW, 44, 16, fedDone ? palette.idleChip : palette.activeChip, 1);
    const feedIcon = art(scene, width * 0.11 + 30, dockY + 29, trial?.t === 1 ? "prop:carrot" : "prop:fish", 0.62).setVisible(false);
    const feedLabel = text(scene, width * 0.11 + chipW * 0.62, dockY + 29, "FEED", { fontSize: "15px", fontStyle: fedDone ? "700" : "900", color: colorHex(palette.text) }).setOrigin(0.5);

    const playIconBg = drawRoundedPanel(scene, width * 0.53, dockY + 7, chipW, 44, 16, fedDone ? palette.activeChip : palette.idleChip, 1);
    const playIcon = art(scene, width * 0.53 + 30, dockY + 29, activityIsTug ? "prop:rope" : "prop:disc", activityIsTug ? 0.36 : 0.48).setVisible(false);
    const playLabel = text(scene, width * 0.53 + chipW * 0.62, dockY + 29, "PLAY", { fontSize: "15px", fontStyle: fedDone ? "900" : "700", color: colorHex(palette.text) }).setOrigin(0.5);

    const stepLabel = text(scene, width * 0.5, height - 15, "Feed first, then play.", {
      fontSize: "12px",
      color: colorHex(palette.textSoft),
    }).setOrigin(0.5);

    return {
      dock, divider, feedIconBg, feedIcon, feedLabel, playIconBg, playIcon, playLabel, stepLabel,
      // The icons stay hidden until today's pick has been shown.
      revealFeed() { feedIcon.setVisible(true); },
      revealPlay() { playIcon.setVisible(true); },
      setMode(mode = "feed") {
        if (mode === "feedIntro" || mode === "playIntro") {
          const isFeed = mode === "feedIntro";
          feedIconBg.setAlpha(isFeed ? 1 : 0.55);
          playIconBg.setAlpha(isFeed ? 0.75 : 1);
          feedLabel.setStyle({ fontStyle: isFeed ? "900" : "700" });
          playLabel.setStyle({ fontStyle: isFeed ? "700" : "900" });
          stepLabel.setText(isFeed ? "Tap Start to see today's snack." : "Tap Start to see today's game.");
          return;
        }
        const feedActive = mode === "feed";
        const playActive = mode === "play";
        const done = mode === "done";
        feedIconBg.setAlpha(feedActive || done ? 1 : 0.75);
        playIconBg.setAlpha(playActive || done ? 1 : 0.75);
        feedLabel.setStyle({ fontStyle: feedActive ? "900" : "700" });
        playLabel.setStyle({ fontStyle: playActive || done ? "900" : "700" });
        if (done) stepLabel.setText("Today's puppy tasks are done.");
        else stepLabel.setText(feedActive ? "Tap to feed one bite at a time." : (activityIsTug ? `Pull the rope ${TUG_REQUIRED} times.` : `Throw the disc ${FETCH_REQUIRED} times.`));
      },
    };
  }

  // Reactions: the dog's action plus the same number of hearts as before.
  function animatePetReaction(scene, dogParts, palette, mode = "pet") {
    const hearts = { pet: 4, eat: 2, tug: 3, fetch: 5, happy: 6 }[mode] ?? 4;
    dogParts.play(mode);
    const top = dogParts.anchor("headTop");
    burstHearts(scene, top.x, top.y - 4, palette, hearts);
  }

  // ---------------------------------------------------------------------------
  // 4. Game rules and the daily sequence. Counts, flags, busy guards and the
  //    completion callbacks are the original ones; the reveal steps, the hand
  //    and the park are added around them.
  // ---------------------------------------------------------------------------
  function createScene(detail, width, height, palette) {
    const Phaser = getPhaser();
    const layout = layoutFor(width, height);

    return class PuppyPetGameScene extends Phaser.Scene {
      preload() {
        preloadArt(this);
      }

      create() {
        this.cameras.main.setZoom(DPR);
        this.cameras.main.centerOn(width / 2, height / 2);

        const trial = detail.trial || { t: 0, a: 0, e: 6 };
        const activityIsTug = trial.a === 1;
        const foodName = trial.t === 1 ? "Carrot" : "Fish";
        const foodKey = trial.t === 1 ? "prop:carrot" : "prop:fish";
        const gameName = activityIsTug ? "Tug rope" : "Flying disc";
        const flags = {
          fed: Boolean(document.querySelector("#food-token")?.disabled),
          played: Boolean(document.querySelector("#activity-token")?.disabled),
        };
        const progress = {
          petCount: 0,
          fedPieces: flags.fed ? FOOD_REQUIRED : 0,
          tugCount: flags.played && activityIsTug ? TUG_REQUIRED : 0,
          fetchCount: flags.played && !activityIsTug ? FETCH_REQUIRED : 0,
          busy: false,
        };
        // Which step is on screen: feedIntro, tease, feed, moving, playIntro, play, done.
        let phase = "feedIntro";
        let toyRevealed = flags.played;

        const wait = (ms) => new Promise((resolve) => this.time.delayedCall(ms, resolve));
        const tween = (config) => new Promise((resolve) => {
          this.tweens.add({ ...config, onComplete: (...args) => { config.onComplete?.(...args); resolve(); } });
        });

        // Two backgrounds; only one is visible at a time.
        const home = captureLayer(this, () => {
          drawRoom(this, width, height, palette, layout);
          createBowl(this, layout.bowl.x, layout.bowl.y, palette);
        });
        const park = captureLayer(this, () => drawPark(this, width, height, layout));
        const showPlace = (place) => {
          home.setVisible(place === "home");
          park.setVisible(place === "park");
        };

        addPaperGrain(this, width, height);
        const hud = createStatusHud(this, width, height, palette, detail);
        const dog = createPuppy(this, layout.dog.x, layout.dog.y, palette, trial.e, layout.dogScale);
        dog.dog.setScale(1.08);
        const ropeLine = this.add.graphics();
        const rope = createRopeToy(this, layout.rope.x, layout.rope.y, palette);
        const disc = createDisc(this, layout.disc.x, layout.disc.y, palette);
        const dock = createActionDock(this, width, height, palette, activityIsTug, flags.fed, trial);
        const speech = createSpeechBubble(this, layout.speech.x, layout.speech.y, palette).setVisible(false).setDepth(30);

        rope.setVisible(false);
        disc.setVisible(false);
        rope.disableInteractive();
        disc.disableInteractive();

        // Today's food bag (placed after the reveal) and the feeding hand.
        let foodBag = null;
        const bagTop = { x: layout.bag.x, y: layout.bag.y - 44 };
        const hand = createHand(this, bagTop.x, bagTop.y).setDepth(20).setVisible(false);

        // Taps anywhere in the scene feed during the feeding step.
        const feedZone = this.add.zone(width / 2, layout.playH / 2, width, layout.playH).setDepth(40);

        const dotColor = 0xcf875c;
        const feedDots = Array.from({ length: FOOD_REQUIRED }, (_, index) => this.add.circle(bagTop.x - 21 + (index * 14), bagTop.y - 8, 5, dotColor, index < progress.fedPieces ? 1 : 0.25).setStrokeStyle(1.5, dotColor).setVisible(false));
        const playTarget = activityIsTug ? TUG_REQUIRED : FETCH_REQUIRED;
        const playAnchor = activityIsTug ? rope : disc;
        // The tug counter sits left of the rope so it does not cover the paws.
        const playUiX = playAnchor.x + (activityIsTug ? -width * 0.17 : 0);
        const playDots = Array.from({ length: playTarget }, (_, index) => this.add.circle(playUiX - ((playTarget - 1) * 7) + (index * 14), playAnchor.y - 32, 5, dotColor, flags.played ? 1 : 0.25).setStrokeStyle(1.5, dotColor).setVisible(false));

        const foodCounter = text(this, bagTop.x, bagTop.y - 26, `Bites ${progress.fedPieces}/${FOOD_REQUIRED}`, {
          fontSize: "12px",
          color: colorHex(palette.text),
        }).setOrigin(0.5).setVisible(false);
        const playCounter = text(this, playUiX, playAnchor.y - 50, `${activityIsTug ? "Tugs" : "Throws"} ${flags.played ? playTarget : 0}/${playTarget}`, {
          fontSize: "12px",
          color: colorHex(palette.text),
        }).setOrigin(0.5).setVisible(false);
        const setFeedUiVisible = (visible) => [foodCounter, ...feedDots].forEach((item) => item.setVisible(visible));
        const setPlayUiVisible = (visible) => [playCounter, ...playDots].forEach((item) => item.setVisible(visible));

        const ropeStart = { x: rope.x, y: rope.y };
        const discStart = { x: disc.x, y: disc.y };

        // Tug: a short rope runs from the toy to the dog's mouth while playing.
        this.events.on("update", () => {
          ropeLine.clear();
          if (!activityIsTug || !toyRevealed || !flags.fed || flags.played) return;
          const mouth = dog.anchor("mouth");
          const endX = rope.x + 40;
          const endY = rope.y;
          ropeLine.lineStyle(7, 0x9b6a45, 1);
          ropeLine.beginPath();
          ropeLine.moveTo(endX, endY);
          const sag = 14 - clamp(Math.abs(ropeStart.x - rope.x) / 6, 0, 12); // a pulled rope goes taut either way
          const midX = (endX + mouth.x) / 2 - sag;
          const midY = (endY + mouth.y) / 2 + sag;
          for (let step = 1; step <= 12; step += 1) {
            const t = step / 12;
            ropeLine.lineTo(((1 - t) * (1 - t) * endX) + (2 * (1 - t) * t * midX) + (t * t * mouth.x), ((1 - t) * (1 - t) * endY) + (2 * (1 - t) * t * midY) + (t * t * mouth.y));
          }
          ropeLine.strokePath();
        });

        const refreshProgress = () => {
          const playValue = activityIsTug ? progress.tugCount / TUG_REQUIRED : progress.fetchCount / FETCH_REQUIRED;
          const overall = clamp(((progress.fedPieces / FOOD_REQUIRED) + playValue) / 2, 0, 1);
          hud.updateProgress(flags.played ? 1 : overall);
          foodCounter.setText(`Bites ${progress.fedPieces}/${FOOD_REQUIRED}`);
          playCounter.setText(`${activityIsTug ? "Tugs" : "Throws"} ${activityIsTug ? progress.tugCount : progress.fetchCount}/${playTarget}`);
          feedDots.forEach((dot, index) => dot.setAlpha(index < progress.fedPieces ? 1 : 0.25));
          playDots.forEach((dot, index) => dot.setAlpha(index < (activityIsTug ? progress.tugCount : progress.fetchCount) ? 1 : 0.25));
        };

        const showSpeech = (message) => {
          speech.setText(message);
          speech.setVisible(true);
          speech.setAlpha(1);
          this.tweens.killTweensOf(speech);
          speech.setScale(0.85);
          this.tweens.add({ targets: speech, scale: 1, duration: 140, ease: "Back.Out" });
          this.tweens.add({
            targets: speech,
            alpha: 0,
            delay: 650,
            duration: 350,
            onComplete: () => speech.setVisible(false),
          });
        };

        // ---- Feeding --------------------------------------------------------
        // 1) Both bags are shown; after Start, today's bag is lifted and shaken,
        //    the other one fades away, and today's bag moves to the side.
        const runFeedIntro = async () => {
          phase = "feedIntro";
          showPlace("home");
          dock.setMode("feedIntro");
          hud.setHint("Tap Start to see today's snack.");
          const card = createIntroCard(this, width, layout, palette, "Snack time", "Two snacks. One is picked for today.");
          const bagY = layout.playH * 0.52;
          const carrotBag = createFoodBag(this, width * 0.3, bagY, "CARROT", { t: 1 }, 0xe6c58c, "#7f5833", palette).setScale(1.7).setDepth(card.depth + 1);
          const fishBag = createFoodBag(this, width * 0.7, bagY, "FISH", { t: 0 }, 0xa9bccd, "#3f566b", palette).setScale(1.7).setDepth(card.depth + 1);
          const chosen = trial.t === 1 ? carrotBag : fishBag;
          const other = trial.t === 1 ? fishBag : carrotBag;

          await card.waitForStart();
          await wait(1500); // both options stay on screen for about 2 s
          await tween({ targets: chosen, y: bagY - 44, scale: 1.9, duration: 320, ease: "Back.Out" });
          await tween({ targets: chosen, angle: { from: -10, to: 10 }, duration: 120, yoyo: true, repeat: 3, ease: "Sine.InOut" });
          chosen.setAngle(0);
          card.setSubtitle(`Today: ${foodName}`);
          dock.revealFeed();
          await tween({ targets: other, alpha: 0, y: bagY + 24, scale: 1.4, duration: 420, ease: "Quad.In" });
          other.destroy();
          await wait(450);
          card.close();
          await tween({ targets: chosen, x: layout.bag.x, y: layout.bag.y, scale: 1.15, duration: 560, ease: "Cubic.InOut" });
          chosen.setDepth(5);
          foodBag = chosen;
          setFeedUiVisible(true);
          await runTease();
        };

        // 2) A hand takes a piece out of the bag and circles the dog's head;
        //    the dog follows it with its head and hops twice.
        const offerPoint = () => {
          const mouth = dog.anchor("mouth");
          return { x: mouth.x + 66, y: mouth.y + 8 };
        };
        const takePiece = () => hand.hold(art(this, 0, 0, foodKey, 0.85), -8);
        const runTease = async () => {
          phase = "tease";
          hud.setHint(`Here comes the ${foodName.toLowerCase()}.`);
          takePiece();
          hand.setPosition(bagTop.x, bagTop.y + 16).setAlpha(0).setVisible(true);
          await tween({ targets: hand, alpha: 1, y: bagTop.y - 30, duration: 360, ease: "Quad.Out" });
          const mouth = dog.anchor("mouth");
          const cx = layout.dog.x;
          const cy = mouth.y - 34;
          const r = Math.min(width * 0.27, 110);
          await tween({ targets: hand, x: cx + r, y: cy, duration: 420, ease: "Sine.InOut", onUpdate: () => dog.look(hand.x) });
          dog.play("excited");
          const loop = { t: 0 };
          await tween({
            targets: loop,
            t: 1,
            duration: 2200,
            ease: "Sine.InOut",
            onUpdate: () => {
              const angle = -loop.t * Math.PI * 2;
              hand.setPosition(cx + r * Math.cos(angle), cy + r * 0.5 * Math.sin(angle));
              dog.look(hand.x);
              if (loop.t > 0.5 && !loop.second) {
                loop.second = true;
                dog.play("excited");
              }
            },
          });
          const offer = offerPoint();
          await tween({ targets: hand, x: offer.x, y: offer.y, duration: 380, ease: "Sine.InOut", onUpdate: () => dog.look(hand.x) });
          dog.look(null);
          startFeeding();
        };

        // 3) The participant taps; each tap feeds one bite (4 in total).
        const startFeeding = () => {
          phase = "feed";
          dock.setMode("feed");
          hud.setHint("Tap to feed one bite at a time.");
          feedZone.setInteractive();
          this.tweens.add({ targets: hand, y: "-=6", duration: 700, yoyo: true, repeat: -1, ease: "Sine.InOut" });
        };

        const completeFood = () => {
          if (flags.fed) return;
          flags.fed = true;
          detail.onFoodComplete?.();
          phase = "moving";
          feedZone.disableInteractive();
          animatePetReaction(this, dog, palette, "happy");
          showSpeech("Crunch!");
          hud.setHint("All bites done. Next: play time.");
          dock.setMode("play");
          dock.stepLabel.setText("Next: play time in the park.");
          dock.feedIconBg.setAlpha(0.55);
          refreshProgress();
          this.tweens.killTweensOf(hand);
          this.tweens.add({ targets: hand, alpha: 0, y: hand.y + 40, duration: 400, onComplete: () => hand.setVisible(false) });
          this.time.delayedCall(1800, goToPark);
        };

        // Taps made while a bite is still on its way are remembered (never more
        // than the bites left) and fed right after, so quick tapping works.
        let queuedBites = 0;
        const feedOneBite = () => {
          if (flags.fed || phase !== "feed") return;
          if (progress.busy) {
            const left = FOOD_REQUIRED - progress.fedPieces - 1;
            if (queuedBites < left) queuedBites += 1;
            return;
          }
          progress.busy = true;
          hud.setHint("Feeding one bite...");
          showSpeech(progress.fedPieces === 0 ? "Nom!" : progress.fedPieces === FOOD_REQUIRED - 1 ? "Last bite!" : "More please!");
          this.tweens.killTweensOf(hand);
          const mouth = dog.anchor("mouth");
          this.tweens.add({
            targets: hand,
            x: mouth.x + 14,
            y: mouth.y + 10,
            duration: 220,
            ease: "Quad.In",
            onComplete: () => {
              hand.holder.removeAll(true);
              sparkleBurst(this, mouth.x, mouth.y, palette, 3);
              progress.fedPieces += 1;
              dog.tongue.setVisible(true);
              this.time.delayedCall(240, () => dog.tongue.setVisible(false));
              animatePetReaction(this, dog, palette, "eat");
              refreshProgress();
              if (progress.fedPieces >= FOOD_REQUIRED) {
                progress.busy = false;
                queuedBites = 0;
                completeFood();
                return;
              }
              hud.setHint(`Nice. Feed ${FOOD_REQUIRED - progress.fedPieces} more bite${FOOD_REQUIRED - progress.fedPieces === 1 ? "" : "s"}.`);
              // Back to the bag for the next piece, then offer it again.
              this.tweens.chain({
                targets: hand,
                tweens: [
                  { x: bagTop.x, y: bagTop.y - 4, duration: 240, ease: "Sine.InOut" },
                  { y: bagTop.y + 6, duration: 90, yoyo: true, onYoyo: takePiece },
                  { x: offerPoint().x, y: offerPoint().y, duration: 240, ease: "Sine.Out" },
                ],
                onComplete: () => {
                  progress.busy = false;
                  if (queuedBites > 0) {
                    queuedBites -= 1;
                    feedOneBite();
                  } else {
                    this.tweens.add({ targets: hand, y: "-=6", duration: 700, yoyo: true, repeat: -1, ease: "Sine.InOut" });
                  }
                },
              });
            },
          });
        };
        feedZone.on("pointerdown", feedOneBite);

        // ---- Move to the park -----------------------------------------------
        const goToPark = () => {
          this.cameras.main.fadeOut(320, 255, 248, 238);
          this.cameras.main.once("camerafadeoutcomplete", () => {
            showPlace("park");
            foodBag?.setVisible(false);
            setFeedUiVisible(false);
            dog.dog.x = layout.dog.x;
            this.cameras.main.fadeIn(320, 255, 248, 238);
            runPlayIntro();
          });
        };

        // ---- Play -----------------------------------------------------------
        // Two hands hold up the two toys; after Start, today's toy is raised
        // and shaken, the other one goes away, then the game starts.
        const runPlayIntro = async () => {
          phase = "playIntro";
          dock.setMode("playIntro");
          hud.setHint("Tap Start to see today's game.");
          const card = createIntroCard(this, width, layout, palette, "Play time", "Two games. One is picked for today.");
          const handY = layout.playH * 0.6;
          const discHand = createHand(this, width * 0.3, layout.playH + 120, 0.8).setDepth(card.depth + 1)
            .hold(art(this, 0, 0, "prop:disc", 0.95), -24);
          const ropeHand = createHand(this, width * 0.7, layout.playH + 120, 0.8).setDepth(card.depth + 1)
            .hold(art(this, 0, 0, "prop:rope", 0.72).setAngle(-12), -14);
          this.tweens.add({ targets: [discHand, ropeHand], y: handY, duration: 520, ease: "Back.Out" });
          const chosen = activityIsTug ? ropeHand : discHand;
          const other = activityIsTug ? discHand : ropeHand;

          await card.waitForStart();
          await wait(1500);
          await tween({ targets: chosen, y: handY - 48, duration: 320, ease: "Back.Out" });
          await tween({ targets: chosen, angle: { from: -10, to: 10 }, duration: 120, yoyo: true, repeat: 3, ease: "Sine.InOut" });
          chosen.setAngle(0);
          card.setSubtitle(`Today: ${gameName}`);
          dock.revealPlay();
          await tween({ targets: other, y: layout.playH + 140, alpha: 0, duration: 440, ease: "Quad.In" });
          other.destroy();
          await wait(450);
          card.close();
          // The hand brings the toy to its spot and leaves it there.
          const spot = activityIsTug ? ropeStart : discStart;
          const heldOffset = activityIsTug ? -14 : -24;
          chosen.setDepth(20);
          await tween({ targets: chosen, x: spot.x, y: spot.y - heldOffset, duration: 560, ease: "Cubic.InOut" });
          chosen.holder.setVisible(false);
          const toy = activityIsTug ? rope : disc;
          toy.setVisible(true).setAlpha(1);
          await tween({ targets: chosen, y: layout.playH + 160, alpha: 0, duration: 420, ease: "Quad.In" });
          chosen.destroy();
          toyRevealed = true;
          phase = "play";
          setPlayUiVisible(true);
          unlockActivity();
          refreshProgress();
        };

        const unlockActivity = () => {
          dock.setMode("play");
          dock.feedIconBg.setAlpha(0.55);
          dock.playIconBg.setAlpha(1);
          this.tweens.add({ targets: activityIsTug ? rope : disc, y: "+=6", duration: 1300, yoyo: true, repeat: -1, ease: "Sine.InOut" });
          if (activityIsTug) {
            rope.setInteractive({ cursor: "grab" });
            this.input.setDraggable(rope);
            hud.setHint(`Now tug the rope ${TUG_REQUIRED} times. Pull it left or right and let go.`);
          } else {
            disc.setInteractive({ cursor: "pointer" });
            hud.setHint("Now tap the disc to throw it. The dog will chase it and bring it back.");
          }
        };

        const showDone = () => {
          phase = "done";
          dock.setMode("done");
          hud.setHint("Today's puppy tasks are done. Tap Continue below.");
          const y = layout.playH * 0.3;
          const banner = this.add.container(width / 2, y).setDepth(30);
          const label = text(this, 0, 0, "Today's puppy tasks are done", { fontSize: "16px", fontStyle: "900", color: colorHex(palette.text) }).setOrigin(0.5);
          const w = label.width + 36;
          const bg = drawRoundedPanel(this, -w / 2, -22, w, 44, 22, palette.bubble, 0.97, palette.bubbleBorder, 2);
          banner.add([bg, label]);
          banner.setScale(0.8).setAlpha(0);
          this.tweens.add({ targets: banner, scale: 1, alpha: 1, duration: 320, ease: "Back.Out" });
        };

        const completePlay = () => {
          if (flags.played) return;
          flags.played = true;
          detail.onActivityComplete?.();
          animatePetReaction(this, dog, palette, "happy");
          const top = dog.anchor("headTop");
          burstHearts(this, top.x, top.y - 14, palette, 6);
          showSpeech("Best game ever!");
          refreshProgress();
          rope.disableInteractive();
          this.time.delayedCall(700, showDone);
        };

        const throwDisc = () => {
          if (progress.busy || !flags.fed || flags.played) return;
          progress.busy = true;
          dock.setMode("play");
          hud.setHint("The dog runs after the disc!");
          showSpeech("Go get it!");
          disc.disableInteractive();
          animatePetReaction(this, dog, palette, "fetch");
          this.tweens.killTweensOf(disc);
          const land = layout.fetchLand;
          const arcTop = layout.playH * 0.5;
          this.tweens.add({
            targets: disc,
            x: land.x,
            angle: 720,
            duration: 620,
            ease: "Sine.Out",
            onUpdate: (tw) => {
              const t = tw.progress;
              disc.y = ((1 - t) * (1 - t) * discStart.y) + (2 * (1 - t) * t * arcTop) + (t * t * land.y);
            },
            onComplete: () => {
              sparkleBurst(this, disc.x, disc.y, palette, 4);
              dog.setRunning(true);
              this.tweens.add({
                targets: dog.dog,
                x: land.x + width * 0.12,
                duration: 420,
                ease: "Quad.Out",
                onComplete: () => {
                  const top = dog.anchor("headTop");
                  burstHearts(this, top.x, top.y, palette, 3);
                  disc.setScale(0.55);
                  this.tweens.add({
                    targets: dog.dog,
                    x: { from: dog.dog.x, to: layout.dog.x },
                    duration: 520,
                    ease: "Quad.InOut",
                    onUpdate: () => {
                      const mouth = dog.anchor("mouth");
                      disc.setPosition(mouth.x, mouth.y + 10);
                    },
                    onComplete: () => {
                      dog.setRunning(false);
                      dog.dog.x = layout.dog.x;
                      disc.setPosition(discStart.x, discStart.y);
                      disc.setAngle(0);
                      disc.setScale(1);
                      progress.fetchCount += 1;
                      animatePetReaction(this, dog, palette, "fetch");
                      refreshProgress();
                      progress.busy = false;
                      if (progress.fetchCount >= FETCH_REQUIRED) {
                        completePlay();
                      } else {
                        hud.setHint(FETCH_REQUIRED - progress.fetchCount === 1 ? "Nice catch. Tap the disc one more time." : `Nice catch. ${FETCH_REQUIRED - progress.fetchCount} throws left.`);
                        disc.setInteractive({ cursor: "pointer" });
                        this.tweens.add({ targets: disc, y: "+=6", duration: 1300, yoyo: true, repeat: -1, ease: "Sine.InOut" });
                      }
                    },
                  });
                },
              });
            },
          });
        };

        dog.petZone.on("pointerdown", () => {
          if (phase !== "play" && phase !== "done") return;
          progress.petCount += 1;
          animatePetReaction(this, dog, palette, "pet");
          showSpeech(progress.petCount % 3 === 0 ? "Belly rub?" : progress.petCount % 2 === 0 ? "Happy wag!" : "Woof!");
        });

        if (activityIsTug) {
          // While a finger holds the rope the page must not scroll: a pull is
          // rarely perfectly sideways, and the phone would otherwise take the
          // gesture as a scroll and the rope would not move.
          let holdingRope = false;
          rope.on("pointerdown", () => { holdingRope = true; });
          this.input.on("pointerup", () => { holdingRope = false; });
          const canvas = this.game.canvas;
          const keepOnRope = (event) => { if (holdingRope && event.cancelable) event.preventDefault(); };
          canvas.addEventListener("touchmove", keepOnRope, { passive: false });
          this.events.once("shutdown", () => canvas.removeEventListener("touchmove", keepOnRope));
          this.input.on("dragstart", (pointer, gameObject) => {
            if (gameObject !== rope || !flags.fed || flags.played) return;
            this.tweens.killTweensOf(rope);
            rope.y = ropeStart.y;
            rope.setScale(1.05);
          });
          this.input.on("drag", (pointer, gameObject, dragX, dragY) => {
            if (gameObject !== rope || !flags.fed || flags.played) return;
            // Left or right up to 84 px, and it can be lifted up to 70 px off the ground.
            rope.x = clamp(dragX, Math.max(width * 0.06, ropeStart.x - 84), Math.min(width * 0.94 - 80, ropeStart.x + 84));
            rope.y = clamp(dragY, ropeStart.y - 70, ropeStart.y + 8);
            const pull = rope.x - ropeStart.x;
            dog.pull(pull / 8); // the head is pulled the way the rope goes
          });
          this.input.on("dragend", (pointer, gameObject) => {
            if (gameObject !== rope || !flags.fed || flags.played) return;
            rope.setScale(1);
            const pull = Math.hypot(rope.x - ropeStart.x, rope.y - ropeStart.y); // sideways, up, or both
            dog.pull(0);
            this.tweens.add({ targets: rope, x: ropeStart.x, y: ropeStart.y, duration: 220, ease: "Quad.In" }); // drops back to the ground
            if (pull >= 52) {
              progress.tugCount += 1;
              animatePetReaction(this, dog, palette, "tug");
              refreshProgress();
              showSpeech(progress.tugCount >= TUG_REQUIRED ? "You win!" : "Tug again!");
              hud.setHint(progress.tugCount >= TUG_REQUIRED ? "Great tug session." : `Great! ${TUG_REQUIRED - progress.tugCount} tug${TUG_REQUIRED - progress.tugCount === 1 ? "" : "s"} left.`);
              if (progress.tugCount >= TUG_REQUIRED) {
                completePlay();
              }
            }
          });
        } else {
          disc.on("pointerdown", throwDisc);
        }

        // ---- Where to start (coming back to the page keeps finished steps) --
        refreshProgress();
        if (flags.played) {
          showPlace("park");
          dock.revealFeed();
          dock.revealPlay();
          dock.feedIconBg.setAlpha(0.55);
          (activityIsTug ? rope : disc).setVisible(true);
          setPlayUiVisible(true);
          showDone();
        } else if (flags.fed) {
          showPlace("park");
          dock.revealFeed();
          dock.feedIconBg.setAlpha(0.55);
          runPlayIntro();
        } else {
          runFeedIntro();
        }
      }
    };
  }

  // ---------------------------------------------------------------------------
  // 5. Loading Phaser (self-hosted, fetched only when needed) and mounting
  // ---------------------------------------------------------------------------
  let phaserPromise = null;
  let pendingDetail = null;

  function loadPhaser() {
    if (getPhaser()) return Promise.resolve(getPhaser());
    if (!phaserPromise) {
      phaserPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = PHASER_SRC;
        script.async = true;
        script.onload = () => (getPhaser() ? resolve(getPhaser()) : reject(new Error("Phaser did not start.")));
        script.onerror = () => reject(new Error("Phaser could not be downloaded."));
        document.head.appendChild(script);
      }).catch((error) => {
        phaserPromise = null;
        throw error;
      });
    }
    return phaserPromise;
  }

  // Download (not run) Phaser in the background so the playroom opens fast.
  function prefetchPhaser() {
    if (getPhaser() || navigator.connection?.saveData) return;
    const go = () => {
      if (document.querySelector(`link[href="${PHASER_SRC}"]`)) return;
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "script";
      link.href = PHASER_SRC;
      document.head.appendChild(link);
    };
    if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 5000 });
    else setTimeout(go, 2500);
  }

  function mountScene(detail) {
    const Phaser = getPhaser();
    const mount = detail?.mount;
    if (!Phaser || !mount) return;

    destroyActiveGame();

    const width = Math.max(320, Math.round(mount.clientWidth || 560));
    const height = clamp(Math.round(width * 1.55), 560, 820);
    DPR = clamp(window.devicePixelRatio || 1, 1, 2);
    TEX = Math.min(3, DPR * 1.15);
    const palette = makePalette(detail.trial);
    // Phones: let the page scroll when a finger moves up/down on the scene
    // (touch-action: pan-y in styles.css); sideways drags go to the game.
    // Touch-only devices skip mouse input so one tap is not counted twice.
    const touchOnly = Boolean(window.matchMedia?.("(pointer: coarse)").matches && !window.matchMedia?.("(any-pointer: fine)").matches);

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: mount,
      width: Math.round(width * DPR),
      height: Math.round(height * DPR),
      transparent: true,
      backgroundColor: "rgba(0,0,0,0)",
      banner: false,
      audio: { noAudio: true },
      scene: createScene(detail, width, height, palette),
      scale: {
        mode: Phaser.Scale.NONE,
      },
      input: {
        mouse: !touchOnly,
        touch: { capture: false },
      },
      render: {
        antialias: true,
      },
    });

    mount.dataset.phaserPending = "false";
    mount.classList.add("is-phaser-ready");
    const screen = mount.closest(".activity-screen");
    screen?.classList.add("has-phaser-scene");
    screen?.classList.remove("is-phaser-loading");
    ACTIVE.game = game;
    ACTIVE.mount = mount;
    // The canvas is stretched to the mount's width by CSS; keep taps lined up.
    if ("ResizeObserver" in window) {
      ACTIVE.resizeObserver = new ResizeObserver(() => game.scale?.refresh());
      ACTIVE.resizeObserver.observe(mount);
    }
    window.__puppyPendingPhaserDetail = null;
    return true;
  }

  function start(detail) {
    const nextDetail = detail || window.__puppyPendingPhaserDetail;
    const mount = nextDetail?.mount || document.querySelector("#phaser-scene-mount");
    if (!nextDetail || !mount) return false;
    if (!getPhaser()) {
      pendingDetail = { ...nextDetail, mount };
      mount.closest(".activity-screen")?.classList.add("is-phaser-loading");
      loadPhaser()
        .then(() => {
          const ready = pendingDetail;
          pendingDetail = null;
          if (ready?.mount?.isConnected) start(ready);
        })
        .catch((error) => {
          // Fall back to the plain HTML activity cards.
          console.warn("Playroom could not load; showing the simple version.", error);
          pendingDetail = null;
          document.querySelectorAll(".is-phaser-loading").forEach((node) => node.classList.remove("is-phaser-loading"));
        });
      return true;
    }
    try {
      mountScene({ ...nextDetail, mount });
      return true;
    } catch (error) {
      console.error("Phaser bridge could not mount", error);
      mount.closest(".activity-screen")?.classList.remove("is-phaser-loading");
      return false;
    }
  }

  window.PuppyPhaserBridge = {
    ...(window.PuppyPhaserBridge || {}),
    start,
    unmount: destroyActiveGame,
  };

  window.addEventListener("puppy:phaser-mount", (event) => {
    window.PuppyPhaserBridge.start(event?.detail);
  });

  if (document.readyState === "complete") prefetchPhaser();
  else window.addEventListener("load", prefetchPhaser, { once: true });

  window.PuppyPhaserBridge.start(window.__puppyPendingPhaserDetail);
})();
