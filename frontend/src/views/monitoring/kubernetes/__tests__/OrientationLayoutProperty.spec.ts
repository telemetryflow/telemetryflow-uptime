/**
 * Property-Based Tests: Orientation Change Layout Adjustment
 * Feature: frontend-backend-monitoring-kubernetes-integration
 * Property 25: Orientation Change Layout Adjustment
 * **Validates: Requirements 16.5**
 *
 * For any screen orientation change, the frontend must adjust the layout
 * appropriately to the new dimensions. Orientation is determined by comparing
 * width and height:
 *   - width > height  → 'landscape'
 *   - height > width  → 'portrait'
 *   - width === height → 'square'
 *
 * The layout config returned for a given orientation + breakpoint combination
 * must always have valid `columns` ('single' | 'multi') and `sidebar` (boolean)
 * fields. In portrait mobile, columns must always be 'single'.
 *
 * All utility functions are defined inline — no component mounting required.
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Orientation = "landscape" | "portrait" | "square";
type Breakpoint = "desktop" | "tablet" | "mobile";
type Columns = "single" | "multi";

interface LayoutConfig {
  columns: Columns;
  sidebar: boolean;
}

// ---------------------------------------------------------------------------
// Utility functions under test
// ---------------------------------------------------------------------------

/**
 * Determine the screen orientation from viewport dimensions.
 *
 * @param width  - Viewport width in pixels
 * @param height - Viewport height in pixels
 * @returns 'landscape' | 'portrait' | 'square'
 */
function getOrientationLayout(width: number, height: number): Orientation {
  if (width > height) return "landscape";
  if (height > width) return "portrait";
  return "square";
}

/**
 * Return the appropriate layout configuration for a given orientation and
 * breakpoint combination.
 *
 * Layout rules:
 *   landscape + desktop → { columns: 'multi', sidebar: true  }
 *   landscape + tablet  → { columns: 'multi', sidebar: false }
 *   landscape + mobile  → { columns: 'single', sidebar: false }
 *   portrait  + desktop → { columns: 'multi', sidebar: true  }
 *   portrait  + tablet  → { columns: 'single', sidebar: false }
 *   portrait  + mobile  → { columns: 'single', sidebar: false }
 *   square    + desktop → { columns: 'multi', sidebar: true  }
 *   square    + tablet  → { columns: 'single', sidebar: false }
 *   square    + mobile  → { columns: 'single', sidebar: false }
 */
function getLayoutForOrientation(
  orientation: Orientation,
  breakpoint: Breakpoint,
): LayoutConfig {
  if (orientation === "landscape") {
    if (breakpoint === "desktop") return { columns: "multi", sidebar: true };
    if (breakpoint === "tablet") return { columns: "multi", sidebar: false };
    return { columns: "single", sidebar: false };
  }

  if (orientation === "portrait") {
    if (breakpoint === "desktop") return { columns: "multi", sidebar: true };
    return { columns: "single", sidebar: false };
  }

  // square
  if (breakpoint === "desktop") return { columns: "multi", sidebar: true };
  return { columns: "single", sidebar: false };
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** Realistic viewport dimension (1 – 2560 px) */
const dimensionArb = fc.integer({ min: 1, max: 2560 });

/** Pair where width > height (landscape) */
const landscapeDimsArb = fc
  .tuple(dimensionArb, dimensionArb)
  .filter(([w, h]) => w > h);

/** Pair where height > width (portrait) */
const portraitDimsArb = fc
  .tuple(dimensionArb, dimensionArb)
  .filter(([w, h]) => h > w);

/** Pair where width === height (square) */
const squareDimsArb = dimensionArb.map((d) => [d, d] as [number, number]);

/** Any valid orientation */
const orientationArb = fc.constantFrom<Orientation>(
  "landscape",
  "portrait",
  "square",
);

/** Any valid breakpoint */
const breakpointArb = fc.constantFrom<Breakpoint>(
  "desktop",
  "tablet",
  "mobile",
);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Orientation Layout - Property 25: Orientation Change Layout Adjustment", () => {
  /**
   * Property 25a: width > height always yields 'landscape'
   *
   * For any pair of dimensions where width strictly exceeds height,
   * getOrientationLayout must return 'landscape'.
   */
  it("Property 25a: width > height always yields landscape orientation", () => {
    fc.assert(
      fc.property(landscapeDimsArb, ([width, height]) => {
        expect(width).toBeGreaterThan(height);
        expect(getOrientationLayout(width, height)).toBe("landscape");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 25b: height > width always yields 'portrait'
   *
   * For any pair of dimensions where height strictly exceeds width,
   * getOrientationLayout must return 'portrait'.
   */
  it("Property 25b: height > width always yields portrait orientation", () => {
    fc.assert(
      fc.property(portraitDimsArb, ([width, height]) => {
        expect(height).toBeGreaterThan(width);
        expect(getOrientationLayout(width, height)).toBe("portrait");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 25c: width === height always yields 'square'
   *
   * For any dimension d, getOrientationLayout(d, d) must return 'square'.
   */
  it("Property 25c: equal width and height always yields square orientation", () => {
    fc.assert(
      fc.property(squareDimsArb, ([width, height]) => {
        expect(width).toBe(height);
        expect(getOrientationLayout(width, height)).toBe("square");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 25d: Orientation symmetry — swapping width and height swaps landscape/portrait
   *
   * For any width ≠ height:
   *   getOrientationLayout(w, h) === 'landscape'  ↔  getOrientationLayout(h, w) === 'portrait'
   *
   * Swapping the dimensions must flip the orientation between landscape and
   * portrait. Square (w === h) is excluded because swapping has no effect.
   */
  it("Property 25d: swapping width and height swaps landscape and portrait", () => {
    fc.assert(
      fc.property(
        fc.tuple(dimensionArb, dimensionArb).filter(([w, h]) => w !== h),
        ([width, height]) => {
          const original = getOrientationLayout(width, height);
          const swapped = getOrientationLayout(height, width);

          if (original === "landscape") {
            expect(swapped).toBe("portrait");
          } else {
            expect(original).toBe("portrait");
            expect(swapped).toBe("landscape");
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 25e: Layout config always has valid columns and sidebar fields
   *
   * For any orientation + breakpoint combination, getLayoutForOrientation must
   * return an object with:
   *   - columns: exactly 'single' or 'multi'
   *   - sidebar: a boolean
   */
  it("Property 25e: layout config always has valid columns and sidebar fields", () => {
    fc.assert(
      fc.property(orientationArb, breakpointArb, (orientation, breakpoint) => {
        const layout = getLayoutForOrientation(orientation, breakpoint);

        expect(["single", "multi"]).toContain(layout.columns);
        expect(typeof layout.sidebar).toBe("boolean");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 25f: Portrait mobile always uses single-column layout
   *
   * For portrait orientation on mobile breakpoint, columns must always be
   * 'single' — a narrow portrait phone screen cannot accommodate multiple
   * columns.
   */
  it("Property 25f: portrait mobile always uses single-column layout", () => {
    fc.assert(
      fc.property(portraitDimsArb, ([width, height]) => {
        const orientation = getOrientationLayout(width, height);
        expect(orientation).toBe("portrait");

        const layout = getLayoutForOrientation(orientation, "mobile");
        expect(layout.columns).toBe("single");
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 25g: getOrientationLayout always returns a valid orientation value
   *
   * For any width and height, the result must be one of the three valid
   * orientation strings.
   */
  it("Property 25g: getOrientationLayout always returns a valid orientation", () => {
    fc.assert(
      fc.property(dimensionArb, dimensionArb, (width, height) => {
        const orientation = getOrientationLayout(width, height);
        expect(["landscape", "portrait", "square"]).toContain(orientation);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 25h: Landscape desktop always has sidebar enabled
   *
   * Wide landscape screens on desktop have enough horizontal space to show
   * the sidebar. This must hold for all landscape + desktop combinations.
   */
  it("Property 25h: landscape desktop always has sidebar enabled", () => {
    fc.assert(
      fc.property(landscapeDimsArb, ([width, height]) => {
        const orientation = getOrientationLayout(width, height);
        expect(orientation).toBe("landscape");

        const layout = getLayoutForOrientation(orientation, "desktop");
        expect(layout.sidebar).toBe(true);
        expect(layout.columns).toBe("multi");
      }),
      { numRuns: 100 },
    );
  });
});
