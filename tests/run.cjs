// Build index.html, then run the tests: node tests/run.cjs [name ...]
// JOBS sets how many run at once (default 3).
const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const LIMIT = 240000;
const root = path.join(__dirname, "..");
const helpers = ["launch", "run"];
const all = fs
  .readdirSync(__dirname)
  .filter((file) => file.endsWith(".cjs"))
  .map((file) => path.basename(file, ".cjs"))
  .filter((name) => !helpers.includes(name));
const names = process.argv.slice(2).map((name) => path.basename(name, ".cjs"));
const unknown = names.filter((name) => !all.includes(name));
const jobs = Number(process.env.JOBS || 3);

function run(name) {
  return new Promise((resolve) => {
    const began = Date.now();
    let output = "";
    let stopped = false;
    const child = spawn(process.execPath, [path.join(__dirname, name + ".cjs")], { cwd: root });
    const timer = setTimeout(() => {
      stopped = true;
      child.kill();
    }, LIMIT);
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (part) => (output += part));
    child.on("close", (code) => {
      clearTimeout(timer);
      const ok = code === 0;
      const timeout = stopped || /Timeout \d+ms exceeded/.test(output);
      console.log(`${ok ? "pass" : timeout ? "time" : "FAIL"}  ${name}  ${Math.round((Date.now() - began) / 1000)}s`);
      resolve({ name, ok, timeout, output: stopped ? output + `\nStopped after ${LIMIT / 1000}s` : output });
    });
  });
}

async function main() {
  if (unknown.length) throw new Error(`Unknown test: ${unknown.join(", ")}. Choose from ${all.join(", ")}`);
  if (!Number.isInteger(jobs) || jobs < 1) throw new Error("JOBS must be a whole number above zero");
  try {
    require.resolve("playwright-core");
  } catch {
    throw new Error(
      "playwright-core is missing. Install it outside the repository:\n" +
        "  npm install --prefix ~/.cache/raven-tests playwright-core@1.66.1\n" +
        "  export NODE_PATH=~/.cache/raven-tests/node_modules",
    );
  }
  execFileSync("python3", ["build.py"], { cwd: root, stdio: "inherit" });

  const queue = names.length ? [...names] : [...all];
  const total = queue.length;
  const failed = [];
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      for (let name; (name = queue.shift()); ) {
        const result = await run(name);
        if (!result.ok) failed.push(result);
      }
    }),
  );
  // A busy machine can miss a time limit, so give those tests one try alone.
  const broken = failed.filter(({ timeout }) => !timeout);
  const again = failed.filter(({ timeout }) => timeout);
  if (again.length) console.log("Trying alone after a timeout: " + again.map(({ name }) => name).join(", "));
  for (const { name } of again) {
    const result = await run(name);
    if (!result.ok) broken.push(result);
  }
  for (const { name, output } of broken) console.error(`\n--- ${name}\n${output.trim().slice(0, 3000)}`);
  console.log(`${total - broken.length} of ${total} passed` + (again.length ? `, ${again.length} needed a second try` : ""));
  if (broken.length) process.exitCode = 1;
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
