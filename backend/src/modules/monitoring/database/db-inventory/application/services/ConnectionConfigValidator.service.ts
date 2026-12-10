import { Injectable } from "@nestjs/common";
import { TypeMetadataRegistryService } from "./TypeMetadataRegistry.service";

export interface ValidationError {
  field: string;
  message: string;
}

@Injectable()
export class ConnectionConfigValidatorService {
  constructor(private readonly registry: TypeMetadataRegistryService) {}

  validate(type: string, config: Record<string, unknown>): ValidationError[] {
    const schema = this.registry.getConnectionSchema(type);
    const errors: ValidationError[] = [];

    for (const [field, def] of Object.entries(schema)) {
      const fieldDef = def as {
        type: string;
        required: boolean;
        secret?: boolean;
      };
      if (
        fieldDef.required &&
        (config[field] === undefined ||
          config[field] === null ||
          config[field] === "")
      ) {
        errors.push({ field, message: `${field} is required for ${type}` });
      }
    }

    return errors;
  }
}
