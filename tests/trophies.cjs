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
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.setDefaultTimeout(10000);
    p.setDefaultNavigationTimeout(60000);
    await p.goto(pathToFileURL(require.resolve("../index.html")).href + "?route=classic");
    await p.tap("#trophies");
    assert(await p.isDisabled("#wolfChoice"));
    assert.doesNotMatch(await p.innerText("#trophyList"), /双刃の共鳴/);
    await p.tap("#closeHall");
    await p.tap("#begin");
    await p.evaluate(() => end(true));
    await p.tap("#again");
    await p.evaluate(() => end(true));
    await p.tap("#home");
    await p.reload();
    await p.tap("#trophies");
    assert(await p.isDisabled("#wolfChoice"));
    await p.tap("#closeHall");
    await p.evaluate(() => {
      progress.rank = 9;
    });
    await p.tap("#begin");
    await p.evaluate(() => end(true));
    await p.tap("#again");
    // Only the four-battle route raises the rank.
    await p.evaluate(async () => {
      route = fullRoute;
      await end(true);
      route = shortRoute;
    });
    assert.match(await p.innerText("#earned"), /ウォルフ解放/);
    await p.tap("#home");
    await p.tap("#trophies");
    assert.match(await p.innerText("#trophyList"), /RANK 20/);
    assert.match(await p.innerText("#trophyList"), /◇ 双刃の共鳴/);
    await p.tap("#wolfChoice");
    assert.equal(
      await p
        .locator("#hero .wolfIdle")
        .evaluate((el) => getComputedStyle(el).animationName),
      "breathe",
    );
    await p.reload();
    await p.evaluate(() => {
      rollUnavoidable = rollGuard = rollRare = rollCritical = enemyEvades = () => false;
    });
    await p.tap("#begin");
    assert.equal(await p.innerText("#fighterName"), "アイン・ウォルフ");
    assert.match(await p.innerText("#nameplate"), /レイブン/);
    await p.evaluate(() => {
      stagger = 49;
      mp = 1;
      draw("");
    });
    await p.tap("#pierce");
    await p.waitForFunction(() => !busy);
    assert.deepEqual(
      await p.evaluate(() => [
        stagger,
        mp,
        t,
        max[0] - life - thrustDamage(),
        buttons[5].disabled,
      ]),
      [100, 0, 0, 0, true],
    );
    assert.equal(await p.innerText("#skillName"), "魔角三連斬");
    assert.equal(await p.innerText("#lowName"), "足払い");
    assert.equal(await p.evaluate(() => chainPower(2)), 30);
    await p.evaluate(async () => {
      mp = 3;
      interrupted = true;
      draw("");
      window.beforeHorns = life;
      await act(2);
    });
    assert.deepEqual(
      await p.evaluate(() => [window.beforeHorns - life, stagger, mp]),
      [150, 0, 0],
    );
    await p.evaluate(() => {
      start(1);
      mp = 3;
      stagger = 60;
      draw("");
    });
    await p.keyboard.press("3");
    for (const label of ["一ノ角", "二ノ角", "三ノ角"]) {
      await p.waitForFunction((label) => {
        if (
          !input ||
          !$("#hint").textContent.includes(label) ||
          !ring.classList.contains("ready")
        )
          return false;
        document.dispatchEvent(
          new KeyboardEvent("keydown", { code: "Space", bubbles: true }),
        );
        return true;
      }, label);
    }
    await p.waitForFunction(() => !busy);
    assert.deepEqual(await p.evaluate(() => [stagger, mp, t]), [100, 0, 0]);
    assert.deepEqual(
      await p.evaluate(() => [stats.attempts, stats.strike, max[1] - life]),
      [3, 3, 102],
    );
    await p.evaluate(async () => {
      stagger = 76;
      ravenStagger = 40;
      draw("");
      await act(0);
    });
    assert.deepEqual(
      await p.evaluate(() => [ravenStagger, stagger]),
      [25, 100],
    );
    await p.evaluate(async () => {
      stagger = 49;
      charge = 4;
      mp = 0;
      draw("");
      window.heavyHits = [];
      const playHit = judgmentHit;
      judgmentHit = (i) => {
        heavyHits.push(i);
        playHit(i);
      };
      const original = timing;
      timing = async () => "pulse";
      try {
        await act(4);
      } finally {
        timing = original;
        judgmentHit = playHit;
      }
    });
    assert.deepEqual(
      await p.evaluate(() => [stagger, mp, charge, stats.perfectMoon]),
      [100, 3, 0, true],
    );
    assert.deepEqual(await p.evaluate(() => heavyHits), [0, 1, 2, 3]);
    await p.evaluate(() => {
      progress.rank = 19;
      route = fullRoute;
      return end(true);
    });
    assert.match(await p.innerText("#earned"), /RANK 20/);
    await p.tap("#home");
    await p.tap("#trophies");
    assert.match(await p.innerText("#trophyList"), /RANK 30/);
    assert.equal(
      await p.locator("#trophyList .won").filter({ hasText: "RANK" }).count(),
      2,
    );
    assert.deepEqual(errors, []);
    console.log("Trophy and Wolf checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
