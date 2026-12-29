const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.click("#begin");
    assert.deepEqual(await p.evaluate(() => {
      const odds = [rollSupport(.02999), rollSupport(.03)];
      rollRare = rollGuard = rollUnavoidable = rollCritical = rollCounter = () => false;
      const eligible = r => {
        route = r;
        return r.map(stage => { start(stage); return partnerAvailable(); });
      };
      return [odds, eligible(shortRoute), eligible(fullRoute)];
    }), [[true,false], [false,false], [false,false,true,true]]);
    for (const wolf of [false,true]) {
      await p.evaluate(wolf => {
        progress.legacyWolf = wolf;
        progress.fighter = wolf ? "wolf" : "raven";
        showTitle();
        main.classList.remove("opening");
        start(wolf ? "boss" : "vesper");
        life = max[w] = 500;
        mp = 0;
        stagger = wolf ? 100 : 99;
        wings = 2;
        charge = 3;
        focused = true;
        window.order = [];
        enemyTurn = async () => order.push("enemy");
        rollSupport = () => { order.push("support"); return true; };
        draw("");
        window.turnDone = act(1);
      }, wolf);
      await p.waitForSelector(wolf ? ".ravenAid" : ".wolfAid");
      if (!wolf) {
        const animated = await p.evaluate(async () => {
          const bolt = $(".wolfAid .aidDash canvas");
          const before = bolt.toDataURL();
          await new Promise(resolve => setTimeout(resolve, 200));
          return $("#cut").hidden && bolt.isConnected && before !== bolt.toDataURL();
        });
        assert.ok(animated, "Wolf support lightning should animate while the ultimate cut-in is hidden");
      }
      if (process.env.PREVIEW) {
        await p.waitForTimeout(165);
        await p.screenshot({path: "/tmp/eyes-"+wolf+".jpg"});
        await p.waitForSelector(".support.entering");
        await p.waitForTimeout(290);
        await p.screenshot({path: "/tmp/dash-"+wolf+".jpg"});
      }
      await p.evaluate(() => window.turnDone);
      assert.deepEqual(await p.evaluate(() =>
        [life, mp, stagger, wings, charge, focused, order, !!$(".support")]),
        [464,5,wolf ? 100 : 99,2,3,true,["enemy","support"],false]);
    }
    await p.emulateMedia({reducedMotion:"reduce"});
    assert.deepEqual(await p.evaluate(async () => {
      start("boss");
      life = 260;
      max[w] = 500;
      mp = 5;
      draw("");
      await act(1);
      return [life,mp,stagger,awakened];
    }), [224,5,0,true]);
    assert.deepEqual(await p.evaluate(async () => {
      start("vesper");
      life = 1;
      mp = 0;
      hp = value(0) - 1;
      pots = 1;
      draw("");
      end = win => [win,mp,life];
      return act(3);
    }), [true,5,0]);
    assert.deepEqual(await p.evaluate(async () => {
      start("vesper");
      life = max[w] = 500;
      order.length = 0;
      interrupted = true;
      stagger = 100;
      draw("");
      await act(1);
      return [life, stagger, order];
    }), [464, 100, ["support"]]);
    assert.deepEqual(await p.evaluate(async () => {
      start("boss");
      order.length = 0;
      enemyTurn = async () => { hp = 0; };
      end = win => [win, order];
      draw("");
      return act(1);
    }), [false, []]);
    assert.deepEqual(errors, []);
    console.log("Partner support passed");
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
