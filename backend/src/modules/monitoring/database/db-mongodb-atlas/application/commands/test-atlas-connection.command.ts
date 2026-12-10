/**
 * TestAtlasConnection Command
 *
 * Tests connectivity to MongoDB Atlas Admin API by decrypting
 * the stored credentials and making a lightweight API call.
 */

export class TestAtlasConnectionCommand {
  constructor(
    public readonly id: string,
    public readonly orgId: string,
  ) {}
}

export interface TestAtlasConnectionResult {
  success: boolean;
  message: string;
  clusterCount?: number;
  groupId?: string;
  responseTimeMs?: number;
  error?: string;
}
