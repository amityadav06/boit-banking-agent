import { describe, expect, it } from 'vitest';
import { APP_PATH, routeFor } from '../router';

describe('routeFor', () => {
  it('shows the reviewer at /app and below', () => {
    expect(routeFor(APP_PATH)).toBe('app');
    expect(routeFor('/app/cases/1')).toBe('app');
  });

  it('shows the landing page everywhere else', () => {
    expect(routeFor('/')).toBe('landing');
    expect(routeFor('/application')).toBe('landing');
    expect(routeFor('/unknown')).toBe('landing');
  });
});
