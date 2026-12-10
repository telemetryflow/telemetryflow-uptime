import {
  IsOptional,
  IsString,
  IsUUID,
  IsArray,
  IsInt,
  Min,
  Max,
  MaxLength,
  ValidateNested,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class PostmortemTimelineEntryDto {
  @ApiProperty({ description: "ISO-8601 timestamp of the event" })
  @IsDateString()
  ts: string;

  @ApiProperty({ description: "Human-readable event description" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  event: string;
}

export class PostmortemActionItemDto {
  @ApiProperty({ description: "Action item description" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  item: string;

  @ApiPropertyOptional({ description: "Owner of the action item" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  owner?: string;

  @ApiPropertyOptional({ description: "Due date (ISO-8601)" })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ description: "Completion flag" })
  @IsOptional()
  @IsBoolean()
  done?: boolean;
}

export class CreatePostmortemRequestDto {
  @ApiProperty({
    description: "Alert instance (incident) ID to create the postmortem from",
  })
  @IsUUID()
  incidentId: string;
}

export class UpdatePostmortemRequestDto {
  @ApiPropertyOptional({ description: "Postmortem title", maxLength: 255 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ description: "Executive summary" })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  summary?: string;

  @ApiPropertyOptional({ description: "Business/system impact" })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  impact?: string;

  @ApiPropertyOptional({ description: "How the incident was detected" })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  detection?: string;

  @ApiPropertyOptional({ description: "Response / mitigation actions" })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  response?: string;

  @ApiPropertyOptional({ description: "Lessons learned" })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  lessonsLearned?: string;

  @ApiPropertyOptional({ description: "Timeline entries", type: [PostmortemTimelineEntryDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PostmortemTimelineEntryDto)
  timeline?: PostmortemTimelineEntryDto[];

  @ApiPropertyOptional({ description: "Action items", type: [PostmortemActionItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PostmortemActionItemDto)
  actionItems?: PostmortemActionItemDto[];
}

export class ToggleActionItemRequestDto {
  @ApiProperty({ description: "Index of the action item to toggle" })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000)
  index: number;
}

export class ListPostmortemsQueryDto {
  @ApiPropertyOptional({ description: "Page number (1-based)", default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    description: "Page size",
    default: 20,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;

  @ApiPropertyOptional({
    description: "Filter by status",
    enum: ["draft", "in_review", "published"],
  })
  @IsOptional()
  @IsIn(["draft", "in_review", "published"])
  status?: "draft" | "in_review" | "published";
}
