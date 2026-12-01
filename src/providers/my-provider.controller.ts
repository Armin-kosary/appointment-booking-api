import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { CreateServiceDto } from './dto/create-service.dto.js';
import {
  ServiceDto,
  WorkingHourResponseDto,
} from './dto/provider-response.dto.js';
import { ReplaceScheduleDto } from './dto/replace-schedule.dto.js';
import { UpdateServiceDto } from './dto/update-service.dto.js';
import { ProvidersService } from './providers.service.js';

@ApiTags('providers')
@ApiBearerAuth()
@Roles(Role.PROVIDER)
@Controller('providers/me')
export class MyProviderController {
  constructor(private readonly providersService: ProvidersService) {}

  @Get('services')
  @ApiOperation({ summary: 'List the services of the authenticated provider' })
  @ApiOkResponse({ type: [ServiceDto] })
  listServices(@CurrentUser('id') userId: string) {
    return this.providersService.listMyServices(userId);
  }

  @Post('services')
  @ApiOperation({ summary: 'Create a service' })
  @ApiCreatedResponse({ type: ServiceDto })
  @ApiForbiddenResponse()
  createService(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateServiceDto,
  ) {
    return this.providersService.createService(userId, dto);
  }

  @Patch('services/:serviceId')
  @ApiOperation({ summary: 'Update or toggle a service' })
  @ApiOkResponse({ type: ServiceDto })
  @ApiNotFoundResponse()
  updateService(
    @CurrentUser('id') userId: string,
    @Param('serviceId') serviceId: string,
    @Body() dto: UpdateServiceDto,
  ) {
    return this.providersService.updateService(userId, serviceId, dto);
  }

  @Delete('services/:serviceId')
  @ApiOperation({ summary: 'Deactivate a service (soft delete)' })
  @ApiOkResponse({ type: ServiceDto })
  @ApiNotFoundResponse()
  deleteService(
    @CurrentUser('id') userId: string,
    @Param('serviceId') serviceId: string,
  ) {
    return this.providersService.deactivateService(userId, serviceId);
  }

  @Get('schedule')
  @ApiOperation({ summary: 'Get the weekly working hours' })
  @ApiOkResponse({ type: [WorkingHourResponseDto] })
  getSchedule(@CurrentUser('id') userId: string) {
    return this.providersService.getSchedule(userId);
  }

  @Put('schedule')
  @ApiOperation({
    summary: 'Replace the weekly working hours in one transaction',
  })
  @ApiOkResponse({ type: [WorkingHourResponseDto] })
  replaceSchedule(
    @CurrentUser('id') userId: string,
    @Body() dto: ReplaceScheduleDto,
  ) {
    return this.providersService.replaceSchedule(userId, dto);
  }
}
