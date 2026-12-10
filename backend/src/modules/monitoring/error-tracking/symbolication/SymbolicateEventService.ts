import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  JsSymbolicatorService,
  MinifiedFrame,
  SymbolicatedFrame,
} from "./JsSymbolicatorService";
import {
  IErrorArtifactRepository,
  ERROR_ARTIFACT_REPOSITORY,
} from "../domain/repositories/IErrorArtifactRepository";

export interface SymbolicateEventContext {
  tenantId: string;
  release: string | null;
  /** Specific source-map artifact name; omitted → first sourcemap for the release. */
  mapName?: string;
}

export interface SymbolicateEventResult {
  frames: SymbolicatedFrame[];
  symbolicated: boolean;
}

/**
 * SymbolicateEventService — wires the pure JsSymbolicatorService to release
 * artifact storage (spec §14.2). Loads the release's JS source map via the
 * artifact repository and resolves the event's minified frames. If no map is
 * available the frames are returned unchanged with `symbolicated: false`, so a
 * missing map never drops frames.
 */
@Injectable()
export class SymbolicateEventService {
  private readonly logger = new Logger(SymbolicateEventService.name);

  constructor(
    @Inject(ERROR_ARTIFACT_REPOSITORY)
    private readonly artifacts: IErrorArtifactRepository,
    private readonly jsSymbolicator: JsSymbolicatorService,
  ) {}

  async symbolicateEvent(
    frames: MinifiedFrame[],
    ctx: SymbolicateEventContext,
  ): Promise<SymbolicateEventResult> {
    if (!ctx.release) {
      return { frames: frames.map((f) => this.passthrough(f)), symbolicated: false };
    }

    const map = await this.artifacts.getArtifactMap(
      ctx.tenantId,
      ctx.release,
      ctx.mapName,
    );
    if (!map) {
      return { frames: frames.map((f) => this.passthrough(f)), symbolicated: false };
    }

    const out = this.jsSymbolicator.symbolicateFrames(frames, map);
    return { frames: out, symbolicated: out.some((f) => f.symbolicated) };
  }

  private passthrough(frame: MinifiedFrame): SymbolicatedFrame {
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
