const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 980, height: 680 } });
    const errors = [];
    p.on("pageerror", e => errors.push(e));
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href + "?route=classic");
    await p.click("#begin");
    await p.waitForFunction(() => impacts.tide);
    await p.evaluate(() => {
      attackPose("sweepCut", false);
    });
    assert.equal(await p.locator(".bladeTide").count(), 0);
    await p.waitForTimeout(850);
    await p.evaluate(() => {
      wings = 3;
      draw("");
      main.dataset.view = "attack";
      const paint = paintTide;
      window.splashes = [];
      paintTide = (ctx, time, quick) => {
        paint(ctx, time, quick);
        if (time < 120 || time > 320) return;
        const style = getComputedStyle(ctx.canvas);
        const scale = ctx.canvas.width / 860;
        if (style.display !== "none" && style.opacity === "1" &&
            ctx.getImageData(300 * scale, 330 * scale, 40 * scale, 50 * scale).data.some(v => v))
          splashes.push(hero.dataset.motion);
      };
    });
    await p.waitForTimeout(600);
    for (const motion of ["sweepCut", "cleave"]) {
      await p.evaluate(kind => attackPose(kind, false), motion);
      await p.waitForFunction(kind => splashes.includes(kind), motion, { timeout: 4000 });
      if (process.env.TIDE_SHOTS) await p.screenshot({path: process.env.TIDE_SHOTS + motion + ".jpg"});
      await p.waitForFunction(() => !document.querySelector(".bladeTide") && !tideVoice);
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.deepEqual(await p.evaluate(() => {
      attackPose("sweepCut", false);
      const result = [!!hero.querySelector(".bladeTide"), tideVoice?.buffer === impacts.tide];
      clearImpacts();
      return result;
    }), [false, true]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
