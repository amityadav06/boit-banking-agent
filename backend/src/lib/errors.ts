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

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
