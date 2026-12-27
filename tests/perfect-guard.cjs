const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ isMobile: true, hasTouch: true });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.tap("#begin");
    assert.deepEqual(await p.evaluate(() => {
      rollGuard = rollFierce = rollDrain = () => false;
      rollRhythm = () => null;
      rollCritical = rollSupport = rollRare = rollCounter = enemyEvades = () => false;
      rollMix = rollElusive = () => null;
      const random = Math.random;
      try {
        for (const [blood, boss, rate] of [[false, false, .15], [false, true, .25], [true, false, .25], [true, true, .3]]) {
          night = blood;
          awakened = boss;
          Math.random = () => rate;
          if (rollUnavoidable()) throw Error("rate too high");
          Math.random = () => rate - .001;
          if (!rollUnavoidable()) throw Error("rate too low");
        }
      } finally {
        Math.random = random;
        night = awakened = false;
      }
      rollUnavoidable = () => true;
      window.prepare = (stage) => {
        start(stage);
        t = 1;
        forecast();
        draw("");
      };
      prepare("gald");
      wings = 2;
      return [moveName(), damage, hits, $("#guardName").textContent];
    }), ["大地震動", 20, 1, "完全防御"]);
    for (const [width, height] of [[1280, 800], [844, 390], [390, 844]]) {
      await p.setViewportSize({ width, height });
      if (process.env.PREVIEW) await p.waitForTimeout(1100);
      if (process.env.PREVIEW)
        await p.screenshot({ path: "/tmp/guard-" + width + ".jpg" });
      assert(await p.locator("nav button").nth(1).isVisible());
    }
    await p.tap("#guardName");
    await p.waitForFunction(() => {
      if (!input || !ring.classList.contains("ready")) return false;
      document.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
      return true;
    });
    await p.waitForFunction(() => !busy && t === 2);
    assert.deepEqual(await p.evaluate(() =>
      [hp, mp, stagger, heat, charge, wings, stats.attempts, !!unavoidable]),
      [150, 2, 70, 15, 1, 2, 1, false]);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.tap("#sound");
    assert.deepEqual(await p.evaluate(async () => {
      prepare("vesper");
      stagger = 85;
      setHeat(95);
      charge = 4;
      mp = 0;
      function tap() {
        if (!input || !ring.classList.contains("ready")) return requestAnimationFrame(tap);
        $('button[data-action="guard"]').dispatchEvent(new PointerEvent("pointerdown"));
      }
      requestAnimationFrame(tap);
      await act(1);
      return [thirst, stagger, stats.breaks, heat, charge, mp, hp];
    }), [0, 100, 1, 100, 4, 0, 150]);
    assert.deepEqual(await p.evaluate(() =>
      [muted, reducedMotion.matches, rushButton.hidden, amplified(20)]),
      [true, true, false, 30]);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    for (const early of [true, false]) {
      assert.deepEqual(await p.evaluate(async early => {
        prepare("gald");
        setHeat(20);
        draw("");
        const expected = hp - Math.round(damage * 0.2);
        if (early) {
          function press() {
            if (!input) return requestAnimationFrame(press);
            answer("guard");
          }
          requestAnimationFrame(press);
        }
        await act(1);
        return [hp === expected, mp, stagger, heat, charge, stats.attempts, stats.successes];
      }, early), [true, 2, 25, 0, 0, 1, 0]);
    }
    assert.deepEqual(await p.evaluate(async () => {
      progress.legacyWolf = true;
      progress.fighter = "wolf";
      prepare(0);
      disarmed = true;
      draw("");
      const name = moveName();
      await enemyTurn(false);
      return [name, hp, ravenStagger, stats.attempts, heat];
    }), ["黒羽葬送", 129, 30, 0, 0]);
    assert.deepEqual(await p.evaluate(async () => {
      prepare(0);
      stagger = 70;
      interrupted = applyPressure(35);
      await act(1);
      return [t, hp, heat, charge, !!unavoidable];
    }), [2, 150, 0, 0, false]);
    assert.deepEqual(await p.evaluate(async () => {
      night = true;
      prepare(1);
      awakened = true;
      draw("");
      const amount = damage;
      t = 4;
      forecast();
      const repeat = !!unavoidable;
      start(0);
      wings = 2;
      timing = async () => "parry";
      const powers = [];
      strike = async n => powers.push(n);
      await act(1);
      t = 2;
      forecast();
      draw("");
      timing = async (attack, duration, animation, last) => last ? "jump" : "dodge";
      await enemyTurn(true);
      t = 3;
      forecast();
      draw("");
      timing = async () => "reversal";
      await enemyTurn(true);
      return [amount, repeat, powers, wings, counterPower(45, true)];
    }), [91, false, [23, 36, 90], 2, 68]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
