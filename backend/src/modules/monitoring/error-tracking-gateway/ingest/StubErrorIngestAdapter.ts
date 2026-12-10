import { Injectable } from "@nestjs/common";
import { IErrorIngestPort, IngestContext } from "./IErrorIngestPort";

/**
 * Stub ingest adapter — counts accepted events, performs no I/O. Retained as an
 * offline fallback for tests and for running the gateway without the Error
 * Tracking write path. Production binds the real ErrorIngestService.
 */
@Injectable()
export class StubErrorIngestAdapter implements IErrorIngestPort {
  async ingest(
    events: unknown[],
    _context?: IngestContext,
  ): Promise<{ accepted: number }> {
    return { accepted: events.length };
  }
}
