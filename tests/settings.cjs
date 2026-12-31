const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ hasTouch: true });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.waitForSelector("#begin:enabled");
    for (const phase of ["title", "battle"]) {
      if (phase === "battle") await p.tap("#begin");
      for (const [width, height] of [[320,568], [390,844], [568,320], [844,390], [820,1180], [1180,820], [1280,800]]) {
        await p.setViewportSize({width, height});
        if (process.env.PREVIEW) await p.waitForTimeout(600);
        if (process.env.PREVIEW) await p.screenshot({path: "/tmp/options-" + phase + width + ".jpg"});
        await p.tap("#settingsButton", {timeout: 3000});
        await p.waitForSelector("#settings[open]");
        if (process.env.PREVIEW && phase === "title")
          await p.screenshot({path: "/tmp/settings-" + width + ".jpg"});
        for (const level of ["high", "standard", "auto", "low"]) {
          await p.tap("#quality input[value=" + level + "]");
          assert.ok(await p.isChecked("#quality input[value=" + level + "]"));
          assert.equal(await p.evaluate(() => main.dataset.quality), level === "auto" ? "standard" : level);
        }
        await p.keyboard.press("1");
        await p.keyboard.press("f");
        assert.deepEqual(await p.evaluate(() => [
          main.dataset.quality, main.classList.contains("opening"), scope.open, settings.open,
          document.querySelectorAll("#guide select, #guide input").length
        ]), ["low", phase === "title", false, true, 0]);
        await p.tap("#closeSettings");
        await p.tap("#settingsButton");
        await p.tap("#quality input[value=high]");
        assert.equal(await p.evaluate(() => main.dataset.quality), "high");
        await p.tap("#quality input[value=low]");
        await p.tap("#closeSettings");
      }
    }
    await p.reload();
    await p.tap("#settingsButton");
    assert.equal(await p.inputValue("#quality input:checked"), "low");
    await p.tap("#assist");
    assert.ok(await p.isChecked("#assist"));
    await p.keyboard.press("Escape");
    assert.ok(await p.isHidden("#settings"));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
