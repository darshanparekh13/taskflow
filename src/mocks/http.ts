import type { TransportResponse } from '@/lib/transport';
import { ERROR_STATUS, type ErrorCode, type FieldError, type ResponseMeta } from '@/types/api';

/** Thrown inside handlers; the server turns it into the spec's error envelope. */
export class MockHttpError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: FieldError[],
  ) {
    super(message);
  }
}

export const ok = <T>(data: T, meta?: ResponseMeta, status = 200): TransportResponse => ({
  status,
  body: meta ? { data, meta } : { data },
});

export const created = <T>(data: T, meta?: ResponseMeta) => ok(data, meta, 201);

export const success = () => ok({ success: true as const });

export const errorResponse = (
  code: ErrorCode,
  message: string,
  details?: FieldError[],
): TransportResponse => ({
  status: ERROR_STATUS[code],
  body: { error: details?.length ? { code, message, details } : { code, message } },
});

export const fail = (code: ErrorCode, message: string, details?: FieldError[]): never => {
  throw new MockHttpError(code, message, details);
};

export const notFound = (what: string): never => fail('NOT_FOUND', `${what} not found`);
export const forbidden = (message = 'You do not have permission to do this'): never =>
  fail('FORBIDDEN', message);
