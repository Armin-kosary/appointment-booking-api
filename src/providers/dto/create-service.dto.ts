import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateServiceDto {
  @ApiProperty({ example: 'General consultation' })
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  title!: string;

  @ApiProperty({ example: 30, minimum: 5, maximum: 480 })
  @IsInt()
  @Min(5)
  @Max(480)
  durationMin!: number;

  @ApiProperty({ example: 250000, minimum: 0 })
  @IsInt()
  @Min(0)
  priceToman!: number;
}
