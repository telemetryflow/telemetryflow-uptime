// Mock for uuid package to handle ES module issues in Jest.
// Returns deterministic but RFC 4122-formatted values so tests asserting UUID
// format (e.g. AlertRuleId.spec) pass, while remaining unique across successive
// calls within a test run.
let counter = 0;

function tail() {
  counter += 1;
  return counter.toString(16).padStart(4, '0');
}

module.exports = {
  // version nibble = 4, variant nibble = 8 (RFC 4122 v4-shaped).
  v4: jest.fn(() => `00000000-0000-4000-8000-00000000${tail()}`),
  v1: jest.fn(() => `00000000-0000-1000-8000-00000000${tail()}`),
  v3: jest.fn(() => `00000000-0000-3000-8000-00000000${tail()}`),
  v5: jest.fn(() => `00000000-0000-5000-8000-00000000${tail()}`),
  // Real RFC 4122 format check (not a blanket `true`). Several value objects
  // call `validate()` as an input-sanitisation / injection guard, so the mock
  // must reject non-UUID strings exactly like the real package does.
  validate: jest.fn((value) =>
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    ),
  ),
  version: jest.fn(() => 4),
};
