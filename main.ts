// Lantern Depths — entrypoint (Node 22).
// Copies the static game in game/ to out/ and sanity-checks deliverables.
// The game itself is dependency-free and plays offline from game/index.html.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const gameDir = join(root, "game");
const outDir = join(root, "out");

if (!existsSync(join(gameDir, "index.html"))) {
  throw new Error("game/index.html is missing");
}
mkdirSync(outDir, { recursive: true });
cpSync(gameDir, outDir, { recursive: true });

const shots = existsSync(join(root, "screenshots"))
  ? readdirSync(join(root, "screenshots")).filter((f) => f.endsWith(".png"))
  : [];
const size = statSync(join(gameDir, "index.html")).size;
console.log(`Lantern Depths: game/index.html (${size} bytes) copied to out/`);
console.log(`Screenshots: ${shots.length} (${shots.join(", ") || "none"})`);
console.log("Open out/index.html (or game/index.html) in a desktop browser to play.");
