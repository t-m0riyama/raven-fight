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
    await p.tap("#begin");
    const counts = await p.evaluate(() => {
      const counts = {};
      for (let i = 0; i < 1000; i++) {
        const id = rollRare((i + 0.5) / 1000)?.id ?? "normal";
        counts[id] = (counts[id] || 0) + 1;
      }
      return counts;
    });
    assert.deepEqual(counts, {
      gold: 80,
      ice: 30,
      fire: 10,
      shade: 5,
      normal: 875,
    });
    const variantsCheck = await p.evaluate(() => {
      rollCritical = rollFierce = rollGuard = () => false;
      rollRhythm = () => null;
      rollDrain = () => true;
      const result = [];
      for (const variant of variants) {
        rollRare = () => variant;
        start(0);
        const prev = progress.relics.slice();
        rewards(true);
        $("#choices button").click();
        const i = progress.equip;
        result.push([
          main.dataset.variant,
          life,
          progress.relics[i] - prev[i],
          progress.gold[i],
        ]);
      }
      progress.rank = 10;
      start(0);
      result.push([sovereign, !!rare]);
      progress.rank = 1;
      progress.equip = -1;
      start(0);
      stagger = 55;
      draw("");
      return result;
    });
    assert.deepEqual(variantsCheck, [
      ["gold", 216, 1, true],
      ["ice", 225, 2, true],
      ["fire", 234, 3, true],
      ["shade", 243, 4, true],
      [true, false],
    ]);
    await p.waitForTimeout(1150);
    if (process.env.SCREENSHOT)
      await p.screenshot({ path: process.env.SCREENSHOT });
    assert.match(await p.locator("#intent").innerText(), /吸勢斬/);
    assert.deepEqual(
      await p.evaluate(async () => {
        const result = [];
        timing = async () => "late";
        await enemyTurn(false);
        result.push(stagger);
        timing = async () => "dodge";
        await enemyTurn(false);
        result.push(stagger);
        timing = async () => "parry";
        await enemyTurn(false);
        result.push(stagger);
        guardedTurn = true;
        drainTurn = false;
        await miss("sweepCut", false);
        result.push(stagger);
        await strike(10, 34, false, false, "sweepCut");
        result.push(stagger);
        await strike(10, 0, false, true, "cleave");
        result.push(stagger);
        await strike(10, 50, false, false, "thrust");
        result.push(stagger, recoverEnemy(35, "test"));
        return result;
      }),
      [20, 20, 48, 36, 55, 55, 100, 0],
    );
    assert.deepEqual(errors, []);
    console.log("Variants and recovery checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
