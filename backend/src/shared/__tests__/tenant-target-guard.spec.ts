const lookupMock = jest.fn();
jest.mock("dns/promises", () => ({
  lookup: (...args: unknown[]) => lookupMock(...args),
}));

import {
  assertTenantTarget,
  assertTenantTargetSyntax,
  BlockedTargetError,
} from "../tenant-target-guard";

const dnsTable: Record<string, string[]> = {
  "postgresql.telemetryflow.svc.cluster.local": ["10.96.0.20"],
  "postgresql.telemetryflow": ["10.96.0.20"],
  "tfo-agent.customer.svc.cluster.local": ["10.244.3.7"],
  "sneaky.example.com": ["127.0.0.1"],
  "imds.example.com": ["10.0.0.4", "169.254.169.254"],
};

describe("tenant target guard", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    process.env.POSTGRES_HOST = "postgresql.telemetryflow.svc.cluster.local";
    process.env.NATS_URL = "nats://10.96.0.30:4222";
    lookupMock.mockImplementation(async (host: string) => {
      const found = dnsTable[host];
      if (!found) throw Object.assign(new Error("ENOTFOUND"), { code: "ENOTFOUND" });
      return found.map((address) => ({ address, family: 4 }));
    });
  });

  afterAll(() => {
    process.env = savedEnv;
  });

  it.each([
    "localhost",
    "api.localhost",
    "127.0.0.1",
    "0.0.0.0",
    "169.254.169.254",
    "::1",
    "[::1]",
    "::ffff:127.0.0.1",
    "fe80::1",
    "fd00:ec2::254",
    "100.100.100.200",
    "metadata.google.internal",
    "host.docker.internal",
    "kubernetes.default.svc",
  ])("blocks %s", async (host) => {
    await expect(assertTenantTarget(host)).rejects.toThrow(BlockedTargetError);
  });

  it.each([
    "",
    "/var/run/postgresql",
    "10.0.0.1/path",
    "10.0.0.1#frag",
    "user@10.0.0.1",
    "-f",
    "host name",
    "fe80::1%eth0",
  ])("rejects malformed host %j", async (host) => {
    await expect(assertTenantTarget(host)).rejects.toThrow(BlockedTargetError);
  });

  it("blocks platform service hosts by name, alias and address", async () => {
    await expect(
      assertTenantTarget("postgresql.telemetryflow.svc.cluster.local"),
    ).rejects.toThrow(BlockedTargetError);
    await expect(assertTenantTarget("postgresql.telemetryflow")).rejects.toThrow(
      BlockedTargetError,
    );
    await expect(assertTenantTarget("10.96.0.20")).rejects.toThrow(BlockedTargetError);
    await expect(assertTenantTarget("10.96.0.30")).rejects.toThrow(BlockedTargetError);
  });

  it("blocks a public name that resolves to a forbidden address", async () => {
    await expect(assertTenantTarget("sneaky.example.com")).rejects.toThrow(
      BlockedTargetError,
    );
    await expect(assertTenantTarget("imds.example.com")).rejects.toThrow(
      BlockedTargetError,
    );
  });

  it("fails closed when the name does not resolve", async () => {
    await expect(assertTenantTarget("nope.invalid")).rejects.toThrow(BlockedTargetError);
  });

  it("allows private and in-cluster customer targets", async () => {
    await expect(assertTenantTarget("192.168.1.1")).resolves.toEqual(["192.168.1.1"]);
    await expect(
      assertTenantTarget("tfo-agent.customer.svc.cluster.local"),
    ).resolves.toEqual(["10.244.3.7"]);
  });

  it("has a DNS-free syntactic variant for storage-time checks", () => {
    expect(() => assertTenantTargetSyntax("127.0.0.1")).toThrow(BlockedTargetError);
    expect(() => assertTenantTargetSyntax("agent.unresolvable.svc")).not.toThrow();
    expect(lookupMock).not.toHaveBeenCalledWith("agent.unresolvable.svc", expect.anything());
  });
});
