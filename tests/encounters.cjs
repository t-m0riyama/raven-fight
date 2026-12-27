const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await launch();
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    p.setDefaultTimeout(60000);
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.evaluate(() => {
      rollSupport = rollRare = rollCritical = rollUnavoidable = rollGuard = () => false;
    });
    await p.tap("#begin");
    const track = async (name) =>
      p.waitForFunction((n) => tracks[n]?.target === 0.26, name);
    const shot = async (n) => {
      if (process.env.PREVIEW)
        await p.screenshot({ path: "/tmp/raven-" + n + ".jpg" });
    };
    await track("gald");
    await shot("gald");
    assert.deepEqual(
      await p.evaluate(() => [
        life,
        stagger,
        enemyDamage(100),
        pressureGain(50),
        enemyEvades("", 0),
      ]),
      [105, 25, 70, 75, false],
    );
    await p.tap("#pierce");
    await p.waitForFunction(() => !busy);
    assert.deepEqual(
      await p.evaluate(() => [armorBroken, stagger, life, t, enemyDamage(100)]),
      [true, 100, 80, 0, 195],
    );
    await shot("lava");
    await p.evaluate(() => end(true));
    assert.equal(await p.isVisible("#loot"), false);
    await p.tap("#again");
    await track("battle");
    assert.deepEqual(await p.evaluate(() => [encounter, hp, mp, life]), [
      "duel",
      150,
      2,
      180,
    ]);
    await p.evaluate(() => {
      hp = 63;
      return end(true);
    });
    assert.equal(await p.isVisible("#loot"), true);
    await p.tap("#again");
    await track("vesper");
    assert.deepEqual(await p.evaluate(() => [encounter, hp, life]), [
      "vesper",
      98,
      255,
    ]);
    await shot("vesper");
    await p.evaluate(async () => {
      life = 110;
      mp = 4;
      draw("");
      const old = timing;
      timing = async () => "late";
      try {
        await act(1);
      } finally {
        timing = old;
      }
    });
    assert.deepEqual(
      await p.evaluate(() => [swarm.ids.length, thirst, life]),
      [6, 1, 112],
    );
    await shot("flock");
    await p.tap("#aim");
    await shot("sight");
    await p.tap(
      "#batTargets button:nth-child(" +
        (await p.evaluate(() => swarm.core + 1)) +
        ")",
    );
    assert.deepEqual(
      await p.evaluate(() => [stagger, swarm, interrupted, mp]),
      [100, null, true, 4],
    );
    await p.evaluate(() => end(true));
    await p.tap("#again");
    await track("boss");
    assert.deepEqual(await p.evaluate(() => [encounter, life, hp, pots]), [
      "boss",
      345,
      145,
      3,
    ]);
    await p.evaluate(() => end(true));
    assert.deepEqual(
      await p.evaluate(() => [
        progress.rank,
        points(),
        hasTrophy("hunter"),
        hasTrophy("conquer"),
        hasTrophy("perfectRun"),
      ]),
      [2, 4, true, true, false],
    );
    await p.tap("#home");
    await p.tap("#route");
    await p.tap("#begin");
    assert.equal(await p.evaluate(() => encounter), "duel");
    assert.deepEqual(errors, []);
    console.log("Four encounters, armor, swarm, rewards and music passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
