const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e));
    await p.goto(pathToFileURL("index.html").href+"?route=classic", { timeout: 60000 });
    await p.evaluate(() => {
      rollRare =
        rollGuard =
        rollDrain =
        rollFierce =
        rollCritical =
        enemyEvades =
          () => false;
      rollRhythm = () => null;
    });
    await p.click("#begin");
    assert.deepEqual(
      await p.evaluate(() => {
        const rand = Math.random;
        try {
          Math.random = () => 0.01;
          return [19, 20, 39, 40].map((rank) => {
            progress.rank = rank;
            return [rollFeint(), rollCounter()];
          });
        } finally {
          Math.random = rand;
        }
      }),
      [
        [false, false],
        [true, false],
        [true, false],
        [true, true],
      ],
    );
    await p.evaluate(async () => {
      start(0);
      hp = 36;
      stagger = 65;
      draw("");
      window.low = $("#lowName").textContent;
      await act(5);
    });
    assert.deepEqual(
      await p.evaluate(() => [low, hp, $("#lowName").textContent]),
      ["吸命斬", 66, "崩し突き"],
    );
    await p.evaluate(() => {
      start(0);
      window.notices = [];
      const old = announce;
      announce = (msg) => {
        notices.push(msg);
        old(msg);
      };
      rollFeint = rollCounter = () => true;
      draw("");
    });
    await p.keyboard.press("1");
    for (const action of ["strike", "dodge", "parry"]) {
      await p.waitForFunction((a) => {
        if (!input || !ring.classList.contains("ready")) return false;
        answer(a);
        return true;
      }, action);
    }
    await p.waitForFunction(() => !busy);
    assert.deepEqual(
      await p.evaluate(() => [
        notices.includes("フェイント"),
        notices.includes("COUNTER"),
        stats.dodge,
        stats.parry,
        hp,
      ]),
      [true, true, 1, 1, 150],
    );
    assert.deepEqual(errors, []);
    console.log("High rank and transformed skill checks passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
