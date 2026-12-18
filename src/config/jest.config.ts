import type { Config } from "jest";

const config: Config = {
  preset: "ts-jest/presets/default-esm",
  testEnvironment: "node",

  extensionsToTreatAsEsm: [".ts"],

  globals: {
    "ts-jest": {
      useESM: true,
      tsconfig: "tsconfig.json",
    },
  },

  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
  },

  testMatch: ["**/tests/**/*.test.ts"],

  // Temporarily ignore integration tests until we implement them.
  testPathIgnorePatterns: [
    "/node_modules/",
    "/dist/",
    "/tests/integration/",
  ],

  clearMocks: true,
  restoreMocks: true,
  testTimeout: 30000,
};

export default config;