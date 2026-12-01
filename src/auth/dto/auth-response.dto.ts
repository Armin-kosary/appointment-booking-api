import { ApiProperty } from '@nestjs/swagger';
import { UserDto } from '../../users/dto/user.dto.js';

export class AuthResponseDto {
  @ApiProperty({ type: UserDto })
  user!: UserDto;

  @ApiProperty({ description: 'Short-lived JWT for the Authorization header' })
  accessToken!: string;

  @ApiProperty({ description: 'Long-lived, rotating, opaque token' })
  refreshToken!: string;
}
