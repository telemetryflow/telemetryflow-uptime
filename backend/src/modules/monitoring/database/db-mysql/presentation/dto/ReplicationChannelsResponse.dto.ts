import { ApiProperty } from "@nestjs/swagger";

/**
 * Replication channel status
 */
export class ReplicationChannel {
  @ApiProperty({
    description: "Channel name (empty string for default channel)",
    example: "master-1",
  })
  name: string;

  @ApiProperty({
    description: "Whether IO thread is running",
    example: true,
  })
  ioRunning: boolean;

  @ApiProperty({
    description: "Whether SQL thread is running",
    example: true,
  })
  sqlRunning: boolean;

  @ApiProperty({
    description: "Replication lag in seconds",
    example: 0,
  })
  lagSeconds: number;

  @ApiProperty({
    description: "Current GTID position",
    example: "0-1-15234",
  })
  gtidPos: string;

  @ApiProperty({
    description: "Last error message (empty if no error)",
    example: "",
  })
  lastError: string;

  @ApiProperty({
    description: "Number of retried transactions",
    example: 0,
  })
  retriedTransactions: number;

  @ApiProperty({
    description: "IO thread state",
    example: "Waiting for master to send event",
  })
  ioState: string;

  @ApiProperty({
    description: "SQL thread state",
    example: "Slave has read all relay log; waiting for more updates",
  })
  sqlState: string;

  @ApiProperty({
    description: "Master host",
    example: "master1.example.com",
  })
  masterHost: string;

  @ApiProperty({
    description: "Master port",
    example: 3306,
  })
  masterPort: number;

  @ApiProperty({
    description: "Master server ID",
    example: 1,
  })
  masterServerId: number;

  @ApiProperty({
    description: "Connection name for multi-source replication",
    example: "master-1",
  })
  connectionName: string;
}

/**
 * Replication channels response
 * MariaDB supports multi-source replication with multiple channels
 */
export class ReplicationChannelsResponseDto {
  @ApiProperty({
    description: "List of replication channels",
    type: [ReplicationChannel],
  })
  channels: ReplicationChannel[];

  @ApiProperty({
    description: "Total number of channels",
    example: 2,
  })
  total: number;

  @ApiProperty({
    description: "Number of channels with both IO and SQL running",
    example: 2,
  })
  healthyChannels: number;

  @ApiProperty({
    description: "Number of channels with errors or stopped threads",
    example: 0,
  })
  unhealthyChannels: number;

  @ApiProperty({
    description: "Maximum lag across all channels (seconds)",
    example: 0,
  })
  maxLagSeconds: number;

  @ApiProperty({
    description: "Whether any channel has errors",
    example: false,
  })
  hasErrors: boolean;
}
