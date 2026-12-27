// Blood moon and abyss: sure-hit odds, mixed chains, feints inside a chain, and elusive blows.
const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(10000);
    p.setDefaultNavigationTimeout(60000);
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.waitForFunction(() => !$("#begin").disabled);
    const shot = (name) =>
      process.env.SCREENSHOT &&
      p.screenshot({ path: process.env.SCREENSHOT + "-" + name + ".png" });

    // Odds per difficulty: sure hit, awakened sure hit, mixed chain, elusive blow, feint.
    assert.deepEqual(
      await p.evaluate(() => {
        progress.rank = progress.nightRank = 20;
        const random = Math.random;
        const odds = (roll) => {
          for (let i = 0; i < 100; i++) {
            let first = true;
            Math.random = () => (first ? ((first = false), i / 100 + 0.001) : 0.3);
            if (!roll()) return i;
          }
        };
        try {
          return [0, 1, 2].map((mode) => {
            setMode(mode);
            awakened = false;
            const calm = odds(rollUnavoidable);
            awakened = true;
            const wild = odds(rollUnavoidable);
            awakened = false;
            return [calm, wild, odds(rollMix), odds(rollElusive), odds(rollFeint)];
          });
        } finally {
          Math.random = random;
        }
      }),
      [
        [15, 25, 0, 0, 10],
        [25, 30, 25, 10, 15],
        [35, 40, 50, 20, 20],
      ],
    );
    // Every mixed three-hit chain needs both a dodge and a parry.
    assert.equal(
      await p.evaluate(() => {
        setMode(2);
        for (let i = 0; i < 400; i++) {
          const rules = rollMix();
          if (rules && !(rules.length === 3 && rules.includes("dodge") && rules.includes("parry")))
            return JSON.stringify(rules);
        }
        return "ok";
      }),
      "ok",
    );

    await p.tap("#begin");
    await p.evaluate(() => {
      rollSupport = rollRare = rollCritical = rollGuard = rollDrain = rollFierce = () => false;
      rollUnavoidable = rollCounter = enemyEvades = rollFeint = () => false;
      rollRhythm = () => null;
      rollMix = rollElusive = () => null;
      window.calls = [];
      window.realTiming = timing;
      window.prepare = (stage, turn) => {
        start(stage);
        hp = value(0);
        t = turn;
        forecast();
        draw("");
      };
      // Run one enemy turn with the given answers and record how each ring was set up.
      window.defend = async (...results) => {
        calls = [];
        busy = true;
        timing = async (attack, duration, windup, jump, mode, feint, trick) => {
          calls.push([mode, feint, trick]);
          return results.shift();
        };
        await enemyTurn(false);
        timing = realTiming;
        busy = false;
      };
    });

    // The preview lists the rules, and each hit uses its own.
    const mixed = await p.evaluate(async () => {
      rollRhythm = () => "速溜速";
      rollMix = () => ["parry", "", "dodge"];
      let feints = 0;
      rollFeint = () => ++feints === 2;
      prepare("duel", 1);
      const preview = $("#rhythm").textContent;
      await defend("parry", "dodge", "dodge");
      return [preview, hits, fierce(), draining(), calls];
    });
    assert.deepEqual(mixed, [
      "混成　速紫E›溜白›速橙Q",
      3,
      false,
      false,
      [
        ["parry", false, ""],
        ["", true, ""],
        ["dodge", false, ""],
      ],
    ]);
    await p.evaluate(() => prepare("duel", 1));
    await shot("mixed");
    // Without a rhythm, a plain double and Vesper's double claw can also be mixed.
    assert.deepEqual(
      await p.evaluate(() => {
        rollRhythm = () => null;
        rollFeint = () => false;
        return [
          ["duel", 1],
          ["vesper", 2],
          ["gald", 3],
          ["duel", 2],
          ["duel", 3],
          ["duel", 4],
        ].map(([stage, turn]) => {
          prepare(stage, turn);
          return [mixActive(), !$("#rhythm").hidden && $("#rhythm").textContent.startsWith("混成　")];
        });
      }),
      [
        [true, true],
        [true, true],
        [false, false],
        [false, false],
        [false, false],
        [true, true],
      ],
    );

    // Elusive blows are a single hit and never overlap the other special turns.
    for (const [trick, name] of [["veil", "朧月"], ["rush", "迅雷"]])
      assert.deepEqual(
        await p.evaluate(async (trick) => {
          rollRhythm = () => "速溜速";
          rollGuard = () => true;
          rollElusive = () => trick;
          prepare("duel", 1);
          const state = [moveName(), hits, enemyGuarding(), mixActive(), comboActive()];
          await defend("dodge");
          return [...state, calls];
        }, trick),
        [name, 1, false, false, false, [["", false, trick]]],
      );
    assert.deepEqual(
      await p.evaluate(() =>
        [
          ["duel", 0],
          ["duel", 2],
          ["duel", 3],
          ["gald", 2],
          ["vesper", 1],
          ["boss", 1],
        ].map(([stage, turn]) => {
          prepare(stage, turn);
          return !!elusive;
        }),
      ),
      [false, false, false, false, true, true],
    );
    await p.evaluate(() => prepare("boss", 1));
    await shot("elusive");

    // The real ring: 朧月 hides the closing ring, 迅雷 ends sooner than its slow start suggests.
    // Both can still be answered at the right moment.
    const play = (trick, action) =>
      p.evaluate(
        ([trick, action]) =>
          new Promise((resolve) => {
            const began = performance.now();
            let hidden = 0;
            const watch = () => {
              if (!input) return;
              const size = parseFloat(ring.style.getPropertyValue("--size"));
              if (ring.classList.contains("veiled")) {
                hidden++;
                if (ring.classList.contains("ready") || ring.textContent !== "？") hidden = -1e6;
              }
              if (size <= 1.02) return input(action);
              requestAnimationFrame(watch);
            };
            realTiming(false, 1200, null, false, "", false, trick).then((result) =>
              resolve([
                result,
                hidden > 0,
                ring.classList.contains("veiled"),
                Math.round(performance.now() - began),
              ]),
            );
            watch();
          }),
        [trick, action],
      );
    const plain = await play("", "parry");
    const veil = await play("veil", "parry");
    const rush = await play("rush", "dodge");
    assert.deepEqual(plain.slice(0, 3), ["parry", false, false]);
    assert.deepEqual(veil.slice(0, 3), ["parry", true, false]);
    assert.deepEqual(rush.slice(0, 3), ["perfectDodge", false, false]);

    assert.deepEqual(errors, []);
    console.log("Mixed chain and elusive blow checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
