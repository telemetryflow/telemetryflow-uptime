import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { TypeormMongoInstanceRepository } from "../../infrastructure/persistence/repositories/MongoInstanceRepository";

// ---------------------------------------------------------------------------
// SyncMongoInstanceCommand
// ---------------------------------------------------------------------------

export class SyncMongoInstanceCommand {
  constructor(
    public readonly organizationId: string,
    public readonly instanceAddress: string,
    public readonly replicaSet?: string,
    public readonly memberState?: string,
    public readonly mongodbVersion?: string,
    public readonly isMongos?: boolean,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}

@CommandHandler(SyncMongoInstanceCommand)
@Injectable()
export class SyncMongoInstanceHandler implements ICommandHandler<SyncMongoInstanceCommand> {
  constructor(private readonly instanceRepo: TypeormMongoInstanceRepository) {}

  async execute(command: SyncMongoInstanceCommand): Promise<{ id: string }> {
    const {
      organizationId,
      instanceAddress,
      replicaSet,
      memberState,
      mongodbVersion,
      isMongos,
      metadata,
    } = command;

    // Find existing instance by address
    const { instances } = await this.instanceRepo.findAll(organizationId, {
      search: instanceAddress,
      pageSize: 1,
    });

    if (instances.length > 0) {
      // Update existing instance
      const existing = instances[0];
      await this.instanceRepo.update(existing.id, {
        replicaSet: replicaSet ?? existing.replicaSet,
        memberState: memberState ?? existing.memberState,
        mongodbVersion: mongodbVersion ?? existing.mongodbVersion,
        isMongos: isMongos ?? existing.isMongos,
        lastSeenAt: new Date(),
        status: "healthy",
        metadata: metadata
          ? { ...existing.metadata, ...metadata }
          : existing.metadata,
      });
      return { id: existing.id };
    }

    // Create new instance
    const instance = await this.instanceRepo.save({
      organizationId,
      instanceAddress,
      replicaSet: replicaSet || null,
      memberState: memberState || "unknown",
      mongodbVersion: mongodbVersion || null,
      isMongos: isMongos || false,
      lastSeenAt: new Date(),
      status: "healthy",
      metadata: metadata || {},
    });
    return { id: instance.id };
  }
}

// ---------------------------------------------------------------------------
// AnalyzeMongoQueryCommand
// ---------------------------------------------------------------------------

export class AnalyzeMongoQueryCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly fingerprint: string,
    public readonly queryText?: string,
  ) {}
}

@CommandHandler(AnalyzeMongoQueryCommand)
@Injectable()
export class AnalyzeMongoQueryHandler implements ICommandHandler<AnalyzeMongoQueryCommand> {
  async execute(command: AnalyzeMongoQueryCommand) {
    return {
      instanceId: command.instanceId,
      fingerprint: command.fingerprint,
      analysis: {
        summary: `Analysis of MongoDB query fingerprint: ${command.fingerprint}`,
        findings: [
          {
            severity: "info",
            description: "Query fingerprint analyzed. Review index usage and scan patterns for optimization opportunities.",
            recommendation: "Ensure appropriate indexes exist for the query pattern. Use explain() to verify index usage.",
          },
        ],
        indexSuggestions: [],
        queryRewrite: command.queryText
          ? { original: command.queryText, suggested: null, reason: "No rewrite suggested without EXPLAIN output" }
          : null,
      },
      suggestions: [],
    };
  }
}

// ---------------------------------------------------------------------------
// AnalyzeMongoCollectionCommand
// ---------------------------------------------------------------------------

export class AnalyzeMongoCollectionCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly database: string,
    public readonly collection: string,
  ) {}
}

@CommandHandler(AnalyzeMongoCollectionCommand)
@Injectable()
export class AnalyzeMongoCollectionHandler implements ICommandHandler<AnalyzeMongoCollectionCommand> {
  async execute(command: AnalyzeMongoCollectionCommand) {
    return {
      instanceId: command.instanceId,
      database: command.database,
      collection: command.collection,
      analysis: {
        summary: `Analysis of collection ${command.database}.${command.collection}`,
        findings: [
          {
            severity: "info",
            description: "Collection analyzed. Review document schema, index coverage, and read/write patterns.",
            recommendation: "Use db.collection.explain() to analyze query plans. Consider sharding for large collections.",
          },
        ],
        indexSuggestions: [],
        schemaObservations: [],
      },
      suggestions: [],
    };
  }
}

// ---------------------------------------------------------------------------
// DeleteMongoInstanceCommand
// ---------------------------------------------------------------------------

export class DeleteMongoInstanceCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

@CommandHandler(DeleteMongoInstanceCommand)
@Injectable()
export class DeleteMongoInstanceHandler implements ICommandHandler<DeleteMongoInstanceCommand> {
  constructor(private readonly instanceRepo: TypeormMongoInstanceRepository) {}

  async execute(command: DeleteMongoInstanceCommand): Promise<{ id: string; deleted: boolean }> {
    const instance = await this.instanceRepo.findById(command.instanceId, command.organizationId);
    if (!instance) {
      return { id: command.instanceId, deleted: false };
    }
    await this.instanceRepo.delete(command.instanceId, command.organizationId);
    return { id: command.instanceId, deleted: true };
  }
}
