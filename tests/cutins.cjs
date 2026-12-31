const launch = require("./launch.cjs");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage();
    await p.goto(pathToFileURL(require.resolve("../index.html")).href);
    await p.click("#begin");
    for (const mobile of [false, true]) {
      await p.setViewportSize(mobile ? {width:390,height:844} : {width:1280,height:800});
      for (const wolf of [false, true]) {
        await p.evaluate(wolf => {
          progress.legacyWolf = wolf;
          progress.fighter = wolf ? "wolf" : "raven";
          showTitle();
          main.classList.remove("opening");
          start("boss");
        }, wolf);
        for (const twin of [false, true]) {
          for (const active of [false, true]) {
            const result = await p.evaluate(async ({active,twin,wolf}) => {
              wings = active ? 2 : 0;
              charge = 4;
              setHeat(twin ? 100 : 0);
              draw("");
              const cut = showCutin(twin, ultimateName());
              for (const a of cut.getAnimations({subtree:true})) a.finish();
              const art = cut.querySelector(".portraitArt");
              await art.decode();
              const tide = cut.querySelector(".cutinTide");
              if (!!tide !== (active && !wolf)) throw new Error("Unexpected wave state");
              if (tide && (tide.offsetWidth !== art.offsetWidth || tide.offsetHeight !== art.offsetHeight))
                throw new Error("Wave must match the katana portrait");
              const bolt = cut.querySelector(".cutinBolt");
              if (bolt && (bolt.offsetHeight !== art.offsetHeight || bolt.offsetWidth !== art.offsetWidth))
                throw new Error("Lightning overlay must match the blade portrait");
              return [cut.classList.contains("duet"),
                art.src === sprites[wolf ? 17 : active ? 23 : 3].src,
                cut.querySelectorAll(".cutinBolt").length,
                !!cut.querySelector(".portrait:nth-child(2) .awakenedArt")];
            }, {active,twin,wolf});
            assert.deepEqual(result, [twin,true,Number(active && wolf),false]);
            if (active && !wolf) await p.waitForFunction(() => {
              const wave = document.querySelector(".cutinTide");
              if (!wave) return false;
              const scale = wave.width / 620;
              return wave.getContext("2d").getImageData(430 * scale, 100 * scale, 100 * scale, 170 * scale).data.some(v => v);
            }, null, {timeout: 3000});
            if (active && process.env.PREVIEW)
              await p.screenshot({path: `/tmp/cutin-${mobile}-${wolf}-${twin}.jpg`});
          }
        }
      }
    }
    console.log("Cut-in portraits passed");
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
