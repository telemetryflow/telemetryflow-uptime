import { createHmac } from "crypto";
import { verifySentrySignature } from "../verifySentrySignature";

const SECRET = "whsec_test_0123456789abcdef";
const BODY = JSON.stringify({ action: "created", data: { issue: { id: "42" } } });

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(Buffer.from(body, "utf8")).digest("hex");
}

describe("verifySentrySignature", () => {
  it("returns true for a correct signature over the raw body", () => {
    // Arrange
    const signature = sign(BODY, SECRET);
    // Act
    const ok = verifySentrySignature(BODY, signature, SECRET);
    // Assert
    expect(ok).toBe(true);
  });

  it("accepts a Buffer raw body", () => {
    const signature = sign(BODY, SECRET);
    expect(verifySentrySignature(Buffer.from(BODY, "utf8"), signature, SECRET)).toBe(true);
  });

  it("returns false when the body was tampered with", () => {
    const signature = sign(BODY, SECRET);
    const tampered = BODY.replace("42", "99");
    expect(verifySentrySignature(tampered, signature, SECRET)).toBe(false);
  });

  it("returns false for the wrong secret", () => {
    const signature = sign(BODY, SECRET);
    expect(verifySentrySignature(BODY, signature, "whsec_wrong_secret")).toBe(false);
  });

  it("returns false for a malformed (short) signature header", () => {
    expect(verifySentrySignature(BODY, "deadbeef", SECRET)).toBe(false);
  });

  it("returns false when the signature header is missing", () => {
    expect(verifySentrySignature(BODY, undefined, SECRET)).toBe(false);
  });

  it("returns false when the secret is missing", () => {
    const signature = sign(BODY, SECRET);
    expect(verifySentrySignature(BODY, signature, "")).toBe(false);
  });
});
