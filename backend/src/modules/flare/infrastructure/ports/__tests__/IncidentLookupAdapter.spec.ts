import { DataSource } from "typeorm";
import { IncidentLookupAdapter } from "../IncidentLookupAdapter";

function build(queryImpl: jest.Mock) {
  const dataSource = { query: queryImpl } as unknown as DataSource;
  const adapter = new IncidentLookupAdapter(dataSource);
  return { adapter, query: queryImpl };
}

describe("IncidentLookupAdapter", () => {
  it("returns the matching open incident id, org-scoped", async () => {
    const query = jest.fn().mockResolvedValue([{ id: "inc-1" }]);
    const { adapter } = build(query);

    const id = await adapter.findOpenIncidentId("org-1", "INC-1");

    expect(id).toBe("inc-1");
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain("organization_id = $1");
    expect(sql).toContain("status <> 'resolved'");
    expect(sql).toContain("deleted_at IS NULL");
    expect(params).toEqual(["org-1", "INC-1"]);
  });

  it("returns null when no open incident matches (incl. wrong org)", async () => {
    // The query is org-scoped via $1, so a ref owned by another org yields no rows.
    const query = jest.fn().mockResolvedValue([]);
    const { adapter } = build(query);

    const id = await adapter.findOpenIncidentId("org-2", "INC-1");

    expect(id).toBeNull();
    expect(query.mock.calls[0][1]).toEqual(["org-2", "INC-1"]);
  });

  it("does not query for a blank incident ref", async () => {
    const query = jest.fn();
    const { adapter } = build(query);

    const id = await adapter.findOpenIncidentId("org-1", "   ");

    expect(id).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it("is best-effort: a query failure resolves to null, never throws", async () => {
    const query = jest.fn().mockRejectedValue(new Error("relation does not exist"));
    const { adapter } = build(query);

    await expect(
      adapter.findOpenIncidentId("org-1", "INC-1"),
    ).resolves.toBeNull();
  });
});
