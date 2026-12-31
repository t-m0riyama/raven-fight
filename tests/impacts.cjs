const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

(async () => {
  const browser = await launch();
  try {
    for (const width of [390, 1280]) {
      const p = await browser.newPage({ viewport: { width, height: 844 } });
      await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href);
      await p.click("#begin");
      assert.deepEqual(await p.evaluate(() => {
        const stops = [impactFrame(false, false, false), impactFrame(true, true, false)];
        main.classList.add("riposte");
        stops.push(impactFrame(true, true, false));
        main.classList.add("eclipse");
        stops.push(impactFrame(true, true, false));
        main.classList.remove("riposte", "eclipse");
        clearImpacts();
        parryFlash(2, false);
        stagger = 99;
        applyPressure(200);
        applyPressure(200);
        return [...stops, document.querySelectorAll(".fracture").length,
          !!document.querySelector(".parryWave")];
      }), [38, 110, 120, 150, 1, true]);
      await p.waitForFunction(() => !document.querySelector(".combatFx"));
      assert.deepEqual(await p.evaluate(async () => {
        main.classList.add("eclipse");
        const flashing = () => !!document.querySelector("#world > .inkFrame.lunar");
        impactFrame(false, true, false);
        const during = flashing();
        const filtered = getComputedStyle(hero.querySelector("canvas")).filter.includes("invert");
        await wait(250);
        const after = flashing();
        impactFrame(false, true, false);
        clearImpacts();
        main.classList.remove("eclipse");
        return [during, filtered, after, flashing()];
      }), [true, false, false, false]);
      await p.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(await p.evaluate(() => {
        stagger = 0;
        draw("");
        parryFlash(3, true);
        fracture();
        return document.querySelectorAll(".combatFx, .crackFloor").length;
      }), 0);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
