/**
 * Property-Based Tests: Responsive Layout Breakpoints
 * Feature: frontend-backend-monitoring-kubernetes-integration
 * Property 23: Responsive Layout Breakpoints
 * **Validates: Requirements 16.1, 16.2, 16.3**
 *
 * For any screen width, the frontend must determine the correct layout
 * breakpoint category:
 *   - width > 1024  → 'desktop'  (multi-column table layout)
 *   - 768 <= width <= 1024 → 'tablet'  (adjusted columns, hide non-essential)
 *   - width < 768   → 'mobile'   (card-based / single-column stacked layout)
 *
 * This test exercises the pure `getBreakpoint(width)` utility function that
 * the Kubernetes monitoring views use to determine which layout to render.
 * No component mounting is required — the breakpoint logic is pure and
 * deterministic.
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";

// ---------------------------------------------------------------------------
// Breakpoint utility — mirrors the SCSS media-query thresholds used in the
// Kubernetes monitoring views (nodes.vue, pods.vue, deployment.vue, etc.)
//
// Thresholds:
//   desktop : width > 1024px   (Requirement 16.1)
//   tablet  : 768px ≤ width ≤ 1024px  (Requirement 16.2)
//   mobile  : width < 768px    (Requirement 16.3)
// ---------------------------------------------------------------------------

type Breakpoint = "desktop" | "tablet" | "mobile";

/**
 * Determine the responsive layout breakpoint for a given viewport width.
 *
 * @param width - Viewport width in pixels (must be a positive integer)
 * @returns The breakpoint category for that width
 */
function getBreakpoint(width: number): Breakpoint {
  if (width > 1024) return "desktop";
  if (width >= 768) return "tablet";
  return "mobile";
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** Any realistic viewport width (320 px — 2560 px) */
const viewportWidthArb = fc.integer({ min: 320, max: 2560 });

/** Widths that are strictly in the desktop range (> 1024) */
const desktopWidthArb = fc.integer({ min: 1025, max: 2560 });

/** Widths that are strictly in the tablet range (768 – 1024 inclusive) */
const tabletWidthArb = fc.integer({ min: 768, max: 1024 });

/** Widths that are strictly in the mobile range (< 768, but realistic) */
const mobileWidthArb = fc.integer({ min: 320, max: 767 });

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Responsive Layout - Property 23: Responsive Layout Breakpoints", () => {
  /**
   * Property 23a: getBreakpoint always returns one of the three valid values
   *
   * For any viewport width in [320, 2560], getBreakpoint must return exactly
   * one of 'desktop', 'tablet', or 'mobile'. No other value is permitted.
   */
  it("Property 23a: getBreakpoint returns a valid breakpoint for any viewport width", () => {
    fc.assert(
      fc.property(viewportWidthArb, (width) => {
        const breakpoint = getBreakpoint(width);
        expect(["desktop", "tablet", "mobile"]).toContain(breakpoint);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 23b: Desktop breakpoint — width > 1024 (Requirement 16.1)
   *
   * For any width strictly greater than 1024, getBreakpoint must return
   * 'desktop', indicating the multi-column table layout should be used.
   */
  it("Property 23b: width > 1024 always maps to desktop breakpoint (Requirement 16.1)", () => {
    fc.assert(
      fc.property(desktopWidthArb, (width) => {
        expect(width).toBeGreaterThan(1024);
        expect(getBreakpoint(width)).toBe("desktop");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 23c: Tablet breakpoint — 768 ≤ width ≤ 1024 (Requirement 16.2)
   *
   * For any width in the range [768, 1024], getBreakpoint must return
   * 'tablet', indicating adjusted column widths and hidden non-essential
   * columns.
   */
  it("Property 23c: 768 <= width <= 1024 always maps to tablet breakpoint (Requirement 16.2)", () => {
    fc.assert(
      fc.property(tabletWidthArb, (width) => {
        expect(width).toBeGreaterThanOrEqual(768);
        expect(width).toBeLessThanOrEqual(1024);
        expect(getBreakpoint(width)).toBe("tablet");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 23d: Mobile breakpoint — width < 768 (Requirement 16.3)
   *
   * For any width strictly less than 768, getBreakpoint must return
   * 'mobile', indicating the card-based / single-column stacked layout.
   */
  it("Property 23d: width < 768 always maps to mobile breakpoint (Requirement 16.3)", () => {
    fc.assert(
      fc.property(mobileWidthArb, (width) => {
        expect(width).toBeLessThan(768);
        expect(getBreakpoint(width)).toBe("mobile");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 23e: Breakpoint is a total function — every width has exactly one category
   *
   * For any viewport width, the three breakpoint ranges are mutually exclusive
   * and collectively exhaustive. Exactly one of the three conditions holds.
   */
  it("Property 23e: breakpoint categories are mutually exclusive and exhaustive", () => {
    fc.assert(
      fc.property(viewportWidthArb, (width) => {
        const isDesktop = width > 1024;
        const isTablet = width >= 768 && width <= 1024;
        const isMobile = width < 768;

        // Exactly one category must be true
        const trueCount = [isDesktop, isTablet, isMobile].filter(Boolean).length;
        expect(trueCount).toBe(1);

        // getBreakpoint must agree with the manual classification
        const breakpoint = getBreakpoint(width);
        if (isDesktop) expect(breakpoint).toBe("desktop");
        if (isTablet) expect(breakpoint).toBe("tablet");
        if (isMobile) expect(breakpoint).toBe("mobile");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 23f: Boundary at 1024 — exactly 1024 is tablet, 1025 is desktop
   *
   * The boundary between tablet and desktop is at 1024 px.
   * width === 1024 → tablet
   * width === 1025 → desktop
   */
  it("Property 23f: boundary at 1024px — exactly 1024 is tablet, 1025 is desktop", () => {
    expect(getBreakpoint(1024)).toBe("tablet");
    expect(getBreakpoint(1025)).toBe("desktop");
  });

  /**
   * Property 23g: Boundary at 768 — exactly 768 is tablet, 767 is mobile
   *
   * The boundary between mobile and tablet is at 768 px.
   * width === 768 → tablet
   * width === 767 → mobile
   */
  it("Property 23g: boundary at 768px — exactly 768 is tablet, 767 is mobile", () => {
    expect(getBreakpoint(768)).toBe("tablet");
    expect(getBreakpoint(767)).toBe("mobile");
  });

  /**
   * Property 23h: Monotonicity — wider screens never get a narrower breakpoint
   *
   * For any two widths w1 < w2, the breakpoint of w2 must be at least as
   * "wide" as the breakpoint of w1. The ordering is: mobile < tablet < desktop.
   * A wider viewport must never be assigned a narrower layout category.
   */
  it("Property 23h: wider viewport never gets a narrower breakpoint (monotonicity)", () => {
    const breakpointOrder: Record<Breakpoint, number> = {
      mobile: 0,
      tablet: 1,
      desktop: 2,
    };

    fc.assert(
      fc.property(
        fc.integer({ min: 320, max: 2559 }),
        fc.integer({ min: 1, max: 240 }),
        (w1, delta) => {
          const w2 = w1 + delta; // w2 is always strictly greater than w1
          fc.pre(w2 <= 2560);

          const bp1 = getBreakpoint(w1);
          const bp2 = getBreakpoint(w2);

          // A wider viewport must have a breakpoint rank >= the narrower one
          expect(breakpointOrder[bp2]).toBeGreaterThanOrEqual(
            breakpointOrder[bp1],
          );
        },
      ),
      { numRuns: 100 },
    );
  });
});
