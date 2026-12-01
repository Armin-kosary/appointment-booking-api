import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({ example: 'clx1service' })
  @IsString()
  serviceId!: string;

  @ApiProperty({
    description: 'Start time as an ISO-8601 timestamp, preferably UTC',
    example: '2026-12-05T08:30:00.000Z',
  })
  @IsISO8601()
  startsAt!: string;

  @ApiPropertyOptional({ example: 'First visit', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class RescheduleBookingDto {
  @ApiProperty({
    description: 'New start time as an ISO-8601 timestamp',
    example: '2026-12-06T09:00:00.000Z',
  })
  @IsISO8601()
  startsAt!: string;
}
