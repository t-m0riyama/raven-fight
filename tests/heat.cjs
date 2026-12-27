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
      errors.push(e.message);
      console.error(e.message);
    });
    p.setDefaultTimeout(90000);
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.evaluate(() => {
      rollFierce =
        rollRhythm =
        rollSupport = rollRare =
        rollCritical =
        rollUnavoidable = rollGuard =
        rollDrain =
          () => false;
    });
    await p.tap("#begin");
    const check = await p.evaluate(async () => {
      const scenes = new Set(),
        health = [];
      for (const e of fullRoute) {
        start(e);
        scenes.add(getComputedStyle($("#sky")).backgroundImage);
        health.push(life);
      }
      start("duel");
      const changes = [];
      for (const act of [
        "strike",
        "dodge",
        "parry",
        "jump",
        "reversal",
        "strike",
        "strike",
      ]) {
        const task = timing(
          act === "strike",
          80,
          null,
          act === "jump",
          act === "reversal" ? "reversal" : "",
        );
        answer(act);
        await task;
        changes.push(heat);
      }
      draw("");
      return [
        scenes.size,
        health,
        changes,
        hp,
        enemyDamage(100),
        damage,
        shotDamage(),
        rushPower(),
      ];
    });
    assert.deepEqual(check, [
      4,
      [105, 180, 255, 345],
      [15, 30, 45, 60, 75, 90, 100],
      150,
      140,
      17,
      25,
      7,
    ]);
    for (const wolf of [false, true]) {
      await p.evaluate((wolf) => {
        progress.legacyWolf = true;
        progress.fighter = wolf ? "wolf" : "raven";
        showTitle();
        main.classList.remove("opening");
        start("duel");
        setHeat(100);
        feathers = 4;
        draw("");
        wingButton.click();
      }, wolf);
      await p.waitForTimeout(1500);
      const effects = await p.evaluate(() =>
        [".crest", ".heatSparks", ".ravenSigil", ".hornSigil"].map(
          (k) => getComputedStyle(hero.querySelector(k)).display !== "none",
        ),
      );
      assert.deepEqual(effects, [true, true, !wolf, wolf]);
      if (process.env.PREVIEW)
        await p.screenshot({ path: "/tmp/raven-dual" + wolf + ".jpg" });
      if(process.env.PREVIEW){
        await p.setViewportSize({width:1080,height:680});
        await p.waitForTimeout(850);
        await p.screenshot({path:"/tmp/raven-wide"+wolf+".jpg"});
        await p.setViewportSize({width:390,height:844});
      }
      const result = await p.evaluate(async () => {
        const fail = timing(true, 1200);
        answer("strike");
        await fail;
        const miss = heat;
        const fail2 = timing(false, 1200, null, false, "parry");
        answer("dodge");
        await fail2;
        const wrong = heat;
        start("boss");
        wings = 0;
        setHeat(50);
        charge = 4;
        draw("");
        const old = timing;
        timing = async () => "late";
        const expected = enemyDamage(eclipseDamage(0));
        try {
          await act(4);
        } finally {
          timing = old;
        }
        return [miss, wrong, heat, expected, max[1] - life, main.dataset.heat];
      });
      assert.deepEqual(result, [80, 60, 0, 134, 134, "cool"]);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Heat, dual effects, HP, backgrounds and both ultimate resets passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
