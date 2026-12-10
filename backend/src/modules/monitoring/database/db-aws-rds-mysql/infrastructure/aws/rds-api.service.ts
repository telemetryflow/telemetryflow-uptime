import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory } from "./aws-client.factory";

@Injectable()
export class RdsApiService {
  private readonly logger = new Logger(RdsApiService.name);

  constructor(private readonly clientFactory: AwsClientFactory) {}

  async describeInstances(credential: any, engineFilter?: string): Promise<any[]> {
    const client = await this.clientFactory.getRdsClient(credential);
    const { DescribeDBInstancesCommand } = await import("@aws-sdk/client-rds");

    const filters: any[] = [];
    if (engineFilter) {
      filters.push({ Name: "engine", Values: engineFilter.split(",") });
    }

    const response = await client.send(new DescribeDBInstancesCommand({ Filters: filters }));
    return response.DBInstances ?? [];
  }

  async describeEvents(credential: any, dbInstanceIdentifier: string, startTime: Date, endTime: Date): Promise<any[]> {
    const client = await this.clientFactory.getRdsClient(credential);
    const { DescribeEventsCommand } = await import("@aws-sdk/client-rds");

    const response = await client.send(new DescribeEventsCommand({
      SourceType: "db-instance",
      SourceIdentifier: dbInstanceIdentifier,
      StartTime: startTime,
      EndTime: endTime,
    }));

    return response.Events ?? [];
  }

  async downloadLogFilePortion(credential: any, dbInstanceIdentifier: string, logFileName: string, marker?: string): Promise<any> {
    const client = await this.clientFactory.getRdsClient(credential);
    const { DownloadDBLogFilePortionCommand } = await import("@aws-sdk/client-rds");

    return client.send(new DownloadDBLogFilePortionCommand({
      DBInstanceIdentifier: dbInstanceIdentifier,
      LogFileName: logFileName,
      Marker: marker,
    }));
  }

  parseSlowQueryLog(rawLog: string): any[] {
    const entries: any[] = [];
    const lines = rawLog.split("\n");
    let current: any = null;

    for (const line of lines) {
      if (line.startsWith("# Time:")) {
        if (current) entries.push(current);
        current = { timestamp: line.replace("# Time:", "").trim(), queryText: "", queryTime: 0, lockTime: 0, rowsExamined: 0, rowsSent: 0 };
      } else if (line.startsWith("# Query_time:") && current) {
        const parts = line.match(/Query_time:\s*([\d.]+)\s*Lock_time:\s*([\d.]+)\s*Rows_sent:\s*(\d+)\s*Rows_examined:\s*(\d+)/);
        if (parts) {
          current.queryTime = parseFloat(parts[1]);
          current.lockTime = parseFloat(parts[2]);
          current.rowsSent = parseInt(parts[3]);
          current.rowsExamined = parseInt(parts[4]);
        }
      } else if (line.startsWith("# User@Host:") && current) {
        const userMatch = line.match(/User@Host:\s*(\S+)/);
        current.user = userMatch?.[1] ?? "unknown";
      } else if (current && !line.startsWith("#") && line.trim()) {
        current.queryText += (current.queryText ? "\n" : "") + line.trim();
      }
    }

    if (current) entries.push(current);
    return entries;
  }
}
