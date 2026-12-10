/**
 * JWT Configuration
 *
 * Configuration for JWT token generation and validation.
 *
 * Algorithm selection (BACKWARD-COMPATIBLE):
 *   - If BOTH JWT_PRIVATE_KEY and JWT_PUBLIC_KEY (RS256 PEM keypair) are set in
 *     the environment, tokens are SIGNED with the private key and VERIFIED with
 *     the public key using RS256 (asymmetric).
 *   - Otherwise the system falls back to the legacy HS256 + JWT_SECRET path.
 * This lets existing HS256 deployments keep working unchanged while enabling
 * RS256 the moment a keypair is supplied. The accepted algorithm is pinned on
 * verification (no `alg:none`, no algorithm-confusion).
 */

import { JwtModuleOptions } from "@nestjs/jwt";

/** The JWT signing/verification algorithms this platform supports. */
export type JwtAlgorithm = "HS256" | "RS256";

export interface JwtConfig {
  secret: string;
  refreshSecret: string;
  accessTokenExpiry: string;
  refreshTokenExpiry: string;
}

/**
 * Resolved signing/verification material + the single pinned algorithm.
 */
export interface JwtAlgorithmConfig {
  algorithm: JwtAlgorithm;
  /** Material used to SIGN tokens (private key for RS256, secret for HS256). */
  signingKey: string;
  /** Material used to VERIFY tokens (public key for RS256, secret for HS256). */
  verificationKey: string;
}

/**
 * Resolve a required JWT secret from the environment. FAILS FAST (throws) when
 * the secret is missing or too short — a hardcoded fallback would let the
 * server boot with a publicly-known secret, allowing anyone to forge tokens
 * (full account takeover). There is no safe default for a signing secret.
 */
function requireSecret(envVar: string): string {
  const value = process.env[envVar];
  if (!value || value.trim().length < 32) {
    throw new Error(
      `Security: environment variable ${envVar} is missing or shorter than 32 characters. ` +
        "Refusing to start with an insecure/absent JWT secret. Set it before booting.",
    );
  }
  return value;
}

/**
 * PEM keys supplied via environment variables commonly arrive with escaped
 * newlines (`\n`) instead of real line breaks (e.g. from `.env`, Kubernetes
 * secrets, CI). Normalize them so the crypto layer receives valid PEM.
 */
function normalizePem(value: string): string {
  return value.includes("\\n") ? value.replace(/\\n/g, "\n") : value;
}

/**
 * Resolve the JWT algorithm + key material once, from the environment.
 * RS256 when a full keypair is present; HS256 (legacy) otherwise.
 */
export const getJwtAlgorithmConfig = (): JwtAlgorithmConfig => {
  const privateKey = process.env.JWT_PRIVATE_KEY;
  const publicKey = process.env.JWT_PUBLIC_KEY;

  if (privateKey && privateKey.trim() && publicKey && publicKey.trim()) {
    return {
      algorithm: "RS256",
      signingKey: normalizePem(privateKey),
      verificationKey: normalizePem(publicKey),
    };
  }

  // Legacy fallback: symmetric HS256 with the shared secret.
  const secret = requireSecret("JWT_SECRET");
  return {
    algorithm: "HS256",
    signingKey: secret,
    verificationKey: secret,
  };
};

export const getJwtConfig = (): JwtConfig => ({
  secret: requireSecret("JWT_SECRET"),
  refreshSecret: requireSecret("JWT_REFRESH_SECRET"),
  accessTokenExpiry: process.env.JWT_ACCESS_EXPIRY || "15m",
  refreshTokenExpiry: process.env.JWT_REFRESH_EXPIRY || "7d",
});

export const getJwtModuleOptions = (): JwtModuleOptions => {
  const algo = getJwtAlgorithmConfig();
  const expiresIn = (process.env.JWT_EXPIRES_IN ||
    process.env.JWT_ACCESS_EXPIRY ||
    "15m") as string;

  if (algo.algorithm === "RS256") {
    return {
      privateKey: algo.signingKey,
      publicKey: algo.verificationKey,
      signOptions: { expiresIn: expiresIn as any, algorithm: "RS256" },
      verifyOptions: { algorithms: ["RS256"] },
    };
  }

  return {
    secret: algo.signingKey,
    signOptions: { expiresIn: expiresIn as any, algorithm: "HS256" },
    verifyOptions: { algorithms: ["HS256"] },
  };
};
