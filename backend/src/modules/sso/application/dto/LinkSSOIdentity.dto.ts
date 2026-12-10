import { IsString, IsEmail, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LinkSSOIdentityDto {
  @ApiProperty({ description: 'The user ID to link the SSO identity to' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    description: 'The SSO provider name (e.g. google, github, microsoft)',
    example: 'google',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  provider: string;

  @ApiProperty({
    description: "The user's unique ID at the provider",
    example: '1234567890',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  externalId: string;

  @ApiProperty({
    description: "The user's email address returned by the provider",
    example: 'user@example.com',
  })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({
    description: "The user's display name returned by the provider",
    example: 'Jane Doe',
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  displayName?: string | null;
}

export class SSOIdentityResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  provider: string;

  @ApiProperty()
  externalId: string;

  @ApiProperty()
  email: string;

  @ApiPropertyOptional()
  displayName: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
