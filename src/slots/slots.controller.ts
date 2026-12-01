import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator.js';
import { SlotsQueryDto, SlotsResponseDto } from './dto/slots.dto.js';
import { SlotsService } from './slots.service.js';

@ApiTags('slots')
@Controller('providers/:providerId/slots')
export class SlotsController {
  constructor(private readonly slotsService: SlotsService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Calculate bookable start times for a service on a date',
  })
  @ApiParam({ name: 'providerId', description: 'Provider profile id' })
  @ApiOkResponse({ type: SlotsResponseDto })
  @ApiNotFoundResponse({ description: 'Provider or service not found' })
  findSlots(
    @Param('providerId') providerId: string,
    @Query() query: SlotsQueryDto,
  ): Promise<SlotsResponseDto> {
    return this.slotsService.getSlots(providerId, query.serviceId, query.date);
  }
}
