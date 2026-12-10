/**
 * IPasswordHashService — domain interface for password hashing.
 *
 * Infrastructure implementations (e.g. Argon2) inject against this interface,
 * keeping the domain layer free of framework or library dependencies.
 */
export interface IPasswordHashService {
  /**
   * Hash a plaintext password.
   * @param plaintext - The raw password provided by the user
   * @returns The argon2 hash string
   */
  hash(plaintext: string): Promise<string>;

  /**
   * Verify a plaintext password against a stored hash.
   * @param plaintext - The raw password to check
   * @param hash - The stored argon2 hash
   * @returns True when the password matches the hash
   */
  verify(plaintext: string, hash: string): Promise<boolean>;
}
