import { DataSource } from 'typeorm';
import { Logger } from '@nestjs/common';
import { DashboardsSeed } from './01-DashboardsSeed';

const seedsLogger = new Logger('DashboardSeeds');

/**
 * Dashboard Module Seeds
 *
 * This file exports all seeds for the Dashboard module.
 * Seeds should be run in order as they may have dependencies.
 *
 * Prerequisites:
 * - IAM module seeds must be run first (organizations, users)
 * - Dashboard migrations must be run first
 *
 * Usage:
 * ```bash
 * pnpm seed:dashboard
 * ```
 */
export const DashboardSeeds = [DashboardsSeed];

/**
 * Run all dashboard seeds
 */
export async function runDashboardSeeds(dataSource: DataSource): Promise<void> {
  seedsLogger.log('Running Dashboard Module Seeds');

  for (const SeedClass of DashboardSeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  seedsLogger.log('Dashboard Module Seeds Complete');
}

export { DashboardsSeed };
