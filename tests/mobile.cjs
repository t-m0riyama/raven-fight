const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => {
        if (callback.name !== "sampleFrame") return raf(callback);
        window.sample = callback;
        return 0;
      };
    });
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.click("#begin");
    assert.deepEqual(await p.evaluate(() => {
      const seen = [];
      let time = 0;
      for (const [interval, count] of [[34, 65], [16, 330]]) {
        busy = true;
        for (let i = 0; i < count; i++) window.sample(time += interval);
        seen.push(main.dataset.quality);
        busy = false;
        window.sample(time += interval);
        seen.push(main.dataset.quality);
      }
      // end() leaves busy set until the next encounter starts.
      busy = true;
      for (let i = 0; i < 260; i++) window.sample(time += 16);
      modal.showModal();
      for (let i = 0; i < 400; i++) window.sample(time += 16);
      modal.close();
      busy = false;
      window.sample(time += 16);
      seen.push(main.dataset.quality);
      busy = true;
      for (let i = 0; i < 70; i++) window.sample(time += 16);
      busy = false;
      window.sample(time += 16);
      seen.push(main.dataset.quality);
      return seen;
    }), ["standard", "low", "low", "standard", "standard", "standard"]);
    for (const [level, width] of [["high", 620], ["standard", 465], ["low", 310]]) {
      assert.deepEqual(await p.evaluate(level => {
        quality.value = level;
        quality.onchange();
        const sky = document.querySelector("#sky");
        main.classList.add("eclipse");
        const during = getComputedStyle(sky).animationPlayState;
        main.classList.remove("eclipse");
        return [cutinTide().width, during, getComputedStyle(sky).animationPlayState];
      }, level), [width, level === "high" ? "running" : "paused", "running"]);
    }
    // An ultimate may start while the current encounter is still being prepared.
    await p.waitForFunction(() => !warming);
    assert.deepEqual(await p.evaluate(async () => {
      let decodes = 0;
      main.classList.add("eclipse");
      const ready = warm([{ decode: async () => { decodes++; } }]);
      await wait(130);
      const during = decodes;
      main.classList.remove("eclipse");
      await ready;
      return [during, decodes];
    }), [0, 1]);
    await p.reload();
    await p.click("#begin");
    assert.equal(await p.evaluate(() => main.dataset.quality), "low");
    assert.deepEqual(await p.evaluate(async () => {
      for (let i = 0; i < 2; i++) {
        for (const stage of ["gald", "duel", "vesper", "boss"]) {
          start(stage);
          await Promise.all(foePoses(stage).map(img => img.decode()));
        }
      }
      return Object.keys(downPoses).filter(key => downPoses[key].image);
    }), ["morglan", "ascended"]);
    assert.equal(await p.evaluate(async () => {
      const hide = value => {
        Object.defineProperty(document, "hidden", { configurable: true, value });
        document.dispatchEvent(new Event("visibilitychange"));
      };
      const result = timing(true, 120);
      const stamp = performance.now();
      let fired = false;
      gameTimer(() => fired = true, 80);
      hide(true);
      await new Promise(resolve => setTimeout(resolve, 400));
      if (fired || !input) throw Error("Battle advanced while hidden");
      hide(false);
      await wait(100);
      if (!fired) throw Error("Timer did not resume");
      answer("strike", stamp);
      return result;
    }), "strike");
    // Replay 30 Hz frames. A tap delivered 5 frames late must still be early.
    assert.equal(await p.evaluate(async () => {
      const raf = window.requestAnimationFrame;
      let next, now = performance.now();
      window.requestAnimationFrame = callback => { next = callback; return 0; };
      performance.now = () => now;
      try {
        const result = timing(true, 300);
        const stamp = now;
        for (let i = 0; i < 5; i++) {
          now += 1000 / 30;
          next();
        }
        answer("strike", stamp);
        return await result;
      } finally {
        delete performance.now;
        window.requestAnimationFrame = raf;
      }
    }), "early");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
