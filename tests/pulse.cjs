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
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href);
    await p.tap("#begin");
    await p.evaluate(() => {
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
    });
    for (const perfect of [false, true]) {
      await p.evaluate(() => {
        start(0);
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
      if (perfect)
        await p.waitForFunction(() => cues.includes(1760), null, {
          timeout: 950,
        });
      const result = await p.evaluate(() => [
        ...verdicts,
        $("#hint").textContent,
        cues.includes(1760),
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
              "皆既月蝕　総ダメージ 125",
              true,
              0,
              false,
            ]
          : ["early", "pulse", "late", "月蝕　総ダメージ 95", false, 2, true],
      );
      await p.waitForFunction(() => !busy);
      assert.deepEqual(
        await p.evaluate(() => [life, response.hidden, !$("#pulseScore")]),
        [perfect ? 10 : 40, true, true],
      );
    }
    assert.deepEqual(errors, []);
    console.log("Pulse cues and damage passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
