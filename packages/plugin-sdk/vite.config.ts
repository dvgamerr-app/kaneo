import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      compile: {
        command: "node scripts/build-cli.mjs",
        dependsOn: [
          "compile:lib",
          { task: "build", from: ["dependencies", "devDependencies"] },
        ],
        cache: false,
      },
      "compile:lib": {
        command: "tsc -p tsconfig.build.json",
        dependsOn: [
          { task: "build", from: ["dependencies", "devDependencies"] },
        ],
        // Expanded workspace tasks can restore the same SDK outputs concurrently.
        cache: false,
      },
      "check:types": {
        command: "tsc -p tsconfig.json",
        dependsOn: [
          { task: "build", from: ["dependencies", "devDependencies"] },
        ],
        cache: false,
      },
      "test:run": {
        command: "vp test run --config vitest.config.ts",
        dependsOn: [
          { task: "build", from: ["dependencies", "devDependencies"] },
        ],
        cache: false,
      },
    },
  },
});
