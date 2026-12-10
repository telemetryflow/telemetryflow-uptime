import { MigrationInterface } from 'typeorm';
import { CreateOtDevicesTable1728000000010 } from './postgres/1728000000010-CreateOtDevicesTable';
import { CreateOtTagsTable1728000000020 } from './postgres/1728000000020-CreateOtTagsTable';
import { CreateOtAssetsTable1728000000030 } from './postgres/1728000000030-CreateOtAssetsTable';
import { CreateOtPurdueZonesTable1728000000040 } from './postgres/1728000000040-CreateOtPurdueZonesTable';

export const OtMigrations: (new () => MigrationInterface)[] = [
  CreateOtDevicesTable1728000000010,
  CreateOtTagsTable1728000000020,
  CreateOtAssetsTable1728000000030,
  CreateOtPurdueZonesTable1728000000040,
];

export {
  CreateOtDevicesTable1728000000010,
  CreateOtTagsTable1728000000020,
  CreateOtAssetsTable1728000000030,
  CreateOtPurdueZonesTable1728000000040,
};
