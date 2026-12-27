const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(require.resolve("../index.html")).href);
    await page.click("#begin");
    const results = await page.evaluate(async () => {
      const earned = () => hasTrophy("silent");
      const checkWin = () => {
        showRating(true);
        return earned();
      };
      progress.rank = 30;
      start("gald");
      showRating(false);
      const defeat = earned();
      const earlyKill = checkWin();
      const outcomes = {};
      for (const mode of ["late", "hit", "guard", "break"]) {
        progress.trophies = [];
        start("gald");
        timing = async () => "late";
        await act(1); // Take the first blow before the quake.
        if (!stats.taken || !unavoidable) throw Error("Expected quake after first hit");
        if (mode === "break") {
          stagger = 90;
          interrupted = applyPressure(35);
        }
        timing = async () => mode;
        if (mode === "hit") await enemyTurn(false);
        else await act(1);
        outcomes[mode] = checkWin();
      }
      start(0);
      const retained = earned();
      progress.trophies = [];
      return { defeat, earlyKill, ...outcomes, retained, duel: checkWin() };
    });
    assert.deepEqual(results, {
      defeat: false, earlyKill: true, late: false, hit: false,
      guard: true, break: true, retained: true, duel: false,
    });
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
