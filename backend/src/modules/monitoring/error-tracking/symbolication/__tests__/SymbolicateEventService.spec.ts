import { SymbolicateEventService } from "../SymbolicateEventService";
import { JsSymbolicatorService, MinifiedFrame } from "../JsSymbolicatorService";
import {
  IErrorArtifactRepository,
  ArtifactMetaRow,
  UpsertArtifactInput,
} from "../../domain/repositories/IErrorArtifactRepository";

/** Proven Source Map v3 fixture (same as SourceMapConsumerLite.spec). */
const FIXTURE_MAP = JSON.stringify({
  version: 3,
  file: "bundle.js",
  sources: ["app.ts"],
  names: ["foo", "bar"],
  mappings: "AAAAA,KACAC",
});

class FakeArtifactRepo implements IErrorArtifactRepository {
  constructor(private readonly map: string | null) {}
  async upsertArtifact(
    _t: string,
    _v: string,
    _i: UpsertArtifactInput,
  ): Promise<ArtifactMetaRow> {
    throw new Error("not used");
  }
  async listArtifacts(): Promise<ArtifactMetaRow[]> {
    return [];
  }
  async getArtifactMap(): Promise<string | null> {
    return this.map;
  }
}

const FRAMES: MinifiedFrame[] = [
  { filename: "bundle.js", function: "a", lineno: 1, colno: 0 },
  { filename: "bundle.js", function: "b", lineno: 1, colno: 5 },
];

function makeService(map: string | null): SymbolicateEventService {
  return new SymbolicateEventService(
    new FakeArtifactRepo(map),
    new JsSymbolicatorService(),
  );
}

describe("SymbolicateEventService", () => {
  it("resolves frames when a release source map is available", async () => {
    // Arrange
    const svc = makeService(FIXTURE_MAP);
    // Act
    const res = await svc.symbolicateEvent(FRAMES, {
      tenantId: "t1",
      release: "2.14.0",
    });
    // Assert
    expect(res.symbolicated).toBe(true);
    expect(res.frames[0]).toMatchObject({
      origFilename: "app.ts",
      origLineno: 1,
      origFunction: "foo",
      symbolicated: true,
    });
    expect(res.frames[1]).toMatchObject({
      origFilename: "app.ts",
      origLineno: 2,
      origFunction: "bar",
      symbolicated: true,
    });
  });

  it("passes frames through unchanged when no map is found", async () => {
    const svc = makeService(null);
    const res = await svc.symbolicateEvent(FRAMES, {
      tenantId: "t1",
      release: "2.14.0",
    });
    expect(res.symbolicated).toBe(false);
    expect(res.frames.every((f) => f.symbolicated === false)).toBe(true);
    expect(res.frames[0].origFilename).toBeNull();
  });

  it("does not attempt lookup when the event has no release", async () => {
    const svc = makeService(FIXTURE_MAP);
    const res = await svc.symbolicateEvent(FRAMES, {
      tenantId: "t1",
      release: null,
    });
    expect(res.symbolicated).toBe(false);
    expect(res.frames[0].symbolicated).toBe(false);
  });
});
