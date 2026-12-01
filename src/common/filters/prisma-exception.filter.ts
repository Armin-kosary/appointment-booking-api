import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

interface MappedError {
  status: number;
  message: string;
  error: string;
}

const ERROR_MAP: Record<string, MappedError> = {
  P2002: {
    status: HttpStatus.CONFLICT,
    message: 'A record with the same unique value already exists',
    error: 'Conflict',
  },
  P2003: {
    status: HttpStatus.CONFLICT,
    message: 'The operation violates a relation constraint',
    error: 'Conflict',
  },
  P2025: {
    status: HttpStatus.NOT_FOUND,
    message: 'The requested record was not found',
    error: 'Not Found',
  },
  P2034: {
    status: HttpStatus.CONFLICT,
    message:
      'The request conflicted with another concurrent request. Please try again',
    error: 'Conflict',
  },
};

/**
 * Turns Prisma's error codes into HTTP responses. Without this, a unique
 * constraint violation from a concurrent booking would surface as a 500.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(
    exception: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    const response = host.switchToHttp().getResponse<Response>();
    const mapped = ERROR_MAP[exception.code];

    if (!mapped) {
      this.logger.error(
        `Unhandled Prisma error ${exception.code}: ${exception.message}`,
      );
      response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
        error: 'Internal Server Error',
      });
      return;
    }

    response.status(mapped.status).json({
      statusCode: mapped.status,
      message: mapped.message,
      error: mapped.error,
    });
  }
}
