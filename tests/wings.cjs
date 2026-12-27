const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const b = await launch();
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href+"?route=classic");
    await p.evaluate(() => {
      window.addEventListener("touchend", (e) => {
        window.lastTapPrevented = e.defaultPrevented;
      });
      rollCritical = () => false;
      rollUnavoidable = rollGuard = () => false;
      rollDrain = () => false;
      rollRhythm = () => null;
      rollFierce = () => false;
      rollRare = () => variants[0];
    });
    const checkDoubleTap = async (selector) => {
      const target = p.locator(selector);
      await target.waitFor();
      assert.equal(
        await target.evaluate((el) => getComputedStyle(el).touchAction),
        "manipulation",
      );
      const scale = await p.evaluate(() => visualViewport.scale);
      await target.tap();
      await target.tap();
      await p.waitForTimeout(400);
      assert.equal(await p.evaluate(() => visualViewport.scale), scale);
      assert.equal(await p.evaluate(() => window.lastTapPrevented), true);
    };
    await checkDoubleTap(".wordmark");
    await p.tap("#begin");
    await checkDoubleTap("#world");
    await p.tap("#guideButton");
    await checkDoubleTap("#guideTitle");
    await p.tap("#resume");
    await p.waitForFunction(() =>
      ["steel", "kick", "punch"].every((key) => impacts[key]?.duration > 0.4),
    );
    assert.deepEqual(await p.evaluate(() => [!!rare, life, damage]), [
      true,
      216,
      15,
    ]);
    await p.evaluate(() => {
      stagger = 100;
      for (let i = 0; i < 4; i++) gainWing();
      draw("");
    });
    if (process.env.SCREENSHOT)
      await p.screenshot({ path: process.env.SCREENSHOT });
    await p.tap("#wing");
    await p.tap("#rush");
    await p.tap("#flurry");
    await p.tap("#flurry");
    for (let i = 0; i < 6; i++) await p.keyboard.press("Space");
    await p.waitForFunction(() => !busy);
    assert.deepEqual(
      await p.evaluate(() => [wings, life, stagger, rushed, mp, charge]),
      [3, 166, 100, true, 3, 1],
    );
    await p.evaluate(() => {
      t = 0;
      rushed = false;
      stagger = 68;
      draw("");
    });
    await p.keyboard.press("1");
    await p.waitForFunction(() => {
      if (!input || parseFloat(ring.style.getPropertyValue("--size")) > 1.035)
        return false;
      document.dispatchEvent(
        new KeyboardEvent("keydown", { code: "Space", bubbles: true }),
      );
      return true;
    });
    await p.waitForFunction(() => !busy);
    assert.deepEqual(
      await p.evaluate(() => [life, wings, stagger]),
      [112, 2, 100],
    );
    await p.evaluate(() => {
      life = 3;
      draw("");
    });
    await p.keyboard.press("x");
    await p.keyboard.press("Space");
    await p.waitForSelector("#choices .gilded", { timeout: 6500 });
    assert.equal(await p.locator("#choices .gilded").count(), 3);
    await p.tap("#choices button:first-child");
    await p.reload();
    assert.ok(
      await p.evaluate(
        () =>
          progress.gold[progress.equip] &&
          bonus(progress.equip) === Math.ceil(relics[progress.equip][3] * 1.5),
      ),
    );
    assert.deepEqual(errors, []);
    console.log("Wings, rush and gold drops passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
