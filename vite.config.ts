import { defineConfig } from "vitest/config";
import { agentFiles } from "./scripts/agent-files.ts";

export default defineConfig({
  plugins: [agentFiles()],
  css: {
    transformer: "lightningcss",
    lightningcss: {
      // Lightning CSS adds vendor prefixes and flattens nesting for browsers
      // older than these (major << 16), so the sources stay unprefixed.
      targets: { chrome: 111 << 16, safari: (16 << 16) | (4 << 8), firefox: 115 << 16 },
    },
  },
  build: {
    target: "es2022",
    cssMinify: "lightningcss",
  },
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    environment: "node",
  },
});
