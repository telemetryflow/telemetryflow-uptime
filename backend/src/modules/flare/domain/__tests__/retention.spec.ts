import { flareRetentionCutoff, isFlareExpired } from "../retention";

const NOW = new Date("2026-12-05T00:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

describe("flareRetentionCutoff", () => {
  it("returns `now` minus the retention window", () => {
    const cutoff = flareRetentionCutoff(NOW, 30);
    expect(cutoff.getTime()).toBe(NOW.getTime() - 30 * DAY_MS);
  });

  it("treats a non-positive window as zero (cutoff === now)", () => {
    expect(flareRetentionCutoff(NOW, 0).getTime()).toBe(NOW.getTime());
    expect(flareRetentionCutoff(NOW, -5).getTime()).toBe(NOW.getTime());
  });
});

describe("isFlareExpired", () => {
  it("is true for a flare older than the window", () => {
    const createdAt = new Date(NOW.getTime() - 31 * DAY_MS);
    expect(isFlareExpired(createdAt, NOW, 30)).toBe(true);
  });

  it("is false for a flare inside the window", () => {
    const createdAt = new Date(NOW.getTime() - 29 * DAY_MS);
    expect(isFlareExpired(createdAt, NOW, 30)).toBe(false);
  });

  it("is false exactly at the cutoff boundary (not strictly older)", () => {
    const createdAt = new Date(NOW.getTime() - 30 * DAY_MS);
    expect(isFlareExpired(createdAt, NOW, 30)).toBe(false);
  });

  it("disables expiry when the window is zero or negative", () => {
    const createdAt = new Date(NOW.getTime() - 1000 * DAY_MS);
    expect(isFlareExpired(createdAt, NOW, 0)).toBe(false);
    expect(isFlareExpired(createdAt, NOW, -1)).toBe(false);
  });
});
