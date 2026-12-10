import { createServer, request, Server } from "http";
import { AddressInfo } from "net";

import { boundedRawBody } from "../bounded-raw-body";

describe("boundedRawBody", () => {
  let server: Server;
  let port: number;
  let received: number | undefined;

  beforeAll((done) => {
    const reader = boundedRawBody(1024);
    server = createServer((req, res) => {
      reader(req, res, () => {
        received = (req as { rawBody?: Buffer }).rawBody?.length;
        res.end("ok");
      });
    }).listen(0, "127.0.0.1", () => {
      port = (server.address() as AddressInfo).port;
      done();
    });
  });

  afterAll((done) => {
    server.close(done);
  });

  beforeEach(() => {
    received = undefined;
  });

  function post(body: Buffer, chunked: boolean): Promise<number> {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          host: "127.0.0.1",
          port,
          method: "POST",
          headers: chunked
            ? { "content-encoding": "snappy" }
            : { "content-length": body.length },
        },
        (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        },
      );
      req.on("error", reject);
      req.end(body);
    });
  }

  it("keeps the exact bytes of a body within the limit", async () => {
    await expect(post(Buffer.alloc(1024), true)).resolves.toBe(200);
    expect(received).toBe(1024);
  });

  it.each([
    ["declared", false],
    ["chunked", true],
  ])("rejects an oversized %s body", async (_name, chunked) => {
    await expect(post(Buffer.alloc(4096), chunked)).resolves.toBe(413);
    expect(received).toBeUndefined();
  });
});
