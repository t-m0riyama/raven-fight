// Measure the game in iOS Safari on a Simulator. Needs Xcode with an iPhone runtime.
//   node tools/ios_check.cjs [page.html]
// Fails when the frame rate drops or a fighter image could stay blank. It also
// records a video: look at it, because a script cannot see a missing fighter.
const { execFileSync, spawn } = require("node:child_process");
const { createServer } = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Averages, because one reading can dip by 20 fps on its own. On a quiet Mac, good
// builds average 55-58. Attacks averaged 40 with full-size filtered afterimages.
const MIN_FPS = { idle: 50, attack: 50 };
const ATTEMPTS = 3;

const page = path.resolve(process.argv[2] || path.join(__dirname, "../index.html"));
const videos = fs.mkdtempSync(path.join(os.tmpdir(), "raven-ios-"));
const simctl = (...args) =>
  execFileSync("xcrun", ["simctl", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs inside the page.
async function probe() {
  const send = (data) => fetch("/result", { method: "POST", body: JSON.stringify(data) });
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  try {
    const begin = document.querySelector("#begin");
    for (let i = 0; !sprites || begin.disabled; i++) {
      if (i > 400) throw new Error("not ready: " + begin.textContent);
      await wait(100);
    }
    let seed = 7;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let last = performance.now(),
      gaps = [];
    requestAnimationFrame(function tick(now) {
      gaps.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    });
    const result = { idle: {}, attack: {}, async: [], reduced: reducedMotion.matches };
    const measure = async (group, name, ms) => {
      gaps = [];
      await wait(ms);
      const total = gaps.reduce((a, b) => a + b, 0);
      if (name === "twin") {
        // Split by elapsed time without restarting the measurement at phase boundaries.
        let elapsed = 0;
        result.twinFrames = Array(6).fill(0);
        for (const gap of gaps) {
          elapsed += gap;
          if (elapsed < ms) result.twinFrames[Math.floor(elapsed / 1000)]++;
        }
      }
      result[group][name] = {
        fps: Math.round((gaps.length * 1000) / total),
        worst: Math.round(Math.max(...gaps)),
      };
    };
    await measure("idle", "title", 1500);
    main.classList.remove("opening");
    for (const stage of ["duel", "gald", "vesper", "boss"]) {
      start(stage);
      for (const img of document.querySelectorAll("#hero img.pose, #enemy img.pose"))
        if (img.decoding !== "sync") result.async.push(img.className);
      await wait(300);
      await measure("idle", stage, 2500);
      if (stage === "duel")
        for (const kind of ["thrust", "sweepCut", "cleave", "rise", "dive", "kick", "punch"]) {
          main.dataset.view = "attack"; // act() sets this. Without it the pose stays hidden.
          const measured = measure("attack", kind, 1100); // Afterimages come before the hit.
          attackPose(kind, true);
          await wait(swings[kind].delay);
          if (!hero.querySelector("." + kind).getClientRects().length)
            throw new Error("the " + kind + " pose is hidden, so its frame rate means nothing");
          await measured;
          delete main.dataset.view;
        }
    }
    // Include the dual cut-in and the partner contact in the recording.
    route = fullRoute;
    start("boss");
    life = max[1] = 3000;
    charge = 4;
    setHeat(100);
    timing = async () => "pulse";
    draw("");
    main.dataset.view = "attack";
    const twin = eclipse();
    await measure("attack", "twin", 6000);
    await twin;
    if (document.querySelector(".inkFrame") || getComputedStyle(enemy.querySelector("canvas")).filter.includes("invert"))
      throw new Error("Impact flash still active after the twin attack");
    await send(result);
  } catch (error) {
    await send({ error: String(error) });
  }
}

function pickDevice() {
  const { devices } = JSON.parse(simctl("list", "devices", "available", "-j"));
  const phones = Object.entries(devices)
    .filter(([runtime]) => runtime.includes("iOS"))
    .flatMap(([, list]) => list)
    .filter(({ name }) => name.startsWith("iPhone"));
  const phone = phones.find(({ state }) => state === "Booted") || phones[0];
  if (!phone) throw new Error("No iPhone Simulator found. Install an iOS runtime in Xcode.");
  return phone;
}

function closeSafari(phone) {
  try {
    simctl("terminate", phone.udid, "com.apple.mobilesafari");
  } catch {} // It was not running.
}

let recorder;
async function stopRecording() {
  if (!recorder || recorder.exitCode !== null || recorder.signalCode) return;
  const closed = new Promise((resolve) => recorder.once("close", resolve));
  recorder.kill("SIGINT"); // Any other signal leaves the video unreadable.
  await Promise.race([closed, wait(10000)]);
}
// A recorder left running makes every later recording fail.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.once(signal, () => stopRecording().then(() => process.exit(1)));

// One recorded visit to the page. Returns the frame rate and image problems.
async function visit(phone, url, answer, video) {
  closeSafari(phone); // A page left open from an earlier run slows this one down.
  recorder = spawn(
    "xcrun",
    ["simctl", "io", phone.udid, "recordVideo", "--codec=h264", "--force", video],
    { stdio: "ignore" },
  );
  let result;
  try {
    simctl("openurl", phone.udid, url);
    result = await Promise.race([answer, wait(90000).then(() => ({ error: "no result within 90 s" }))]);
  } finally {
    await stopRecording();
    closeSafari(phone);
  }
  if (!fs.existsSync(video) || !fs.statSync(video).size)
    throw new Error("no video was saved. Is another recording of this Simulator still running?");
  console.log("video   " + video);
  if (result.error) throw new Error(result.error);
  if (result.reduced) throw new Error("Reduce Motion is on in the Simulator. Turn it off to measure the effects.");
  console.log("twin frames per second", result.twinFrames);
  const slow = [];
  for (const [group, least] of Object.entries(MIN_FPS)) {
    const all = Object.entries(result[group]);
    console.log(group.padEnd(8) + all.map(([name, { fps, worst }]) => `${name} ${fps}fps/${worst}ms`).join("  "));
    const mean = Math.round(all.reduce((sum, [, { fps }]) => sum + fps, 0) / all.length);
    if (mean < least) slow.push(`${group}: ${mean} fps on average, expected ${least}`);
  }
  return { slow, async: result.async };
}

async function main() {
  const html = fs.readFileSync(page, "utf8") + `<script>(${probe})()</script>`;
  const phone = pickDevice();
  const booted = phone.state !== "Booted";
  let deliver;
  const server = createServer((request, response) => {
    if (request.url === "/result") {
      let body = "";
      request.on("data", (part) => (body += part)).on("end", () => {
        response.end();
        deliver(JSON.parse(body));
      });
    } else if (request.url === "/") {
      response.setHeader("content-type", "text/html; charset=utf-8");
      response.setHeader("cache-control", "no-store");
      response.end(html);
    } else response.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  try {
    console.log(`${phone.name}: ${page}`);
    if (booted) {
      simctl("boot", phone.udid);
      simctl("bootstatus", phone.udid);
      await wait(12000); // Startup work would lower the first readings.
    }
    // A busy Mac only lowers the frame rate, so one good visit is enough.
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const answer = new Promise((resolve) => (deliver = resolve));
      const { slow, async } = await visit(phone, url, answer, path.join(videos, attempt + ".mp4"));
      if (async.length)
        throw new Error('images without decoding = "sync" can stay blank: ' + [...new Set(async)].join(", "));
      if (!slow.length) return console.log("iOS Safari check passed");
      console.error(`SLOW ${attempt}/${ATTEMPTS}  ` + slow.join("; "));
      if (attempt < ATTEMPTS) await wait(5000);
    }
    throw new Error(
      `too slow in every attempt (load ${os.loadavg()[0].toFixed(0)} on ${os.cpus().length} cores). ` +
        "If the Mac is busy or swapping, measure the page from main the same way before blaming the change.",
    );
  } finally {
    server.close();
    server.closeAllConnections();
    if (booted) simctl("shutdown", phone.udid);
  }
}
main().then(
  () => process.exit(),
  (error) => {
    console.error("FAIL " + error.message);
    process.exit(1);
  },
);
