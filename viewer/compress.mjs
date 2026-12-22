// Shrinks every models/*/*.raw.glb into its game-ready .glb: shares duplicate data, trims texture sizes, then meshopt.
// Pass model names to do only those, e.g. "npm run compress -- horse".
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";

const wanted = process.argv.slice(2);
for (const name of readdirSync("../models")) {
  const raw = `../models/${name}/${name}.raw.glb`;
  if (!existsSync(raw) || (wanted.length && !wanted.includes(name))) continue;
  const shared = `../models/${name}/${name}.tmp.glb`;
  const run = (...args) => execFileSync(process.execPath, ["node_modules/@gltf-transform/cli/bin/cli.js", ...args], { stdio: "inherit" });
  run("dedup", raw, shared);
  for (const [pattern, size] of [["*_normal", 1024], ["*_orm", 512], ["{balahaka,meghapushpa,shaibya,sugriva}_color", 1024]]) run("resize", shared, shared, "--pattern", pattern, "--width", size, "--height", size);
  run("meshopt", shared, `../models/${name}/${name}.glb`);
  rmSync(shared);
}
