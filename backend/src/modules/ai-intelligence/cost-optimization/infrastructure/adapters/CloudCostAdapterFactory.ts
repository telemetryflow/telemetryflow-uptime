import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { ICloudCostAdapter } from "./ICloudCostAdapter";
import { AwsCostAdapter } from "./AwsCostAdapter";
import { GcpCostAdapter } from "./GcpCostAdapter";
import { AzureCostAdapter } from "./AzureCostAdapter";
import { AlibabaCostAdapter } from "./AlibabaCostAdapter";
import { HuaweiCostAdapter } from "./HuaweiCostAdapter";
import { DigitalOceanCostAdapter } from "./DigitalOceanCostAdapter";

@Injectable()
export class CloudCostAdapterFactory implements OnModuleInit {
  private readonly logger = new Logger(CloudCostAdapterFactory.name);
  private readonly adapters = new Map<string, ICloudCostAdapter>();

  constructor(
    private readonly awsAdapter: AwsCostAdapter,
    private readonly gcpAdapter: GcpCostAdapter,
    private readonly azureAdapter: AzureCostAdapter,
    private readonly alibabaAdapter: AlibabaCostAdapter,
    private readonly huaweiAdapter: HuaweiCostAdapter,
    private readonly digitalOceanAdapter: DigitalOceanCostAdapter,
  ) {}

  onModuleInit(): void {
    this.register(this.awsAdapter);
    this.register(this.gcpAdapter);
    this.register(this.azureAdapter);
    this.register(this.alibabaAdapter);
    this.register(this.huaweiAdapter);
    this.register(this.digitalOceanAdapter);
    this.logger.log(`Registered ${this.adapters.size} cloud cost adapters`);
  }

  register(adapter: ICloudCostAdapter): void {
    this.adapters.set(adapter.getProviderName(), adapter);
  }

  getAdapter(provider: string): ICloudCostAdapter {
    const adapter = this.adapters.get(provider);
    if (!adapter)
      throw new Error(`No cost adapter registered for provider: ${provider}`);
    return adapter;
  }
}
