import {
  JsSymbolicatorService,
  MinifiedFrame,
} from "../JsSymbolicatorService";
import { SourceMapV3 } from "../SourceMapConsumerLite";

const MAP: SourceMapV3 = {
  version: 3,
  file: "bundle.js",
  sources: ["app.ts"],
  names: ["foo", "bar"],
  mappings: "AAAAA,KACAC",
};

describe("JsSymbolicatorService", () => {
  let service: JsSymbolicatorService;

  beforeEach(() => {
    service = new JsSymbolicatorService();
  });

  it("symbolicates a frame that maps to an original position", () => {
    const frames: MinifiedFrame[] = [
      { filename: "bundle.js", function: "a", lineno: 1, colno: 5, inApp: true },
    ];

    const [frame] = service.symbolicateFrames(frames, MAP);

    expect(frame.symbolicated).toBe(true);
    expect(frame.origFilename).toBe("app.ts");
    expect(frame.origLineno).toBe(2);
    expect(frame.origColno).toBe(0);
    expect(frame.origFunction).toBe("bar");
    expect(frame.inApp).toBe(true); // original fields added, source frame preserved
  });

  it("passes through a frame with no mapping (unresolved)", () => {
    const frames: MinifiedFrame[] = [
      { filename: "bundle.js", function: "z", lineno: 2, colno: 0 },
    ];

    const [frame] = service.symbolicateFrames(frames, MAP);

    expect(frame.symbolicated).toBe(false);
    expect(frame.origFilename).toBeNull();
    expect(frame.origLineno).toBeNull();
    expect(frame.function).toBe("z"); // original frame untouched
  });

  it("accepts the map as a JSON string", () => {
    const frames: MinifiedFrame[] = [
      { filename: "bundle.js", function: "a", lineno: 1, colno: 0 },
    ];

    const [frame] = service.symbolicateFrames(frames, JSON.stringify(MAP));

    expect(frame.symbolicated).toBe(true);
    expect(frame.origFunction).toBe("foo");
  });

  it("returns all frames unsymbolicated when the map is invalid", () => {
    const frames: MinifiedFrame[] = [
      { filename: "bundle.js", function: "a", lineno: 1, colno: 0 },
    ];

    const result = service.symbolicateFrames(frames, "{ not valid json");

    expect(result).toHaveLength(1);
    expect(result[0].symbolicated).toBe(false);
  });
});
