import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { CreateMonitorCommand } from "../commands";
import {
  IMonitorRepository,
  MONITOR_REPOSITORY,
} from "../../domain/repositories/IUptimeRepository";
import {
  Monitor,
  MonitorType,
  HttpMethod,
  HttpConfig,
} from "../../domain/aggregates/Monitor";

@CommandHandler(CreateMonitorCommand)
export class CreateMonitorHandler
  implements ICommandHandler<CreateMonitorCommand>
{
  private readonly logger = new Logger(CreateMonitorHandler.name);

  constructor(
    @Inject(MONITOR_REPOSITORY)
    private readonly monitorRepository: IMonitorRepository,
  ) {}

  async execute(command: CreateMonitorCommand): Promise<Monitor> {
    this.logger.debug(`Creating monitor: name=${command.name}, url=${command.url}, org=${command.organizationId}`);

    const httpConfig: HttpConfig | undefined = command.httpConfig
      ? {
          method:
            (command.httpConfig.method as HttpMethod) || HttpMethod.GET,
          headers: command.httpConfig.headers,
          body: command.httpConfig.body,
          acceptedStatusCodes: command.httpConfig.acceptedStatusCodes,
          maxRedirects: command.httpConfig.maxRedirects,
          ignoreTlsErrors: command.httpConfig.ignoreTlsErrors,
        }
      : command.type === MonitorType.HTTP || command.type === MonitorType.HTTPS
        ? { method: HttpMethod.GET }
        : undefined;

    const monitorProps = {
      id: uuidv4(),
      name: command.name,
      url: command.url,
      type: command.type || MonitorType.HTTP,
      interval: command.interval ?? 60,
      timeout: command.timeout ?? 30,
      retries: command.retries ?? 3,
      retryInterval: 10,
      isActive: true,
      description: command.description,
      httpConfig,
      sslConfig: command.sslConfig
        ? { expiryDaysWarning: command.sslConfig.expiryDaysWarning }
        : undefined,
      notificationConfig: command.notificationChannels?.length
        ? {
            channels: command.notificationChannels,
            alertAfterDownCount: 1,
            notifyOnRecovery: true,
          }
        : undefined,
      tags: command.tags || [],
      groupId: command.groupId,
      organizationId: command.organizationId,
      metadata: command.metadata,
    };
    
    this.logger.debug(`Monitor props: id=${monitorProps.id}, type=${monitorProps.type}`);

    const monitor = Monitor.create(monitorProps);

    await this.monitorRepository.save(monitor);

    this.logger.log(`Monitor created: id=${monitor.id}, name=${monitor.name}`);

    return monitor;
  }
}
