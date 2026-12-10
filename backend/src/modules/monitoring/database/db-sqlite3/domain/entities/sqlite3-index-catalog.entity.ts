export class Sqlite3IndexCatalog {
  id: string;
  databaseId: string;
  indexName: string;
  tableName: string;
  isUnique: boolean = false;
  isPrimary: boolean = false;
  columns: string[] = [];
  sqlDefinition: string | null = null;
  createdAt = new Date();
  updatedAt = new Date();

  private constructor() {}

  static create(props: {
    id: string;
    databaseId: string;
    indexName: string;
    tableName: string;
    isUnique?: boolean;
    isPrimary?: boolean;
    columns?: string[];
    sqlDefinition?: string;
  }): Sqlite3IndexCatalog {
    const index = new Sqlite3IndexCatalog();
    index.id = props.id;
    index.databaseId = props.databaseId;
    index.indexName = props.indexName;
    index.tableName = props.tableName;
    index.isUnique = props.isUnique ?? false;
    index.isPrimary = props.isPrimary ?? false;
    index.columns = props.columns ?? [];
    index.sqlDefinition = props.sqlDefinition ?? null;
    return index;
  }
}
