/**
 * Property-Based Tests: Touch-Friendly Element Sizing
 * Feature: frontend-backend-monitoring-kubernetes-integration
 * Property 24: Touch-Friendly Element Sizing
 * **Validates: Requirements 16.4**
 *
 * Per WCAG 2.5.5, all interactive elements must have a minimum touch target
 * size of 44×44 CSS pixels. This test exercises the pure `isTouchFriendly`
 * utility function that determines whether a given element size meets the
 * minimum touch target requirement.
 *
 * Rules:
 *   - width >= 44 AND height >= 44  → touch-friendly (returns true)
 *   - width < 44  OR  height < 44   → not touch-friendly (returns false)
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";

// ---------------------------------------------------------------------------
// Touch-friendly utility — mirrors the WCAG 2.5.5 minimum touch target size
// requirement applied to interactive elements in the Kubernetes monitoring
// views (buttons, dropdowns, table row actions, etc.)
//
// Minimum touch target: 44×44 CSS pixels (WCAG 2.5.5)
// ---------------------------------------------------------------------------

/**
 * Determine whether an element's dimensions meet the WCAG 2.5.5 minimum
 * touch target size requirement (44×44 CSS pixels).
 *
 * @param width  - Element width in CSS pixels
 * @param height - Element height in CSS pixels
 * @returns `true` if both dimensions are >= 44px, `false` otherwise
 */
function isTouchFriendly(width: number, height: number): boolean {
  return width >= 44 && height >= 44;
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** Any element dimension in a realistic UI range (1 – 500 px) */
const dimensionArb = fc.integer({ min: 1, max: 500 });

/** Dimensions that meet the minimum touch target (>= 44 px) */
const touchFriendlyDimArb = fc.integer({ min: 44, max: 500 });

/** Dimensions that are below the minimum touch target (1 – 43 px) */
const tooSmallDimArb = fc.integer({ min: 1, max: 43 });

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Touch-Friendly Sizing - Property 24: Touch-Friendly Element Sizing", () => {
  /**
   * Property 24a: width >= 44 AND height >= 44 → touch-friendly (Requirement 16.4)
   *
   * For any width and height both at or above 44 px, isTouchFriendly must
   * return true. This is the core WCAG 2.5.5 compliance check.
   */
  it("Property 24a: width >= 44 and height >= 44 is always touch-friendly (Requirement 16.4)", () => {
    fc.assert(
      fc.property(touchFriendlyDimArb, touchFriendlyDimArb, (width, height) => {
        expect(width).toBeGreaterThanOrEqual(44);
        expect(height).toBeGreaterThanOrEqual(44);
        expect(isTouchFriendly(width, height)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 24b: width < 44 → not touch-friendly regardless of height
   *
   * For any width below 44 px, isTouchFriendly must return false no matter
   * how tall the element is. Width alone failing is sufficient to fail.
   */
  it("Property 24b: width < 44 is never touch-friendly regardless of height", () => {
    fc.assert(
      fc.property(tooSmallDimArb, dimensionArb, (width, height) => {
        expect(width).toBeLessThan(44);
        expect(isTouchFriendly(width, height)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 24c: height < 44 → not touch-friendly regardless of width
   *
   * For any height below 44 px, isTouchFriendly must return false no matter
   * how wide the element is. Height alone failing is sufficient to fail.
   */
  it("Property 24c: height < 44 is never touch-friendly regardless of width", () => {
    fc.assert(
      fc.property(dimensionArb, tooSmallDimArb, (width, height) => {
        expect(height).toBeLessThan(44);
        expect(isTouchFriendly(width, height)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 24d: Boundary — exactly 44×44 is touch-friendly
   *
   * The minimum touch target is inclusive: 44×44 must return true.
   * 43×44 and 44×43 must return false (one dimension is below threshold).
   */
  it("Property 24d: boundary — 44x44 is touch-friendly, 43x44 and 44x43 are not", () => {
    expect(isTouchFriendly(44, 44)).toBe(true);
    expect(isTouchFriendly(43, 44)).toBe(false);
    expect(isTouchFriendly(44, 43)).toBe(false);
    expect(isTouchFriendly(43, 43)).toBe(false);
  });

  /**
   * Property 24e: Monotonicity — increasing size never makes a touch-friendly
   * element non-touch-friendly
   *
   * For any element that is already touch-friendly (w >= 44, h >= 44),
   * increasing either dimension must keep it touch-friendly.
   */
  it("Property 24e: increasing size never makes a touch-friendly element non-touch-friendly", () => {
    fc.assert(
      fc.property(
        touchFriendlyDimArb,
        touchFriendlyDimArb,
        fc.integer({ min: 0, max: 200 }),
        fc.integer({ min: 0, max: 200 }),
        (width, height, dw, dh) => {
          // Base element is touch-friendly
          expect(isTouchFriendly(width, height)).toBe(true);

          // Larger element must also be touch-friendly
          expect(isTouchFriendly(width + dw, height + dh)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});
