import { spawn, spawnSync } from "node:child_process";
import { dirname, delimiter } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = fileURLToPath(new URL("../apps/web/", import.meta.url));
const vp = fileURLToPath(
  new URL("../node_modules/vite-plus/bin/vp", import.meta.url),
);
const host = "127.0.0.1";
const webPort = "5174";
const apiUrl = "http://localhost:1337";
const webUrl = `http://localhost:${webPort}`;

function resolveNode() {
  const probe = "if (!process.versions.bun) console.log(process.execPath)";
  const fromPath = spawnSync("node", ["-e", probe], {
    encoding: "utf8",
  }).stdout?.trim();
  const node =
    fromPath ||
    spawnSync("fnm", ["exec", "--using=24", "node", "-e", probe], {
      encoding: "utf8",
    }).stdout?.trim();
  if (!node)
    throw new Error(
      "Install a supported Node.js version and put it on PATH before running dev.",
    );
  return node;
}

const commands = {
  prepare: { cwd: root, args: [vp, "run", "build:dependencies"] },
  api: { cwd: root, args: ["--watch", "apps/api/src/index.ts"] },
  web: {
    cwd: web,
    args: [vp, "dev", "--host", host, "--port", webPort, "--strictPort"],
  },
};

async function main() {
  const target = process.argv[2];
  if (!Object.hasOwn(commands, target))
    throw new Error("Choose dev:prepare, dev:api, or dev:web.");

  const executable = target === "api" ? process.execPath : resolveNode();
  const { cwd, args } = commands[target];
  const env = {
    ...process.env,
    PATH: [dirname(executable), process.env.PATH]
      .filter(Boolean)
      .join(delimiter),
    KANEO_CLIENT_URL: webUrl,
    KANEO_API_URL: apiUrl,
    VITE_API_URL: apiUrl,
  };
  if (target === "api" && !env.DATABASE_URL && !env.POSTGRES_HOST) {
    env.POSTGRES_HOST = host;
    env.POSTGRES_PORT ||= "55432";
  }

  const child = spawn(executable, args, { cwd, env, stdio: "inherit" });
  const stop = () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    return await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", (code) => resolve(code ?? 0));
    });
  } finally {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
  }
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
