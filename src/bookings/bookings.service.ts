import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
import type { AuthUser } from '../common/auth-user.js';
import { buildPageMeta } from '../common/dto/pagination.dto.js';
import { AppConfigService } from '../config/app-config.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SlotsService } from '../slots/slots.service.js';
import {
  canAccessBooking,
  canChangeBooking,
  isAdmin,
  isProviderOf,
  type BookingActor,
  type BookingFacts,
} from './booking-policy.js';
import { bookingSelect } from './booking.select.js';
import type {
  BookingDto,
  PaginatedBookingsDto,
} from './dto/booking-response.dto.js';
import type { IncomingBookingsQueryDto, MyBookingsQueryDto } from './dto/booking-query.dto.js';
import type { CreateBookingDto, RescheduleBookingDto } from './dto/create-booking.dto.js';

interface BookingFactsWithService extends BookingFacts {
  id: string;
  providerId: string;
  serviceId: string;
  durationMin: number;
}

const UNIQUE_OR_SERIALIZATION_CONFLICT = new Set(['P2002', 'P2034']);

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly slots: SlotsService,
  ) {}

  async create(actor: AuthUser, dto: CreateBookingDto): Promise<BookingDto> {
    const startsAt = this.parseInstant(dto.startsAt);

    if (startsAt.getTime() <= Date.now()) {
      throw new BadRequestException('startsAt must be in the future');
    }

    const service = await this.prisma.service.findFirst({
      where: { id: dto.serviceId, isActive: true },
      select: {
        id: true,
        providerId: true,
        durationMin: true,
        provider: { select: { userId: true, isActive: true } },
      },
    });

    if (!service || !service.provider.isActive) {
      throw new NotFoundException('Service not found');
    }

    if (service.provider.userId === actor.id) {
      throw new BadRequestException('You cannot book your own service');
    }

    const offered = await this.slots.isOfferedStart(
      service.providerId,
      service.durationMin,
      startsAt,
    );

    if (!offered) {
      throw new BadRequestException(
        'startsAt does not line up with an available slot for this service',
      );
    }

    const endsAt = new Date(
      startsAt.getTime() + service.durationMin * 60 * 1000,
    );
    const slotKey = this.buildSlotKey(service.providerId, startsAt);

    return this.withConflictHandling(async () =>
      this.prisma.$transaction(
        async (tx) => {
          const clash = await tx.booking.findFirst({
            where: {
              providerId: service.providerId,
              status: BookingStatus.CONFIRMED,
              startsAt: { lt: endsAt },
              endsAt: { gt: startsAt },
            },
            select: { id: true },
          });

          if (clash) {
            throw new ConflictException(
              'That time is already booked. Please pick another slot',
            );
          }

          return tx.booking.create({
            data: {
              customerId: actor.id,
              providerId: service.providerId,
              serviceId: service.id,
              startsAt,
              endsAt,
              slotKey,
              note: dto.note?.trim() || null,
            },
            select: bookingSelect,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
    );
  }

  async listMine(
    actor: AuthUser,
    query: MyBookingsQueryDto,
  ): Promise<PaginatedBookingsDto> {
    const where: Prisma.BookingWhereInput = {
      customerId: actor.id,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        select: bookingSelect,
        orderBy: { startsAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return { items, meta: buildPageMeta(query.page, query.limit, total) };
  }

  async listIncoming(
    actor: AuthUser,
    query: IncomingBookingsQueryDto,
  ): Promise<PaginatedBookingsDto> {
    const profile = await this.prisma.providerProfile.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });

    if (!profile) {
      throw new ForbiddenException(
        'This account does not have a provider profile',
      );
    }

    const where: Prisma.BookingWhereInput = {
      providerId: profile.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.date ? { startsAt: this.dayRange(query.date) } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        select: bookingSelect,
        orderBy: { startsAt: query.date ? 'asc' : 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return { items, meta: buildPageMeta(query.page, query.limit, total) };
  }

  async findOne(actor: AuthUser, id: string): Promise<BookingDto> {
    const facts = await this.loadFacts(id);
    this.assertCanAccess(facts, actor);
    return this.fetchBooking(id);
  }

  async cancel(actor: AuthUser, id: string): Promise<BookingDto> {
    const facts = await this.loadFacts(id);
    this.assertCanAccess(facts, actor);

    if (!canChangeBooking(facts, actor, new Date(), this.cancellationWindow)) {
      throw new ConflictException(
        `Only confirmed bookings can be cancelled, and customers must cancel at least ${this.cancellationWindow} hours in advance`,
      );
    }

    // The status is part of the WHERE clause so two concurrent cancels cannot
    // both succeed.
    const result = await this.prisma.booking.updateMany({
      where: { id, status: BookingStatus.CONFIRMED },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date(),
        slotKey: null,
      },
    });

    if (result.count === 0) {
      throw new ConflictException('This booking is no longer active');
    }

    return this.fetchBooking(id);
  }

  async reschedule(
    actor: AuthUser,
    id: string,
    dto: RescheduleBookingDto,
  ): Promise<BookingDto> {
    const facts = await this.loadFacts(id);
    this.assertCanAccess(facts, actor);

    if (!canChangeBooking(facts, actor, new Date(), this.cancellationWindow)) {
      throw new ConflictException(
        `Only confirmed bookings can be rescheduled, and customers must reschedule at least ${this.cancellationWindow} hours in advance`,
      );
    }

    const startsAt = this.parseInstant(dto.startsAt);

    if (startsAt.getTime() <= Date.now()) {
      throw new BadRequestException('startsAt must be in the future');
    }

    const offered = await this.slots.isOfferedStart(
      facts.providerId,
      facts.durationMin,
      startsAt,
    );

    if (!offered) {
      throw new BadRequestException(
        'startsAt does not line up with an available slot for this service',
      );
    }

    const endsAt = new Date(
      startsAt.getTime() + facts.durationMin * 60 * 1000,
    );
    const slotKey = this.buildSlotKey(facts.providerId, startsAt);

    return this.withConflictHandling(async () =>
      this.prisma.$transaction(
        async (tx) => {
          const clash = await tx.booking.findFirst({
            where: {
              id: { not: id },
              providerId: facts.providerId,
              status: BookingStatus.CONFIRMED,
              startsAt: { lt: endsAt },
              endsAt: { gt: startsAt },
            },
            select: { id: true },
          });

          if (clash) {
            throw new ConflictException(
              'The new time is already booked. Please pick another slot',
            );
          }

          return tx.booking.update({
            where: { id },
            data: { startsAt, endsAt, slotKey },
            select: bookingSelect,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
    );
  }

  async complete(actor: AuthUser, id: string): Promise<BookingDto> {
    const facts = await this.loadFacts(id);
    this.assertCanAccess(facts, actor);

    if (!isAdmin(actor) && !isProviderOf(facts, actor)) {
      throw new ForbiddenException(
        'Only the assigned provider or an admin can complete a booking',
      );
    }

    if (facts.status !== BookingStatus.CONFIRMED) {
      throw new ConflictException('Only confirmed bookings can be completed');
    }

    if (facts.startsAt.getTime() > Date.now()) {
      throw new ConflictException(
        'A booking cannot be completed before it starts',
      );
    }

    const result = await this.prisma.booking.updateMany({
      where: { id, status: BookingStatus.CONFIRMED },
      data: { status: BookingStatus.COMPLETED },
    });

    if (result.count === 0) {
      throw new ConflictException('This booking is no longer active');
    }

    return this.fetchBooking(id);
  }

  private get cancellationWindow(): number {
    return this.config.cancellationWindowHours;
  }

  private async loadFacts(id: string): Promise<BookingFactsWithService> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      select: {
        id: true,
        customerId: true,
        status: true,
        startsAt: true,
        providerId: true,
        serviceId: true,
        service: { select: { durationMin: true } },
        provider: { select: { userId: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return {
      id: booking.id,
      customerId: booking.customerId,
      providerUserId: booking.provider.userId,
      providerId: booking.providerId,
      serviceId: booking.serviceId,
      durationMin: booking.service.durationMin,
      status: booking.status,
      startsAt: booking.startsAt,
    };
  }

  private assertCanAccess(facts: BookingFacts, actor: BookingActor): void {
    if (!canAccessBooking(facts, actor)) {
      // 404 rather than 403 so the API does not reveal that the booking exists.
      throw new NotFoundException('Booking not found');
    }
  }

  private fetchBooking(id: string): Promise<BookingDto> {
    return this.prisma.booking.findUniqueOrThrow({
      where: { id },
      select: bookingSelect,
    });
  }

  private parseInstant(value: string): Date {
    const instant = DateTime.fromISO(value, { setZone: true });

    if (!instant.isValid) {
      throw new BadRequestException(
        'startsAt must be a valid ISO-8601 timestamp',
      );
    }

    return instant.toUTC().toJSDate();
  }

  private dayRange(date: string): { gte: Date; lt: Date } {
    const day = DateTime.fromISO(date, {
      zone: this.config.timezone,
    }).startOf('day');

    if (!day.isValid) {
      throw new BadRequestException('date must be a valid YYYY-MM-DD value');
    }

    return {
      gte: day.toUTC().toJSDate(),
      lt: day.plus({ days: 1 }).toUTC().toJSDate(),
    };
  }

  private buildSlotKey(providerId: string, startsAt: Date): string {
    return `${providerId}:${startsAt.toISOString()}`;
  }

  private async withConflictHandling<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        UNIQUE_OR_SERIALIZATION_CONFLICT.has(error.code)
      ) {
        throw new ConflictException(
          'That time was just booked by someone else. Please pick another slot',
        );
      }

      throw error;
    }
  }
}
