import { Controller, Get, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from './common/decorators/public.decorator.js';
import { PrismaService } from './prisma/prisma.service.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Liveness and database connectivity' })
  @ApiOkResponse({
    schema: {
      example: {
        status: 'ok',
        database: 'up',
        uptimeSeconds: 42,
        timestamp: '2026-12-01T10:00:00.000Z',
      },
    },
  })
  async check(@Res({ passthrough: true }) response: Response) {
    const databaseUp = await this.prisma.ping();

    if (!databaseUp) {
      response.status(503);
    }

    return {
      status: databaseUp ? 'ok' : 'degraded',
      database: databaseUp ? 'up' : 'down',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
