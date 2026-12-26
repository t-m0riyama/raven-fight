const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1100, height: 720 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e));
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href+"?route=classic");
    await p.click("#begin");
    await p.waitForFunction(() => sprites?.length > 0);
    const state = await p.evaluate(() => {
      main.classList.remove("opening");
      rollRare = () => false;
      rollFierce = () => true;
      rollGuard = () => false;
      rollDrain = () => false;
      rollRhythm = () => "速溜速";
      const states = [];
      for (const rank of [9, 10, 11, 20, 10]) {
        progress.rank = rank;
        start(0);
        states.push([sovereign, life, damage, hits]);
      }
      const impact = impactSound;
      const sounds = [];
      impactSound = (...args) => {
        sounds.push(args);
        impact(...args);
      };
      for (let i = 0; i < 3; i++) pulseSound("pulse", i);
      impactSound = impact;
      window.durations = [];
      const animate = enemyWindup;
      enemyWindup = (...args) => {
        durations.push(args[1]);
        return animate(...args);
      };
      window.bridge = getComputedStyle($("#sky")).backgroundImage;
      return [states, sounds.map((s) => s[3])];
    });
    assert.deepEqual(state, [
      [
        [false, 500, 37, 3],
        [true, 756, 50, 3],
        [false, 580, 43, 3],
        [true, 1316, 88, 3],
        [true, 756, 50, 3],
      ],
      [0.8, 0.8, 0.8],
    ]);
    await p.keyboard.press("2");
    for (let i = 0; i < 3; i++) {
      await p.waitForFunction(() => {
        if (!input || parseFloat(ring.style.getPropertyValue("--size")) > 1.04)
          return false;
        answer("dodge");
        return true;
      });
    }
    await p.waitForFunction(() => !busy);
    assert.deepEqual(await p.evaluate(() => [durations, hp, stats.dodge]), [
      [690, 1640, 690],
      150,
      3,
    ]);
    const result = await p.evaluate(() => {
      start(1);
      rewards(true);
      return [
        life,
        sovereign,
        bridge !== getComputedStyle($("#sky")).backgroundImage,
        all("#choices .gilded").length,
      ];
    });
    assert.deepEqual(result, [1365, true, true, 3]);
    await p.waitForTimeout(1550);
    if (process.env.SCREENSHOT)
      await p.screenshot({ path: process.env.SCREENSHOT });
    assert.deepEqual(errors, []);
    console.log("Rank milestones, three beats, arena and slash volume passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
