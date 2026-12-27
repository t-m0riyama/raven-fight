// Each difficulty keeps its own rank, and only the four-battle route raises it.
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
    const shot = (name) =>
      process.env.SCREENSHOT &&
      p.screenshot({ path: process.env.SCREENSHOT + "-" + name + ".png" });
    const load = async (save) => {
      await p.evaluate(
        (save) => localStorage.setItem(saveKey, JSON.stringify(save)),
        save,
      );
      await p.reload();
      await p.waitForFunction(() => !$("#begin").disabled);
      await p.evaluate(() => {
        rollRare = () => false;
      });
    };
    const ranks = () =>
      p.evaluate(() => [progress.rank, progress.nightRank, points()]);
    const win = () =>
      p.evaluate(() => {
        start(route[0]);
        start("boss");
        return end(true);
      });

    // A save from before the split keeps its rank, points and upgrades.
    await load({ rank: 5, fullWins: 2, spent: [3, 2, 1, 0] });
    assert.deepEqual(await ranks(), [5, 1, 8]);
    assert.equal(await p.evaluate(() => value(0)), 186);

    // The title switch selects the rank shown and the enemy's strength.
    assert.match(await p.innerText("#training"), /ランク 5/);
    await shot("title-normal");
    await p.tap("#difficulty");
    assert.match(await p.innerText("#difficulty"), /血月/);
    assert.match(await p.innerText("#training"), /ランク 1/);
    await shot("title-night");
    await p.setViewportSize({ width: 844, height: 390 });
    await shot("title-wide");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.tap("#begin");
    assert.equal(await p.isVisible("#difficulty"), false);
    assert.deepEqual(
      await p.evaluate(() => [encounter, life, resistance()]),
      ["gald", 190, 0],
    );
    await p.evaluate(() => {
      night = false;
      start("gald");
    });
    assert.deepEqual(await p.evaluate(() => [life, resistance()]), [185, 2]);

    // A blood moon win raises only that rank, and the save survives a reload.
    await load({ rank: 1, spent: [0, 0, 0, 0] });
    await p.tap("#difficulty");
    await win();
    assert.deepEqual(await ranks(), [1, 2, 4]);
    assert.match(await p.innerText("dialog[open]"), /RANK 1 → 2　＋4 pt/);
    assert.match(await p.innerText("#again"), /ランク 2 へ（血月）/);
    assert.match(await p.innerText("#hard"), /ランク 1/);
    await shot("result");
    // The title keeps the chosen difficulty.
    await p.tap("#home");
    assert.match(await p.innerText("#training"), /ランク 2/);
    await p.reload();
    await p.waitForFunction(() => !$("#begin").disabled);
    assert.deepEqual(await ranks(), [1, 2, 4]);
    assert.match(await p.innerText("#training"), /ランク 1/);

    // The two-battle route gives no rank, points or milestone.
    await load({ rank: 9, spent: [0, 0, 0, 0] });
    await p.tap("#route");
    for (const blood of [false, true]) {
      await p.evaluate((blood) => {
        night = blood;
      }, blood);
      await win();
      assert.deepEqual(await ranks(), [9, 1, 24]);
      assert.doesNotMatch(await p.innerText("#earned"), /RANK/);
      assert.match(await p.innerText("dialog[open]"), /ランクは上がりません/);
      assert.match(
        await p.innerText("#again"),
        blood ? /血月で再戦/ : /最初から再戦/,
      );
      assert.equal(await p.isVisible("#upgrade"), true);
      await shot(blood ? "short-night" : "short");
      await p.tap("#home");
    }
    assert.equal(await p.evaluate(() => wolfUnlocked()), false);

    // Each difficulty has its own rank trophies. Wolf follows the higher rank.
    await load({ rank: 15, nightRank: 9, spent: [0, 0, 0, 0], fighter: "wolf" });
    await p.tap("#difficulty");
    assert.equal(await p.evaluate(() => wolfPlayer()), true);
    await win();
    assert.deepEqual((await ranks()).slice(0, 2), [15, 10]);
    assert.match(await p.innerText("#earned"), /血月・悪魔との契約　RANK 10/);
    assert.doesNotMatch(await p.innerText("#earned"), /解放/);
    await p.tap("#home");
    await p.tap("#trophies");
    const rankRows = () =>
      p
        .locator("#trophyList div")
        .filter({ hasText: "RANK" })
        .locator("b")
        .allInnerTexts();
    assert.deepEqual(await rankRows(), [
      "◇ 通常戦・月蝕の踏破者　RANK 20",
      "🏆 通常戦・悪魔との契約　RANK 10",
      "◇ 血月・月蝕の踏破者　RANK 20",
      "🏆 血月・悪魔との契約　RANK 10",
    ]);
    await shot("hall");
    // The count in the heading matches the rows below it.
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

    // Rank trophies from before the split belong to the normal difficulty.
    await load({ rank: 25, fullWins: 0, spent: [0, 0, 0, 0] });
    await p.tap("#trophies");
    assert.deepEqual(await rankRows(), [
      "◇ 通常戦・月蝕の踏破者　RANK 30",
      "🏆 通常戦・月蝕の踏破者　RANK 20",
      "🏆 通常戦・悪魔との契約　RANK 10",
      "◇ 血月・悪魔との契約　RANK 10",
    ]);
    await p.tap("#closeHall");
    await load({ rank: 1, nightRank: 9, spent: [0, 0, 0, 0] });
    await p.tap("#difficulty");
    await win();
    assert.match(await p.innerText("#earned"), /RANK 10（アイン・ウォルフ解放）/);
    await p.tap("#home");
    await p.tap("#difficulty");
    assert.equal(await p.evaluate(() => wolfUnlocked()), true);

    assert.deepEqual(errors, []);
    console.log("Rank per difficulty checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
