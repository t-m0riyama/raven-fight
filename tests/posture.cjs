const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e));
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href+"?route=classic");
    await p.evaluate(() => {
      rollGuard = rollFierce = rollRare = rollCritical = () => false;
      rollDrain = () => false;
      rollRhythm = () => null;
    });
    await p.tap("#begin");
    await p.evaluate(() => {
      timing = async () => "late";
      ravenStagger = 70;
      draw("");
    });
    assert.match(await p.locator("#ravenLabel").innerText(), /危険/);
    if (process.env.SCREENSHOT) {
      await p.waitForTimeout(900);
      await p.screenshot({ path: process.env.SCREENSHOT });
    }
    assert.deepEqual(
      await p.evaluate(async () => {
        await enemyTurn(false);
        const broken = [hp, ravenStagger, stats.ravenBreaks];
        ravenStagger = 80;
        await act(1);
        return [...broken, hp, ravenStagger];
      }),
      [130, 0, 1, 127, 45],
    );
    assert.deepEqual(
      await p.evaluate(async () => {
        timing = async () => "dodge";
        await enemyTurn(false);
        const afterDodge = ravenStagger;
        t = 0;
        draw("");
        timing = async () => "parry";
        await enemyTurn(false);
        const afterParry = ravenStagger;
        start(1);
        return [afterDodge, afterParry, ravenStagger];
      }),
      [25, 5, 0],
    );
    assert.deepEqual(
      await p.evaluate(() => {
        progress.equip = 3;
        progress.relics[3] = 99;
        progress.gold[3] = true;
        progress.rank = 30;
        start(0);
        const values = [resistance(), bonus(3), pressureGain(35)];
        applyPressure(35);
        values.push(stagger, pressureGain(42));
        applyPressure(42);
        values.push(stagger);
        resetShot();
        values.push(pressureGain(42));
        return values;
      }),
      [25, 27, 47, 47, 32, 79, 52],
    );
    assert.deepEqual(errors, []);
    console.log("Raven posture, recovery, resistance and ring tests passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
