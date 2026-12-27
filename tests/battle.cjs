const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

async function play(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href+"?route=classic");
  const ready = () => page.waitForFunction(() => !busy);
  const state = () => page.evaluate(() => [hp, life, mp, t, charge]);
  // Send the key on the displayed frame, independent of browser automation latency.
  const respond = (code) =>
    page.waitForFunction((code) => {
      if (!input || parseFloat(ring.style.getPropertyValue("--size")) > 1.035)
        return false;
      document.dispatchEvent(
        new KeyboardEvent("keydown", { code, bubbles: true }),
      );
      return true;
    }, code);
  const command = async (number, ...codes) => {
    await ready();
    await page.keyboard.press(String(number));
    for (const code of codes) await respond(code);
  };
  const result = page.locator("dialog[open]");
  await page.evaluate(() => {
    rollCritical = () => false;
    rollUnavoidable = rollGuard = () => false;
    rollMix = rollElusive = () => null;
    rollDrain = () => false;
    rollRhythm = () => null;
    rollFierce = () => false;
    rollRare = () => false;
    enemyEvades = () => false;
  });
  await page.tap("#training");
  await page.waitForFunction(
    () =>
      audio.state === "running" &&
      tracks.title &&
      tracks.battle &&
      tracks.boss &&
      tracks.title.target > 0,
  );
  await page.tap("#cancel");
  assert.equal(await page.title(), "RAVEN FIGHT");
  await page.waitForSelector("#begin:enabled");
  const motions = await page.evaluate(() =>
    Array.from({ length: 60 }, motionPicker()),
  );
  for (let i = 0; i < motions.length; i++) {
    if (i % 6 === 0)
      assert.deepEqual(motions.slice(i, i + 6).sort(), [
        "cleave",
        "dive",
        "feint",
        "rise",
        "sweepCut",
        "thrust",
      ]);
    if (i) assert.notEqual(motions[i], motions[i - 1]);
  }
  const blades = await page.evaluate(() =>
    Array.from({ length: 100 }, blackFeatherMotion),
  );
  assert.ok(
    blades.every((kind) =>
      ["sweepCut", "cleave", "rise", "dive"].includes(kind),
    ),
  );
  const raven = await page.evaluate(() =>
    Array.from({ length: 100 }, ravenPicker()),
  );
  for (let i = 0; i < raven.length; i += 10) {
    const block = raven.slice(i, i + 10);
    assert.equal(block.filter((k) => k === "thrust").length, 2);
    for (const k of ["sweepCut", "cleave"])
      assert.equal(block.filter((x) => x === k).length, 1);
    for (const k of ["punch", "kick"])
      assert.equal(block.filter((x) => x === k).length, 2);
    assert.equal(block.filter((k) => k === "rise").length, 1);
    assert.equal(block.filter((k) => k === "dive").length, 1);
  }
  for (let i = 0; i < raven.length; i++)
    if (["rise", "dive"].includes(raven[i]))
      assert.ok(
        raven.slice(i + 1, i + 3).every((k) => !["rise", "dive"].includes(k)),
      );
  await page.tap("#begin");
  await ready();
  assert.deepEqual(await state(), [150, 180, 2, 0, 0]);
  await page.keyboard.press("f");
  await page.waitForSelector("#scope[open]");
  await page.keyboard.press("Escape");
  await page.tap("#guideButton");
  await page.keyboard.press("1");
  assert.deepEqual(await state(), [150, 180, 2, 0, 0]);
  await page.tap("#resume");
  await command(1, "Space", "KeyE");
  await ready();
  assert.deepEqual(await state(), [150, 127, 4, 1, 2]);
  assert.equal(await page.evaluate(() => tracks.battle.target), 0.26);
  await page.evaluate(() => {
    window.initialTrack = tracks.battle.source;
  });
  await command(3, "Space", "Space");
  await result.waitFor();
  assert.equal(await page.evaluate(() => tracks.battle.target), 0.16);
  assert.equal(await page.locator("#choices button").count(), 3);
  assert.equal(
    new Set(await page.locator("#choices b").allTextContents()).size,
    3,
  );
  await page.click("#again");
  assert.equal(
    await page.evaluate(
      () =>
        tracks.battle.source === window.initialTrack &&
        tracks.battle.target === 0 &&
        tracks.boss.target > 0,
    ),
    true,
  );
  await page.waitForFunction(
    () =>
      tracks.boss.gain.gain.value > 0.24 &&
      tracks.battle.gain.gain.value < 0.01,
  );
  await command(2, "KeyQ");
  await ready();
  assert.deepEqual(await state(), [150, 345, 4, 1, 4]);
  await command(1, "Space", "KeyE", "KeyQ");
  await ready();
  assert.deepEqual(await state(), [150, 289, 5, 2, 4]);
  await command(5, "Space", "Space", "Space", "KeyQ");
  await ready();
  assert.deepEqual(await state(), [150, 39, 5, 3, 1]);
  await command(3, "Space");
  await result.waitFor();
  assert.match(await result.innerText(), /完全勝利/);
  assert.equal(await page.evaluate(() => tracks.boss.target), 0.16);
  // The two-battle route leaves the rank and the points alone.
  assert.deepEqual(
    await page.evaluate(() => [progress.rank, progress.nightRank, points()]),
    [1, 1, 0],
  );
  assert.match(await result.innerText(), /ランクは上がりません/);
  assert.equal(await page.isVisible("#upgrade"), false);
  await page.evaluate(() => {
    progress.rank = 2;
    train();
  });
  await page.tap(".attribute:first-child button:last-child");
  await page.tap(".attribute:nth-child(2) button:last-child");
  await page.tap("#confirm");
  assert.deepEqual(
    await page.evaluate(() => [progress.rank, points(), value(0), value(1)]),
    [2, 1, 162, 26],
  );
  await page.tap("#hard");
  assert.deepEqual(await state(), [162, 380, 2, 0, 0]);
  // Start at the second encounter's heavy attack to cover its three separate hits.
  await page.evaluate(() => {
    start(1);
    t = 2;
    draw("");
  });
  await command(2);
  await page.waitForFunction(() =>
    document.querySelector("#log").textContent.includes("3 / 3"),
  );
  await ready();
  assert.deepEqual(await state(), [147, 635, 4, 3, 0]);
  await page.evaluate(() => {
    hp = 1;
    draw("");
  });
  await command(1);
  await result.waitFor();
  assert.match(await result.innerText(), /敗北/);
  await page.tap("#hard");
  assert.deepEqual(await state(), [162, 220, 2, 0, 0]);
  await page.reload();
  await page.evaluate(() => {
    rollCritical = () => false;
    rollUnavoidable = rollGuard = () => false;
    rollMix = rollElusive = () => null;
    rollDrain = () => false;
    rollRhythm = () => null;
    rollFierce = () => false;
    rollRare = () => false;
    enemyEvades = () => false;
  });
  await page.tap("#begin");
  assert.deepEqual(await state(), [162, 220, 2, 0, 0]);
  await page.evaluate(() => {
    start(1);
    return end(true);
  });
  assert.deepEqual(
    await page.evaluate(() => [progress.rank, points()]),
    [2, 1],
  );
  // The checks below were balanced for rank 3.
  await page.evaluate(() => {
    progress.rank = 3;
    save();
  });
  await page.tap("#home");
  await page.waitForFunction(() => tracks.title.target > 0);
  // Put the boss just below the break threshold. A successful normal attack
  // skips its turn, then a boosted slash triggers the second form's double hit.
  await page.tap("#begin");
  await page.evaluate(() => {
    start(1);
    stagger = 70;
    life = 178;
    draw("");
  });
  await command(1, "Space");
  await ready();
  assert.deepEqual(
    await page.evaluate(() => [life, t, stagger]),
    [140, 0, 100],
  );
  await page.evaluate(() => {
    life = 219;
    draw("");
  });
  await command(3, "Space", "Space", "KeyE", "KeyE");
  await page.waitForSelector(".finishing");
  await result.waitFor();
  assert.deepEqual(await page.evaluate(() => [awakened, life, stats.parry]), [
    true,
    0,
    2,
  ]);
  await page.tap("#choices button:first-child");
  const item = await page.evaluate(() => progress.equip);
  assert.ok(item >= 0);
  await page.reload();
  await page.evaluate(() => {
    rollCritical = () => false;
    rollUnavoidable = rollGuard = () => false;
    rollMix = rollElusive = () => null;
    rollDrain = () => false;
    rollRhythm = () => null;
    rollFierce = () => false;
    rollRare = () => false;
    enemyEvades = () => false;
  });
  await page.tap("#gear");
  assert.equal(await page.locator("#collection button").count(), 1);
  assert.equal(await page.evaluate(() => progress.equip), item);
  await page.tap("#closeGear");
  await page.tap("#begin");
  await page.keyboard.press("f");
  const amount = await page.evaluate(() => shotDamage());
  const firstHP = await page.evaluate(() => life);
  await page.tap(".mark:first-of-type");
  await ready();
  assert.deepEqual(await page.evaluate(() => [life, mp, t, fired]), [
    firstHP - amount,
    1,
    0,
    true,
  ]);
  await page.evaluate(() => {
    start(1);
    stagger = 70;
    draw("");
  });
  await page.tap("#aim");
  await page.keyboard.press("2");
  await ready();
  assert.deepEqual(await page.evaluate(() => [mp, stagger, interrupted]), [
    0,
    100,
    true,
  ]);
  await command(2);
  await ready();
  assert.deepEqual(await page.evaluate(() => [mp, t, fired]), [2, 0, false]);
  await page.evaluate(() => {
    t = 2;
    draw("");
  });
  const incoming = await page.evaluate(() => damage);
  await page.tap("#aim");
  await page.tap(".part:last-child");
  await ready();
  assert.equal(await page.evaluate(() => damage), Math.round(incoming * 0.6));
  await command(2, "Space");
  await ready();
  assert.deepEqual(await page.evaluate(() => [stats.jump, hp, t]), [1, 162, 3]);

  await command(2, "KeyR");
  await ready();
  assert.deepEqual(await page.evaluate(() => [hp, t]), [162, 4]);
  await page.evaluate(() => {
    start(1);
    t = 3;
    partHits[0] = 1;
    draw("");
  });
  await page.tap("#aim");
  await page.tap(".part:first-of-type");
  await ready();
  assert.deepEqual(await page.evaluate(() => [danger(), partHits[0]]), [
    false,
    2,
  ]);
  await page.evaluate(() => {
    progress.relics = [1, 1, 0, 0, 0, 0];
    progress.equip = 0;
    learn(true);
    learn(true);
    learn(true);
    progress.equip = 1;
    save();
  });
  await page.reload();
  await page.evaluate(() => {
    rollCritical = () => false;
    rollUnavoidable = rollGuard = () => false;
    rollMix = rollElusive = () => null;
    rollDrain = () => false;
    rollRhythm = () => null;
    rollFierce = () => false;
    rollRare = () => false;
    enemyEvades = () => false;
  });
  assert.deepEqual(await page.evaluate(() => [bonus(0), bonus(1)]), [5, 10]);
  assert.deepEqual(errors, []);
  console.log("Battle checks passed");
}
async function run() {
  const browser = await launch();
  try {
    await play(
      await browser.newPage({
        viewport: { width: 1024, height: 768 },
        hasTouch: true,
      }),
    );
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
