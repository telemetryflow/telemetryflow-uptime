import { ApiProperty } from "@nestjs/swagger";

export class PerconaUserStatsRow {
  @ApiProperty({ description: "Database user name", example: "app_user" })
  user: string;

  @ApiProperty({ description: "Total connections from this user", example: 1523 })
  totalConnections: number;

  @ApiProperty({ description: "Current concurrent connections", example: 5 })
  concurrentConnections: number;

  @ApiProperty({ description: "CPU time consumed (seconds)", example: 42.5 })
  cpuTime: number;

  @ApiProperty({ description: "Rows read by this user", example: 250000 })
  rowsRead: number;

  @ApiProperty({ description: "Rows written by this user", example: 12000 })
  rowsWritten: number;

  @ApiProperty({ description: "Busy time (seconds)", example: 15.3 })
  busyTime: number;

  @ApiProperty({ description: "SELECT commands executed", example: 8500 })
  selectCommands: number;

  @ApiProperty({ description: "UPDATE commands executed", example: 3200 })
  updateCommands: number;

  @ApiProperty({ description: "Empty queries executed", example: 120 })
  emptyQueries: number;
}

export class PerconaUserStatsResponseDto {
  @ApiProperty({ description: "User statistics rows", type: [PerconaUserStatsRow] })
  users: PerconaUserStatsRow[];

  @ApiProperty({ description: "Total number of users", example: 5 })
  total: number;

  @ApiProperty({ description: "Current page number", example: 1 })
  page: number;

  @ApiProperty({ description: "Page size", example: 50 })
  pageSize: number;
}
