import {
  isPrivateHost,
  assertPublicUrl,
} from "../ssrf-guard";

describe("ssrf-guard", () => {
  describe("isPrivateHost()", () => {
    it("flags loopback IPv4", () => {
      expect(isPrivateHost("127.0.0.1")).toBe(true);
      expect(isPrivateHost("127.1.2.3")).toBe(true);
    });
    it("flags private RFC1918 ranges", () => {
      expect(isPrivateHost("10.0.0.5")).toBe(true);
      expect(isPrivateHost("172.16.0.1")).toBe(true);
      expect(isPrivateHost("192.168.1.1")).toBe(true);
    });
    it("flags link-local (AWS metadata IP)", () => {
      expect(isPrivateHost("169.254.169.254")).toBe(true);
    });
    it("flags CGNAT / benchmark / documentation / multicast / reserved", () => {
      expect(isPrivateHost("100.64.0.1")).toBe(true);
      expect(isPrivateHost("198.18.0.1")).toBe(true);
      expect(isPrivateHost("224.0.0.1")).toBe(true);
      expect(isPrivateHost("240.0.0.1")).toBe(true);
    });
    it("flags IPv6 loopback + ULA + link-local", () => {
      expect(isPrivateHost("::1")).toBe(true);
      expect(isPrivateHost("fc00::1")).toBe(true);
      expect(isPrivateHost("fe80::1")).toBe(true);
    });
    it("flags IPv6 unspecified address (:: routes to loopback)", () => {
      // Regression: `::` was missing from the blocklist, so http://[::]:<port>/
      // reached the platform's own loopback (SSRF disclosure, 2026-12).
      expect(isPrivateHost("::")).toBe(true);
      expect(isPrivateHost("[::]")).toBe(true);
      expect(isPrivateHost("::0")).toBe(true);
      expect(isPrivateHost("0:0:0:0:0:0:0:0")).toBe(true);
    });
    it("flags IPv6 multicast (ff00::/8)", () => {
      expect(isPrivateHost("ff02::1")).toBe(true);
      expect(isPrivateHost("ff00::")).toBe(true);
    });
    it("flags bracketed IPv6 form", () => {
      expect(isPrivateHost("[::1]")).toBe(true);
      expect(isPrivateHost("[fe80::1]")).toBe(true);
    });
    it("flags IPv4-mapped IPv6 (embedded private IPv4)", () => {
      expect(isPrivateHost("::ffff:127.0.0.1")).toBe(true);
      expect(isPrivateHost("::ffff:169.254.169.254")).toBe(true);
    });
    it("flags internal hostnames (localhost + common metadata hosts)", () => {
      expect(isPrivateHost("localhost")).toBe(true);
      expect(isPrivateHost("metadata.google.internal")).toBe(true);
    });
    it("passes public IPs", () => {
      expect(isPrivateHost("8.8.8.8")).toBe(false);
      expect(isPrivateHost("1.1.1.1")).toBe(false);
      expect(isPrivateHost("2606:4700:4700::1111")).toBe(false);
    });
    it("passes public hostnames (no literal-IP match)", () => {
      expect(isPrivateHost("hooks.slack.com")).toBe(false);
      expect(isPrivateHost("example.com")).toBe(false);
    });
  });

  describe("assertPublicUrl()", () => {
    it("rejects non-http(s) schemes", async () => {
      await expect(assertPublicUrl("file:///etc/passwd")).rejects.toThrow();
      await expect(assertPublicUrl("ftp://example.com/x")).rejects.toThrow();
    });
    it("rejects internal literal-IP URLs", async () => {
      await expect(assertPublicUrl("http://127.0.0.1/")).rejects.toThrow();
      await expect(
        assertPublicUrl("http://169.254.169.254/latest/meta-data/"),
      ).rejects.toThrow();
      await expect(assertPublicUrl("http://10.0.0.1/")).rejects.toThrow();
    });
    it("rejects localhost hostnames", async () => {
      await expect(assertPublicUrl("http://localhost/")).rejects.toThrow();
    });
    it("rejects the IPv6 unspecified address (bracketed literal)", async () => {
      // http://[::]:<port>/ must be blocked — it is a literal IP, so no DNS
      // lookup runs; the blocklist alone must reject it.
      await expect(assertPublicUrl("http://[::]:19997/internal/admin")).rejects.toThrow();
      await expect(assertPublicUrl("http://[::0]/")).rejects.toThrow();
    });
    it("accepts public vendor webhook URLs", async () => {
      // No DNS call needed — these hostnames are not literal IPs and not in
      // the internal-hostname deny-list, so the literal check passes. We do
      // NOT assert DNS behavior (env-dependent); assertPublicUrl may still do
      // a DNS lookup that resolves to a public IP.
      await expect(
        assertPublicUrl("https://hooks.slack.com/services/T000/B000/xxx"),
      ).resolves.not.toThrow();
    });
  });
});
