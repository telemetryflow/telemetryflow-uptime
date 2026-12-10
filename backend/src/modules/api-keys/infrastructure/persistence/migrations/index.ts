import { MigrationInterface } from 'typeorm';
import { CreateApiKeysTable1708000000001 } from './1708000000001-CreateApiKeysTable';
import { AddApiKeyExtendedFields1708000000002 } from './1708000000002-AddApiKeyExtendedFields';
import { WidenApiKeySecretColumn1708000000003 } from './1708000000003-WidenApiKeySecretColumn';
import { RehashDefaultApiKeySecrets1708000000004 } from './1708000000004-RehashDefaultApiKeySecrets';

export const ApiKeysMigrations: (new () => MigrationInterface)[] = [
  CreateApiKeysTable1708000000001,
  AddApiKeyExtendedFields1708000000002,
  WidenApiKeySecretColumn1708000000003,
  RehashDefaultApiKeySecrets1708000000004,
];

export { CreateApiKeysTable1708000000001, AddApiKeyExtendedFields1708000000002, WidenApiKeySecretColumn1708000000003, RehashDefaultApiKeySecrets1708000000004 };
