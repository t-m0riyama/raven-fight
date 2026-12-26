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
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href);
    await p.evaluate(() => {
      rollRare = () => true;
    });
    await p.tap("#begin");
    await p.waitForFunction(() =>
      ["steel", "kick", "punch"].every(key => impacts[key]?.duration > 0.4)
    );
    assert.deepEqual(await p.evaluate(() => [rare, life, damage]), [
      true,
      162,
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
    for (let i = 0; i < 7; i++) await p.keyboard.press("Space");
    await p.waitForFunction(() => !busy);
    assert.deepEqual(await p.evaluate(() => [wings, life, stagger, rushed]), [
      3,
      130,
      100,
      true,
    ]);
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
      [79, 2, 100],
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
