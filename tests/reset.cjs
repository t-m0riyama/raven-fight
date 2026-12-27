// Resetting the upgrades: unlock at rank 20, reallocate, cancel, confirm and reload.
const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(10000);
    p.setDefaultNavigationTimeout(60000);
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    const load = async (save) => {
      await p.evaluate((save) => localStorage.setItem(saveKey, JSON.stringify(save)), save);
      await p.reload();
      await p.waitForFunction(() => !$("#begin").disabled);
      await p.tap("#training");
    };
    const state = () => p.evaluate(() => [progress.spent, points(), value(0)]);
    const minus = (n) => `.attribute:nth-child(${n}) button:first-child`;
    const plus = (n) => `.attribute:nth-child(${n}) button:last-child`;

    // Locked at rank 19 on both difficulties.
    await load({ rank: 19, nightRank: 19, spent: [3, 2, 1, 0] });
    assert(await p.isDisabled("#reset"));
    assert.match(await p.innerText("#reset"), /ランク20で解放/);

    // Either difficulty unlocks it. Confirmed points stay out of reach of the minus button.
    await load({ rank: 1, nightRank: 20, spent: [3, 2, 1, 0] });
    assert(await p.isEnabled("#reset"));
    assert(await p.isDisabled(minus(1)));
    await load({ rank: 20, spent: [30, 20, 5, 0] });
    assert.deepEqual(await state(), [[30, 20, 5, 0], 2, 510]);

    assert.equal(await p.innerText("#allocated"), "使用済み 55 pt");
    assert.deepEqual(await p.locator(".allocation").allTextContents(),
      ["30 pt", "20 pt", "5 pt", "0 pt"]);
    assert.deepEqual(await p.locator(".gain").allTextContents(),
      ["累計 +360", "累計 +40", "累計 +25", "累計 +0"]);
    if (process.env.PREVIEW) await p.screenshot({path: "/tmp/upgrade-status.png"});
    await p.tap(plus(1));
    assert.equal(await p.innerText("#allocated"), "変更後 56 pt");
    assert.equal(await p.innerText(".changed output"), "510 → 522");
    assert.equal(await p.innerText(".changed .gain"), "累計 +372");

    // Cancelling keeps the old allocation.
    await p.tap("#reset");
    assert.equal(await p.innerText("#allocated"), "変更後 0 pt");
    assert.match(await p.innerText("#available"), /残り 57 pt/);
    assert(await p.isDisabled("#reset"));
    if (process.env.SCREENSHOT) await p.screenshot({ path: process.env.SCREENSHOT });
    await p.tap("#cancel");
    assert.deepEqual(await state(), [[30, 20, 5, 0], 2, 510]);
    await p.tap("#training");
    assert(await p.isDisabled("#confirm"));
    assert(await p.isDisabled(minus(1)));

    // Points can move both ways after a reset, and the result is saved.
    await p.tap("#reset");
    await p.tap(plus(4));
    await p.tap(plus(4));
    await p.tap(minus(4));
    await p.tap(plus(1));
    await p.tap("#confirm");
    assert.deepEqual(await state(), [[1, 0, 0, 1], 55, 162]);
    assert.match(await p.innerText("#training"), /55 pt/);
    await p.reload();
    await p.waitForFunction(() => !$("#begin").disabled);
    assert.deepEqual(await state(), [[1, 0, 0, 1], 55, 162]);

    // A different allocation with the same total can still be confirmed.
    await load({ rank: 20, spent: [1, 0, 0, 0] });
    await p.tap("#reset");
    await p.tap(plus(1));
    assert(await p.isDisabled("#confirm"));
    await p.tap(minus(1));
    await p.tap(plus(2));
    await p.tap("#confirm");
    assert.deepEqual((await state())[0], [0, 1, 0, 0]);

    // Every button of the dialog can be reached on small screens.
    await p.tap("#training");
    for (const [width, height] of [[320, 568], [568, 320], [844, 390]]) {
      await p.setViewportSize({ width, height });
      assert(await p.locator("#level").evaluate(el => el.scrollWidth <= el.clientWidth));
      for (const id of ["#reset", "#confirm", "#cancel"]) {
        await p.locator(id).scrollIntoViewIfNeeded();
        const box = await p.locator(id).boundingBox();
        assert(
          box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height,
          `${id} at ${width}x${height}`,
        );
      }
    }
    assert.deepEqual(errors, []);
    console.log("Upgrade reset checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
