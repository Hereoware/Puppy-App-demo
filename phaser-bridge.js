(() => {
  const ACTIVE = {
    game: null,
    mount: null,
  };

  const FOOD_REQUIRED = 4;
  const TUG_REQUIRED = 3;
  const FETCH_REQUIRED = 2;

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
  }

  function makePalette(trial) {
    return {
      skyTop: 0xa9dcff,
      skyBottom: 0xf5fbff,
      cloud: 0xffffff,
      wallTop: 0xfff1df,
      wallBottom: 0xf6dcc2,
      wallpaperDot: 0xf4cfb1,
      floor: 0xe6c28e,
      floorShadow: 0xcd9a65,
      rugOuter: 0x8dd9d1,
      rugInner: 0xd9f7f3,
      windowFrame: 0xf7f5ef,
      frameShadow: 0xd2cfca,
      curtain: 0xffc79f,
      curtainShadow: 0xedaa78,
      plantLeaf: 0x6ca66f,
      pot: 0xc78654,
      shelf: 0xae7650,
      shelfShadow: 0x8f5f3f,
      toyBox: 0xb8744c,
      toyBoxLip: 0x91583b,
      lampGlow: 0xfff2b9,
      bowl: 0xd7e6f5,
      bowlTrim: 0x90abc0,
      bowlFood: trial?.t === 1 ? 0xf6923d : 0x85a0bc,
      dogFur: 0xe0ad63,
      dogFurShade: 0xc98c42,
      dogFurLight: 0xf4d498,
      ear: 0xb27637,
      nose: 0x50382c,
      eye: 0x2c241f,
      tongue: 0xff8da0,
      collar: 0x5b7cff,
      collarTag: 0xffd363,
      text: 0x5a4637,
      bubble: 0xfffbf6,
      bubbleBorder: 0xe8d6c7,
      accent: trial?.a === 1 ? 0xf18f52 : 0x5b7cff,
      rope: 0x9b6a45,
      ropeBand: 0xffb56e,
      disc: 0x5a7cff,
      discInner: 0xe6eeff,
      heart: 0xff8097,
      sparkle: 0xffee98,
      progressBg: 0xffffff,
      progressFill: 0x7ecb7c,
    };
  }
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
      const heart = scene.add.text(x + ((index - (count / 2)) * 13), y, "♥", {
        fontFamily: "Inter, Segoe UI, sans-serif",
        fontSize: "18px",
        color: colorHex(palette.heart),
      }).setOrigin(0.5);
      scene.tweens.add({
        targets: heart,
        y: y - 32 - (index * 4),
        x: heart.x + (index % 2 === 0 ? -8 : 8),
        alpha: 0,
        duration: 860,
        ease: "Cubic.Out",
        onComplete: () => heart.destroy(),
      });
    }
  }

  function sparkleBurst(scene, x, y, palette, count = 4) {
    for (let index = 0; index < count; index += 1) {
      const sparkle = scene.add.text(x, y, "✦", {
        fontFamily: "Inter, Segoe UI, sans-serif",
        fontSize: "16px",
        color: colorHex(palette.sparkle),
      }).setOrigin(0.5);
      const offsetX = -18 + (index * 12);
      scene.tweens.add({
        targets: sparkle,
        x: x + offsetX,
        y: y - 18 - (index * 5),
        alpha: 0,
        scale: 1.4,
        duration: 620,
        ease: "Quad.Out",
        onComplete: () => sparkle.destroy(),
      });
    }
  }

  function drawRoom(scene, width, height, palette) {
    const graphics = scene.add.graphics();
    graphics.fillGradientStyle(0xfff4e7, 0xfff4e7, palette.wallBottom, palette.wallBottom, 1);
    graphics.fillRect(0, 0, width, height * 0.72);
    graphics.fillStyle(palette.wallpaperDot, 0.22);
    for (let row = 0; row < 6; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        const px = width * (0.12 + (col * 0.18));
        const py = height * (0.11 + (row * 0.09));
        graphics.fillCircle(px, py, 6);
        graphics.fillCircle(px - 10, py + 8, 4);
        graphics.fillCircle(px + 10, py + 8, 4);
      }
    }
    graphics.fillStyle(palette.floor, 1);
    graphics.fillRect(0, height * 0.72, width, height * 0.28);
    graphics.fillStyle(palette.floorShadow, 0.35);
    graphics.fillRect(0, height * 0.72, width, 12);

    scene.add.ellipse(width * 0.78, height * 0.16, width * 0.24, height * 0.12, palette.lampGlow, 0.35);

    drawRoundedPanel(scene, width * 0.15, height * 0.14, width * 0.28, height * 0.21, 20, palette.windowFrame, 1, palette.frameShadow, 3);
    const windowGlass = scene.add.graphics();
    windowGlass.fillGradientStyle(palette.skyTop, palette.skyTop, palette.skyBottom, palette.skyBottom, 1);
    windowGlass.fillRoundedRect(width * 0.17, height * 0.16, width * 0.24, height * 0.17, 16);
    windowGlass.fillStyle(0xffffff, 0.78);
    windowGlass.fillEllipse(width * 0.24, height * 0.2, 46, 18);
    windowGlass.fillEllipse(width * 0.3, height * 0.19, 34, 16);
    windowGlass.fillCircle(width * 0.35, height * 0.2, 18);
    windowGlass.fillStyle(0x9cd888, 1);
    windowGlass.fillRect(width * 0.17, height * 0.28, width * 0.24, height * 0.05);
    windowGlass.fillStyle(0x7abd69, 1);
    windowGlass.fillEllipse(width * 0.28, height * 0.31, width * 0.18, height * 0.05);

    const curtainLeft = scene.add.graphics();
    curtainLeft.fillStyle(palette.curtain, 1);
    curtainLeft.fillRoundedRect(width * 0.11, height * 0.15, width * 0.07, height * 0.23, 18);
    curtainLeft.fillStyle(palette.curtainShadow, 0.45);
    for (let fold = 0; fold < 4; fold += 1) curtainLeft.fillRect(width * (0.12 + (fold * 0.016)), height * 0.16, width * 0.008, height * 0.21);
    const curtainRight = scene.add.graphics();
    curtainRight.fillStyle(palette.curtain, 1);
    curtainRight.fillRoundedRect(width * 0.4, height * 0.15, width * 0.07, height * 0.23, 18);
    curtainRight.fillStyle(palette.curtainShadow, 0.45);
    for (let fold = 0; fold < 4; fold += 1) curtainRight.fillRect(width * (0.41 + (fold * 0.016)), height * 0.16, width * 0.008, height * 0.21);

    drawRoundedPanel(scene, width * 0.08, height * 0.49, width * 0.26, height * 0.12, 26, 0xd0a075, 1, 0x955f40, 4);
    drawRoundedPanel(scene, width * 0.1, height * 0.51, width * 0.22, height * 0.08, 22, 0xf0dbc4, 1);
    drawRoundedPanel(scene, width * 0.13, height * 0.53, width * 0.16, height * 0.04, 20, 0xfff8ec, 1);

    drawRoundedPanel(scene, width * 0.66, height * 0.13, width * 0.2, height * 0.025, 10, palette.shelf, 1, palette.shelfShadow, 2);
    scene.add.circle(width * 0.71, height * 0.11, 10, 0xffd56f);
    scene.add.text(width * 0.76, height * 0.11, "★", { fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "18px", color: "#ffb24d" }).setOrigin(0.5);
    scene.add.circle(width * 0.82, height * 0.11, 11, 0x8bc6ff);

    drawRoundedPanel(scene, width * 0.74, height * 0.19, width * 0.16, height * 0.1, 18, 0xfffbf6, 1, palette.frameShadow, 3);
    scene.add.text(width * 0.82, height * 0.24, "🐾", { fontFamily: "Segoe UI Emoji, Inter, sans-serif", fontSize: `${Math.round(width * 0.055)}px` }).setOrigin(0.5);

    drawRoundedPanel(scene, width * 0.43, height * 0.78, width * 0.18, height * 0.08, 40, palette.rugOuter, 1);
    drawRoundedPanel(scene, width * 0.455, height * 0.795, width * 0.13, height * 0.05, 28, palette.rugInner, 1);

    const carrotBag = scene.add.container(width * 0.83, height * 0.56);
    carrotBag.add([
      scene.add.rectangle(0, 0, 70, 116, 0xf2c472).setOrigin(0.5),
      scene.add.rectangle(0, -50, 28, 12, 0xfdf2db).setAngle(4),
      scene.add.text(0, -22, "CARROT", { fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "14px", fontStyle: "800", color: "#8c5a2f" }).setOrigin(0.5),
      createFoodPiece(scene, { t: 1 }, -8, 18, palette, 1.4),
      createFoodPiece(scene, { t: 1 }, 12, 10, palette, 1.2),
    ]);

    const fishBag = scene.add.container(width * 0.85, height * 0.69);
    fishBag.add([
      scene.add.rectangle(0, 0, 66, 98, 0x92b9da).setOrigin(0.5),
      scene.add.rectangle(0, -41, 24, 10, 0xf9ead1).setAngle(-4),
      scene.add.text(0, -17, "FISH", { fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "14px", fontStyle: "800", color: "#38556f" }).setOrigin(0.5),
      createFoodPiece(scene, { t: 0 }, -8, 20, palette, 1.2),
      createFoodPiece(scene, { t: 0 }, 10, 12, palette, 1.0),
    ]);

    drawRoundedPanel(scene, width * 0.45, height * 0.06, width * 0.17, height * 0.04, 18, 0x6f5347, 1, 0x533c33, 2);
    scene.add.text(width * 0.535, height * 0.08, "GOOD DOG", {
      fontFamily: "Inter, Segoe UI, sans-serif",
      fontSize: `${Math.round(width * 0.026)}px`,
      fontStyle: "800",
      color: "#fff7e9",
    }).setOrigin(0.5);

    scene.tweens.add({ targets: [carrotBag, fishBag], y: "+=4", duration: 1800, yoyo: true, repeat: -1, ease: "Sine.InOut" });

    return { carrotBag, fishBag };
  }
  function createGoldenRetriever(scene, x, y, palette, energyScore) {
    const dog = scene.add.container(x, y);
    const tail = scene.add.ellipse(-98, -20, 54, 18, palette.dogFurShade).setAngle(-18);
    const tailFluff = scene.add.ellipse(-112, -20, 26, 12, palette.dogFurLight).setAngle(-18);
    const bodyBack = scene.add.ellipse(-22, 4, 136, 86, palette.dogFurShade);
    const body = scene.add.ellipse(0, 0, 144, 92, palette.dogFur);
    const chest = scene.add.ellipse(34, 12, 56, 58, palette.dogFurLight);
    const fluff = scene.add.ellipse(10, -10, 74, 42, palette.dogFurLight, 0.72);
    const hindLeg = scene.add.rectangle(-40, 58, 20, 44, palette.dogFurShade).setOrigin(0.5, 1);
    const rearLeg = scene.add.rectangle(-8, 60, 22, 48, palette.dogFur).setOrigin(0.5, 1);
    const frontLeg = scene.add.rectangle(28, 58, 22, 54, palette.dogFurLight).setOrigin(0.5, 1);
    const paw = scene.add.ellipse(28, 60, 26, 12, palette.dogFurShade);

    const head = scene.add.container(94, -20);
    const earLeft = scene.add.ellipse(-26, -10, 26, 56, palette.ear).setAngle(-26);
    const earRight = scene.add.ellipse(16, -6, 24, 48, palette.ear).setAngle(22);
    const neckFluff = scene.add.ellipse(-24, 18, 36, 28, palette.dogFurLight);
    const face = scene.add.ellipse(0, 0, 92, 80, palette.dogFur);
    const faceGlow = scene.add.ellipse(6, -8, 44, 34, palette.dogFurLight, 0.48);
    const muzzle = scene.add.ellipse(16, 20, 52, 34, palette.dogFurLight);
    const nose = scene.add.ellipse(24, 12, 16, 10, palette.nose);
    const mouthLine = scene.add.arc(18, 24, 12, 10, 14, 162, false, palette.nose).setStrokeStyle(2, palette.nose);
    const tongue = scene.add.ellipse(16, 32, 12, 16, palette.tongue).setVisible(false);
    const eyeLeft = scene.add.circle(-8, -4, 4.5, palette.eye);
    const eyeRight = scene.add.circle(20, -2, 4.5, palette.eye);
    const browLeft = scene.add.rectangle(-8, -13, 12, 3, palette.ear).setAngle(-8);
    const browRight = scene.add.rectangle(20, -11, 12, 3, palette.ear).setAngle(8);
    const cheek = scene.add.ellipse(2, 12, 14, 8, 0xffffff, 0.2);
    head.add([earLeft, earRight, neckFluff, face, faceGlow, muzzle, nose, mouthLine, tongue, eyeLeft, eyeRight, browLeft, browRight, cheek]);

    const collar = scene.add.rectangle(62, 10, 28, 12, palette.collar).setAngle(6);
    const tag = scene.add.circle(72, 16, 7, palette.collarTag);
    const petZone = scene.add.zone(32, 8, 244, 170).setOrigin(0.5);
    petZone.setInteractive({ cursor: "pointer" });

    dog.add([
      tail,
      tailFluff,
      bodyBack,
      body,
      chest,
      fluff,
      hindLeg,
      rearLeg,
      frontLeg,
      paw,
      head,
      collar,
      tag,
      petZone,
    ]);

    scene.tweens.add({
      targets: [tail, tailFluff],
      angle: { from: -26, to: 30 },
      duration: clamp(1700 - ((energyScore ?? 6) * 100), 320, 1500),
      ease: "Sine.InOut",
      yoyo: true,
      repeat: -1,
    });
    scene.tweens.add({
      targets: dog,
      y: y - 4,
      duration: 1400,
      ease: "Sine.InOut",
      yoyo: true,
      repeat: -1,
    });
    scene.tweens.add({
      targets: [eyeLeft, eyeRight],
      scaleY: 0.18,
      hold: 90,
      duration: 120,
      yoyo: true,
      repeat: -1,
      repeatDelay: 2600,
    });

    return {
      dog,
      head,
      body,
      rearLeg,
      tail,
      tailFluff,
      tongue,
      earLeft,
      earRight,
      eyeLeft,
      eyeRight,
      browLeft,
      browRight,
      collar,
      tag,
      muzzle,
      mouthLine,
      frontLeg,
      petZone,
    };
  }

  function createBowl(scene, x, y, palette) {
    const bowl = scene.add.container(x, y);
    bowl.add([
      scene.add.ellipse(0, 12, 88, 28, palette.bowlTrim),
      scene.add.ellipse(0, 4, 78, 18, palette.bowl),
      scene.add.ellipse(0, 0, 56, 10, palette.bowlFood, 0.24),
      scene.add.ellipse(-12, 2, 28, 6, 0xffffff, 0.35),
    ]);
    return bowl;
  }

  function createFoodPiece(scene, trial, x, y, palette, scale = 1) {
    const piece = scene.add.container(x, y);
    if (trial?.t === 1) {
      piece.add([
        scene.add.ellipse(-3, -6, 6, 10, palette.plantLeaf).setAngle(-20),
        scene.add.ellipse(2, -6, 6, 10, palette.plantLeaf).setAngle(18),
        scene.add.ellipse(0, 0, 10, 16, 0xf6923d).setAngle(18),
      ]);
    } else {
      piece.add([
        scene.add.triangle(-6, 0, 0, 0, -7, -4, -7, 4, palette.bowlFood),
        scene.add.ellipse(0, 0, 14, 7, palette.bowlFood),
        scene.add.ellipse(1, 1, 8, 3, 0xdfe9f4),
      ]);
    }
    piece.setScale(scale);
    return piece;
  }

  function createFoodTray(scene, trial, x, y, palette) {
    const tray = scene.add.container(x, y);
    const base = drawRoundedPanel(scene, -36 + x, -18 + y, 72, 44, 16, 0xffffff, 0.98, 0xe7d8c8, 2);
    const bites = [
      createFoodPiece(scene, trial, -18, -4, palette, 0.8),
      createFoodPiece(scene, trial, -4, 2, palette, 0.8),
      createFoodPiece(scene, trial, 10, -6, palette, 0.8),
      createFoodPiece(scene, trial, 22, 1, palette, 0.8),
    ];
    const label = scene.add.text(x, y + 32, trial?.t === 1 ? "Carrot bites" : "Fish bites", {
      fontFamily: "Inter, Segoe UI, sans-serif",
      fontSize: "12px",
      fontStyle: "700",
      color: colorHex(palette.text),
    }).setOrigin(0.5);
    tray.add([base, ...bites]);
    tray.setSize(78, 52);
    tray.setInteractive(new (getPhaser()).Geom.Rectangle(-39, -22, 78, 52), (area, px, py) => area.contains(px, py));
    return { tray, label, bites };
  }

  function createRopeToy(scene, x, y, palette) {
    const rope = scene.add.container(x, y);
    rope.add([
      scene.add.circle(-30, 0, 16, palette.rope),
      scene.add.circle(30, 0, 16, palette.rope),
      scene.add.rectangle(0, 0, 54, 12, palette.rope),
      scene.add.rectangle(-8, 0, 8, 18, palette.ropeBand),
      scene.add.rectangle(10, 0, 8, 18, palette.ropeBand),
    ]);
    rope.setSize(98, 42);
    rope.setInteractive({ cursor: "grab" });
    return rope;
  }

  function createDisc(scene, x, y, palette) {
    const disc = scene.add.container(x, y);
    disc.add([
      scene.add.circle(0, 0, 25, palette.disc),
      scene.add.circle(0, 0, 11, palette.discInner),
      scene.add.ellipse(-8, -8, 12, 7, 0xffffff, 0.4).setAngle(-20),
    ]);
    disc.setSize(58, 58);
    disc.setInteractive({ cursor: "pointer" });
    return disc;
  }

  function createStatusHud(scene, width, height, palette, detail = {}) {
    const coinPill = drawRoundedPanel(scene, 16, 18, 112, 44, 20, 0xfffbf6, 1, palette.bubbleBorder, 3);
    scene.add.circle(38, 40, 14, 0xf4be49);
    scene.add.text(38, 40, "$", { fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "17px", fontStyle: "800", color: "#fff8df" }).setOrigin(0.5);
    const coinValue = scene.add.text(62, 40, "128", { fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "14px", fontStyle: "800", color: colorHex(palette.text) }).setOrigin(0, 0.5);

    drawRoundedPanel(scene, width * 0.28, 18, width * 0.44, 44, 20, 0xfffbf6, 1, palette.bubbleBorder, 3);
    scene.add.text(width * 0.5, 33, detail.puppyName ? `${detail.puppyName} · Day ${detail.studyDay || 1}` : `Golden Retriever · Day ${detail.studyDay || 1}`, {
      fontFamily: "Inter, Segoe UI, sans-serif",
      fontSize: `${Math.max(13, Math.round(width * 0.026))}px`,
      fontStyle: "800",
      color: colorHex(palette.text),
    }).setOrigin(0.5, 0);

    scene.add.text(width * 0.78, 38, "❤", { fontFamily: "Segoe UI Symbol, Inter, sans-serif", fontSize: "26px", color: "#ef6f79" }).setOrigin(0.5);
    drawRoundedPanel(scene, width * 0.81, 25, width * 0.14, 26, 13, 0x8a6d64, 0.82, 0x6f554c, 2);
    const progressFill = drawRoundedPanel(scene, width * 0.815, 29, width * 0.08, 18, 9, 0x91d56b, 1);
    const progressLabel = scene.add.text(width * 0.88, 38, "LV 2", { fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "12px", fontStyle: "800", color: "#fff7ea" }).setOrigin(0.5);

    const bubble = drawRoundedPanel(scene, 20, height - 162, width - 40, 60, 22, palette.bubble, 0.98, palette.bubbleBorder, 2);
    const hint = scene.add.text(width / 2, height - 132, "Pet the dog, then tap the snack tray to feed bite by bite.", {
      fontFamily: "Inter, Segoe UI, sans-serif",
      fontSize: `${Math.max(12, Math.round(width * 0.023))}px`,
      fontStyle: "700",
      color: colorHex(palette.text),
      align: "center",
      wordWrap: { width: width - 92 },
    }).setOrigin(0.5);

    return {
      progressFill,
      progressLabel,
      bubble,
      hint,
      updateProgress(value) {
        progressFill.scaleX = clamp(value, 0.08, 1);
        progressLabel.setText(`LV ${1 + Math.round(clamp(value, 0, 1) * 2)}`);
        coinValue.setText(String(128 + Math.round(clamp(value, 0, 1) * 12)));
      },
      setHint(message) {
        hint.setText(message);
      },
    };
  }
  function createActionDock(scene, width, height, palette, activityIsTug, fedDone) {
    const dock = drawRoundedPanel(scene, width * 0.17, height - 94, width * 0.66, 76, 24, 0xfffbf6, 1, palette.bubbleBorder, 3);
    const divider = scene.add.rectangle(width * 0.5, height - 57, 2, 48, palette.bubbleBorder).setAlpha(0.7);
    const feedIconBg = drawRoundedPanel(scene, width * 0.22, height - 80, width * 0.24, 46, 18, fedDone ? 0xe8ece7 : 0xf8d7b8, 1);
    const feedIcon = scene.add.text(width * 0.28, height - 57, "🥕", { fontFamily: "Segoe UI Emoji, Inter, sans-serif", fontSize: "24px" }).setOrigin(0.5);
    const feedLabel = scene.add.text(width * 0.37, height - 57, "FEED", { fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "15px", fontStyle: fedDone ? "700" : "900", color: colorHex(palette.text) }).setOrigin(0.5);

    const playIconBg = drawRoundedPanel(scene, width * 0.54, height - 80, width * 0.24, 46, 18, fedDone ? 0xf8d7b8 : 0xe8ece7, 1);
    const playIcon = scene.add.text(width * 0.6, height - 57, activityIsTug ? "🪢" : "🥏", { fontFamily: "Segoe UI Emoji, Inter, sans-serif", fontSize: "24px" }).setOrigin(0.5);
    const playLabel = scene.add.text(width * 0.69, height - 57, "PLAY", { fontFamily: "Inter, Segoe UI, sans-serif", fontSize: "15px", fontStyle: fedDone ? "900" : "700", color: colorHex(palette.text) }).setOrigin(0.5);

    const stepLabel = scene.add.text(width * 0.5, height - 22, "Feed first, then play to unlock Continue.", {
      fontFamily: "Inter, Segoe UI, sans-serif",
      fontSize: "12px",
      fontStyle: "700",
      color: colorHex(palette.text),
    }).setOrigin(0.5);

    return {
      dock, divider, feedIconBg, feedIcon, feedLabel, playIconBg, playIcon, playLabel, stepLabel,
      setMode(mode = "feed") {
        const feedActive = mode === "feed";
        const playActive = mode === "play";
        const done = mode === "done";
        feedIconBg.setAlpha(feedActive || done ? 1 : 0.75);
        playIconBg.setAlpha(playActive || done ? 1 : 0.75);
        feedLabel.setStyle({ fontStyle: feedActive ? "900" : "700" });
        playLabel.setStyle({ fontStyle: playActive || done ? "900" : "700" });
        if (done) stepLabel.setText("The dog is happy. Tap Continue below.");
        else stepLabel.setText(feedActive ? "Tap the snack tray to feed one bite at a time." : (activityIsTug ? "Pull the rope three times." : "Throw the disc twice."));
      },
    };
  }
  function animatePetReaction(scene, dogParts, palette, mode = "pet") {
    const config = {
      pet: { headFrom: -5, headTo: 10, tailFrom: -32, tailTo: 38, bodyLift: 10, hearts: 4, tongue: true },
      eat: { headFrom: 4, headTo: -8, tailFrom: -28, tailTo: 26, bodyLift: 6, hearts: 2, tongue: true },
      tug: { headFrom: -10, headTo: 12, tailFrom: -34, tailTo: 40, bodyLift: 12, hearts: 3, tongue: false },
      fetch: { headFrom: -8, headTo: 16, tailFrom: -34, tailTo: 42, bodyLift: 16, hearts: 5, tongue: true },
      happy: { headFrom: -6, headTo: 12, tailFrom: -34, tailTo: 40, bodyLift: 12, hearts: 6, tongue: true },
    }[mode] || { headFrom: -5, headTo: 10, tailFrom: -32, tailTo: 38, bodyLift: 10, hearts: 4, tongue: true };

    dogParts.tongue.setVisible(config.tongue);
    scene.tweens.add({
      targets: dogParts.head,
      angle: { from: config.headFrom, to: config.headTo },
      y: dogParts.head.y - (mode === "eat" ? 2 : 5),
      duration: mode === "eat" ? 110 : 150,
      yoyo: true,
      repeat: mode === "eat" ? 2 : 1,
      ease: "Sine.InOut",
      onComplete: () => {
        dogParts.tongue.setVisible(false);
        dogParts.head.y = -20;
      },
    });
    scene.tweens.add({
      targets: [dogParts.tail, dogParts.tailFluff],
      angle: { from: config.tailFrom, to: config.tailTo },
      duration: 110,
      yoyo: true,
      repeat: mode === "happy" ? 5 : 3,
      ease: "Sine.InOut",
    });
    scene.tweens.add({
      targets: dogParts.dog,
      y: dogParts.dog.y - config.bodyLift,
      duration: 170,
      yoyo: true,
      ease: "Quad.Out",
    });
    scene.tweens.add({
      targets: [dogParts.earLeft, dogParts.earRight],
      angle: {
        from: mode === "eat" ? -20 : -28,
        to: mode === "eat" ? -36 : -18,
      },
      duration: 130,
      yoyo: true,
      repeat: 1,
      ease: "Sine.InOut",
    });
    scene.tweens.add({
      targets: dogParts.frontLeg,
      angle: mode === "tug" ? -18 : -12,
      duration: 140,
      yoyo: true,
      repeat: mode === "happy" ? 2 : 1,
    });
    scene.tweens.add({
      targets: dogParts.rearLeg,
      angle: mode === "fetch" ? 12 : 6,
      duration: 140,
      yoyo: true,
      repeat: 1,
    });
    scene.tweens.add({
      targets: dogParts.tag,
      angle: { from: -8, to: 18 },
      duration: 120,
      yoyo: true,
      repeat: 2,
      ease: "Sine.InOut",
    });
    scene.tweens.add({
      targets: [dogParts.eyeLeft, dogParts.eyeRight],
      scaleY: mode === "eat" ? 0.1 : 0.2,
      duration: 90,
      yoyo: true,
      repeat: 1,
    });
    scene.tweens.add({
      targets: [dogParts.browLeft, dogParts.browRight],
      y: "-=2",
      duration: 120,
      yoyo: true,
      repeat: 1,
    });
    burstHearts(scene, dogParts.dog.x + 64, dogParts.dog.y - 88, palette, config.hearts);
  }

  function animateBite(scene, fromX, fromY, toX, toY, trial, palette, onComplete) {
    const bite = createFoodPiece(scene, trial, fromX, fromY, palette, 0.9);
    bite.setScale(0.9);
    scene.tweens.add({
      targets: bite,
      x: toX,
      y: toY,
      scale: 0.32,
      duration: 420,
      ease: "Cubic.Out",
      onComplete: () => {
        sparkleBurst(scene, toX, toY, palette, 3);
        bite.destroy();
        onComplete?.();
      },
    });
  }

  function createScene(detail, width, height, palette) {
    const Phaser = getPhaser();

    return class PuppyPetGameScene extends Phaser.Scene {
      create() {
        const trial = detail.trial || { t: 0, a: 0, e: 6 };
        const activityIsTug = trial.a === 1;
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

        drawRoom(this, width, height, palette);
        const hud = createStatusHud(this, width, height, palette, detail);
        const bowl = createBowl(this, width * 0.18, height * 0.72, palette);
        const { tray, label: trayLabel, bites: trayBites } = createFoodTray(this, trial, width * 0.83, height * 0.58, palette);
        const dog = createGoldenRetriever(this, width * 0.52, height * 0.63, palette, trial.e);
        dog.dog.setScale(1.08);
        const rope = createRopeToy(this, width * 0.23, height * 0.84, palette);
        const disc = createDisc(this, width * 0.73, height * 0.84, palette);
        const dock = createActionDock(this, width, height, palette, activityIsTug, flags.fed);
        dock.setMode(flags.fed ? (flags.played ? "done" : "play") : "feed");
        const speech = this.add.text(width * 0.63, height * 0.39, "", {
          fontFamily: "Inter, Segoe UI, sans-serif",
          fontSize: "12px",
          fontStyle: "700",
          color: colorHex(palette.text),
          backgroundColor: colorHex(palette.bubble),
          padding: { left: 10, right: 10, top: 6, bottom: 6 },
        }).setOrigin(0.5).setVisible(false);

        rope.setVisible(activityIsTug);
        disc.setVisible(!activityIsTug);
        rope.disableInteractive();
        disc.disableInteractive();

        const feedDots = Array.from({ length: FOOD_REQUIRED }, (_, index) => this.add.circle(width * 0.78 + (index * 14), height * 0.49, 5, 0xffffff, index < progress.fedPieces ? 1 : 0.28));
        const playTarget = activityIsTug ? TUG_REQUIRED : FETCH_REQUIRED;
        const playDots = Array.from({ length: playTarget }, (_, index) => this.add.circle(width * 0.62 + (index * 14), height * 0.76, 5, 0xffffff, flags.played ? 1 : 0.28));

        const foodCounter = this.add.text(width * 0.79, height * 0.5, `Bites ${progress.fedPieces}/${FOOD_REQUIRED}`, {
          fontFamily: "Inter, Segoe UI, sans-serif",
          fontSize: "12px",
          fontStyle: "700",
          color: colorHex(palette.text),
        }).setOrigin(0.5);
        const playCounter = this.add.text(width * 0.73, height * 0.79, `${activityIsTug ? "Tugs" : "Throws"} ${flags.played ? playTarget : 0}/${playTarget}`, {
          fontFamily: "Inter, Segoe UI, sans-serif",
          fontSize: "12px",
          fontStyle: "700",
          color: colorHex(palette.text),
        }).setOrigin(0.5);

        const foodStart = { x: tray.x, y: tray.y - 8 };
        const ropeStart = { x: rope.x, y: rope.y };
        const discStart = { x: disc.x, y: disc.y };
        const biteTarget = { x: dog.dog.x + 70, y: dog.dog.y - 64 };

        const refreshProgress = () => {
          const playValue = activityIsTug ? progress.tugCount / TUG_REQUIRED : progress.fetchCount / FETCH_REQUIRED;
          const overall = clamp(((progress.fedPieces / FOOD_REQUIRED) + playValue) / 2, 0, 1);
          hud.updateProgress(flags.played ? 1 : overall);
          foodCounter.setText(`Bites ${progress.fedPieces}/${FOOD_REQUIRED}`);
          playCounter.setText(`${activityIsTug ? "Tugs" : "Throws"} ${activityIsTug ? progress.tugCount : progress.fetchCount}/${playTarget}`);
          feedDots.forEach((dot, index) => dot.setAlpha(index < progress.fedPieces ? 1 : 0.28));
          playDots.forEach((dot, index) => dot.setAlpha(index < (activityIsTug ? progress.tugCount : progress.fetchCount) ? 1 : 0.28));
          trayBites.forEach((bite, index) => bite.setVisible(index >= progress.fedPieces));
        };

        const showSpeech = (message) => {
          speech.setText(message);
          speech.setVisible(true);
          speech.setAlpha(1);
          this.tweens.killTweensOf(speech);
          this.tweens.add({
            targets: speech,
            alpha: 0,
            delay: 650,
            duration: 350,
            onComplete: () => speech.setVisible(false),
          });
        };

        const unlockActivity = () => {
          dock.setMode("play");
          tray.disableInteractive();
          trayLabel.setAlpha(0.55);
          dock.feedIconBg.setAlpha(0.55);
          dock.playIconBg.setAlpha(1);
          if (activityIsTug) {
            rope.setInteractive({ cursor: "grab" });
            this.input.setDraggable(rope);
            hud.setHint("Now tug the rope three times. Pull it left and let go.");
          } else {
            disc.setInteractive({ cursor: "pointer" });
            hud.setHint("Now tap the disc to throw it. The dog will chase it and bring it back.");
          }
        };

        const completeFood = () => {
          if (flags.fed) return;
          flags.fed = true;
          detail.onFoodComplete?.();
          animatePetReaction(this, dog, palette, "happy");
          sparkleBurst(this, bowl.x, bowl.y - 10, palette, 4);
          showSpeech("Crunch! More play?");
          unlockActivity();
          this.tweens.add({ targets: tray, y: "-=5", duration: 1500, yoyo: true, repeat: -1, ease: "Sine.InOut" });
        this.tweens.add({ targets: activityIsTug ? rope : disc, y: "+=6", duration: 1300, yoyo: true, repeat: -1, ease: "Sine.InOut" });
        refreshProgress();

        };

        const completePlay = () => {
          if (flags.played) return;
          flags.played = true;
          detail.onActivityComplete?.();
          animatePetReaction(this, dog, palette, "happy");
          burstHearts(this, dog.dog.x + 56, dog.dog.y - 98, palette, 6);
          dock.setMode("done");
          hud.setHint("The dog looks happy. Use Continue below when ready.");
          showSpeech("Best game ever!");
          refreshProgress();
        };

        const feedOneBite = () => {
          if (progress.busy || flags.fed) return;
          progress.busy = true;
          dock.setMode("feed");
          hud.setHint("Feeding one bite...");
          const bitePiece = trayBites[Math.min(progress.fedPieces, trayBites.length - 1)];
          const biteMatrix = bitePiece?.getWorldTransformMatrix?.();
          if (bitePiece) bitePiece.setVisible(false);
          showSpeech(progress.fedPieces === 0 ? "Nom!" : progress.fedPieces === FOOD_REQUIRED - 1 ? "Last bite!" : "More please!");
          animateBite(this, biteMatrix?.tx ?? foodStart.x, biteMatrix?.ty ?? foodStart.y, biteTarget.x, biteTarget.y, trial, palette, () => {
            progress.fedPieces += 1;
            dog.tongue.setVisible(true);
            this.time.delayedCall(240, () => dog.tongue.setVisible(false));
            animatePetReaction(this, dog, palette, "eat");
            refreshProgress();
            progress.busy = false;
            if (progress.fedPieces >= FOOD_REQUIRED) {
              completeFood();
            } else {
              hud.setHint(`Nice. Feed ${FOOD_REQUIRED - progress.fedPieces} more bite${FOOD_REQUIRED - progress.fedPieces === 1 ? "" : "s"}.`);
            }
          });
        };

        const throwDisc = () => {
          if (progress.busy || !flags.fed || flags.played) return;
          progress.busy = true;
          dock.setMode("play");
          hud.setHint("The dog runs after the disc!");
          showSpeech("Go get it!");
          disc.disableInteractive();
          animatePetReaction(this, dog, palette, "fetch");
          this.tweens.add({
            targets: disc,
            x: width * 0.57,
            y: height * 0.73,
            angle: 540,
            duration: 420,
            ease: "Cubic.Out",
            onComplete: () => {
              sparkleBurst(this, disc.x, disc.y, palette, 4);
              this.tweens.add({
                targets: dog.dog,
                x: width * 0.6,
                duration: 340,
                ease: "Quad.Out",
                onComplete: () => {
                  burstHearts(this, dog.dog.x + 24, dog.dog.y - 76, palette, 3);
                  this.tweens.add({
                    targets: [dog.dog, disc],
                    x: { from: dog.dog.x, to: width * 0.52 },
                    duration: 420,
                    ease: "Quad.InOut",
                    onUpdate: () => {
                      disc.y = dog.dog.y - 28;
                    },
                    onComplete: () => {
                      dog.dog.x = width * 0.52;
                      disc.setPosition(discStart.x, discStart.y);
                      disc.setAngle(0);
                      progress.fetchCount += 1;
                      animatePetReaction(this, dog, palette, "fetch");
                      refreshProgress();
                      progress.busy = false;
                      if (progress.fetchCount >= FETCH_REQUIRED) {
                        completePlay();
                      } else {
                        hud.setHint("Nice catch. Tap the disc one more time.");
                        disc.setInteractive({ cursor: "pointer" });
                      }
                    },
                  });
                },
              });
            },
          });
        };

        tray.on("pointerdown", feedOneBite);
        dog.petZone.on("pointerdown", () => {
          progress.petCount += 1;
          animatePetReaction(this, dog, palette, "pet");
          showSpeech(progress.petCount % 3 === 0 ? "Belly rub?" : progress.petCount % 2 === 0 ? "Happy wag!" : "Woof!");
          if (!flags.fed) {
            dock.setMode("feed");
            hud.setHint("Cute. Now tap the snack tray to feed bite by bite.");
          }
        });

        if (activityIsTug) {
          rope.setAlpha(flags.fed ? 1 : 0.45);
          if (flags.fed && !flags.played) {
            rope.setInteractive({ cursor: "grab" });
          }
          this.input.setDraggable(rope);
          this.input.on("dragstart", (pointer, gameObject) => {
            if (gameObject !== rope || !flags.fed || flags.played) return;
            rope.setScale(1.05);
          });
          this.input.on("drag", (pointer, gameObject, dragX) => {
            if (gameObject !== rope || !flags.fed || flags.played) return;
            rope.x = clamp(dragX, width * 0.1, ropeStart.x);
            const pull = clamp(ropeStart.x - rope.x, 0, 84);
            dog.head.setAngle(-pull / 8);
          });
          this.input.on("dragend", (pointer, gameObject) => {
            if (gameObject !== rope || !flags.fed || flags.played) return;
            rope.setScale(1);
            const pull = ropeStart.x - rope.x;
            dog.head.setAngle(0);
            this.tweens.add({ targets: rope, x: ropeStart.x, duration: 180, ease: "Quad.Out" });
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
          disc.setAlpha(flags.fed ? 1 : 0.45);
          disc.on("pointerdown", throwDisc);
        }

        if (flags.fed) {
          dock.setMode("play");
          tray.disableInteractive();
          tray.setAlpha(0.55);
          trayLabel.setAlpha(0.55);
          dock.feedIconBg.setAlpha(0.55);
          dock.playIconBg.setAlpha(1);
          if (activityIsTug) {
            rope.setAlpha(1);
          } else {
            disc.setAlpha(1);
            if (!flags.played) disc.setInteractive({ cursor: "pointer" });
          }
        }

        if (flags.played) {
          dock.setMode("done");
          hud.setHint("The dog looks happy. Use Continue below when ready.");
          tray.disableInteractive();
          rope.disableInteractive();
          disc.disableInteractive();
          tray.setAlpha(0.55);
          trayLabel.setAlpha(0.55);
          dock.feedIconBg.setAlpha(0.55);
          dock.playIconBg.setAlpha(0.55);
        } else if (flags.fed) {
          unlockActivity();
        }

        refreshProgress();

        // Keep the HTML fallback visible until Phaser has finished creating
        // the scene. A startup error therefore leaves usable content visible.
        const mount = detail.mount;
        if (mount?.isConnected && this.sys.isActive()) {
          mount.dataset.phaserPending = "false";
          mount.classList.add("is-phaser-ready");
          mount.closest(".activity-screen")?.classList.add("has-phaser-scene");
        }
      }
    };
  }

  function mountScene(detail) {
    const Phaser = getPhaser();
    const mount = detail?.mount;
    if (!Phaser || !mount) return;

    destroyActiveGame();

    const width = Math.max(340, Math.round(mount.clientWidth || 560));
    const height = Math.max(760, Math.round(width * 1.66));
    const palette = makePalette(detail.trial);

    mount.dataset.phaserPending = "true";
    mount.classList.remove("is-phaser-ready");
    mount.closest(".activity-screen")?.classList.remove("has-phaser-scene");

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: mount,
      width,
      height,
      transparent: true,
      backgroundColor: "rgba(0,0,0,0)",
      scene: createScene(detail, width, height, palette),
      scale: {
        mode: Phaser.Scale.NONE,
        autoCenter: Phaser.Scale.CENTER_HORIZONTALLY,
      },
      render: {
        antialias: true,
      },
    });

    ACTIVE.game = game;
    ACTIVE.mount = mount;
    window.__puppyPendingPhaserDetail = null;
    return true;
  }

  window.PuppyPhaserBridge = {
    ...(window.PuppyPhaserBridge || {}),
    start(detail) {
      const nextDetail = detail || window.__puppyPendingPhaserDetail;
      const mount = nextDetail?.mount || document.querySelector("#phaser-scene-mount");
      if (!nextDetail || !mount || !getPhaser()) return false;
      try {
        mountScene({ ...nextDetail, mount });
        return true;
      } catch (error) {
        console.error("Phaser bridge could not mount", error);
        return false;
      }
    },
    unmount: destroyActiveGame,
  };

  window.addEventListener("puppy:phaser-mount", (event) => {
    window.PuppyPhaserBridge.start(event?.detail);
  });

  window.PuppyPhaserBridge.start(window.__puppyPendingPhaserDetail);
})();
