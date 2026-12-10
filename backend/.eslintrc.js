module.exports = {
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: 'tsconfig.json',
    tsconfigRootDir: __dirname,
    sourceType: 'module',
  },
  plugins: ['@typescript-eslint/eslint-plugin'],
  extends: [
    'plugin:@typescript-eslint/recommended',
    'plugin:@typescript-eslint/recommended-type-checked',
  ],
  root: true,
  env: {
    node: true,
    jest: true,
  },
  ignorePatterns: ['.eslintrc.js', 'test/**'],
  rules: {
    // Naming Convention Enforcement
    '@typescript-eslint/naming-convention': [
      'error',
      // Interfaces should be PascalCase
      {
        selector: 'interface',
        format: ['PascalCase'],
      },
      // Classes should be PascalCase
      {
        selector: 'class',
        format: ['PascalCase'],
      },
      // Variables, functions, methods should be camelCase
      {
        selector: ['variable', 'function', 'method'],
        format: ['camelCase'],
        leadingUnderscore: 'allow',
      },
      // Properties should be camelCase
      {
        selector: 'property',
        format: ['camelCase'],
        leadingUnderscore: 'allow',
      },
      // Parameters should be camelCase
      {
        selector: 'parameter',
        format: ['camelCase'],
        leadingUnderscore: 'allow',
      },
      // Type parameters should be PascalCase
      {
        selector: 'typeParameter',
        format: ['PascalCase'],
      },
      // Enums should be PascalCase
      {
        selector: 'enum',
        format: ['PascalCase'],
      },
      // Enum members should be UPPER_CASE
      {
        selector: 'enumMember',
        format: ['UPPER_CASE'],
      },
    ],
    
    // TypeORM Entity Specific Rules
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    
    // NestJS Specific Rules
    '@typescript-eslint/interface-name-prefix': 'off',
    '@typescript-eslint/no-empty-function': 'off',
    
    // General Code Quality
    'prefer-const': 'error',
    'no-var': 'error',
    'object-shorthand': 'error',
    'prefer-template': 'error',
    
    // DDD Architecture Enforcement
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['**/domain/**'],
            importNames: ['*Entity'],
            message: 'Domain layer should not import persistence entities. Use domain aggregates instead.',
          },
          {
            group: ['**/infrastructure/**'],
            importNames: ['*Aggregate', '*ValueObject'],
            message: 'Infrastructure layer should use mappers to convert between domain and persistence.',
          },
        ],
      },
    ],
    
    // API Documentation Enforcement
    '@typescript-eslint/explicit-member-accessibility': [
      'error',
      {
        accessibility: 'explicit',
        overrides: {
          constructors: 'no-public',
        },
      },
    ],
    
    // Repository Pattern Enforcement
    '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
    
    // CQRS Pattern Enforcement
    'class-methods-use-this': [
      'error',
      {
        exceptMethods: ['execute', 'handle'],
      },
    ],
  },
  overrides: [
    // TypeORM Entities - Allow snake_case in @Column name property
    {
      files: ['**/*.entity.ts', '**/entities/*.ts'],
      rules: {
        '@typescript-eslint/naming-convention': [
          'error',
          {
            selector: 'property',
            format: ['camelCase', 'snake_case'],
            leadingUnderscore: 'allow',
          },
          {
            selector: 'class',
            format: ['PascalCase'],
            suffix: ['Entity'],
          },
        ],
      },
    },
    // Controllers - API Documentation Requirements
    {
      files: ['**/*.controller.ts'],
      rules: {
        '@typescript-eslint/explicit-function-return-type': 'error',
        '@typescript-eslint/explicit-member-accessibility': 'error',
      },
    },
    // Repositories - Interface Implementation
    {
      files: ['**/repositories/*.ts', '**/*Repository.ts'],
      rules: {
        '@typescript-eslint/naming-convention': [
          'error',
          {
            selector: 'interface',
            format: ['PascalCase'],
            prefix: ['I'],
          },
          {
            selector: 'class',
            format: ['PascalCase'],
            suffix: ['Repository'],
          },
        ],
      },
    },
    // Mappers - Naming Convention
    {
      files: ['**/*Mapper.ts'],
      rules: {
        '@typescript-eslint/naming-convention': [
          'error',
          {
            selector: 'class',
            format: ['PascalCase'],
            suffix: ['Mapper'],
          },
        ],
      },
    },
    // Commands and Queries - CQRS Pattern
    {
      files: ['**/*.command.ts', '**/*.query.ts'],
      rules: {
        '@typescript-eslint/naming-convention': [
          'error',
          {
            selector: 'class',
            format: ['PascalCase'],
            suffix: ['Command', 'Query'],
          },
        ],
      },
    },
    // Handlers - CQRS Pattern
    {
      files: ['**/*.handler.ts'],
      rules: {
        '@typescript-eslint/naming-convention': [
          'error',
          {
            selector: 'class',
            format: ['PascalCase'],
            suffix: ['Handler'],
          },
        ],
      },
    },
    // Migration files - More lenient rules
    {
      files: ['**/migrations/*.ts'],
      rules: {
        '@typescript-eslint/naming-convention': 'off',
        'class-methods-use-this': 'off',
      },
    },
    // Test files - More lenient rules
    {
      files: ['**/*.spec.ts', '**/*.test.ts', '**/__tests__/**/*.ts'],
      extends: [
        'plugin:@typescript-eslint/recommended',
      ],
      rules: {
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-non-null-assertion': 'off',
        '@typescript-eslint/explicit-member-accessibility': 'off',
        '@typescript-eslint/explicit-function-return-type': 'off',
      },
    },
  ],
};