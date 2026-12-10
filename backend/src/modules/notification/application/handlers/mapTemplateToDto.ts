import { NotificationTemplateEntity } from "../../infrastructure/entities/NotificationTemplate.entity";
import { NotificationTemplateResponseDto } from "../dto/NotificationTemplateResponse.dto";

/**
 * Map a persisted notification template to the catalog response shape the
 * "Notification Templates" page consumes. `bodyPreview` carries the full
 * template HTML for the detail/preview response; the list query omits the
 * `body` column for a lean payload, so `bodyPreview` is an empty string there
 * (the preview pane fetches the full body per-template on demand).
 */
export function mapTemplateToDto(
  entity: NotificationTemplateEntity,
): NotificationTemplateResponseDto {
  const variables = Array.isArray(entity.variables)
    ? (entity.variables as string[])
    : [];

  return {
    id: entity.id,
    key: entity.templateKey ?? entity.id,
    name: entity.name,
    category: entity.category ?? "auth",
    channel: entity.type,
    subject: entity.subject,
    bodyPreview: entity.body ?? "",
    tokens: variables,
    enabled: entity.enabled,
    isDefault: entity.isDefault ?? false,
    locale: entity.locale ?? "en",
    updatedBy: entity.updatedBy ?? null,
    lastEditedAt: (entity.updatedAt ?? new Date()).toISOString(),
    lastSentAt: entity.lastSentAt ? entity.lastSentAt.toISOString() : null,
    timesSent: entity.timesSent ?? 0,
  };
}
