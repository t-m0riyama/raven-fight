const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    p.setDefaultTimeout(15000);
    p.setDefaultNavigationTimeout(90000);
    await p.tap("#replayButton");
    assert.ok(await p.isDisabled("#playReplay"));
    assert.ok(await p.locator("#replayModes button").last().isDisabled());
    await p.tap("#cancelReplay");
    await p.evaluate(() => {
      Object.assign(progress, { rank: 12, nightRank: 31, abyssRank: 11, equip: 0, spent: [2,0,0,0] });
      progress.relics[0] = 1;
      save();
    });
    await p.reload();
    await p.tap("#route");
    await p.tap("#replayButton");
    assert.equal(await p.inputValue("#replayRank"), "11");
    for (const value of ["0", "12", "1.5", ""]) {
      await p.fill("#replayRank", value);
      assert.ok(await p.isDisabled("#playReplay"));
    }
    await p.locator("#replayModes button").nth(1).tap();
    assert.equal(await p.inputValue("#replayRank"), "30");
    await p.tap('[data-step="-10"]');
    assert.equal(await p.inputValue("#replayRank"), "20");
    await p.locator("#replayModes button").last().tap();
    assert.match(await p.innerText("#replayInfo"), /覇王種/);
    const growth = () => p.evaluate(() => {
      const { trophies, replays, ...rest } = progress;
      return rest;
    });
    const before = await growth();
    await p.tap("#playReplay");
    assert.deepEqual(await p.evaluate(() => [mode(),currentRank(),enemyRank(),life,hp,route.length]),
      [2,10,45,1070,174,4]);
    for (let run = 0; run < 2; run++) {
      for (let i = 0; i < 4; i++) {
        assert.equal(await p.evaluate(() => sovereign), i === 1 || i === 3);
        await p.evaluate(() => end(true));
        for (const id of ["loot","upgrade","hard"]) assert.ok(await p.isHidden("#" + id));
        assert.equal(await p.innerText("#mastery"), "");
        if (i < 3) await p.tap("#again");
      }
      assert.equal((await p.innerText("#replayTotal")).includes("NEW RECORD"), run === 0);
      await p.tap("#again");
    }
    await p.evaluate(() => end(false));
    assert.deepEqual(await growth(), before);
    assert.ok(await p.evaluate(() => hasTrophy("king") && hasTrophy("abyss")));
    assert.deepEqual(await p.evaluate(() => replay.record), { attempts: 3, clears: 2, best: 26000 });
    await p.tap("#reselect");
    assert.equal(await p.inputValue("#replayRank"), "10");
    await p.tap("#cancelReplay");
    assert.deepEqual(await p.evaluate(() => [mode(), currentRank(), route.length]), [0,12,2]);
    await p.reload();
    await p.tap("#replayButton");
    await p.locator("#replayModes button").last().tap();
    assert.match(await p.innerText("#replayInfo"), /26,000/);
    // The same rank on another difficulty is independent. Abandonment counts once.
    await p.locator("#replayModes button").nth(1).tap();
    await p.fill("#replayRank", "10");
    assert.match(await p.innerText("#replayInfo"), /挑戦 0 回/);
    await p.tap("#playReplay");
    assert.deepEqual(await p.evaluate(() => [mode(), currentRank(), life]), [1, 10, 370]);
    await p.reload();
    await p.tap("#replayButton");
    await p.locator("#replayModes button").nth(1).tap();
    await p.fill("#replayRank", "10");
    assert.match(await p.innerText("#replayInfo"), /挑戦 1 回　制覇 0 回/);
    await p.locator("#replayModes button").first().tap();
    await p.evaluate(() => {
      replayRange.value = 1;
      replayRange.dispatchEvent(new Event("input"));
    });
    assert.equal(await p.inputValue("#replayRank"), "1");
    await p.tap("#playReplay");
    assert.deepEqual(await p.evaluate(() => [mode(), currentRank(), life]), [0, 1, 105]);
    await p.evaluate(() => end(false));
    await p.tap("#home");
    assert.deepEqual(await growth(), before);
    await p.tap("#begin");
    await p.evaluate(async () => { start("boss"); await end(true); });
    assert.equal(await p.evaluate(() => progress.rank), 13);
    assert.ok(await p.isVisible("#loot"));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
