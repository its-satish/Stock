// Cross-platform post-build step for `output: "standalone"`.
// Copies static assets next to the standalone server so `npm start` works
// with plain Node on Windows / macOS / Linux (no cp/tee shell dependency).
import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd(), ".next");
const standalone = resolve(root, "standalone");

if (!existsSync(standalone)) {
  console.error("standalone output missing — run `next build` first");
  process.exit(1);
}

cpSync(resolve(root, "static"), resolve(standalone, ".next", "static"), { recursive: true });
if (existsSync(resolve(process.cwd(), "public"))) {
  cpSync(resolve(process.cwd(), "public"), resolve(standalone, "public"), { recursive: true });
}
console.log("standalone assets copied — run `npm start` and open http://localhost:3000");
