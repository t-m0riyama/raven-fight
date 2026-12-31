const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({viewport: {width: 390, height: 844}});
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.click("#begin");
    assert.deepEqual(await p.evaluate(() => {
      wings = 3;
      draw("");
      return [rollThunder(.14999), rollThunder(.15), playerMotion(),
        hero.querySelector(".guard") === sprites[21], !!hero.querySelector(".catchBlade")];
    }), [true, false, "sweepCut", true, true]);
    await p.waitForTimeout(850);
    if (process.env.PREVIEW) await p.screenshot({path:"/tmp/iai.jpg"});
    await p.evaluate(() => {
      aim();
    });
    assert.equal(await p.locator("#scope").getAttribute("aria-label"), "飛翔斬");
    await p.evaluate(() => {
      scope.close();
      timing = async () => "parry";
      window.defense = enemyTurn(false, true);
    });
    await p.waitForSelector("#hero.catching .catchBlade");
    await p.evaluate(() => window.defense);
    assert.equal(await p.locator("#hero.catching").count(), 0);
    await p.evaluate(() => {
      progress.legacyWolf = true;
      progress.fighter = "wolf";
      showTitle();
      main.classList.remove("opening");
      rollRare = rollCritical = rollGuard = rollCounter = () => false;
      start("gald");
    });
    const breathing = () => p.evaluate(() => getComputedStyle(hero).animationName);
    assert.equal(await breathing(), "breathe");
    await p.evaluate(() => {
      wings = 1;
      draw("");
    });
    assert.equal(await p.locator("#hero .bolt").count(), 5);
    assert.equal(await breathing(), "breathe");
    assert.equal(await p.locator(".bolt.guard").evaluate(el => getComputedStyle(el).animationName), "none");
    for (const view of ["attack", "defend"]) {
      await p.evaluate(view => { main.dataset.view = view; }, view);
      assert.equal(await breathing(), "none");
    }
    await p.evaluate(() => { delete main.dataset.view; });
    await p.emulateMedia({reducedMotion: "reduce"});
    assert.equal(await breathing(), "none");
    await p.emulateMedia({reducedMotion: "no-preference"});
    assert.equal(await breathing(), "breathe");
    await p.waitForTimeout(850);
    if (process.env.PREVIEW) await p.screenshot({path:"/tmp/bolt.jpg"});
    await p.waitForFunction(() => impacts.thunder);
    assert.deepEqual(await p.evaluate(() => {
      const bolt = hero.querySelector(".bolt.guard");
      const ink = bolt.getContext("2d");
      const scale = bolt.width / 490;
      const sleeve = ink.getImageData(294 * scale, Math.round(bolt.height * .425 - 93 * scale), 48 * scale, 55 * scale);
      const blue = sleeve.data.some((v, i, pixels) => i % 4 === 2 && v > pixels[i - 2] && pixels[i + 1] > 10);
      discharge("final", .5);
      const voice = [...thunderVoices][0];
      const result = [blue, !!document.querySelector(".wolfStrike"), voice?.buffer === impacts.thunder];
      clearImpacts();
      return [...result, thunderVoices.size, !!document.querySelector(".wolfStrike")];
    }), [true, true, true, 0, false]);
    await p.emulateMedia({reducedMotion: "reduce"});
    assert.equal(await p.evaluate(() => {
      discharge("hit", .3);
      return !!document.querySelector(".wolfStrike");
    }), false);
    await p.emulateMedia({reducedMotion: "no-preference"});
    assert.deepEqual(await p.evaluate(async () => {
      const sounds = [];
      const play = discharge, impact = impactSound;
      discharge = (kind, duration) => { sounds.push(kind); play(kind, duration); };
      impactSound = (...args) => { sounds.push(args[0]); return impact(...args); };
      judgmentHit(0);
      judgmentHit(3);
      life = max[w] = 500;
      stagger = 100;
      const expected = enemyDamage(Math.ceil(skillDamage(1) / 2), false, true);
      await thunderStrike();
      wings = 0;
      judgmentHit(0);
      wings = 1;
      discharge = play;
      impactSound = impact;
      return [500 - life === expected, stagger, sounds];
    }), [true, 100, ["punch", "hit", "kick", "final", "thrust", "hit", "punch"]]);
    await p.waitForTimeout(800);
    assert.deepEqual(await p.evaluate(async () => {
      const outcomes = [];
      enemyTurn = async () => {};
      timing = async () => "strike";
      hit = async () => {};
      miss = async () => {};
      eclipse = async () => wound(100);
      const original = window.setTimeout;
      window.setTimeout = fn => original(fn, 0);
      for (const [i, dodge, trigger] of [[0,false,true],[2,false,true],
        [4,false,true],[5,false,true],[2,true,true],[0,false,false]]) {
        let rolls = 0, extra = 0;
        rollThunder = () => { rolls++; return trigger; };
        enemyEvades = () => dodge;
        thunderStrike = async () => { extra++; };
        wings = 1;
        life = max[w] = 3000;
        charge = 4;
        mp = 5;
        stagger = 0;
        draw("");
        await act(i);
        outcomes.push([rolls, extra, wings, !!hero.querySelector(".bolt")]);
      }
      window.setTimeout = original;
      return outcomes;
    }), [...Array(4).fill([1,1,0,false]), [0,0,0,false], [1,0,0,false]]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
