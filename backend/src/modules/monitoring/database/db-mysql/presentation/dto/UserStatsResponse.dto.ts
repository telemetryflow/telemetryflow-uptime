import { ApiProperty } from "@nestjs/swagger";

/**
 * User statistics row
 */
export class UserStatsRow {
  @ApiProperty({
    description: "Username",
    example: "app_user",
  })
  user: string;

  @ApiProperty({
    description: "Total connections established",
    example: 15234,
  })
  totalConnections: number;

  @ApiProperty({
    description: "Current concurrent connections",
    example: 8,
  })
  concurrentConnections: number;

  @ApiProperty({
    description: "CPU time consumed (seconds)",
    example: 15234.56,
  })
  cpuTime: number;

  @ApiProperty({
    description: "Total rows read",
    example: 152345234,
  })
  rowsRead: number;

  @ApiProperty({
    description: "Total rows written/modified",
    example: 234234,
  })
  rowsWritten: number;

  @ApiProperty({
    description: "Busy time (seconds)",
    example: 12345.67,
  })
  busyTime: number;

  @ApiProperty({
    description: "Number of SELECT commands executed",
    example: 1234567,
  })
  selectCommands: number;

  @ApiProperty({
    description: "Number of UPDATE/DELETE/INSERT commands executed",
    example: 23456,
  })
  updateCommands: number;

  @ApiProperty({
    description: "Number of other commands executed",
    example: 1234,
  })
  otherCommands: number;
}

/**
 * Pagination metadata
 */
export class UserStatsPagination {
  @ApiProperty({
    description: "Total number of users",
    example: 45,
  })
  total: number;

  @ApiProperty({
    description: "Current page number (1-indexed)",
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: "Page size",
    example: 50,
  })
  pageSize: number;

  @ApiProperty({
    description: "Total number of pages",
    example: 1,
  })
  totalPages: number;
}

/**
 * User statistics response
 * Requires userstat plugin to be enabled in MariaDB
 */
export class UserStatsResponseDto {
  @ApiProperty({
    description: "List of user statistics",
    type: [UserStatsRow],
  })
  users: UserStatsRow[];

  @ApiProperty({
    description: "Pagination metadata",
    type: UserStatsPagination,
  })
  pagination: UserStatsPagination;
}
