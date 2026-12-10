import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

/**
 * Response shape for the notification-template catalog consumed by the
 * "Notification Templates" settings page. Field names mirror the frontend
 * `NotificationTemplate` type so the UI can consume it without a mapping layer.
 */
export class NotificationTemplateResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: "Stable template key (e.g. welcome, password-reset)" })
  key: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ description: "auth | security | alert | uptime | report | billing" })
  category: string;

  @ApiProperty({ description: "Delivery channel: email | slack | webhook" })
  channel: string;

  @ApiProperty()
  subject: string;

  @ApiProperty({
    description:
      "Full template HTML for the preview pane. Populated on the detail endpoint (GET /templates/:idOrKey); empty string on the list endpoint, which omits the body for a lean payload.",
  })
  bodyPreview: string;

  @ApiProperty({ type: [String], description: "Interpolation tokens the template exposes" })
  tokens: string[];

  @ApiProperty()
  enabled: boolean;

  @ApiProperty()
  isDefault: boolean;

  @ApiProperty()
  locale: string;

  @ApiPropertyOptional({ nullable: true })
  updatedBy: string | null;

  @ApiProperty({ description: "Last time the template was edited (ISO)" })
  lastEditedAt: string;

  @ApiPropertyOptional({ nullable: true, description: "Last time it was sent (ISO) or null" })
  lastSentAt: string | null;

  @ApiProperty()
  timesSent: number;
}
