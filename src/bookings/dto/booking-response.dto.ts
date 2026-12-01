import { ApiProperty } from '@nestjs/swagger';
import { BookingStatus } from '@prisma/client';
import { PageMetaDto } from '../../common/dto/pagination.dto.js';
import { PublicServiceDto } from '../../providers/dto/provider-response.dto.js';

export class BookingProviderDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'Dr. Sara Ahmadi' })
  title!: string;
}

export class BookingDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  startsAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  endsAt!: Date;

  @ApiProperty({ enum: BookingStatus })
  status!: BookingStatus;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  cancelledAt!: Date | null;

  @ApiProperty({ type: PublicServiceDto })
  service!: PublicServiceDto;

  @ApiProperty({ type: BookingProviderDto })
  provider!: BookingProviderDto;
}

export class PaginatedBookingsDto {
  @ApiProperty({ type: [BookingDto] })
  items!: BookingDto[];

  @ApiProperty({ type: PageMetaDto })
  meta!: PageMetaDto;
}
