import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Domain error with a stable machine-readable code (spec §10 "Error: { statusCode, code, message, details? }").
 * The frontend maps `code` to messages, e.g. PLAN_LIMIT_REACHED, URL_NOT_ALLOWED, DUPLICATE_SKU.
 */
export class AppError extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status: number = HttpStatus.BAD_REQUEST,
    public readonly details?: unknown,
  ) {
    super({ statusCode: status, code, message, details }, status);
  }
}

export const NotFound = (what: string) => new AppError('NOT_FOUND', `${what} not found`, HttpStatus.NOT_FOUND);
export const Forbidden = (message = 'You do not have permission to do this.') => new AppError('FORBIDDEN', message, HttpStatus.FORBIDDEN);
export const Conflict = (code: string, message: string) => new AppError(code, message, HttpStatus.CONFLICT);
export const Unauthorized = (code = 'UNAUTHORIZED', message = 'Please log in again.') => new AppError(code, message, HttpStatus.UNAUTHORIZED);
