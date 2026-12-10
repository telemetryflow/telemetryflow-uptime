import { parseEnvelope } from "../translators/parseEnvelope";

describe("parseEnvelope", () => {
  it("parses a multi-item envelope with a length-prefixed item and a newline-delimited item", () => {
    const header = JSON.stringify({ event_id: "9ec79c33ec9942ab8353589fcb2e04dc" });
    const eventPayload = JSON.stringify({ level: "error", message: "boom" });
    const eventItemHeader = JSON.stringify({
      type: "event",
      length: Buffer.byteLength(eventPayload, "utf8"),
    });
    const sessionItemHeader = JSON.stringify({ type: "session" });
    const sessionPayload = JSON.stringify({ status: "ok", errors: 0 });

    const raw =
      `${header}\n` +
      `${eventItemHeader}\n${eventPayload}\n` +
      `${sessionItemHeader}\n${sessionPayload}\n`;

    const env = parseEnvelope(raw);
    expect(env).not.toBeNull();
    expect((env!.header as { event_id: string }).event_id).toBe(
      "9ec79c33ec9942ab8353589fcb2e04dc",
    );
    expect(env!.items).toHaveLength(2);

    expect(env!.items[0].type).toBe("event");
    expect((env!.items[0].payload as { message: string }).message).toBe("boom");

    expect(env!.items[1].type).toBe("session");
    expect((env!.items[1].payload as { status: string }).status).toBe("ok");
  });

  it("returns null when the envelope header is not JSON", () => {
    expect(parseEnvelope("not json\n")).toBeNull();
  });

  it("accepts a Buffer and honours exact byte length (multibyte payload)", () => {
    const header = JSON.stringify({ event_id: "x" });
    const payload = JSON.stringify({ msg: "café" }); // é is 2 bytes in UTF-8
    const itemHeader = JSON.stringify({ type: "event", length: Buffer.byteLength(payload) });
    const raw = Buffer.from(`${header}\n${itemHeader}\n${payload}\n`, "utf8");

    const env = parseEnvelope(raw);
    expect(env!.items).toHaveLength(1);
    expect((env!.items[0].payload as { msg: string }).msg).toBe("café");
  });
});
