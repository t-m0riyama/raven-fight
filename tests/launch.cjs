// Start Chrome for the tests. Under Rosetta page scripts run over ten times slower and
// timed inputs miss, so ask for the native half when this process would pass Intel on.
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright-core");

const read = (file, ...args) => {
  try {
    return execFileSync(file, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};
const rosetta = () =>
  process.platform === "darwin" &&
  read("/usr/sbin/sysctl", "-n", "hw.optional.arm64") === "1" &&
  read("/usr/bin/uname", "-m") === "x86_64";

module.exports = () =>
  chromium.launch(
    rosetta() ? { executablePath: path.join(__dirname, "chrome-arm64.sh") } : { channel: "chrome" },
  );
