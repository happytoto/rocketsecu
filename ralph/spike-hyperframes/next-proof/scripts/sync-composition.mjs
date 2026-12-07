// Copies the HyperFrames project (the same folder `hyperframes render` reads) and the runtime
// into public/, where Next serves them as same-origin static files.
//   ../launch                                   -> public/hf/launch/
//   @hyperframes/player/dist/hyperframe.runtime -> public/hf/hyperframe.runtime.iife.js
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, "..");
const source = resolve(app, "../launch");
const target = join(app, "public/hf/launch");

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
// Skip the CLI's own working folder (.hyperframes/: snapshots, check reports, state).
cpSync(source, target, {
  recursive: true,
  filter: (from) => !relative(source, from).split(/[\\/]/).some((part) => part.startsWith(".")),
});

// The package has no "./package.json" export, so resolve its entry and walk to dist/.
const entry = createRequire(import.meta.url).resolve("@hyperframes/player");
cpSync(join(dirname(entry), "hyperframe.runtime.iife.js"), join(app, "public/hf/hyperframe.runtime.iife.js"));
console.log("synced composition and runtime into public/hf/");
