import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

/** Every error leaves the API in one shape: { statusCode, code, message, details? }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: { statusCode: number; code: string; message: string; details?: unknown } = {
      statusCode: status,
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again.',
    };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const r = exception.getResponse() as string | { code?: string; message?: string | string[]; details?: unknown };
      if (typeof r === 'string') body = { statusCode: status, code: codeFor(status), message: r };
      else {
        const msg = Array.isArray(r.message) ? 'Please check the highlighted fields.' : r.message ?? exception.message;
        body = {
          statusCode: status,
          code: r.code ?? (Array.isArray(r.message) ? 'VALIDATION_ERROR' : codeFor(status)),
          message: msg,
          details: r.details ?? (Array.isArray(r.message) ? r.message : undefined),
        };
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        body = { statusCode: status, code: 'DUPLICATE', message: 'This record already exists.', details: exception.meta };
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        body = { statusCode: status, code: 'NOT_FOUND', message: 'Record not found.' };
      } else this.logger.error(exception.message);
    } else {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    res.status(status).json(body);
  }
}

function codeFor(status: number) {
  switch (status) {
    case 400: return 'BAD_REQUEST';
    case 401: return 'UNAUTHORIZED';
    case 403: return 'FORBIDDEN';
    case 404: return 'NOT_FOUND';
    case 409: return 'CONFLICT';
    case 429: return 'TOO_MANY_REQUESTS';
    default: return status >= 500 ? 'INTERNAL_ERROR' : 'ERROR';
  }
}
