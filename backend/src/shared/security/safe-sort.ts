/**
 * TypeORM passes orderBy() arguments straight into SQL, so a caller-supplied
 * sort field must be mapped back to a real column before it gets there.
 */
export interface SortableColumn {
  propertyName: string;
  databaseName: string;
}

export function resolveSortProperty(
  columns: readonly SortableColumn[],
  requested: unknown,
  fallback = "createdAt",
): string {
  const match = columns.find(
    (c) => c.propertyName === requested || c.databaseName === requested,
  );
  return match ? match.propertyName : fallback;
}

export function resolveSortDirection(requested: unknown): "ASC" | "DESC" {
  return typeof requested === "string" && requested.toUpperCase() === "ASC"
    ? "ASC"
    : "DESC";
}
