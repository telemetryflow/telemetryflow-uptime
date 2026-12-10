module.exports = {
  displayName: '@telemetryflow/backend',
  preset: 'ts-jest',
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        module: 'commonjs',
        target: 'ES2021',
      },
    }],
  },
  testEnvironment: 'node',
  // Provide fail-closed secret defaults (e.g. ENCRYPTION_KEY for keyed API-key
  // hashing) before any test module loads. Test-only placeholders.
  setupFiles: ['<rootDir>/test/jest-env-setup.js'],
  moduleFileExtensions: ['js', 'json', 'ts'],
  collectCoverageFrom: [
    // Domain layer — business logic, value objects, aggregates, domain services
    'src/modules/**/domain/**/*.(t|j)s',
    // Application layer — CQRS command/query handlers
    'src/modules/**/application/**/*.(t|j)s',
    // Shared utilities and core logic
    'src/shared/**/*.(t|j)s',
    'src/core/**/*.(t|j)s',
    // Exclusions
    '!src/**/*.spec.ts',
    '!src/**/*.module.ts',
    '!src/**/*.dto.ts',
    '!src/**/*.event.ts',
    '!src/**/*.command.ts',
    '!src/**/*.query.ts',
    '!src/main.ts',
  ],
  coverageDirectory: '../coverage/backend',
  coverageProvider: 'v8',
  coverageThreshold: {
    global: {
      branches: 85,
      functions: 95,
      lines: 95,
      statements: 95,
    },
    // Domain layer must have highest coverage — pure business logic with no I/O
    './src/modules/**/domain/**/*.ts': {
      branches: 90,
      functions: 97,
      lines: 97,
      statements: 97,
    },
    // Application handlers — CQRS, slightly relaxed for complex orchestration
    './src/modules/**/application/**/*.ts': {
      branches: 85,
      functions: 95,
      lines: 95,
      statements: 95,
    },
  },
  moduleNameMapper: {
    '^uuid$': '<rootDir>/src/shared/__mocks__/uuid.js',
    '^@/logger$': '<rootDir>/src/shared/logger',
    '^@/logger/(.*)$': '<rootDir>/src/shared/logger/$1',
    '^@/database/(.*)$': '<rootDir>/src/database/$1',
    '^@/core/(.*)$': '<rootDir>/src/core/$1',
    '^@/modules/(.*)$': '<rootDir>/src/modules/$1',
    '^@/shared/(.*)$': '<rootDir>/src/shared/$1',
    '^@/common/(.*)$': '<rootDir>/src/common/$1',
    '^@/config/(.*)$': '<rootDir>/src/config/$1',
    '^@/constants/(.*)$': '<rootDir>/src/constants/$1',
  },
};
