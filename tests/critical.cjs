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
      rollRare = () => false;
      rollGuard = () => false;
      rollDrain = () => false;
      rollRhythm = () => null;
      rollFierce = () => true;
      rollCritical = () => true;
    });
    await p.tap("#begin");
    assert.match(await p.locator("#intent").innerText(), /パリィ不可/);
    await p.evaluate(() => {
      rollGuard = () => false;
      rollDrain = () => false;
      rollRhythm = () => null;
      rollFierce = () => false;
      draw("");
    });
    assert.match(await p.locator("#intent").innerText(), /パリィ不可/);
    const respond = (code) =>
      p.waitForFunction((code) => {
        if (!input || parseFloat(ring.style.getPropertyValue("--size")) > 1.03)
          return false;
        document.dispatchEvent(
          new KeyboardEvent("keydown", { code, bubbles: true }),
        );
        return true;
      }, code);
    await p.keyboard.press("1");
    await respond("Space");
    await p.waitForSelector(".criticalBurst");
    assert.equal(await p.locator(".criticalBurst span").textContent(), "−54");
    await p.waitForSelector("#response.dodgeOnly:not([hidden])");
    assert.ok(await p.locator("[data-action=parry]").isVisible());
    await respond("KeyQ");
    await p.waitForFunction(() => !busy);
    assert.deepEqual(
      await p.evaluate(() => [
        life,
        hp,
        stats.dodge,
        stats.parry,
        charge,
        fierce(),
      ]),
      [126, 150, 1, 0, 2, false],
    );
    assert.deepEqual(
      await p.evaluate(async () => {
        fierceTurn = true;
        t = 2;
        const blue = sweep() && !fierce();
        t = 3;
        const red = danger() && !fierce();
        t = 0;
        stagger = 100;
        await strike(24, 34, false, false, "cleave");
        return [blue, red, life, stagger];
      }),
      [true, true, 66, 0],
    );
    for (const [mode, key, damageTaken] of [
      ["dodge", "KeyE", 13],
      ["parry", "KeyQ", 13],
      ["parry", "KeyE", 0],
    ]) {
      await p.evaluate((mode) => {
        setHeat(0);hp = 150;
        fierceTurn = mode;
        t = 0;
        stagger = 0;
        busy = true;
        draw("");
        window.checkTurn = enemyTurn(false);
      }, mode);
      await p.waitForSelector("#response:not([hidden])");
      for (const action of ["dodge", "parry"])
        assert.ok(await p.locator("[data-action=" + action + "]").isVisible());
      await respond(key);
      await p.evaluate(() => window.checkTurn);
      assert.equal(await p.evaluate(() => hp), 150 - damageTaken);
    }
    await p.evaluate(() => {
      life = 55;
      stagger = 0;
    });
    await p.evaluate(() => strike(40, 34, false, false, "thrust"));
    assert.equal(await p.locator("#finish").textContent(), "CRITICAL FINISH");
    assert.deepEqual(errors, []);
    console.log("Critical and dodge-only checks passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
