// Every treasure effect at level 1, at level 5 and without the treasure.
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
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.evaluate(() => {
      rollSupport = rollRare = rollCritical = rollFeint = rollCounter = enemyEvades = () => false;
      forecast = () => {
        unavoidable = rhythm = null;
        guardedTurn = drainTurn = fierceTurn = false;
      };
      main.classList.remove("opening");
      // Start a duel wearing the given treasures, as { index: level }.
      window.wear = (levels) => {
        progress.abyssRank = 31;
        progress.treasures = [0, 1, 2, 3, 4, 5].map((i) => levels[i] ?? 0);
        progress.worn = Object.keys(levels).map(Number);
        start("duel");
        life = 5000;
        busy = true;
      };
      window.dealt = async (run) => {
        const before = life;
        await run();
        return before - life;
      };
      window.defend = async (...results) => {
        const old = timing;
        timing = async () => results.shift();
        try {
          await enemyTurn(false);
        } finally {
          timing = old;
        }
      };
    });

    // Phoenix: survive once per battle, then fall.
    for (const [levels, first] of [[{}, 0], [{ 0: 1 }, 31], [{ 0: 5 }, 61]]) {
      assert.deepEqual(
        await p.evaluate(async (levels) => {
          wear(levels);
          hp = 10;
          await defend("late");
          return [hp, stats.taken];
        }, levels),
        [first, first ? 9 : 10],
      );
    }
    assert.deepEqual(
      await p.evaluate(async () => {
        hp = 10;
        await defend("late");
        const fallen = hp;
        start("duel");
        return [fallen, revived];
      }),
      [0, false],
    );

    // It covers the rest of the same chain, with a single recovery.
    assert.deepEqual(
      await p.evaluate(async () => {
        wear({ 0: 1 });
        t = 1;
        progress.rank = 60;
        draw("");
        hp = 10;
        await defend("late", "late");
        const kept = [hits, hp];
        progress.rank = 1;
        return kept;
      }),
      [2, 1],
    );

    // Gauntlet: a perfect guard strikes back without extra break.
    for (const [levels, amount] of [[{}, 0], [{ 1: 1 }, 70], [{ 1: 5 }, 112]])
      assert.deepEqual(
        await p.evaluate(async (levels) => {
          wear(levels);
          return [await dealt(() => perfectGuard(0)), stagger];
        }, levels),
        [amount, 30],
      );

    // Clock: a parry in the same enemy chain does not use up the sure critical.
    for (const [levels, amount] of [[{}, 100], [{ 2: 1 }, 150], [{ 2: 5 }, 190]])
      assert.deepEqual(
        await p.evaluate(async (levels) => {
          wear(levels);
          t = 1;
          draw("");
          const chain = hits;
          await defend("perfectDodge", "parry");
          setHeat(0);
          stagger = 0;
          const blow = () => dealt(() => strike(100, 0));
          return [chain, await blow(), await blow()];
        }, levels),
        [2, amount, 100],
      );
    // It covers every hit of one multi-part skill, and a new battle clears it.
    assert.deepEqual(
      await p.evaluate(async () => {
        wear({ 2: 1 });
        focused = true;
        const old = timing;
        timing = async () => "late";
        const total = await dealt(multiSlash);
        timing = old;
        const used = !focused;
        focused = true;
        start("duel");
        return [total, used, focused];
      }),
      [105, true, false],
    );

    // Fang: a share of the damage, up to a cap for each turn.
    for (const [levels, heals] of [[{}, [0, 0]], [{ 3: 1 }, [7, 4]], [{ 3: 5 }, [11, 6]]])
      assert.deepEqual(
        await p.evaluate(async (levels) => {
          wear(levels);
          hp = 50;
          await strike(100, 0);
          const first = hp - 50;
          await strike(100, 0);
          return [first, hp - 50 - first];
        }, levels),
        heals,
      );
    assert.deepEqual(
      await p.evaluate(async () => {
        // Damage past the enemy's last HP does not count.
        wear({ 3: 1 });
        hp = 50;
        life = 20;
        wound(500);
        const heal = hp - 50;
        // The next turn has a fresh cap.
        life = 5000;
        busy = false;
        draw("");
        const old = timing;
        timing = async () => "dodge";
        await act(1);
        timing = old;
        return [heal, absorbed];
      }),
      [1, 0],
    );

    // Heart: the opening heat of every battle.
    for (const [levels, amount] of [[{}, 0], [{ 4: 1 }, 50], [{ 4: 5 }, 90]])
      assert.deepEqual(
        await p.evaluate((levels) => {
          wear(levels);
          const first = heat;
          setHeat(10);
          start("boss");
          const opening = heat;
          setHeat(100);
          const risk = heatRisk();
          return [first, opening, risk];
        }, levels),
        [amount, amount, amount ? 15 : 30],
      );

    // Wedge: the break multiplier, its labels, and two treasures together.
    for (const [levels, amount, label] of [
      [{}, 150, "×1.5"],
      [{ 5: 1 }, 200, "×2"],
      [{ 5: 5 }, 240, "×2.4"],
      [{ 4: 1, 5: 1 }, 240, "×2"],
    ])
      assert.deepEqual(
        await p.evaluate((levels) => {
          wear(levels);
          stagger = 100;
          draw("");
          return [enemyDamage(100), $("#breakLabel").textContent.split("  ")[1]];
        }, levels),
        [amount, label],
      );
    assert.deepEqual(errors, []);
    console.log("Treasure effect checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
