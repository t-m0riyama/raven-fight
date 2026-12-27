const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
(async () => {
  const b = await launch();
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e));
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href+"?route=classic");
    await p.tap("#begin");
    await p.evaluate(() => {
      rollCritical = () => false;
      rollUnavoidable = rollGuard = () => false;
      rollDrain = () => false;
      rollRhythm = () => null;
      rollFierce = () => false;
      rollRare = () => false;
      const emit = tone;
      window.cues = [];
      window.verdicts = [];
      const sound = pulseSound;
      pulseSound = (result, index) => {
        verdicts.push(result);
        sound(result, index);
      };
      tone = (...args) => {
        cues.push(args[0]);
        emit(...args);
      };
      enemyTurn = async () => {};
      enemyEvades = () => true;
    });
    for (const perfect of [false, true]) {
      await p.evaluate(() => {
        start(0);
        start(1);
        charge = 4;
        draw("");
        cues.length = 0;
        verdicts.length = 0;
      });
      await p.keyboard.press("5");
      await p.evaluate((perfect) => {
        let stage = 0;
        const check = () => {
          if (input && response.classList.contains("pulse")) {
            if (!perfect && stage === 0) {
              answer("pulse");
              stage++;
            } else if (
              (perfect || stage === 1) &&
              ring.classList.contains("ready")
            ) {
              answer("pulse");
              stage++;
            }
          }
          if (response.dataset.judgment !== "summary")
            requestAnimationFrame(check);
        };
        check();
      }, perfect);
      await p.waitForSelector("#response[data-judgment=summary]");
      assert.equal(await p.evaluate(() => getComputedStyle(ring).backgroundColor), "rgba(0, 0, 0, 0)");
      assert.equal(await p.innerText("#damageLabel"), "総ダメージ");
      assert.equal(await p.evaluate(() => response.classList.contains("perfectMoon")), perfect);
      if (process.env.PREVIEW) {
        await p.waitForTimeout(350);
        await p.screenshot({path: "/tmp/ultimate-" + perfect + ".jpg"});
      }
      const result = await p.evaluate(() => [
        ...verdicts,
        $("#hint").textContent,
        ring.textContent,
        cues.filter((n) => n === 205).length,
        cues.includes(365),
      ]);
      assert.deepEqual(
        result,
        perfect
          ? [
              "pulse",
              "pulse",
              "pulse",
              "皆既月蝕　威力 ＋90",
              "202",
              0,
              false,
            ]
          : ["early", "pulse", "late", "月蝕　威力 ＋30", "142", 2, true],
      );
      await p.waitForFunction(() => !busy);
      assert.equal(await p.evaluate(() => cues.includes(1760)), false);
      assert.deepEqual(
        await p.evaluate(() => [life, response.hidden, !$("#pulseScore")]),
        [perfect ? 143 : 203, true, true],
      );
    }
    const upgraded = await p.evaluate(async () => {
      progress.rank = 12;
      progress.spent[2] = 10;
      progress.relics[1] = 4;
      progress.gold[1] = true;
      progress.equip = 1;
      start(0);
      charge = 4;
      draw("");
      const preview = $("#ultimate span").textContent;
      const base = life;
      timing = async () => "early";
      await act(4);
      const dealt = base - life;
      previousSkill = 2;
      wings = 3;
      progress.mastery[4] = 3;
      return [preview, skillDamage(2), dealt, pulseBonus(), eclipseDamage(3)];
    });
    assert.deepEqual(upgraded, ["必中 222〜384".trim(), 180, 222, 54, 474]);
    assert.deepEqual(errors, []);
    console.log("Pulse cues and damage passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
