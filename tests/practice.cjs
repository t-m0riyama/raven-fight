const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.waitForSelector("#dojoButton:enabled", { timeout: 10000 });
    await p.tap("#dojoButton");
    assert.equal(await p.locator("#dojo button:disabled").count(), 2);
    if (process.env.PREVIEW) await p.screenshot({ path: "/tmp/dojo.jpg" });
    await p.locator("#dojo .lesson").first().tap();
    await p.tap("#dojo .primary");
    if (process.env.PREVIEW) await p.screenshot({ path: "/tmp/drill.jpg" });
    assert.deepEqual(await p.evaluate(() => [hp, mp, life, skillDamage(1)]), [150, 2, 180, 24]);
    await p.tap("#leaveDojo");
    // Complete a real touch-only drill twice, following the retry path.
    await p.locator("#dojo .lesson").nth(6).tap();
    await p.tap("#dojo .primary");
    for (let attempt = 0; attempt < 2; attempt++) {
      await p.tap("#aim");
      await p.tap("#batTargets button[aria-label*=赤い瞳]");
      await p.waitForSelector("#dojo[open]");
      assert.equal(
        await p.evaluate(() => progress.trophies.filter((id) => id === "dojo-shot").length),
        1,
      );
      if (!attempt) await p.getByText("もう一度挑戦").tap();
    }
    await p.evaluate(() => {
      dojo.close();
      Object.assign(progress, {
        trophies: [],
        rank: 40,
        fighter: "wolf",
        spent: [5, 5, 5, 5],
        equip: 3,
        mastery: relics.map(() => 3),
        relics: relics.map(() => 25),
        worn: [0],
        treasures: treasures.map(() => 1),
      });
      route = shortRoute;
      setMode(1);
      showTitle();
      save();
      window.beforeSave = JSON.parse(localStorage.getItem(saveKey));
      // Skip presentation delays but keep the real action and damage resolution.
      const timer = gameTimer;
      gameTimer = (fn) => timer(fn, 1);
      hit = finishingBlow = async () => {};
      window.answers = [];
      const ringInput = timingRing;
      timingRing = (...args) => {
        const result = answers.shift();
        // Start the real ring at its target (or outside the window on failure).
        args[1] = result ? 1 : 900;
        const pending = ringInput(...args);
        if (input)
          input(result || document.querySelector("#response button:not([hidden])").dataset.action);
        return pending;
      };
    });
    const commands = [
      [
        [0, "strike"],
        [0, "strike"],
        [0, "strike"],
      ],
      [
        [1, "dodge"],
        [1, "parry"],
      ],
      [[1, "parry", "parry", "parry"]],
      [[1, "guard"]],
      [
        [1, "jump"],
        [1, "reversal"],
      ],
      [
        [5, "strike"],
        [0, "strike"],
      ],
      [["shot"]],
      [[4, "pulse", "pulse", "pulse"]],
      [
        [1, "guard"],
        [5, "strike"],
      ],
      [
        [1, "dodge"],
        [1, "parry"],
        [1, "parry", "parry", "parry"],
      ],
      [["shot"], [0, "strike"]],
      [
        [1, "jump"],
        [1, "reversal"],
        [4, "pulse", "pulse", "pulse"],
      ],
    ];
    for (const [id, steps] of commands.entries()) {
      for (const fail of [true, false]) {
        const state = await p.evaluate(
          async ({ id, steps, fail }) => {
            $("#assist").checked = !!(id % 2);
            beginPractice(id);
            if (
              !practice ||
              hp !== 150 ||
              mp !== 2 ||
              skillDamage(1) !== 24 ||
              skillDamage(2) !== 70 ||
              currentRank() !== 1 ||
              ringEffects().damage ||
              treasure("heart") ||
              wolfPlayer() ||
              night
            )
              throw Error("Not fixed " + id);
            for (const [i, ...results] of steps) {
              if (i === "shot") {
                aim();
                await shootBat((swarm.core + Number(fail)) % 6);
              } else {
                answers = fail ? [] : results;
                if (buttons[i].disabled) throw Error("Disabled " + id + "/" + i + " " + stepNow());
                await act(i);
              }
              if (!practice) break;
            }
            if (practice) throw Error("Still in " + id + " " + stepNow());
            if (!night || route !== shortRoute || !wolfPlayer()) throw Error("Not restored");
            return [$("#dojoTitle").textContent, progress.trophies.length, progress.dojoStage || 0];
          },
          { id, steps, fail },
        );
        assert.equal(state[0].startsWith("合格"), !fail, JSON.stringify({ id, fail, state }));
        assert.equal(state[1], Math.min(8, id + Number(!fail)) + Number(id === 11 && !fail));
        if (id === 9 && !fail)
          await p.evaluate(() => (window.checkpoint = localStorage.getItem(saveKey)));
        if (id >= 8) assert.equal(state[2], (id - 8 + Number(!fail)) % 4);
      }
    }
    await p.evaluate(async () => {
      beginPractice("final");
      if (practice) throw Error("Final unlocked too early");
      beginPractice("tempo");
      answers = ["dodge", "parry", "parry"];
      await act(1);
      if (trialPassed("tempo")) throw Error("Dodge accepted for tempo");
      window.runTrial = async (id, failAt = -1, toggle = false) => {
        beginPractice(id);
        if (!practice || new Set(practice.steps).size !== (id === "final" ? 5 : 1))
          throw Error("Invalid trial " + id);
        if (toggle) {
          $("#assist").click();
          $("#assist").click();
        }
        let count = 0;
        while (practice && count < 5) {
          const key = stepNow();
          answers = key === "mix" ? mixed.map(rule => rule || "parry")
            : key === "tempo" ? ["parry", "parry", "parry"] : ["dodge"];
          if (count++ === failAt) answers[answers.length - 1] = null;
          await act(1);
        }
        if (practice || !$("#dojoTitle").textContent.startsWith(failAt < 0 ? "合格" : "再挑戦"))
          throw Error(id + " " + count + " " + dojo.textContent);
        return count;
      };
    });
    for (const key of ["mix", "tempo", "feint", "veil", "rush"]) {
      await p.evaluate(async key => {
        await runTrial(key, 0);
        await runTrial(key);
        if (!trialPassed(key)) throw Error(key);
      }, key);
    }
    assert.equal(await p.evaluate(() => runTrial("final", 3)), 4);
    await p.evaluate(() => dojoMenu());
    assert.equal(await p.innerText("#dojo .trial"), "極伝　修羅の試練");
    assert.equal(await p.evaluate(() => runTrial("final")), 5);
    await p.evaluate(() => dojoMenu());
    assert.equal(await p.innerText("#dojo .trial"), "✓ 極伝　修羅の試練");
    assert.deepEqual(await p.evaluate(() => [trialPassed("final"), trialPassed("flawless")]), [true, false]);
    await p.evaluate(async () => {
      $("#assist").checked = false;
      await runTrial("final", -1, true);
      if (trialPassed("flawless")) throw Error("Assist ignored");
      await runTrial("final");
      await runTrial("final");
    });
    assert.equal(await p.evaluate(() => progress.trophies.length), 16);
    assert.ok(
      await p.evaluate(() => {
        sessionStorage.setItem("checkpoint", window.checkpoint);
        const saved = JSON.parse(localStorage.getItem(saveKey));
        delete saved.dojoStage;
        saved.trophies = [];
        return JSON.stringify(saved) === JSON.stringify(beforeSave);
      }),
    );
    await p.reload();
    await p.tap("#dojoButton");
    assert.equal(await p.locator("#dojo .passed").count(), 8);
    assert.equal(await p.innerText("#dojo .trial"), "✓ 極伝　修羅の試練");
    await p.tap("#dojo .trial");
    assert.equal(await p.locator("#dojo .passed").count(), 5);
    assert.match(await p.innerText("#dojo"), /🏆 無双の境地/);
    await p.locator("#dojo button").last().tap();
    await p.locator("#dojo button").last().tap();
    await p.tap("#trophies");
    assert.match(await p.innerText("#trophyList"), /🏆 月影の剣聖/);
    await p.tap("#closeHall");
    await p.evaluate(() => {
      localStorage.setItem(saveKey, sessionStorage.getItem("checkpoint"));
    });
    await p.reload();
    await p.tap("#dojoButton");
    await p.tap("#dojo .primary");
    assert.match(await p.innerText("#dojoTitle"), /第三試練/);
    await p.tap("#dojo .primary");
    await p.tap("#leaveDojo");
    assert.equal(await p.evaluate(() => progress.dojoStage), 2);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
