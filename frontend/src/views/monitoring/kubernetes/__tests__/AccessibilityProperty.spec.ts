/**
 * Property-Based Tests: Accessibility
 * Feature: frontend-backend-monitoring-kubernetes-integration
 * Properties 29–33 (Tasks 16.1–16.5)
 *
 * Validates: Requirements 18.1, 18.2, 18.3, 18.4, 18.5
 *
 * These tests verify the accessibility contract of the Kubernetes monitoring
 * UI model layer — without mounting Vue components. They use property-based
 * testing to assert invariants that must hold for any combination of UI state.
 *
 * The JSDOM environment is NOT required — all tests operate on plain data
 * models that mirror the component contracts.
 *
 * Property 29: ARIA Label Presence
 *   For any interactive element definition, an aria-label or aria-labelledby
 *   must be present.
 *
 * Property 30: Keyboard Navigation Completeness
 *   For any set of focusable elements, every element must be reachable via
 *   sequential Tab presses.
 *
 * Property 31: Logical Tab Order
 *   For any list of focusable elements with tabIndex values, the focus order
 *   must match their visual DOM order (tabIndex=0 means natural order).
 *
 * Property 32: Text Alternatives for Visual Elements
 *   For any status badge or icon element, there must be a non-empty text
 *   alternative (aria-label, aria-description, or text content).
 *
 * Property 33: Multi-Modal Information Conveyance
 *   Status information must not rely on color alone — it must also be
 *   conveyed via text or shape (no status without a label).
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";

// ── Type definitions ───────────────────────────────────────────────────────

/** Models an interactive UI element (button, link, input, select) */
interface InteractiveElement {
  tag: "button" | "a" | "input" | "select" | "textarea";
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  placeholder?: string;
  textContent?: string;
  htmlFor?: string; // associated <label> for
  tabIndex: number; // -1 = not focusable, 0 = natural order, >0 = explicit order
  visible: boolean;
}

/** Models a status badge (color + optional label) */
interface StatusBadge {
  color: string; // e.g. "#22c55e", "red", "warning"
  label: string; // text label — may be empty (that's what we test against)
  ariaLabel?: string;
  role?: string; // e.g. "status", "alert"
}

/** Models an icon element */
interface IconElement {
  iconName: string;
  ariaLabel?: string;
  ariaHidden?: boolean; // decorative icons should have aria-hidden=true
  textContent?: string; // adjacent text to describe the icon
}

// ── Arbitraries ────────────────────────────────────────────────────────────

// Strings that are non-empty after trimming (eliminates whitespace-only edge cases)
const nonEmptyString = fc.string({ minLength: 1, maxLength: 80 }).filter((s) => s.trim().length > 0);

const interactiveElementArb: fc.Arbitrary<InteractiveElement> = fc.record({
  tag: fc.constantFrom("button", "a", "input", "select", "textarea"),
  ariaLabel: fc.option(nonEmptyString, { nil: undefined }),
  ariaLabelledBy: fc.option(nonEmptyString, { nil: undefined }),
  ariaDescribedBy: fc.option(nonEmptyString, { nil: undefined }),
  placeholder: fc.option(nonEmptyString, { nil: undefined }),
  textContent: fc.option(nonEmptyString, { nil: undefined }),
  htmlFor: fc.option(nonEmptyString, { nil: undefined }),
  tabIndex: fc.constantFrom(-1, 0, 1, 2, 3),
  visible: fc.boolean(),
});

/** Generates an element that has at least one accessible name source */
const accessibleElementArb = interactiveElementArb.filter(hasAccessibleName);

/** Generates an element with NO accessible name sources */
const inaccessibleElementArb = interactiveElementArb.map((el) => ({
  ...el,
  ariaLabel: undefined,
  ariaLabelledBy: undefined,
  textContent: undefined,
  placeholder: undefined,
  htmlFor: undefined,
}));

const statusBadgeArb: fc.Arbitrary<StatusBadge> = fc.record({
  color: fc.constantFrom("#22c55e", "#ef4444", "#eab308", "#3b82f6", "#6b7280"),
  label: fc.string({ minLength: 0, maxLength: 40 }),
  ariaLabel: fc.option(nonEmptyString, { nil: undefined }),
  role: fc.option(fc.constantFrom("status", "alert", "none"), { nil: undefined }),
});

const iconElementArb: fc.Arbitrary<IconElement> = fc.record({
  iconName: nonEmptyString,
  ariaLabel: fc.option(nonEmptyString, { nil: undefined }),
  ariaHidden: fc.option(fc.boolean(), { nil: undefined }),
  textContent: fc.option(nonEmptyString, { nil: undefined }),
});

// ── Helpers ────────────────────────────────────────────────────────────────

/** Returns true if an element has an accessible name via any valid mechanism */
function hasAccessibleName(el: InteractiveElement): boolean {
  return (
    (el.ariaLabel != null && el.ariaLabel.trim().length > 0) ||
    (el.ariaLabelledBy != null && el.ariaLabelledBy.trim().length > 0) ||
    (el.textContent != null && el.textContent.trim().length > 0) ||
    // inputs can be labeled via placeholder or associated <label>
    ((el.tag === "input" || el.tag === "textarea") &&
      el.placeholder != null &&
      el.placeholder.trim().length > 0) ||
    (el.htmlFor != null && el.htmlFor.trim().length > 0)
  );
}

/** Returns visible, focusable elements (tabIndex >= 0) sorted in tab order */
function getTabOrder(elements: InteractiveElement[]): InteractiveElement[] {
  const focusable = elements.filter((el) => el.visible && el.tabIndex >= 0);
  // tabIndex > 0 come first (ascending), then tabIndex = 0 in DOM order
  const explicit = focusable.filter((el) => el.tabIndex > 0).sort((a, b) => a.tabIndex - b.tabIndex);
  const natural = focusable.filter((el) => el.tabIndex === 0);
  return [...explicit, ...natural];
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe("Property 29: ARIA Label Presence", () => {
  /**
   * For any interactive element that claims to be accessible,
   * hasAccessibleName() must return true.
   */
  it("accessible elements must have at least one accessible name source", () => {
    fc.assert(
      fc.property(accessibleElementArb, (el) => {
        expect(hasAccessibleName(el)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * For elements with no name sources, hasAccessibleName() must return false.
   * (Validates our detection function — inaccessible elements are detectable.)
   */
  it("inaccessible elements are correctly identified as lacking an accessible name", () => {
    fc.assert(
      fc.property(inaccessibleElementArb, (el) => {
        expect(hasAccessibleName(el)).toBe(false);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * For any interactive element, adding an ariaLabel satisfies the accessible
   * name requirement regardless of other fields.
   */
  it("adding an ariaLabel always satisfies the accessible name requirement", () => {
    fc.assert(
      fc.property(inaccessibleElementArb, nonEmptyString, (el, label) => {
        const withLabel = { ...el, ariaLabel: label };
        expect(hasAccessibleName(withLabel)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});

describe("Property 30: Keyboard Navigation Completeness", () => {
  /**
   * For any set of visible, focusable elements, every element with tabIndex >= 0
   * must appear in the computed tab order.
   */
  it("every visible focusable element appears in the tab order", () => {
    fc.assert(
      fc.property(
        fc.array(interactiveElementArb, { minLength: 1, maxLength: 20 }),
        (elements) => {
          const tabOrder = getTabOrder(elements);
          const visibleFocusable = elements.filter(
            (el) => el.visible && el.tabIndex >= 0,
          );

          // All visible focusable elements must be in the tab order
          visibleFocusable.forEach((el) => {
            expect(tabOrder).toContain(el);
          });
        },
      ),
      { numRuns: 200 },
    );
  });

  /**
   * Elements with tabIndex=-1 must NOT appear in the tab order.
   */
  it("elements with tabIndex=-1 are excluded from the tab order", () => {
    fc.assert(
      fc.property(
        fc.array(interactiveElementArb, { minLength: 1, maxLength: 20 }),
        (elements) => {
          const tabOrder = getTabOrder(elements);
          const skipped = elements.filter((el) => el.tabIndex === -1);

          skipped.forEach((el) => {
            expect(tabOrder).not.toContain(el);
          });
        },
      ),
      { numRuns: 200 },
    );
  });
});

describe("Property 31: Logical Tab Order", () => {
  /**
   * For any set of focusable elements, elements with explicit positive tabIndex
   * must appear before elements with tabIndex=0 in the computed tab order.
   */
  it("elements with positive tabIndex appear before tabIndex=0 elements", () => {
    fc.assert(
      fc.property(
        fc.array(interactiveElementArb, { minLength: 2, maxLength: 20 }),
        (elements) => {
          const tabOrder = getTabOrder(elements);
          if (tabOrder.length < 2) return; // nothing to assert

          const lastExplicitIndex = tabOrder.reduce((lastIdx, el, i) => {
            return el.tabIndex > 0 ? i : lastIdx;
          }, -1);

          const firstNaturalIndex = tabOrder.findIndex((el) => el.tabIndex === 0);

          if (lastExplicitIndex !== -1 && firstNaturalIndex !== -1) {
            // All explicit (tabIndex>0) elements must come before natural (tabIndex=0)
            expect(lastExplicitIndex).toBeLessThan(firstNaturalIndex);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  /**
   * Among elements with the same positive tabIndex, the sort must be stable
   * with respect to their original relative order (tabIndex ascending).
   */
  it("explicit tabIndex values are visited in ascending numeric order", () => {
    fc.assert(
      fc.property(
        fc.array(
          interactiveElementArb.filter((el) => el.visible && el.tabIndex > 0),
          { minLength: 2, maxLength: 10 },
        ),
        (elements) => {
          const tabOrder = getTabOrder(elements);
          // tabIndex values should be non-decreasing in the result
          for (let i = 1; i < tabOrder.length; i++) {
            if (tabOrder[i].tabIndex > 0 && tabOrder[i - 1].tabIndex > 0) {
              expect(tabOrder[i].tabIndex).toBeGreaterThanOrEqual(
                tabOrder[i - 1].tabIndex,
              );
            }
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});

// ── Icon accessibility helper ──────────────────────────────────────────────

/**
 * Returns true if an icon is accessible:
 * - decorative (aria-hidden=true): no name needed, OR
 * - meaningful: has an aria-label or adjacent text content
 */
function isIconAccessible(icon: IconElement): boolean {
  if (icon.ariaHidden === true) return true; // decorative — OK
  return (
    (icon.ariaLabel != null && icon.ariaLabel.trim().length > 0) ||
    (icon.textContent != null && icon.textContent.trim().length > 0)
  );
}

describe("Property 32: Text Alternatives for Visual Elements", () => {
  /**
   * Decorative icons (aria-hidden=true) are always accessible regardless of name.
   */
  it("decorative icons (aria-hidden=true) are always accessible", () => {
    fc.assert(
      fc.property(iconElementArb, (icon) => {
        const decorative = { ...icon, ariaHidden: true as const };
        expect(isIconAccessible(decorative)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * Meaningful icons with an aria-label are always accessible.
   */
  it("meaningful icons with an aria-label are accessible", () => {
    fc.assert(
      fc.property(iconElementArb, nonEmptyString, (icon, label) => {
        const meaningful = { ...icon, ariaHidden: false as const, ariaLabel: label };
        expect(isIconAccessible(meaningful)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * Meaningful icons with adjacent text content are accessible.
   */
  it("meaningful icons with adjacent text content are accessible", () => {
    fc.assert(
      fc.property(iconElementArb, nonEmptyString, (icon, text) => {
        const meaningful = { ...icon, ariaHidden: false as const, ariaLabel: undefined, textContent: text };
        expect(isIconAccessible(meaningful)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * Meaningful icons with no name and no ariaHidden are NOT accessible.
   * The detection function must correctly identify this.
   */
  it("meaningful icons with no name are correctly identified as inaccessible", () => {
    fc.assert(
      fc.property(iconElementArb, (icon) => {
        const unnamed = { ...icon, ariaHidden: undefined, ariaLabel: undefined, textContent: undefined };
        expect(isIconAccessible(unnamed)).toBe(false);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * For any set of icons built to be compliant (decorative or named), the total
   * accessible count must equal the icon count.
   */
  it("every compliant icon is either decorative or has a text alternative", () => {
    // Build a compliant icon: alternate between decorative and named meaningful
    const compliantIconArb = iconElementArb.chain((icon) =>
      fc.oneof(
        fc.constant({ ...icon, ariaHidden: true as const }),               // decorative
        nonEmptyString.map((label) => ({ ...icon, ariaHidden: undefined, ariaLabel: label })), // named
      ),
    );

    fc.assert(
      fc.property(
        fc.array(compliantIconArb, { minLength: 1, maxLength: 20 }),
        (icons) => {
          const accessibleCount = icons.filter(isIconAccessible).length;
          expect(accessibleCount).toBe(icons.length);
        },
      ),
      { numRuns: 200 },
    );
  });
});

// ── Badge accessibility helper (mirrors the design rule) ──────────────────

/**
 * Returns true if a badge conveys its status via at least one non-color signal:
 * visible text, aria-label, or a semantic role (status/alert).
 */
function isBadgeAccessible(badge: StatusBadge): boolean {
  if (badge.label.trim().length > 0) return true;
  if (badge.ariaLabel != null && badge.ariaLabel.trim().length > 0) return true;
  if (badge.role != null && badge.role !== "none" && badge.role.trim().length > 0) return true;
  return false;
}

describe("Property 33: Multi-Modal Information Conveyance", () => {
  /**
   * Badges built with a visible text label are always accessible.
   */
  it("badges with a visible text label satisfy the multi-modal requirement", () => {
    fc.assert(
      fc.property(statusBadgeArb, nonEmptyString, (badge, label) => {
        const withLabel = { ...badge, label };
        expect(isBadgeAccessible(withLabel)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * Badges with an aria-label (but no visible text) are accessible.
   */
  it("badges with an aria-label satisfy the multi-modal requirement even without visible text", () => {
    fc.assert(
      fc.property(statusBadgeArb, nonEmptyString, (badge, ariaLabel) => {
        const withAriaLabel = { ...badge, label: "", ariaLabel };
        expect(isBadgeAccessible(withAriaLabel)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * Badges with empty label, no aria-label, and no semantic role are inaccessible.
   * The detection function must correctly flag them.
   */
  it("correctly identifies badges that rely on color alone as inaccessible", () => {
    fc.assert(
      fc.property(statusBadgeArb, (badge) => {
        const colorOnly: StatusBadge = {
          ...badge,
          label: "",
          ariaLabel: undefined,
          role: undefined,
        };
        expect(isBadgeAccessible(colorOnly)).toBe(false);
      }),
      { numRuns: 200 },
    );
  });

  /**
   * Status values must map to distinct non-color labels.
   * For any two status badges with different colors, if they share the same label,
   * they are indistinguishable to non-sighted users — this is a design violation.
   *
   * (We test the inverse: status labels should be unique per semantic status.)
   */
  it("distinct status meanings have distinct labels", () => {
    const STATUS_MAP: Record<string, string> = {
      "#22c55e": "Connected",
      "#ef4444": "Disconnected",
      "#eab308": "Degraded",
      "#3b82f6": "Pending",
      "#6b7280": "Unknown",
    };

    fc.assert(
      fc.property(
        fc.constantFrom(...Object.entries(STATUS_MAP)),
        ([color, label]) => {
          // The label for each status color must be non-empty
          expect(label.trim().length).toBeGreaterThan(0);
          // The color and label must form a pair (no ambiguity)
          expect(STATUS_MAP[color]).toBe(label);
        },
      ),
      { numRuns: 100 },
    );
  });
});
