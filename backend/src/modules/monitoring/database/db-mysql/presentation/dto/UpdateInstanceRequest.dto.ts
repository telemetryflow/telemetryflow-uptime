import { PartialType } from "@nestjs/swagger";
import { RegisterInstanceRequestDto } from "./RegisterInstanceRequest.dto";

export class UpdateInstanceRequestDto extends PartialType(
  RegisterInstanceRequestDto,
) {}
