/**
 * Value Object representing an Enhanced Monitoring payload from CloudWatch Logs.
 */
export class EnhancedMonitoringPayload {
  constructor(
    public readonly instanceIdentifier: string,
    public readonly timestamp: string,
    public readonly cpuGuest: number,
    public readonly cpuSystem: number,
    public readonly cpuUser: number,
    public readonly cpuIdle: number,
    public readonly cpuWait: number,
    public readonly cpuTotal: number,
    public readonly cpuSteal: number,
    public readonly memoryFree: number,
    public readonly memoryUsed: number,
    public readonly memoryBuffers: number,
    public readonly memoryCached: number,
    public readonly memoryTotal: number,
    public readonly swapFree: number,
    public readonly swapUsed: number,
    public readonly swapTotal: number,
    public readonly swapUsedPct: number,
    public readonly loadAvg1m: number,
    public readonly loadAvg5m: number,
    public readonly loadAvg15m: number,
    public readonly tasksRunning: number,
    public readonly tasksSleeping: number,
    public readonly tasksZombie: number,
    public readonly fileSystems: ReadonlyArray<{
      mountPoint: string;
      name: string;
      total: number;
      used: number;
      usedPct: number;
    }>,
    public readonly networkInterfaces: ReadonlyArray<{
      interface: string;
      rx: number;
      tx: number;
    }>,
    public readonly diskIO: ReadonlyArray<{
      device: string;
      readIOsPS: number;
      writeIOsPS: number;
      readKbPS: number;
      writeKbPS: number;
      await: number;
      avgQueueLen: number;
    }>,
    public readonly processList: ReadonlyArray<{
      name: string;
      vss: number;
      rss: number;
      pid: number;
      cpuUsed: number;
      memoryUsedPct: number;
    }>,
  ) {}

  /**
   * Memory utilization percentage.
   */
  get memoryUtilizationPct(): number {
    if (this.memoryTotal === 0) return 0;
    return ((this.memoryUsed + this.memoryBuffers + this.memoryCached) / this.memoryTotal) * 100;
  }

  /**
   * CPU utilization percentage (100 - idle).
   */
  get cpuUtilizationPct(): number {
    return 100 - this.cpuIdle;
  }

  /**
   * Swap utilization percentage.
   */
  get swapUtilizationPct(): number {
    return this.swapUsedPct;
  }

  /**
   * Total disk read throughput across all devices.
   */
  get totalDiskReadKbPS(): number {
    return this.diskIO.reduce((sum, d) => sum + d.readKbPS, 0);
  }

  /**
   * Total disk write throughput across all devices.
   */
  get totalDiskWriteKbPS(): number {
    return this.diskIO.reduce((sum, d) => sum + d.writeKbPS, 0);
  }

  /**
   * Total network receive throughput across all interfaces.
   */
  get totalNetworkRx(): number {
    return this.networkInterfaces.reduce((sum, n) => sum + n.rx, 0);
  }

  /**
   * Total network transmit throughput across all interfaces.
   */
  get totalNetworkTx(): number {
    return this.networkInterfaces.reduce((sum, n) => sum + n.tx, 0);
  }

  equals(other: EnhancedMonitoringPayload): boolean {
    return (
      this.instanceIdentifier === other.instanceIdentifier &&
      this.timestamp === other.timestamp
    );
  }
}
