import { DomainError } from "@/shared/errors";
export class AtlasCredentials {
  constructor(
    public readonly publicKey: string,
    public readonly encryptedPrivateKey: string,
    public readonly iv: string,
    public readonly authTag: string,
  ) {
    if (!publicKey || publicKey.length < 8) throw new DomainError("Invalid Atlas public key format", "INVALID_ATLAS_CREDENTIALS");
    if (!encryptedPrivateKey) throw new DomainError("Encrypted private key is required", "INVALID_ATLAS_CREDENTIALS");
    if (!iv) throw new DomainError("Encryption IV is required", "INVALID_ATLAS_CREDENTIALS");
    if (!authTag) throw new DomainError("Encryption auth tag is required", "INVALID_ATLAS_CREDENTIALS");
  }
}
