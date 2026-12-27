const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await launch();
  try {
    const context = await browser.newContext();
    const p = await context.newPage();
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.click("#begin");
    assert.deepEqual(await p.evaluate(() => {
      rollThunder = rollSupport = rollRare = rollGuard = rollCritical = () => false;
      enemyTurn = async () => {};
      const eligible = fullRoute.map(stage => {
        start(stage);
        charge = 4;
        setHeat(100);
        return twinReady();
      });
      route = shortRoute;
      eligible.push(twinReady());
      route = fullRoute;
      setHeat(99);
      eligible.push(twinReady());
      setHeat(100);
      return [eligible, [0,1,2,3].map(i => ultimateDamage(i, false, true).total)];
    }), [[false,false,true,true,false,false],[236,299,362,566]]);
    for (const wolf of [false,true]) {
      await p.setViewportSize(wolf ? {width: 390,height:844} : {width:1280,height:800});
      const expected = await p.evaluate(wolf => {
        progress.legacyWolf = wolf;
        progress.fighter = wolf ? "wolf" : "raven";
        showTitle();
        main.classList.remove("opening");
        start(wolf ? "vesper" : "boss");
        charge = 4;
        mp = 0;
        wings = wolf ? 2 : 0;
        stagger = wolf ? 100 : 0;
        setHeat(100);
        life = max[w] = wolf ? 3000 : 450;
        if (wolf) formSwarm();
        timing = async () => wolf ? "pulse" : "late";
        rollCritical = () => wolf;
        draw("");
        const first = enemyDamage(eclipseDamage(wolf ? 3 : 0), wolf);
        return first + Math.round(first * (wolf ? 1 : .5));
      }, wolf);
      assert.equal(await p.textContent("#moonName"), "双極月蝕");
      assert.equal(await p.evaluate(() => stats.usedTwin), false);
      await p.keyboard.press("5");
      await p.waitForSelector("#cut.duet");
      if (process.env.PREVIEW) {
        await p.waitForTimeout(750);
        await p.screenshot({path: "/tmp/twin-"+wolf+".jpg"});
      }
      await p.waitForSelector(".partner");
      if (process.env.PREVIEW) {
        await p.waitForTimeout(390);
        await p.screenshot({path: "/tmp/ally-"+wolf+".jpg"});
      }
      await p.waitForFunction(() => !busy);
      assert.deepEqual(await p.evaluate(() => [
        max[w]-life, heat, charge, wings, mp, stagger, !!$(".partner"), twinReady()
      ]), [expected,0,0,wolf?1:0,wolf?3:0,wolf?0:16,false,false]);
      assert.deepEqual(await p.evaluate(() => [!!swarm, awakened]), [false, !wolf]);
      assert.deepEqual(await p.evaluate(() => {
        showRating(false);
        const beforeWin = hasTrophy("twin");
        showRating(true);
        const announced = $("#earned").textContent.includes("双刃の共鳴") && !$("#earned").hidden;
        return [beforeWin, announced, progress.trophies.filter(id => id === "twin").length];
      }), [wolf, false, 1]);
      if (!wolf) {
        const saved = await p.context().newPage();
        await saved.goto(p.url());
        await saved.click("#trophies");
        assert.doesNotMatch(await saved.innerText("#trophyList"), /双刃の共鳴/);
        const locked = await saved.evaluate(() => trophyCount().split("/").map(Number));
        await saved.click("#closeHall");
        await saved.evaluate(() => { progress.legacyWolf = true; });
        await saved.click("#trophies");
        assert.match(await saved.innerText("#trophyList"), /🏆 双刃の共鳴/);
        assert.deepEqual(await saved.evaluate(() => trophyCount().split("/").map(Number)),
          locked.map(n => n + 1));
        assert.equal(await saved.evaluate(() => hasTrophy("twin")), true);
        await saved.close();
      }
    }
    await p.emulateMedia({reducedMotion:"reduce"});
    assert.deepEqual(await p.evaluate(async () => {
      start("boss");
      life = 1;
      charge = 4;
      setHeat(100);
      draw("");
      const events = [];
      const follow = partnerStrike;
      partnerStrike = async (...args) => {
        events.push("follow");
        await follow(...args);
      };
      end = async win => events.push(win);
      await act(4);
      return [events, life, heat, charge];
    }), [["follow", true], 0, 0, 0]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e); process.exitCode = 1;});
