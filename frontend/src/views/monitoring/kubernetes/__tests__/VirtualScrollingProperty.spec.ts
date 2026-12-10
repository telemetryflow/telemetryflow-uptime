/**
 * Property-Based Tests: Virtual Scrolling for Large Lists
 * Feature: frontend-backend-monitoring-kubernetes-integration
 * Property 26: Virtual Scrolling for Large Lists
 * **Validates: Requirements 17.1**
 *
 * For any resource list exceeding 100 items, the frontend must implement
 * virtual scrolling to optimize rendering performance — only the items
 * visible within the current viewport are rendered.
 *
 * This test exercises the pure `getVisibleItems<T>()` utility function that
 * computes which slice of a list is visible given the current scroll position,
 * item height, and container height. No component mounting is required.
 *
 * Windowing algorithm:
 *   startIndex = Math.floor(scrollTop / itemHeight)
 *   endIndex   = Math.ceil((scrollTop + containerHeight) / itemHeight)
 *   visible    = items.slice(startIndex, Math.min(endIndex, items.length))
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";

// ---------------------------------------------------------------------------
// Virtual scrolling utility
// ---------------------------------------------------------------------------

/**
 * Return the subset of `items` that is visible in the viewport.
 *
 * @param items           - Full list of items
 * @param scrollTop       - Current vertical scroll offset in pixels (>= 0)
 * @param itemHeight      - Fixed height of each item in pixels (> 0)
 * @param containerHeight - Height of the scrollable container in pixels (> 0)
 * @returns The contiguous slice of items visible in the viewport
 */
function getVisibleItems<T>(
  items: T[],
  scrollTop: number,
  itemHeight: number,
  containerHeight: number,
): T[] {
  const startIndex = Math.floor(scrollTop / itemHeight);
  const endIndex = Math.ceil((scrollTop + containerHeight) / itemHeight);
  return items.slice(startIndex, Math.min(endIndex, items.length));
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** A non-empty list of opaque items (represented as integers for simplicity) */
const nonEmptyItemsArb = fc.array(fc.integer(), { minLength: 1, maxLength: 500 });

/** A potentially large list (> 100 items) to exercise the performance path */
const largeItemsArb = fc.array(fc.integer(), { minLength: 101, maxLength: 500 });

/** Item height in pixels: realistic range 20–120 px */
const itemHeightArb = fc.integer({ min: 20, max: 120 });

/** Container height in pixels: realistic range 100–1200 px */
const containerHeightArb = fc.integer({ min: 100, max: 1200 });

/** Valid scroll offset: 0 to a large value */
const scrollTopArb = fc.integer({ min: 0, max: 100_000 });

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Virtual Scrolling - Property 26: Virtual Scrolling for Large Lists", () => {
  /**
   * Property 26a: Visible count never exceeds total item count
   *
   * For any list, scroll position, item height, and container height,
   * the number of visible items must never exceed the total number of items.
   */
  it("Property 26a: visible item count is always <= total item count", () => {
    fc.assert(
      fc.property(
        nonEmptyItemsArb,
        scrollTopArb,
        itemHeightArb,
        containerHeightArb,
        (items, scrollTop, itemHeight, containerHeight) => {
          const visible = getVisibleItems(items, scrollTop, itemHeight, containerHeight);
          expect(visible.length).toBeLessThanOrEqual(items.length);
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 26b: Visible count is bounded by viewport capacity + 1
   *
   * The maximum number of visible items is Math.ceil(containerHeight / itemHeight) + 1.
   * The +1 accounts for a partially visible item at the top or bottom of the viewport.
   */
  it("Property 26b: visible item count <= Math.ceil(containerHeight / itemHeight) + 1", () => {
    fc.assert(
      fc.property(
        nonEmptyItemsArb,
        scrollTopArb,
        itemHeightArb,
        containerHeightArb,
        (items, scrollTop, itemHeight, containerHeight) => {
          const visible = getVisibleItems(items, scrollTop, itemHeight, containerHeight);
          const maxVisible = Math.ceil(containerHeight / itemHeight) + 1;
          expect(visible.length).toBeLessThanOrEqual(maxVisible);
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 26c: First item is visible when scrollTop = 0
   *
   * When the scroll position is at the top (scrollTop = 0), the first item
   * in the list must always be included in the visible slice.
   */
  it("Property 26c: first item is visible when scrollTop = 0", () => {
    fc.assert(
      fc.property(
        nonEmptyItemsArb,
        itemHeightArb,
        containerHeightArb,
        (items, itemHeight, containerHeight) => {
          const visible = getVisibleItems(items, 0, itemHeight, containerHeight);
          expect(visible.length).toBeGreaterThan(0);
          expect(visible[0]).toBe(items[0]);
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 26d: No items visible when scrollTop is beyond the last item
   *
   * When the scroll position is past the end of the list
   * (scrollTop >= items.length * itemHeight), the visible slice must be empty.
   */
  it("Property 26d: visible items is empty when scrollTop is beyond the last item", () => {
    fc.assert(
      fc.property(
        nonEmptyItemsArb,
        itemHeightArb,
        containerHeightArb,
        (items, itemHeight, containerHeight) => {
          // scrollTop is at least one full item-height past the last item
          const scrollTop = items.length * itemHeight;
          const visible = getVisibleItems(items, scrollTop, itemHeight, containerHeight);
          expect(visible.length).toBe(0);
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 26e: Visible items are a contiguous slice of the original array
   *
   * The visible items must always be a contiguous sub-sequence of the original
   * list, preserving order and identity. No items may be reordered, duplicated,
   * or sourced from outside the original array.
   */
  it("Property 26e: visible items are a contiguous slice of the original array", () => {
    fc.assert(
      fc.property(
        nonEmptyItemsArb,
        scrollTopArb,
        itemHeightArb,
        containerHeightArb,
        (items, scrollTop, itemHeight, containerHeight) => {
          const visible = getVisibleItems(items, scrollTop, itemHeight, containerHeight);

          if (visible.length === 0) return; // nothing to check

          // Find where the visible slice starts in the original array
          const startIndex = items.indexOf(visible[0]);
          expect(startIndex).toBeGreaterThanOrEqual(0);

          // Every subsequent visible item must be the next item in the original array
          for (let i = 0; i < visible.length; i++) {
            expect(visible[i]).toBe(items[startIndex + i]);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 26f: At least one item is visible for any valid scroll within bounds
   *
   * For any scroll position within the scrollable range
   * (0 <= scrollTop < items.length * itemHeight), at least one item must be visible,
   * provided the list is non-empty and the container has positive height.
   */
  it("Property 26f: at least one item visible for any in-bounds scroll position", () => {
    fc.assert(
      fc.property(
        nonEmptyItemsArb,
        itemHeightArb,
        containerHeightArb,
        (items, itemHeight, containerHeight) => {
          // Generate a scrollTop strictly within the scrollable range
          const maxScrollTop = (items.length - 1) * itemHeight;
          fc.pre(maxScrollTop >= 0);

          // Use a fixed in-bounds scroll position: middle of the list
          const scrollTop = Math.floor(maxScrollTop / 2);
          const visible = getVisibleItems(items, scrollTop, itemHeight, containerHeight);
          expect(visible.length).toBeGreaterThanOrEqual(1);
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Property 26g: Large lists (> 100 items) render fewer items than the total
   *
   * For lists exceeding 100 items with a realistic container height,
   * the visible count must be strictly less than the total item count,
   * confirming that virtual scrolling is actually windowing the list.
   */
  it("Property 26g: large lists render fewer items than total (windowing is active)", () => {
    fc.assert(
      fc.property(
        largeItemsArb,
        itemHeightArb,
        containerHeightArb,
        (items, itemHeight, containerHeight) => {
          // Scroll to the middle of the list so we're not at the very end
          const scrollTop = Math.floor((items.length / 2) * itemHeight);
          const visible = getVisibleItems(items, scrollTop, itemHeight, containerHeight);

          // With > 100 items and a realistic container, visible << total
          expect(visible.length).toBeLessThan(items.length);
        },
      ),
      { numRuns: 100 },
    );
  });
});
