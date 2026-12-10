import { Injectable, Logger } from "@nestjs/common";
import {
  SourceMapConsumerLite,
  SourceMapV3,
} from "./SourceMapConsumerLite";

/**
 * JsSymbolicatorService — maps minified JavaScript stack frames back to their
 * original source positions using an uploaded Source Map v3 (spec §14.2).
 *
 * Pure (no I/O): the caller fetches the frames + the matching source map JSON
 * (from release artifact storage, wired in a later slice) and passes both in.
 * Frames that cannot be resolved are returned unchanged with
 * `symbolicated: false`, so a partial map never drops frames.
 */

/** A minified frame as parsed from an OTLP/Sentry JS stacktrace. */
export interface MinifiedFrame {
  filename: string;
  function: string;
  lineno: number; // 1-based generated line
  colno: number; // 0-based generated column
  inApp?: boolean;
}

/** A frame after symbolication; original fields are null when unresolved. */
export interface SymbolicatedFrame extends MinifiedFrame {
  origFilename: string | null;
  origLineno: number | null;
  origColno: number | null;
  origFunction: string | null;
  symbolicated: boolean;
}

@Injectable()
export class JsSymbolicatorService {
  private readonly logger = new Logger(JsSymbolicatorService.name);

  /**
   * Resolve every frame against one source map. A frame whose generated
   * position has no mapping is passed through unchanged (symbolicated=false).
   */
  symbolicateFrames(
    frames: MinifiedFrame[],
    sourceMap: string | SourceMapV3,
  ): SymbolicatedFrame[] {
    let consumer: SourceMapConsumerLite;
    try {
      consumer = SourceMapConsumerLite.fromJson(sourceMap);
    } catch (error) {
      this.logger.warn(
        `Source map parse failed; returning frames unsymbolicated: ${(error as Error).message}`,
      );
      return frames.map((frame) => this.unresolved(frame));
    }

    return frames.map((frame) => this.symbolicateFrame(frame, consumer));
  }

  private symbolicateFrame(
    frame: MinifiedFrame,
    consumer: SourceMapConsumerLite,
  ): SymbolicatedFrame {
    const original = consumer.originalPositionFor(frame.lineno, frame.colno);
    if (!original || original.source === null || original.line === null) {
      return this.unresolved(frame);
    }
    return {
      ...frame,
      origFilename: original.source,
      origLineno: original.line,
      origColno: original.column,
      // Keep the original (minified) function name when the map carries no name.
      origFunction: original.name ?? frame.function ?? null,
      symbolicated: true,
    };
  }

  private unresolved(frame: MinifiedFrame): SymbolicatedFrame {
    return {
      ...frame,
      origFilename: null,
      origLineno: null,
      origColno: null,
      origFunction: null,
      symbolicated: false,
    };
  }
}
