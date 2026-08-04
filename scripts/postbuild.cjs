const fs = require("node:fs");
const path = require("node:path");

const buildEntry = path.resolve("build/index.js");
if (process.platform !== "win32" && fs.existsSync(buildEntry)) {
  fs.chmodSync(buildEntry, 0o755);
}

const source = path.resolve("src/data");
const target = path.resolve("build/data");
fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(source, target, { recursive: true });
