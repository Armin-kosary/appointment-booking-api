import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class WorkingHourDto {
  @ApiProperty({
    minimum: 1,
    maximum: 7,
    description: 'ISO weekday: 1 = Monday ... 7 = Sunday',
    example: 6,
  })
  @IsInt()
  @Min(1)
  @Max(7)
  weekday!: number;

  @ApiProperty({
    minimum: 0,
    maximum: 1439,
    description: 'Minutes from midnight in APP_TIMEZONE',
    example: 540,
  })
  @IsInt()
  @Min(0)
  @Max(1439)
  startMinute!: number;

  @ApiProperty({
    minimum: 1,
    maximum: 1440,
    example: 1020,
  })
  @IsInt()
  @Min(1)
  @Max(1440)
  endMinute!: number;
}

export class ReplaceScheduleDto {
  @ApiProperty({
    type: [WorkingHourDto],
    description:
      'Complete weekly schedule. Replaces the previous one in a single transaction.',
    example: [
      { weekday: 6, startMinute: 540, endMinute: 1020 },
      { weekday: 7, startMinute: 540, endMinute: 1020 },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkingHourDto)
  hours!: WorkingHourDto[];
}
