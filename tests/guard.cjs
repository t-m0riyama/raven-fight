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
      rollGuard = () => true;
      rollRare = rollCritical = rollFierce = () => false;
      rollDrain = () => false;
      rollRhythm = () => null;
    });
    await p.tap("#begin");
    await p.waitForSelector("#guardNotice:not([hidden])");
    assert.deepEqual(
      await p.evaluate(() => [
        hits,
        damage,
        evasionRate(),
        shotDamage(),
        enemyEvades("early", 0.29),
        enemyEvades("strike", 0),
      ]),
      [0, 0, 30, 12, true, false],
    );
    await p.evaluate(() => {
      rhythm = "速溜速";
      draw("");
    });
    assert.ok(
      await p.evaluate(
        () =>
          $("#rhythm").getBoundingClientRect().bottom <=
          $("#options").getBoundingClientRect().top,
      ),
    );
    await p.waitForTimeout(800);
    if (process.env.SCREENSHOT)
      await p.screenshot({ path: process.env.SCREENSHOT });
    await p.evaluate(async () => {
      rhythm = null;
      draw("");
      timing = async () => "strike";
      await act(0);
    });
    assert.deepEqual(
      await p.evaluate(() => [life, hp, stagger, t, hits, damage]),
      [158, 150, 27, 1, 1, 8],
    );
    assert.deepEqual(
      await p.evaluate(async () => {
        rhythm = "速溜速";
        draw("");
        const preview = [hits, damage, $("#rhythm").textContent];
        let calls = 0;
        timing = async () => {
          calls++;
          return "late";
        };
        await enemyTurn(false);
        return [...preview, calls, hp];
      }),
      [2, 11, "変速二連　速 › 溜", 2, 139],
    );
    assert.deepEqual(
      await p.evaluate(async () => {
        start(1);
        rollGuard = () => false;
        draw("");
        const active = [
          evasionRate(),
          enemyDamage(100),
          enemyDamage(100, true),
          enemyDamage(eclipseDamage(3)),
        ];
        stagger = 78;
        await strike(100, 34, false, false, "thrust", false);
        return [
          ...active,
          life,
          stagger,
          enemyGuarding(),
          enemyDamage(100),
          evasionRate(),
        ];
      }),
      [23, 65, 98, 131, 280, 100, false, 150, 8],
    );
    assert.deepEqual(
      await p.evaluate(() => {
        start(0);
        rollGuard = () => true;
        return [2, 3].map((turn) => {
          t = turn;
          forecast();
          return enemyGuarding();
        });
      }),
      [false, false],
    );
    assert.deepEqual(errors, []);
    console.log(
      "Guard mitigation, evasion, shortened attacks and break passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
