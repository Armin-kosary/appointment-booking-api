import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateServiceDto } from './dto/create-service.dto.js';
import type { ProviderDetailDto, ProviderSummaryDto } from './dto/provider-response.dto.js';
import type { ReplaceScheduleDto } from './dto/replace-schedule.dto.js';
import type { UpdateServiceDto } from './dto/update-service.dto.js';
import {
  providerDetailSelect,
  providerSummarySelect,
  serviceSelect,
} from './provider.select.js';
import { findScheduleConflict } from './schedule.util.js';

@Injectable()
export class ProvidersService {
  constructor(private readonly prisma: PrismaService) {}

  listActive(): Promise<ProviderSummaryDto[]> {
    return this.prisma.providerProfile.findMany({
      where: { isActive: true },
      select: providerSummarySelect,
      orderBy: { title: 'asc' },
    });
  }

  async findDetail(providerId: string): Promise<ProviderDetailDto> {
    const provider = await this.prisma.providerProfile.findFirst({
      where: { id: providerId, isActive: true },
      select: providerDetailSelect,
    });

    if (!provider) {
      throw new NotFoundException('Provider not found');
    }

    return provider;
  }

  async listMyServices(userId: string) {
    const profile = await this.getProfileForUser(userId);

    return this.prisma.service.findMany({
      where: { providerId: profile.id },
      select: serviceSelect,
      orderBy: { createdAt: 'asc' },
    });
  }

  async createService(userId: string, dto: CreateServiceDto) {
    const profile = await this.getProfileForUser(userId);

    return this.prisma.service.create({
      data: {
        title: dto.title,
        durationMin: dto.durationMin,
        priceToman: dto.priceToman,
        providerId: profile.id,
      },
      select: serviceSelect,
    });
  }

  async updateService(
    userId: string,
    serviceId: string,
    dto: UpdateServiceDto,
  ) {
    const profile = await this.getProfileForUser(userId);
    await this.requireOwnedService(profile.id, serviceId);

    return this.prisma.service.update({
      where: { id: serviceId },
      data: dto,
      select: serviceSelect,
    });
  }

  async deactivateService(userId: string, serviceId: string) {
    const profile = await this.getProfileForUser(userId);
    await this.requireOwnedService(profile.id, serviceId);

    return this.prisma.service.update({
      where: { id: serviceId },
      data: { isActive: false },
      select: serviceSelect,
    });
  }

  async getSchedule(userId: string) {
    const profile = await this.getProfileForUser(userId);

    return this.prisma.workingHour.findMany({
      where: { providerId: profile.id },
      select: { weekday: true, startMinute: true, endMinute: true },
      orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
    });
  }

  async replaceSchedule(userId: string, dto: ReplaceScheduleDto) {
    const conflict = findScheduleConflict(dto.hours);

    if (conflict) {
      throw new BadRequestException(conflict);
    }

    const profile = await this.getProfileForUser(userId);

    await this.prisma.$transaction(async (tx) => {
      await tx.workingHour.deleteMany({ where: { providerId: profile.id } });

      if (dto.hours.length > 0) {
        await tx.workingHour.createMany({
          data: dto.hours.map((hour) => ({
            providerId: profile.id,
            weekday: hour.weekday,
            startMinute: hour.startMinute,
            endMinute: hour.endMinute,
          })),
        });
      }
    });

    return this.getSchedule(userId);
  }

  private async getProfileForUser(userId: string) {
    const profile = await this.prisma.providerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new ForbiddenException(
        'This account does not have a provider profile',
      );
    }

    return profile;
  }

  private async requireOwnedService(providerId: string, serviceId: string) {
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, providerId },
      select: { id: true },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }
  }
}
