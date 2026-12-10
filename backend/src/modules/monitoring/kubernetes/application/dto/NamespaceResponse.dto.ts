import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class NamespaceResponseDto {
  @ApiProperty({ description: "Namespace ID" })
  id: string;

  @ApiProperty({ description: "Cluster ID" })
  clusterId: string;

  @ApiProperty({ description: "Namespace name" })
  name: string;

  @ApiPropertyOptional({ description: "Namespace UID" })
  uid?: string;

  @ApiProperty({ description: "Namespace status", example: "Active" })
  status: string;

  @ApiProperty({
    description: "Labels",
    type: "object",
    additionalProperties: true,
  })
  labels: Record<string, string>;

  @ApiProperty({
    description: "Annotations",
    type: "object",
    additionalProperties: true,
  })
  annotations: Record<string, string>;

  @ApiProperty({ description: "Created timestamp" })
  createdAt: Date;

  @ApiProperty({ description: "Updated timestamp" })
  updatedAt: Date;
}
