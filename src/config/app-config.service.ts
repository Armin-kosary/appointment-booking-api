import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.validation.js';

/**
 * Thin typed wrapper around ConfigService so the rest of the code never deals
 * with string keys or `undefined` checks.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get nodeEnv(): Env['NODE_ENV'] {
    return this.config.get('NODE_ENV', { infer: true });
  }

  get isTest(): boolean {
    return this.nodeEnv === 'test';
  }

  get port(): number {
    return this.config.get('PORT', { infer: true });
  }

  get accessSecret(): string {
    return this.config.get('JWT_ACCESS_SECRET', { infer: true });
  }

  get accessTtlMinutes(): number {
    return this.config.get('JWT_ACCESS_TTL_MINUTES', { infer: true });
  }

  get refreshTtlDays(): number {
    return this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true });
  }

  get timezone(): string {
    return this.config.get('APP_TIMEZONE', { infer: true });
  }

  get cancellationWindowHours(): number {
    return this.config.get('CANCELLATION_WINDOW_HOURS', { infer: true });
  }

  get slotStepMinutes(): number {
    return this.config.get('SLOT_STEP_MINUTES', { infer: true });
  }

  get throttleTtlMs(): number {
    return this.config.get('THROTTLE_TTL_SECONDS', { infer: true }) * 1000;
  }

  get throttleLimit(): number {
    return this.config.get('THROTTLE_LIMIT', { infer: true });
  }
}
