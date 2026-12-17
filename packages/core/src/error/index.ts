export class KtError extends Error {
  public readonly statusCode: number;
  public readonly code?: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, code?: string, details?: unknown) {
    super(message);
    this.name = 'KtError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, KtError);
  }
}

export class HttpException extends KtError {
  constructor(message: string, statusCode = 500, code?: string) {
    super(message, statusCode, code);
    this.name = 'HttpException';
  }
}

export class NotFoundError extends HttpException {
  constructor(message = 'Not Found', code = 'NOT_FOUND') {
    super(message, 404, code);
    this.name = 'NotFoundError';
  }
}

export class UnauthorizedError extends HttpException {
  constructor(message = 'Unauthorized', code = 'UNAUTHORIZED') {
    super(message, 401, code);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends HttpException {
  constructor(message = 'Forbidden', code = 'FORBIDDEN') {
    super(message, 403, code);
    this.name = 'ForbiddenError';
  }
}

export class TooManyRequestsError extends HttpException {
  constructor(message = 'Too Many Requests', code = 'RATE_LIMITED') {
    super(message, 429, code);
    this.name = 'TooManyRequestsError';
  }
}

export class RequestTimeoutError extends HttpException {
  constructor(message = 'Request Timeout', code = 'REQUEST_TIMEOUT') {
    super(message, 408, code);
    this.name = 'RequestTimeoutError';
  }
}

export class ValidationError extends KtError {
  constructor(message = 'Validation failed', details?: unknown) {
    super(message, 422, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

/**
 * Standardized error response shape.
 */
export function toErrorResponse(err: Error): { error: string; code?: string; statusCode: number } {
  if (err instanceof KtError) {
    return {
      error: err.message,
      code: err.code,
      statusCode: err.statusCode,
    };
  }
  return {
    error: err.message ?? 'Internal Server Error',
    code: 'INTERNAL_ERROR',
    statusCode: 500,
  };
}
