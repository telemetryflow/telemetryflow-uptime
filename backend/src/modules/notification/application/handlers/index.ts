export * from './SendNotification.handler';
export * from './CreateNotificationChannel.handler';
export * from './UpdateNotificationChannel.handler';
export * from './DeleteNotificationChannel.handler';
export * from './ListNotificationChannels.handler';
export * from './GetNotificationChannel.handler';
export * from './ListNotificationTemplates.handler';
export * from './GetNotificationTemplate.handler';

import { SendNotificationHandler } from './SendNotification.handler';
import { CreateNotificationChannelHandler } from './CreateNotificationChannel.handler';
import { UpdateNotificationChannelHandler } from './UpdateNotificationChannel.handler';
import { DeleteNotificationChannelHandler } from './DeleteNotificationChannel.handler';
import { ListNotificationChannelsHandler } from './ListNotificationChannels.handler';
import { GetNotificationChannelHandler } from './GetNotificationChannel.handler';
import { ListNotificationTemplatesHandler } from './ListNotificationTemplates.handler';
import { GetNotificationTemplateHandler } from './GetNotificationTemplate.handler';

export const NotificationHandlers = [
  SendNotificationHandler,
  CreateNotificationChannelHandler,
  UpdateNotificationChannelHandler,
  DeleteNotificationChannelHandler,
  ListNotificationChannelsHandler,
  GetNotificationChannelHandler,
  ListNotificationTemplatesHandler,
  GetNotificationTemplateHandler,
];
