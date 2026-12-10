export class Sqlite3TableCatalog {
  id: string;
  databaseId: string;
  tableName: string;
  tableType: string = "table";
  sqlDefinition: string | null = null;
  rowCount: number = 0;
  columnCount: number = 0;
  indexCount: number = 0;
  withoutRowid: boolean = false;
  strictMode: boolean = false;
  createdAt = new Date();
  updatedAt = new Date();

  private constructor() {}

  static create(props: {
    id: string;
    databaseId: string;
    tableName: string;
    tableType?: string;
    sqlDefinition?: string;
    rowCount?: number;
    columnCount?: number;
    indexCount?: number;
    withoutRowid?: boolean;
    strictMode?: boolean;
  }): Sqlite3TableCatalog {
    const table = new Sqlite3TableCatalog();
    table.id = props.id;
    table.databaseId = props.databaseId;
    table.tableName = props.tableName;
    table.tableType = props.tableType ?? "table";
    table.sqlDefinition = props.sqlDefinition ?? null;
    table.rowCount = props.rowCount ?? 0;
    table.columnCount = props.columnCount ?? 0;
    table.indexCount = props.indexCount ?? 0;
    table.withoutRowid = props.withoutRowid ?? false;
    table.strictMode = props.strictMode ?? false;
    return table;
  }
}
