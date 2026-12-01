import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { DateTime } from 'luxon';
import { AppConfigService } from '../config/app-config.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SlotsResponseDto } from './dto/slots.dto.js';
import { generateSlots } from './slot-generator.js';

const MAX_DAYS_AHEAD = 60;

@Injectable()
export class SlotsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {}

  async getSlots(
    providerId: string,
    serviceId: string,
    date: string,
  ): Promise<SlotsResponseDto> {
    const day = this.parseDay(date);

    const provider = await this.prisma.providerProfile.findFirst({
      where: { id: providerId, isActive: true },
      select: {
        workingHours: {
          select: { weekday: true, startMinute: true, endMinute: true },
        },
      },
    });

    if (!provider) {
      throw new NotFoundException('Provider not found');
    }

    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, providerId, isActive: true },
      select: { durationMin: true },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    const dayStart = day.toUTC().toJSDate();
    const dayEnd = day.plus({ days: 1 }).toUTC().toJSDate();

    const bookings = await this.prisma.booking.findMany({
      where: {
        providerId,
        status: BookingStatus.CONFIRMED,
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { startsAt: true, endsAt: true },
    });

    const slots = generateSlots({
      date,
      timezone: this.config.timezone,
      durationMin: service.durationMin,
      stepMin: this.config.slotStepMinutes,
      windows: provider.workingHours,
      busy: bookings,
    });

    return {
      date,
      serviceId,
      timezone: this.config.timezone,
      slots,
    };
  }

  /**
   * True when `startsAt` lines up with a working window, respects the slot
   * step, and leaves enough room for the service duration. Availability
   * against other bookings is checked separately inside the write transaction.
   */
  async isOfferedStart(
    providerId: string,
    durationMin: number,
    startsAt: Date,
  ): Promise<boolean> {
    const provider = await this.prisma.providerProfile.findFirst({
      where: { id: providerId, isActive: true },
      select: {
        workingHours: {
          select: { weekday: true, startMinute: true, endMinute: true },
        },
      },
    });

    if (!provider) {
      return false;
    }

    const date = DateTime.fromJSDate(startsAt, {
      zone: this.config.timezone,
    }).toISODate();

    if (!date) {
      return false;
    }

    const candidates = generateSlots({
      date,
      timezone: this.config.timezone,
      durationMin,
      stepMin: this.config.slotStepMinutes,
      windows: provider.workingHours,
      busy: [],
      now: new Date(0),
    });

    return candidates.some(
      (slot) => slot.startsAt.getTime() === startsAt.getTime(),
    );
  }

  private parseDay(date: string): DateTime {
    const day = DateTime.fromISO(date, { zone: this.config.timezone }).startOf(
      'day',
    );

    if (!day.isValid) {
      throw new BadRequestException('date must be a valid YYYY-MM-DD value');
    }

    const today = DateTime.now().setZone(this.config.timezone).startOf('day');

    if (day < today) {
      throw new BadRequestException('date must not be in the past');
    }

    if (day > today.plus({ days: MAX_DAYS_AHEAD })) {
      throw new BadRequestException(
        `date must be within ${MAX_DAYS_AHEAD} days from today`,
      );
    }

    return day;
  }
}
