// The abyss: unlock, its own rank without points, treasure drops, levels and slots.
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
    await p.waitForFunction(() => !$("#begin").disabled);
    const shot = (name) =>
      process.env.SCREENSHOT &&
      p.screenshot({ path: process.env.SCREENSHOT + "-" + name + ".png" });
    const load = async (save) => {
      await p.evaluate(
        (save) =>
          localStorage.setItem(saveKey, JSON.stringify({ rank: 1, spent: [0, 0, 0, 0], ...save })),
        save,
      );
      await p.reload();
      await p.waitForFunction(() => !$("#begin").disabled);
      await p.evaluate(() => {
        rollRare = () => false;
      });
    };
    const clear = (mode) =>
      p.evaluate((mode) => {
        setMode(mode);
        start(route[0]);
        start("boss");
        return end(true);
      }, mode);
    const ranks = () =>
      p.evaluate(() => [progress.nightRank, progress.abyssRank, points()]);
    const result = () => p.innerText("dialog[open]");
    const cards = () => p.locator("#choices button.treasure").count();

    // Locked at blood moon rank 30. Clearing that rank opens it.
    await load({ nightRank: 30, fullWins: 29 });
    assert.equal(await p.evaluate(() => openModes().length), 2);
    await p.tap("#trophies");
    assert.doesNotMatch(await p.innerText("#trophyList"), /冥月|秘宝/);
    await p.tap("#closeHall");
    await p.tap("#difficulty");
    await p.tap("#difficulty");
    assert.match(await p.innerText("#difficulty"), /通常戦/);
    await clear(1);
    assert.deepEqual(await ranks(), [31, 1, 120]);
    assert.match(await p.innerText("#earned"), /「冥月」解放/);
    assert.match(await p.innerText("#hard"), /最高難度「冥月」に挑む（ランク 1）/);
    await shot("unlock");
    await p.tap("#hard");
    // Rank 1 fights like blood moon rank 36.
    assert.deepEqual(
      await p.evaluate(() => [encounter, abyss(), life, stagger, resistance()]),
      ["gald", true, 190 + 20 * 35, 0, 25],
    );
    assert.match(await p.innerText("#wave"), /冥月/);
    await shot("battle");

    // A clear raises the rank only. The short route gives neither rank nor treasure.
    await clear(2);
    assert.deepEqual(await ranks(), [31, 2, 120]);
    assert.doesNotMatch(await result(), /pt へ|＋4 pt/);
    assert.match(await result(), /RANK 1 → 2　秘宝はランク5の制覇で/);
    assert.match(await p.innerText("#earned"), /冥月/);
    assert.equal(await cards(), 0);
    assert.equal(await p.locator("#choices button").count(), 3);
    await p.tap("#home");
    await p.reload();
    await p.waitForFunction(() => !$("#begin").disabled);
    assert.deepEqual(await ranks(), [31, 2, 120]);
    await load({ nightRank: 31, abyssRank: 6 });
    await p.tap("#route");
    await clear(2);
    assert.deepEqual((await ranks()).slice(0, 2), [31, 6]);
    assert.equal(await cards(), 0);

    // Nothing at rank 4, a treasure at rank 5, and a skipped one comes back.
    await load({ nightRank: 31, abyssRank: 4 });
    await clear(2);
    assert.equal(await cards(), 0);
    await p.tap("#home");
    await clear(2);
    assert.equal(await cards(), 3);
    await shot("choice");
    await p.tap("#home");
    await p.evaluate(() => {
      rollTreasures = () => [3, 0, 5];
    });
    await clear(2);
    await p.tap("#choices button:nth-child(1)");
    assert.deepEqual(
      await p.evaluate(() => [progress.treasures, progress.worn, treasureDue()]),
      [[0, 0, 0, 1, 0, 0], [3], false],
    );
    await p.tap("#home");
    assert.match(await p.innerText("#gear"), /装備なし　◈血/);

    // A duplicate gains a level. With one slot the title swaps, and toggles off.
    await load({ nightRank: 31, abyssRank: 15, treasures: [1, 0, 0, 1, 0, 0], worn: [3] });
    await p.evaluate(() => {
      rollTreasures = () => [0, 1, 3];
    });
    await clear(2);
    assert.match(await result(), /不死鳥の羽根　Lv\.2　強化/);
    assert.match(await result(), /報復の篭手　Lv\.1　NEW/);
    await p.tap("#choices button:nth-child(1)");
    assert.match(await p.innerText("#lootTitle"), /付け替え/);
    await p.tap("#home");
    await p.tap("#gear");
    assert.match(await p.innerText("#slots"), /1 \/ 1枠/);
    await p.tap("#treasures button:nth-child(1)");
    assert.deepEqual(await p.evaluate(() => progress.worn), [0]);
    await shot("armory");
    await p.tap("#treasures button:nth-child(1)");
    assert.deepEqual(await p.evaluate(() => progress.worn), []);
    await p.tap("#treasures button:nth-child(2)");
    await p.reload();
    await p.waitForFunction(() => !$("#begin").disabled);
    assert.deepEqual(
      await p.evaluate(() => [progress.worn, progress.treasures]),
      [[3], [2, 0, 0, 1, 0, 0]],
    );

    // Clearing rank 30 opens the second slot.
    await load({ nightRank: 31, abyssRank: 30, treasures: [1, 1, 1, 1, 1, 0], worn: [0, 1] });
    assert.deepEqual(await p.evaluate(() => progress.worn), [0]);
    await p.evaluate(() => {
      rollTreasures = () => [5];
    });
    await clear(2);
    assert.match(await p.innerText("#earned"), /2枠目を解放/);
    await p.tap("#choices button");
    assert.match(await p.innerText("#earned"), /秘宝の蒐集者/);
    assert.deepEqual(await p.evaluate(() => progress.worn), [0, 5]);
    await p.tap("#home");
    await p.tap("#gear");
    await shot("slots");
    await p.tap("#treasures button:nth-child(3)");
    assert.deepEqual(await p.evaluate(() => progress.worn), [5, 2]);
    await p.tap("#closeGear");
    await p.tap("#trophies");
    assert.match(await p.innerText("#trophyList"), /🏆 冥月・月蝕の踏破者　RANK 30/);
    assert.equal(
      await p.innerText("#hall h2"),
      await p.evaluate(
        () =>
          "トロフィー　" +
          all("#trophyList .won").length +
          "/" +
          all("#trophyList div").length,
      ),
    );
    await p.tap("#closeHall");

    // Maxed treasures leave the draw. With all of them maxed, normal loot returns.
    await load({ nightRank: 31, abyssRank: 145, treasures: [5, 5, 5, 5, 5, 4] });
    assert.deepEqual(await p.evaluate(() => rollTreasures()), [5]);
    await load({ nightRank: 31, abyssRank: 200, treasures: [5, 5, 5, 5, 5, 5] });
    await clear(2);
    assert.equal(await cards(), 0);
    assert.equal(await p.locator("#choices button").count(), 3);

    // Bad values fall back alone and keep the rest of the save.
    await load({ rank: 7, abyssRank: -2, treasures: [9, -1, "x", 1.5, null], worn: [0, 0, 4, 99] });
    assert.deepEqual(
      await p.evaluate(() => [progress.rank, progress.abyssRank, progress.treasures, progress.worn]),
      [7, 1, [5, 0, 0, 0, 0, 0], [0]],
    );
    assert.deepEqual(errors, []);
    console.log("Abyss and treasure drop checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
