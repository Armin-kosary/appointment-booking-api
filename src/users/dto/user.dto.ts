import { ApiProperty } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { PublicUser } from '../user.select.js';

export class UserDto implements PublicUser {
  @ApiProperty({ example: 'clx1abc2d0000abcd1234efgh' })
  id!: string;

  @ApiProperty({ example: 'sara@example.com' })
  email!: string;

  @ApiProperty({ example: 'Sara Ahmadi' })
  fullName!: string;

  @ApiProperty({ enum: Role, example: Role.CUSTOMER })
  role!: Role;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}
