import type { IncomingMessage, ServerResponse } from "http";

type Next = (error?: unknown) => void;

/**
 * Reads the request stream into `req.rawBody` without interpreting
 * Content-Encoding (body-parser rejects `snappy`). Runs before authentication,
 * so the size must be capped here: an unbounded read lets any anonymous client
 * exhaust process memory.
 */
export function boundedRawBody(limitBytes: number) {
  return (
    req: IncomingMessage & { rawBody?: Buffer },
    res: ServerResponse,
    next: Next,
  ): void => {
    const reject = (): void => {
      res.statusCode = 413;
      res.setHeader("Connection", "close");
      res.end("Payload Too Large");
      // Drain and discard whatever the client is still sending.
      req.resume();
    };

    if (Number(req.headers["content-length"]) > limitBytes) {
      reject();
      return;
    }

    let chunks: Buffer[] = [];
    let size = 0;

    const onEnd = (): void => {
      req.rawBody = Buffer.concat(chunks);
      next();
    };
    const onData = (chunk: Buffer): void => {
      size += chunk.length;
      if (size <= limitBytes) {
        chunks.push(chunk);
        return;
      }
      chunks = [];
      req.removeListener("data", onData);
      req.removeListener("end", onEnd);
      reject();
    };

    req.on("data", onData);
    req.on("end", onEnd);
    req.on("error", next);
  };
}
