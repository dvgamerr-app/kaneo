import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
} from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

async function publish(directory, output) {
  await mkdir(output, { recursive: true });
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const source = join(directory, entry.name);
    const target = join(output, entry.name);
    if (entry.isDirectory()) {
      await publish(source, target);
      continue;
    }
    const content = await readFile(source);
    const existing = await readFile(target).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (existing?.equals(content)) continue;
    try {
      await rename(source, target);
    } catch (error) {
      // Windows can deny replacement when another build publishes the same bytes.
      if (
        process.platform !== "win32" ||
        error.code !== "EPERM" ||
        !(await readFile(target)).equals(content)
      ) {
        throw error;
      }
    }
  }
}

const cacheDir = resolve(".cache");
await mkdir(cacheDir, { recursive: true });
const stagingDir = await mkdtemp(join(cacheDir, "plugin-lib-"));
assert.equal(dirname(stagingDir), cacheDir);
try {
  execFileSync(
    process.platform === "win32" ? "tsc.exe" : "tsc",
    ["-p", "tsconfig.build.json", "--outDir", stagingDir],
    { stdio: "inherit" },
  );
  // Shared dependency builds must never expose partially written modules.
  await publish(stagingDir, resolve("dist"));
} finally {
  await rm(stagingDir, { recursive: true, force: true });
}
