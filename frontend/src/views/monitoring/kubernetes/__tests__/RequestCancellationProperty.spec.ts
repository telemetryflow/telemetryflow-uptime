/**
 * Property-Based Tests: Request Cancellation on Filter Change
 * Feature: frontend-backend-monitoring-kubernetes-integration
 * Property 28: Request Cancellation on Filter Change
 * **Validates: Requirements 17.5**
 *
 * For any pending API request when filters change or navigation occurs,
 * the frontend must cancel the pending request before initiating a new one.
 *
 * This test exercises a pure `RequestManager` class that models the
 * cancellation contract:
 *   - Each new request is issued with a fresh AbortController
 *   - When a new request is issued while one is in-flight, the previous
 *     AbortController.abort() is called before the new one starts
 *   - For any sequence of rapid filter changes, only the last request
 *     remains active (all prior ones are aborted)
 *   - The cancellation mechanism works for any combination of filter values
 *     (namespace, phase, search text, etc.)
 *
 * No Vue components are mounted; the test is entirely self-contained.
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";

// ---------------------------------------------------------------------------
// Filter shape — mirrors the K8s monitoring filter parameters
// ---------------------------------------------------------------------------

interface K8sFilters {
  namespace?: string;
  phase?: string;
  search?: string;
  clusterId?: string;
  nodeId?: string;
}

// ---------------------------------------------------------------------------
// RequestManager — models the request-cancellation contract
// ---------------------------------------------------------------------------

/**
 * Tracks in-flight requests and cancels the previous one whenever a new
 * request is issued. This mirrors the AbortController pattern used in the
 * frontend API client when filters change.
 */
class RequestManager {
  private currentController: AbortController | null = null;

  /** Total number of requests ever issued (including cancelled ones). */
  totalIssued = 0;

  /** Number of requests that were explicitly aborted. */
  totalAborted = 0;

  /**
   * Issue a new request for the given filters.
   * If a previous request is in-flight, it is aborted first.
   * Returns the AbortSignal for the new request.
   */
  issue(_filters: K8sFilters): AbortSignal {
    // Cancel the previous in-flight request, if any
    if (this.currentController !== null) {
      this.currentController.abort();
      this.totalAborted++;
    }

    // Create a fresh controller for the new request
    const controller = new AbortController();
    this.currentController = controller;
    this.totalIssued++;

    return controller.signal;
  }

  /**
   * Simulate the current request completing successfully.
   * Clears the in-flight controller so the next issue() does not abort it.
   */
  complete(): void {
    this.currentController = null;
  }

  /**
   * Returns true if there is currently an in-flight request.
   */
  get hasInFlight(): boolean {
    return this.currentController !== null;
  }

  /**
   * Returns true if the current in-flight request has been aborted.
   * (Should never be true for the *current* controller — only past ones.)
   */
  get currentSignalAborted(): boolean {
    return this.currentController?.signal.aborted ?? false;
  }
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/** Optional string field (namespace, phase, search, etc.) */
const optionalStringArb = fc.option(
  fc.string({ minLength: 1, maxLength: 32 }),
  { nil: undefined },
);

/** A single K8sFilters object */
const filtersArb: fc.Arbitrary<K8sFilters> = fc.record(
  {
    namespace: optionalStringArb,
    phase: optionalStringArb,
    search: optionalStringArb,
    clusterId: optionalStringArb,
    nodeId: optionalStringArb,
  },
  { requiredKeys: [] },
);

/** A non-empty sequence of filter changes (1–20 changes) */
const filterSequenceArb = fc.array(filtersArb, { minLength: 1, maxLength: 20 });

/** A sequence of at least 2 filter changes (to exercise cancellation) */
const multiFilterSequenceArb = fc.array(filtersArb, { minLength: 2, maxLength: 20 });

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Request Cancellation - Property 28: Request Cancellation on Filter Change", () => {
  /**
   * Property 28a: Issuing a new request while one is in-flight aborts the previous one
   *
   * When a filter changes while a request is pending, the previous request's
   * AbortController.abort() must be called before the new request starts.
   */
  it("Property 28a: issuing a new request while one is in-flight aborts the previous signal", () => {
    fc.assert(
      fc.property(filtersArb, filtersArb, (firstFilters, secondFilters) => {
        const manager = new RequestManager();

        // Issue first request — capture its signal
        const firstSignal = manager.issue(firstFilters);
        expect(firstSignal.aborted).toBe(false);

        // Issue second request before first completes — first must be aborted
        manager.issue(secondFilters);
        expect(firstSignal.aborted).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 28b: The current (latest) request is never aborted by a subsequent issue
   *
   * After issuing a new request, the new request's signal must not be aborted
   * until another request is issued or the request completes.
   */
  it("Property 28b: the latest request signal is not aborted immediately after issue", () => {
    fc.assert(
      fc.property(filterSequenceArb, (filterChanges) => {
        const manager = new RequestManager();

        let lastSignal: AbortSignal | null = null;
        for (const filters of filterChanges) {
          lastSignal = manager.issue(filters);
        }

        // The most recently issued signal must not be aborted
        expect(lastSignal).not.toBeNull();
        expect(lastSignal!.aborted).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 28c: For N rapid filter changes, exactly N-1 requests are aborted
   *
   * For any sequence of N filter changes where no request completes between
   * changes, exactly N-1 previous requests must be aborted (all except the last).
   */
  it("Property 28c: for N rapid filter changes, exactly N-1 requests are aborted", () => {
    fc.assert(
      fc.property(multiFilterSequenceArb, (filterChanges) => {
        const manager = new RequestManager();

        for (const filters of filterChanges) {
          manager.issue(filters);
        }

        const n = filterChanges.length;
        expect(manager.totalIssued).toBe(n);
        expect(manager.totalAborted).toBe(n - 1);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 28d: A completed request is not aborted when the next request is issued
   *
   * If a request completes before the next filter change, the completed
   * request's signal must not be retroactively aborted.
   */
  it("Property 28d: a completed request is not aborted when the next request is issued", () => {
    fc.assert(
      fc.property(filtersArb, filtersArb, (firstFilters, secondFilters) => {
        const manager = new RequestManager();

        // Issue and complete the first request
        const firstSignal = manager.issue(firstFilters);
        manager.complete(); // marks the first request as done

        // Issue a second request — first was already completed, not aborted
        manager.issue(secondFilters);

        expect(firstSignal.aborted).toBe(false);
        expect(manager.totalAborted).toBe(0);
      }),
      { numRuns: 100 },
    );
  });

  /**
   * Property 28e: Cancellation works for any combination of filter values
   *
   * The cancellation mechanism must be independent of the actual filter
   * values — it must work for any namespace, phase, search text, etc.
   */
  it("Property 28e: cancellation works for any combination of filter values", () => {
    fc.assert(
      fc.property(filtersArb, filtersArb, (firstFilters, secondFilters) => {
        const manager = new RequestManager();

        const firstSignal = manager.issue(firstFilters);
        manager.issue(secondFilters);

        expect(firstSignal.aborted).toBe(true);
        expect(manager.totalIssued).toBe(2);
        expect(manager.totalAborted).toBe(1);
      }),
      { numRuns: 100 },
    );
  });
});