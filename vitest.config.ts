import { defineConfig } from "vitest/config";

const project = (name: string, testTimeout: number) => ({
  test: { name, include: [`tests/${name}/**/*.test.ts`], environment: "node" as const, testTimeout },
});

export default defineConfig({
  test: { projects: [project("unit", 30000), project("integration", 60_000)] },
});
