import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { testContainer } from './helpers.js';

/** A stand-in frontend build: index.html plus one hashed asset. */
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'ocr-dist-'));
fs.mkdirSync(path.join(dist, 'assets'));
fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><div id="root"></div>');
fs.writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log(1)');
afterAll(() => fs.rmSync(dist, { recursive: true, force: true }));

describe('Single-service deploy: API serves the built frontend', () => {
  const app = createApp(testContainer(), { frontendDist: dist });

  it('serves index.html for client routes, so /app survives a hard refresh', async () => {
    for (const route of ['/', '/app']) {
      const res = await request(app).get(route).expect(200);
      expect(res.text).toContain('id="root"');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('serves hashed assets with long-lived caching and 404s missing ones', async () => {
    const res = await request(app).get('/assets/index-abc123.js').expect(200);
    expect(res.headers['cache-control']).toContain('immutable');
    await request(app).get('/assets/missing.js').expect(404);
  });

  it('keeps unknown API paths as JSON 404s rather than the app shell', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    await request(app).get('/api/health').expect(200);
  });
});
