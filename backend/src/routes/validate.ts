import type { z } from 'zod';
import { badRequest } from '../lib/errors.js';

/** Parse a request body against a zod contract, producing a 400 with field-level details. */
export function parseBody<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw badRequest(
      'Request validation failed',
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return result.data as z.infer<T>;
}
