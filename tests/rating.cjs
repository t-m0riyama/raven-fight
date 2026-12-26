const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e));
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href+"?route=classic");
    await p.evaluate(() => {
      rollRare = rollCritical = rollFierce = () => false;
      rollGuard = () => false;
      rollDrain = () => false;
      rollRhythm = () => null;
    });
    await p.tap("#begin");
    for (const combo of [false, true]) {
      await p.evaluate((combo) => {
        start(0);
        t = 1;
        rhythm = combo ? "速溜速" : null;
        stagger = combo ? 45 : 72;
        draw("");
      }, combo);
      await p.keyboard.press("2");
      for (let i = 0; i < (combo ? 2 : 1); i++) {
        await p.waitForFunction(() => {
          if (
            !input ||
            parseFloat(ring.style.getPropertyValue("--size")) > 1.04
          )
            return false;
          answer("parry");
          return true;
        });
      }
      await p.waitForFunction(() => !busy);
      assert.deepEqual(
        await p.evaluate(() => [
          stats.parry,
          stats.breaks,
          stats.stops,
          stats.attempts,
          hp,
          stagger,
          t,
          rushButton.hidden,
        ]),
        [combo ? 2 : 1, 1, 1, combo ? 2 : 1, 150, 100, 2, false],
      );
    }
    await p.evaluate(() => {
      life = 1;
      draw("");
    });
    await p.tap("#rush");
    await p.tap("#flurry");
    await p.waitForSelector("dialog[open] #score");
    assert.equal(await p.locator("#score").innerText(), "9,500");
    assert.equal(await p.locator("#grade").innerText(), "S");
    await p.tap("#rating summary");
    assert.match(await p.locator("#stats").innerText(), /連撃中断 1/);
    if (process.env.SCREENSHOT)
      await p.screenshot({ path: process.env.SCREENSHOT });
    await p.tap("#again");
    assert.deepEqual(
      await p.evaluate(() => [
        w,
        stats.turns,
        stats.breaks,
        stats.stops,
        stats.attempts,
      ]),
      [1, 0, 0, 0, 0],
    );
    assert.deepEqual(
      await p.evaluate(() => {
        stats.attempts = stats.successes = 2;
        stats.breaks = 1;
        partHits[0] = 2;
        const perfect = evaluateBattle(true);
        stats.taken = 60;
        stats.turns = 6;
        const damaged = evaluateBattle(true);
        return [perfect.grade, perfect.score, damaged.score];
      }),
      ["SS", 10000, 8950],
    );
    await p.evaluate(() => {
      start(0);
      hp = 0;
      return end(false);
    });
    assert.equal(await p.locator("#grade").innerText(), "D");
    assert.equal(await p.locator("#score").innerText(), "0");
    assert.deepEqual(errors, []);
    console.log("Break interrupt and rating tests passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
