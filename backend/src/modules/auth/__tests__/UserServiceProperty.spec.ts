/**
 * Property-Based Tests for User Service - Password Hashing
 *
 * Feature: frontend-backend-auth-integration
 * Property 37: Password hashing with argon2id
 * Validates: Requirements 10.10
 *
 * Tests that all passwords are hashed using argon2id with the configured
 * parameters (m=19456, t=3, p=4), ensuring secure password storage and
 * verification. (Password hashing migrated from bcrypt to argon2id per the
 * CLAUDE.md mandate; verification goes through UserService.verifyPassword.)
 */

import fc from "fast-check";
import { Test, TestingModule } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { UserService } from "../services/user.service";
import { UserEntity } from "../../iam/infrastructure/persistence/entities/User.entity";

/** Full argon2id PHC prefix produced by UserService.ARGON2_OPTIONS. */
const ARGON2ID_PREFIX = /^\$argon2id\$v=19\$m=19456,t=3,p=4\$/;

describe("Feature: frontend-backend-auth-integration", () => {
  describe("Property 37: Password hashing with argon2id", () => {
    let service: UserService;
    let userRepository: Repository<UserEntity>;

    beforeEach(async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          UserService,
          {
            provide: getRepositoryToken(UserEntity),
            useValue: {
              findOne: jest.fn(),
              save: jest.fn(),
              softDelete: jest.fn(),
            },
          },
        ],
      }).compile();

      service = module.get<UserService>(UserService);
      userRepository = module.get<Repository<UserEntity>>(
        getRepositoryToken(UserEntity),
      );
    });

    it(
      "should hash any valid password using argon2id with the configured parameters",
      async () => {
        await fc.assert(
        fc.asyncProperty(
          // Generate valid passwords (8-100 chars with required complexity)
          fc
            .string({ minLength: 8, maxLength: 100 })
            .filter((s) => {
              // Must contain at least one uppercase, lowercase, number, and special char
              return (
                /[A-Z]/.test(s) &&
                /[a-z]/.test(s) &&
                /[0-9]/.test(s) &&
                /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(s)
              );
            }),
          async (password) => {
            // Hash the password
            const hash = await service.hashPassword(password);

            // Property 1: Hash must be a non-empty string
            expect(typeof hash).toBe("string");
            expect(hash.length).toBeGreaterThan(0);

            // Property 2: Hash must be different from the original password
            expect(hash).not.toBe(password);

            // Property 3: Hash must be a valid argon2id PHC string with the
            // configured memory/time/parallelism parameters.
            expect(hash).toMatch(ARGON2ID_PREFIX);

            // Property 5: Hash must be verifiable via UserService.verifyPassword
            const isValid = await service.verifyPassword(password, hash);
            expect(isValid).toBe(true);

            // Property 6: Hash must not verify with a different password
            const differentPassword = password + "X";
            const isInvalid = await service.verifyPassword(
              differentPassword,
              hash,
            );
            expect(isInvalid).toBe(false);

            return true;
          },
        ),
        { numRuns: 10 }, // Reduced runs since bcrypt is computationally expensive
      );
    },
    120000,
  );

    it(
      "should produce different hashes for the same password (salt randomness)",
      async () => {
        await fc.assert(
        fc.asyncProperty(
          fc
            .string({ minLength: 8, maxLength: 100 })
            .filter((s) => {
              return (
                /[A-Z]/.test(s) &&
                /[a-z]/.test(s) &&
                /[0-9]/.test(s) &&
                /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(s)
              );
            }),
          async (password) => {
            // Hash the same password twice
            const hash1 = await service.hashPassword(password);
            const hash2 = await service.hashPassword(password);

            // Property: Different hashes should be generated due to random salt
            expect(hash1).not.toBe(hash2);

            // Property: Both hashes should verify the same password
            const isValid1 = await service.verifyPassword(password, hash1);
            const isValid2 = await service.verifyPassword(password, hash2);
            expect(isValid1).toBe(true);
            expect(isValid2).toBe(true);

            return true;
          },
        ),
        { numRuns: 3 }, // Reduced runs due to computational cost
      );
    },
    120000,
  );

    it(
      "should verify password correctly against its hash",
      async () => {
        await fc.assert(
        fc.asyncProperty(
          fc
            .string({ minLength: 8, maxLength: 100 })
            .filter((s) => {
              return (
                /[A-Z]/.test(s) &&
                /[a-z]/.test(s) &&
                /[0-9]/.test(s) &&
                /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(s)
              );
            }),
          async (password) => {
            // Hash the password
            const hash = await service.hashPassword(password);

            // Property: verifyPassword should return true for correct password
            const isValid = await service.verifyPassword(password, hash);
            expect(isValid).toBe(true);

            return true;
          },
        ),
        { numRuns: 10 },
      );
    },
    120000,
  );

    it(
      "should reject incorrect passwords during verification",
      async () => {
        await fc.assert(
        fc.asyncProperty(
          fc.tuple(
            fc
              .string({ minLength: 8, maxLength: 100 })
              .filter((s) => {
                return (
                  /[A-Z]/.test(s) &&
                  /[a-z]/.test(s) &&
                  /[0-9]/.test(s) &&
/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(s)
                );
              }),
            fc.string({ minLength: 1, maxLength: 50 }),
          ),
          async ([correctPassword, wrongSuffix]) => {
            // Create a wrong password by appending something
            const wrongPassword = correctPassword + wrongSuffix;

            // Hash the correct password
            const hash = await service.hashPassword(correctPassword);

            // Property: verifyPassword should return false for incorrect password
            const isValid = await service.verifyPassword(wrongPassword, hash);
            expect(isValid).toBe(false);

            return true;
          },
        ),
        { numRuns: 10 },
      );
    },
    120000,
  );

    it(
      "should maintain hash format consistency across different password types",
      async () => {
        await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            // Short valid password
            fc.constant("Abc123!@"),
            // Long valid password
            fc.constant(
              "ThisIsAVeryLongPasswordWith123NumbersAndSpecialChars!@#$%",
            ),
            // Password with many special characters
            fc.constant("P@ssw0rd!@#$%^&*()_+-=[]{}"),
            // Password with unicode (if supported)
            fc.constant("Pässw0rd!123"),
            // Password with spaces
            fc.constant("My P@ssw0rd 123"),
          ),
          async (password) => {
            const hash = await service.hashPassword(password);

            // Property: All hashes must follow the argon2id PHC format
            expect(hash).toMatch(ARGON2ID_PREFIX);

            // Property: argon2id encodes salt+digest, so the hash is well
            // beyond bcrypt's fixed 60 chars (variable, but always long).
            expect(hash.length).toBeGreaterThan(60);

            // Property: Hash must be verifiable
            const isValid = await service.verifyPassword(password, hash);
            expect(isValid).toBe(true);

            return true;
          },
        ),
        { numRuns: 10 },
      );
    },
    120000,
  );

    it(
      "should use the configured argon2id work factors as per security requirements",
      async () => {
        await fc.assert(
        fc.asyncProperty(
          fc
            .string({ minLength: 8, maxLength: 50 })
            .filter((s) => {
              return (
                /[A-Z]/.test(s) &&
                /[a-z]/.test(s) &&
                /[0-9]/.test(s) &&
                /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(s)
              );
            }),
          async (password) => {
            const hash = await service.hashPassword(password);

            // Extract the argon2id work factors from the PHC string
            const paramsMatch = hash.match(
              /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$/,
            );
            expect(paramsMatch).not.toBeNull();

            const memoryCost = parseInt(paramsMatch![1], 10);
            const timeCost = parseInt(paramsMatch![2], 10);
            const parallelism = parseInt(paramsMatch![3], 10);

            // Property: work factors must meet the configured security minimums
            // (OWASP argon2id guidance — Requirement 10.10).
            expect(memoryCost).toBeGreaterThanOrEqual(19456);
            expect(timeCost).toBeGreaterThanOrEqual(3);
            expect(parallelism).toBeGreaterThanOrEqual(1);

            return true;
          },
        ),
        { numRuns: 10 },
      );
    },
    120000,
  );

    it(
      "should handle edge case passwords correctly",
      async () => {
        const edgeCasePasswords = [
        "Abcd123!", // Minimum length (8 chars)
        "A".repeat(95) + "bc1!@", // Near maximum length (100 chars)
        "!@#$%^&*()_+-=[]{}A1a", // Many special chars
        "AAAA1111aaaa!!!!", // Repeated characters
        "P@ssw0rd\n123", // With newline
        "P@ssw0rd\t123", // With tab
      ];

      for (const password of edgeCasePasswords) {
        const hash = await service.hashPassword(password);

        // Property: All edge case passwords must hash successfully
        expect(hash).toMatch(ARGON2ID_PREFIX);
        expect(hash.length).toBeGreaterThan(60);

        // Property: All edge case hashes must verify correctly
        const isValid = await service.verifyPassword(password, hash);
        expect(isValid).toBe(true);
      }
    },
    120000,
  );
  });
});
