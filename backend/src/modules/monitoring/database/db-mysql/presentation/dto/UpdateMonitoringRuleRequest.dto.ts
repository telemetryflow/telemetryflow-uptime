import { PartialType } from "@nestjs/swagger";
import { CreateMonitoringRuleRequestDto } from "./CreateMonitoringRuleRequest.dto";

export class UpdateMonitoringRuleRequestDto extends PartialType(
  CreateMonitoringRuleRequestDto,
) {}
