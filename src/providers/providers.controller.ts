import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator.js';
import {
  ProviderDetailDto,
  ProviderSummaryDto,
} from './dto/provider-response.dto.js';
import { ProvidersService } from './providers.service.js';

@ApiTags('providers')
@Controller('providers')
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List active providers and their services' })
  @ApiOkResponse({ type: [ProviderSummaryDto] })
  list(): Promise<ProviderSummaryDto[]> {
    return this.providersService.listActive();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a provider profile with services and schedule' })
  @ApiParam({ name: 'id', description: 'Provider profile id' })
  @ApiOkResponse({ type: ProviderDetailDto })
  @ApiNotFoundResponse()
  detail(@Param('id') id: string): Promise<ProviderDetailDto> {
    return this.providersService.findDetail(id);
  }
}
