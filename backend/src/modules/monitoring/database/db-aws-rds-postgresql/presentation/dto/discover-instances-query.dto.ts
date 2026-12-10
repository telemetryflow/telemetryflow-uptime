import {
  IsUUID,
} from 'class-validator';

export class DiscoverInstancesQueryDto {
  @IsUUID()
  credentialId: string;
}
