import { DomainError } from "@/shared/errors";
export type CloudProviderType =
  | "aws"
  | "gcp"
  | "azure"
  | "alibaba"
  | "huawei"
  | "digitalocean";

export class CloudProvider {
  constructor(private readonly value: CloudProviderType) {}

  static from(value: string): CloudProvider {
    const valid: CloudProviderType[] = [
      "aws",
      "gcp",
      "azure",
      "alibaba",
      "huawei",
      "digitalocean",
    ];
    if (!valid.includes(value as CloudProviderType)) {
      throw new DomainError(`Invalid CloudProvider: ${value}`, "INVALID_CLOUDPROVIDER");
    }
    return new CloudProvider(value as CloudProviderType);
  }

  toString(): string {
    return this.value;
  }
}
