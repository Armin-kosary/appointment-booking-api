import { ApiProperty } from '@nestjs/swagger';
import { Matches, IsString, MinLength } from 'class-validator';

export class SlotsQueryDto {
  @ApiProperty({ description: 'Service to book', example: 'clx1service' })
  @IsString()
  @MinLength(1)
  serviceId!: string;

  @ApiProperty({
    description: 'Date in the provider timezone (YYYY-MM-DD)',
    example: '2026-12-05',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must use the YYYY-MM-DD format',
  })
  date!: string;
}

export class SlotDto {
  @ApiProperty({ type: String, format: 'date-time' })
  startsAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  endsAt!: Date;
}

export class SlotsResponseDto {
  @ApiProperty({ example: '2026-12-05' })
  date!: string;

  @ApiProperty()
  serviceId!: string;

  @ApiProperty({ example: 'Asia/Tehran' })
  timezone!: string;

  @ApiProperty({ type: [SlotDto] })
  slots!: SlotDto[];
}
