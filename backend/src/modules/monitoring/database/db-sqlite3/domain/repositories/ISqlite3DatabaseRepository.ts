import { Sqlite3Database } from "../entities/sqlite3-database.entity";

export const SQLITE3_DATABASE_REPOSITORY = Symbol("SQLITE3_DATABASE_REPOSITORY");

export interface ISqlite3DatabaseRepository {
  findAll(organizationId: string): Promise<Sqlite3Database[]>;
  findById(id: string): Promise<Sqlite3Database | null>;
  findByName(organizationId: string, name: string): Promise<Sqlite3Database | null>;
  save(database: Partial<Sqlite3Database>): Promise<Sqlite3Database>;
  delete(id: string): Promise<void>;
}
