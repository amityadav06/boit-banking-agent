/**
 * Application errors that map to HTTP statuses. The error handler turns these into the API's
 * error shape; anything else becomes a generic 500 without internal details.
 */

/** An expected failure with an HTTP status and a stable machine-readable code. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what: string): AppError => new AppError(`${what} not found`, 404, 'NOT_FOUND');
export const conflict = (message: string): AppError => new AppError(message, 409, 'CONFLICT');
export const badRequest = (message: string, details?: unknown): AppError =>
  new AppError(message, 400, 'BAD_REQUEST', details);

/** Message text from any thrown value (JavaScript can throw non-Error values). */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
