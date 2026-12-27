const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1100, height: 720 } });
    const errors = [];
    p.setDefaultNavigationTimeout(90000);
    p.on("pageerror", (e) => errors.push(e));
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href+"?route=classic");
    await p.evaluate(() => {
      rollCritical = () => false;
      rollGuard = () => false;
      rollDrain = () => false;
      rollRhythm = () => null;
      rollFierce = () => false;
      rollRare = () => false;
    });
    await p.click("#begin");
    await p.waitForFunction(() => !!impacts.steel);
    assert.equal(await p.locator(".rain").count(), 2);
    assert.equal(
      await p
        .locator("#nameplate")
        .evaluate((el) => getComputedStyle(el).userSelect),
      "none",
    );
    await p.waitForFunction(() => !!impacts.punch);
    const sounds = await p.evaluate(() => {
      const played = [];
      const create = audio.createBufferSource;
      audio.createBufferSource = function () {
        const node = create.call(audio);
        const start = node.start;
        node.start = function (...args) {
          if (node.buffer === impacts.punch || node.buffer === impacts.steel)
            played.push(node.buffer === impacts.steel ? "steel" : "body");
          start.apply(node, args);
        };
        return node;
      };
      for (const type of ["cleave", "sweepCut", "slash", "parry"])
        impactSound(type);
      audio.createBufferSource = create;
      return played;
    });
    assert.deepEqual(sounds, ["body", "body", "body", "steel"]);
    const outcome = await p.evaluate(async () => {
      const hits = [],
        air = [];
      const impact = impactSound,
        wind = noise;
      impactSound = (...args) => {
        hits.push(args[0]);
        impact(...args);
      };
      noise = (...args) => {
        air.push(args[0]);
        wind(...args);
      };
      const rates = [];
      for (const round of [1, 0]) {
        start(round);
        rates.push(
          Array.from({ length: 100 }, (_, i) =>
            enemyEvades("late", i / 100),
          ).filter(Boolean).length,
        );
      }
      const mist = document.querySelector(".mist");
      const before = getComputedStyle(mist).transform;
      const decide = enemyEvades;
      enemyEvades = (result) => decide(result, 0);
      timing = async () => "late";
      enemyTurn = async () => {};
      mp = 5;
      draw("");
      await act(2);
      const missState = [
        life,
        stagger,
        hits.length,
        air.includes(3400),
        getComputedStyle(mist).transform !== before,
      ];
      timing = async () => "strike";
      await act(0);
      const landed = [life, stagger, hits.length > 0];
      stagger = 100;
      return [rates, missState, landed, enemyEvades("late")];
    });
    assert.deepEqual(outcome, [
      [8, 15],
      [180, 0, 0, true, true],
      [146, 42, true],
      false,
    ]);
    await p.reload();
    await p.click("#begin");
    await p.evaluate(() => {
      rollCritical = rollGuard = rollRare = () => false;
      start(0);
      mp = 3;
      stagger = 68;
      draw("");
    });
    await p.keyboard.press("3");
    for (const label of ["一ノ太刀", "二ノ太刀"]) {
      await p.waitForFunction((label) => {
        if (!input || !$("#hint").textContent.includes(label) ||
            !ring.classList.contains("ready")) return false;
        document.dispatchEvent(new KeyboardEvent("keydown", {code: "Space", bubbles: true}));
        return true;
      }, label);
    }
    await p.waitForFunction(() => !busy);
    assert.deepEqual(
      await p.evaluate(() => [stats.attempts, stats.strike, max[0] - life, stagger, mp]),
      [2, 2, 100, 100, 0],
    );
    await p.reload();
    await p.waitForSelector("#begin:enabled");
    assert.equal(await p.locator("#calm").isVisible(), false);
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await p.locator("#calm").isVisible(), true);
    await p.reload();
    await p.waitForSelector("#begin:enabled");
    assert.equal(await p.locator(".weather").count(), 0);
    assert.equal(await p.locator(".rain").count(), 0);
    assert.deepEqual(errors, []);
    console.log("Evasion, audio, moving mist and reduced motion passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
