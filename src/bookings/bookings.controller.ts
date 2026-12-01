import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { AuthUser } from '../common/auth-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { BookingsService } from './bookings.service.js';
import {
  IncomingBookingsQueryDto,
  MyBookingsQueryDto,
} from './dto/booking-query.dto.js';
import {
  BookingDto,
  PaginatedBookingsDto,
} from './dto/booking-response.dto.js';
import {
  CreateBookingDto,
  RescheduleBookingDto,
} from './dto/create-booking.dto.js';

@ApiTags('bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @Roles(Role.CUSTOMER, Role.ADMIN)
  @ApiOperation({ summary: 'Book an available slot' })
  @ApiCreatedResponse({ type: BookingDto })
  @ApiConflictResponse({ description: 'The slot is already taken' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingDto> {
    return this.bookingsService.create(user, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'List the bookings of the current customer' })
  @ApiOkResponse({ type: PaginatedBookingsDto })
  listMine(
    @CurrentUser() user: AuthUser,
    @Query() query: MyBookingsQueryDto,
  ): Promise<PaginatedBookingsDto> {
    return this.bookingsService.listMine(user, query);
  }

  @Get('incoming')
  @Roles(Role.PROVIDER)
  @ApiOperation({ summary: 'List bookings assigned to the provider' })
  @ApiOkResponse({ type: PaginatedBookingsDto })
  @ApiForbiddenResponse()
  listIncoming(
    @CurrentUser() user: AuthUser,
    @Query() query: IncomingBookingsQueryDto,
  ): Promise<PaginatedBookingsDto> {
    return this.bookingsService.listIncoming(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one booking' })
  @ApiParam({ name: 'id', description: 'Booking id' })
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse()
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<BookingDto> {
    return this.bookingsService.findOne(user, id);
  }

  @Patch(':id/reschedule')
  @ApiOperation({ summary: 'Move a booking to another slot' })
  @ApiOkResponse({ type: BookingDto })
  @ApiConflictResponse()
  reschedule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: RescheduleBookingDto,
  ): Promise<BookingDto> {
    return this.bookingsService.reschedule(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a booking' })
  @ApiOkResponse({ type: BookingDto })
  @ApiConflictResponse()
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<BookingDto> {
    return this.bookingsService.cancel(user, id);
  }

  @Post(':id/complete')
  @Roles(Role.PROVIDER, Role.ADMIN)
  @HttpCode(200)
  @ApiOperation({ summary: 'Mark a started booking as completed' })
  @ApiOkResponse({ type: BookingDto })
  @ApiConflictResponse()
  complete(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<BookingDto> {
    return this.bookingsService.complete(user, id);
  }
}
