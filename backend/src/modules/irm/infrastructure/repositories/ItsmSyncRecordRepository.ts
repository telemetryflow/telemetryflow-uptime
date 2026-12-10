import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ItsmSyncRecord } from "../../domain/entities/ItsmSyncRecord";
import {
  ItsmProvider,
  ItsmSyncState,
} from "../../domain/value-objects/ItsmProvider";
import { IItsmSyncRecordRepository } from "../../domain/repositories/IItsmSyncRecordRepository";
import { ItsmSyncRecordEntity } from "../entities/ItsmSyncRecord.entity";

@Injectable()
export class ItsmSyncRecordRepository implements IItsmSyncRecordRepository {
  constructor(
    @InjectRepository(ItsmSyncRecordEntity)
    private readonly repo: Repository<ItsmSyncRecordEntity>,
  ) {}

  private toDomain(e: ItsmSyncRecordEntity): ItsmSyncRecord {
    return ItsmSyncRecord.reconstitute({
      id: e.id,
      organizationId: e.organizationId,
      connectionId: e.connectionId,
      provider: e.provider as ItsmProvider,
      incidentId: e.incidentId,
      externalTicketId: e.externalTicketId,
      externalUrl: e.externalUrl,
      syncState: e.syncState as ItsmSyncState,
      lastError: e.lastError,
      lastSyncedAt: e.lastSyncedAt,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    });
  }

  async findById(id: string): Promise<ItsmSyncRecord | null> {
    const e = await this.repo.findOne({ where: { id } });
    return e ? this.toDomain(e) : null;
  }

  async findByIncidentAndConnection(
    incidentId: string,
    connectionId: string,
  ): Promise<ItsmSyncRecord | null> {
    const e = await this.repo.findOne({ where: { incidentId, connectionId } });
    return e ? this.toDomain(e) : null;
  }

  async findByIncident(incidentId: string): Promise<ItsmSyncRecord[]> {
    const rows = await this.repo.find({ where: { incidentId } });
    return rows.map((e) => this.toDomain(e));
  }

  async findByExternalTicket(
    connectionId: string,
    externalTicketId: string,
  ): Promise<ItsmSyncRecord | null> {
    const e = await this.repo.findOne({
      where: { connectionId, externalTicketId },
    });
    return e ? this.toDomain(e) : null;
  }

  async save(record: ItsmSyncRecord): Promise<void> {
    const p = record.toJSON();
    await this.repo.save({
      id: p.id,
      organizationId: p.organizationId,
      connectionId: p.connectionId,
      provider: p.provider,
      incidentId: p.incidentId,
      externalTicketId: p.externalTicketId,
      externalUrl: p.externalUrl,
      syncState: p.syncState,
      lastError: p.lastError,
      lastSyncedAt: p.lastSyncedAt,
    });
  }
}
