const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: {width: 320, height: 568}, reducedMotion: "reduce" });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.click("#begin");
    const rows = await p.evaluate(() => {
      rollSupport = rollRare = rollGuard = rollCritical = rollUnavoidable = () => false;
      start("duel");
      progress.equip = 3;
      return [8,9,14,15,19,20,24,25,31].map(level => {
        progress.relics[3] = level;
        progress.gold[3] = false;
        resetShot();
        life = 500;
        stagger = 50;
        mp = 1;
        setHeat(0);
        const rush = rushPower();
        applyPressure(1);
        applyPressure(50);
        applyPressure(10);
        return [bonus(3), 500-life, ringEffects(level,true).damage, mp, heat, rush, stagger];
      });
    });
    assert.deepEqual(rows, [
      [18,0,0,1,0,5,100], [18,5,8,1,0,5,100], [18,30,45,1,0,5,100],
      [18,35,53,2,0,5,100], [18,55,83,2,0,5,100], [18,60,90,2,10,5,100],
      [18,80,120,2,10,5,100], [18,85,128,2,10,6,100], [18,115,173,2,10,6,100],
    ]);
    assert.deepEqual(await p.evaluate(() => {
      progress.mastery[3] = 3;
      progress.equip = -1;
      stagger = 99;
      applyPressure(1);
      return [bonus(3),life,mp,heat];
    }), [9,385,2,10]);
    assert.deepEqual(await p.evaluate(async () => {
      progress.equip = 3;
      progress.gold[3] = true;
      progress.relics[3] = 24;
      const card = gearCard(3,true).textContent;
      progress.relics[3] = 25;
      stagger = 99;
      mp = 5;
      life = 500;
      setHeat(98);
      await resolveStrike(20,false,true,true);
      return [life,mp,heat,stagger,card.includes("破砕衝撃 128"),card.includes("ラッシュ＋20％")];
    }), [372,5,100,100,true,true]);
    assert.deepEqual(await p.evaluate(async () => {
      start("vesper");
      formSwarm();
      life = 1;
      mp = 2;
      end = win => [win,life,mp,stats.turns];
      aim();
      return shootBat(swarm.core);
    }), [true,0,2,1]);
    assert.deepEqual(await p.evaluate(async () => {
      start("duel");
      life = max[w] = 1000;
      progress.relics[3] = 20;
      progress.gold[3] = false;
      charge = 4;
      setHeat(80);
      stagger = 99;
      timing = async () => "pulse";
      draw("");
      const expected = ultimateDamage(3, false, false).total;
      await eclipse();
      return [1000 - life - expected, heat, stagger];
    }), [60,10,100]);
    assert.deepEqual(await p.evaluate(async () => {
      start("duel");
      life = 30;
      stagger = 99;
      mp = 1;
      await perfectGuard(heat);
      return [life,mp,stagger,stats.breaks];
    }), [0,2,100,1]);
    assert.deepEqual(await p.evaluate(() => {
      $("#gear").click();
      const list = $("#collection");
      const card = list.querySelector("button");
      return [list.scrollWidth <= list.clientWidth, card.textContent.includes("破砕衝撃 60")];
    }), [true,true]);
    if (process.env.PREVIEW) await p.screenshot({path: "/tmp/ringgear.png"});
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e);process.exitCode = 1;});
