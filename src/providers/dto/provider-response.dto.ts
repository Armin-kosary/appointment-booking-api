import { ApiProperty } from '@nestjs/swagger';

export class WorkingHourResponseDto {
  @ApiProperty({ minimum: 1, maximum: 7, description: 'ISO weekday' })
  weekday!: number;

  @ApiProperty({ example: 540, description: 'Minutes from midnight' })
  startMinute!: number;

  @ApiProperty({ example: 1020, description: 'Minutes from midnight' })
  endMinute!: number;
}

export class PublicServiceDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'General consultation' })
  title!: string;

  @ApiProperty({ example: 30 })
  durationMin!: number;

  @ApiProperty({ example: 250000, description: 'Price in Toman' })
  priceToman!: number;
}

export class ServiceDto extends PublicServiceDto {
  @ApiProperty()
  isActive!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class ProviderSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'Dr. Sara Ahmadi' })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  bio!: string | null;

  @ApiProperty({ type: String, nullable: true })
  address!: string | null;

  @ApiProperty({
    example: { fullName: 'Sara Ahmadi' },
    description: 'Account holder',
  })
  user!: { fullName: string };

  @ApiProperty({ type: [PublicServiceDto] })
  services!: PublicServiceDto[];
}

export class ProviderDetailDto extends ProviderSummaryDto {
  @ApiProperty({ type: [WorkingHourResponseDto] })
  workingHours!: WorkingHourResponseDto[];
}
