import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  MinLength,
} from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @ApiProperty({ example: 'sara@example.com' })
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'S3curePass!', minLength: 8, maxLength: 72 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @ApiProperty({ example: 'Sara Ahmadi' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 80)
  fullName!: string;

  @ApiPropertyOptional({
    enum: [Role.CUSTOMER, Role.PROVIDER],
    default: Role.CUSTOMER,
    description:
      'Admins can only be created by seeding. Self-registration is limited to customers and providers.',
  })
  @IsOptional()
  @IsIn([Role.CUSTOMER, Role.PROVIDER])
  role: Role = Role.CUSTOMER;

  @ApiPropertyOptional({
    example: 'Dr. Sara Ahmadi',
    description:
      'Public profile title. Only used when registering as a provider.',
  })
  @IsOptional()
  @IsString()
  @Length(2, 80)
  providerTitle?: string;
}
