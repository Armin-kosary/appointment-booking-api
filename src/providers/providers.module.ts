import { Module } from '@nestjs/common';
import { MyProviderController } from './my-provider.controller.js';
import { ProvidersController } from './providers.controller.js';
import { ProvidersService } from './providers.service.js';

@Module({
  controllers: [ProvidersController, MyProviderController],
  providers: [ProvidersService],
  exports: [ProvidersService],
})
export class ProvidersModule {}
