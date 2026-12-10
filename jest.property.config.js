module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: ".",
  testRegex: ".*\\.property\\.spec\\.ts$",
  testPathIgnorePatterns: [
    ".*\\.e2e\\.spec\\.ts$", // Skip E2E tests by default
  ],
  transform: {
    "^.+\\.ts$": "ts-jest",
    "^.+\\.js$": "babel-jest",
  },
  collectCoverageFrom: [
    "**/*.(t|j)s",
    "!**/*.spec.ts",
    "!**/*.interface.ts",
    "!**/node_modules/**",
    "!**/dist/**",
    "!**/coverage/**",
    "!**/main.ts",
    "!**/migrations/**",
    "!**/seeds/**",
  ],
  coverageDirectory: "../coverage",
  testEnvironment: "node",
  coverageReporters: ["text", "text-summary", "html", "lcov"],
  transformIgnorePatterns: ["node_modules/(?!(uuid)/)"],
  moduleNameMapper: {
    "^uuid$": "<rootDir>/shared/__mocks__/uuid.js",
    "^@/logger$": "<rootDir>/src/shared/logger",
    "^@/logger/(.*)$": "<rootDir>/src/shared/logger/$1",
    "^@/database/(.*)$": "<rootDir>/src/database/$1",
    "^@/core/(.*)$": "<rootDir>/src/core/$1",
    "^@/modules/(.*)$": "<rootDir>/src/modules/$1",
    "^@/shared/(.*)$": "<rootDir>/src/shared/$1",
    "^@/common/(.*)$": "<rootDir>/src/common/$1",
    "^@/config/(.*)$": "<rootDir>/src/config/$1",
    "^@/constants/(.*)$": "<rootDir>/src/constants/$1",
  },
};
