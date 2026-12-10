import express from "express";
import { AddressInfo } from "net";

import { clientIp, resolveTrustProxy } from "../client-ip";

describe("resolveTrustProxy", () => {
  it.each([undefined, "", "true"])("never trusts everyone (%p)", (raw) => {
    expect(resolveTrustProxy(raw)).toBe("loopback, linklocal, uniquelocal");
  });

  it("accepts a hop count or an address list", () => {
    expect(resolveTrustProxy("2")).toBe(2);
    expect(resolveTrustProxy("10.0.0.0/8")).toBe("10.0.0.0/8");
  });

  it("ignores addresses the client prepended to X-Forwarded-For", async () => {
    const app = express();
    app.set("trust proxy", resolveTrustProxy(undefined));
    app.get("/", (req, res) => {
      res.send(clientIp(req));
    });
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address() as AddressInfo;

    // spoofed, real client, in-cluster proxy
    const response = await fetch(`http://127.0.0.1:${port}/`, {
      headers: { "x-forwarded-for": "198.51.100.66, 203.0.113.7, 10.0.0.2" },
    });

    await expect(response.text()).resolves.toBe("203.0.113.7");
    server.close();
  });
});
