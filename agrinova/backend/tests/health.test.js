// /api/v1/health ka test. Database ko mock karte hain, taake test ke liye MySQL
// chalana zaroori na ho — do halat check hoti hain: db up aur db down.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/db/prisma.js', () => ({
  prisma: { $queryRaw: vi.fn() },
}));

// Health test ko asli ML service ki zaroorat nahi.
vi.mock('../src/integrations/mlClient.js', () => ({
  health: vi.fn(async () => 'down'),
}));

const { prisma } = await import('../src/db/prisma.js');
const { createApp } = await import('../src/app.js');

const app = createApp();

describe('GET /api/v1/health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 200 and db up when the database answers', async () => {
    prisma.$queryRaw.mockResolvedValue([{ 1: 1 }]);

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up', ml: 'down' });
  });

  it('returns 503 and db down when the database is unreachable', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connect ECONNREFUSED'));

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', db: 'down', ml: 'down' });
  });

  it('sends a request id header', async () => {
    prisma.$queryRaw.mockResolvedValue([{ 1: 1 }]);

    const res = await request(app).get('/api/v1/health');

    expect(res.headers['x-request-id']).toMatch(/[0-9a-f-]{36}/);
  });
});

describe('unknown route', () => {
  it('returns the shared error shape', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(typeof res.body.error.message).toBe('string');
    expect(res.body.error.requestId).toBeTruthy();
    expect(res.body.error.stack).toBeUndefined();
  });
});
