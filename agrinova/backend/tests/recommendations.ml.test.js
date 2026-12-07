// Phase 9: ML client, fallback aur model-info.
//
// ML service ko ek chhote asli HTTP stub se badalte hain (module mock nahi), taake
// timeout, 5xx aur 422 wohi raaste se guzrein jo asli service se guzarte hain.
// Database ki jagah ek chhota in-memory Prisma mock hai, is liye test ke liye
// MySQL chalana zaroori nahi.

import http from 'node:http';

import { afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const state = vi.hoisted(() => ({
  recommendations: [],
  users: {
    'farmer-1': { id: 'farmer-1', role: 'farmer', active: true, fullName: 'Phase 9 Farmer' },
    'buyer-1': { id: 'buyer-1', role: 'buyer', active: true, fullName: 'Phase 9 Buyer' },
  },
}));

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    $queryRaw: vi.fn(async () => [{ 1: 1 }]),
    user: {
      findUnique: vi.fn(async ({ where }) => state.users[where.id] ?? null),
    },
    recommendation: {
      create: vi.fn(async ({ data }) => {
        const row = {
          id: `rec-${state.recommendations.length + 1}`,
          createdAt: new Date(),
          ...data,
        };
        state.recommendations.push(row);
        return row;
      }),
      findUnique: vi.fn(
        async ({ where }) => state.recommendations.find((row) => row.id === where.id) ?? null,
      ),
      count: vi.fn(
        async ({ where }) =>
          state.recommendations.filter((row) => row.farmerId === where.farmerId).length,
      ),
      findMany: vi.fn(async ({ where }) =>
        state.recommendations
          .filter((row) => row.farmerId === where.farmerId)
          .slice()
          .reverse()
          .map((row) => ({ ...row })),
      ),
    },
  },
}));

let mode = 'ok';
let lastPredictBody = null;

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

const prediction = (body = {}) => ({
  recommended: { crop: 'wheat', appCrop: 'Wheat', probability: 0.83 },
  alternatives: [
    { crop: 'potato', appCrop: 'Potato', probability: 0.09 },
    { crop: 'vegetables', appCrop: 'Vegetables', probability: 0.05 },
  ],
  confidence: 'high',
  modelUsed: body.nitrogen === undefined ? 'weather_only' : 'full',
  factors: [
    { label: 'Nitrogen', value: 90, typicalRange: [60, 120], inRange: true },
    { label: 'pH', value: 7, typicalRange: [6, 7.5], inRange: true },
  ],
  engine: {
    isTrainedModel: true,
    name: 'LogisticRegression',
    version: '1.0.0',
    trainedOn: { kaggle: 1100, synthetic: 400 },
  },
  notes: ['Wheat predictions rely on synthetic training data.'],
  inputWarnings: [],
});

const metadata = {
  modelVersion: '1.0.0',
  trainedAt: '2026-12-03',
  classes: ['banana', 'wheat', 'potato'],
  cropMap: { wheat: { appCrop: 'Wheat' }, potato: { appCrop: 'Potato' } },
  syntheticCrops: ['potato', 'wheat'],
  data: { rows: 1500, rainfallUnit: 'mm per month during the growing season' },
  models: {
    full: { algorithm: 'logistic_regression', headlineMetrics: { accuracy: 0.97 } },
    weather_only: { algorithm: 'random_forest' },
  },
};

const stub = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
  });
  req.on('end', () => {
    if (req.url === '/health') {
      return send(res, mode === 'down' ? 503 : 200, { status: 'ok', modelVersion: '1.0.0' });
    }

    if (req.url === '/model-info') {
      return send(res, mode === 'down' ? 503 : 200, metadata);
    }

    if (req.url === '/predict') {
      lastPredictBody = JSON.parse(raw || '{}');
      if (mode === 'timeout') {
        // Timeout se zyada der baad jawab — client ko is ki parwah nahi.
        return setTimeout(() => send(res, 200, prediction(lastPredictBody)), 1500);
      }
      if (mode === 'invalid') {
        return send(res, 422, { detail: 'Temperature must be between -5 and 50; got 100.' });
      }
      if (mode === 'down') {
        return send(res, 503, { detail: 'model not loaded' });
      }
      return send(res, 200, prediction(lastPredictBody));
    }

    send(res, 404, { detail: 'not found' });
  });
});

await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve));
const stubPort = stub.address().port;

// env.js se pehle set karo, is liye app ko dynamic import karte hain.
process.env.ML_SERVICE_URL = `http://127.0.0.1:${stubPort}`;
process.env.ML_TIMEOUT_MS = '250';

const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/lib/tokens.js');
const { resetHealthCache } = await import('../src/integrations/mlClient.js');

const app = createApp();

const farmerToken = signAccessToken({ id: 'farmer-1', role: 'farmer' });
const buyerToken = signAccessToken({ id: 'buyer-1', role: 'buyer' });
const auth = (token) => ({ Authorization: `Bearer ${token}` });

const wheatInput = {
  nitrogen: 90,
  phosphorus: 45,
  potassium: 45,
  ph: 7,
  temperature: 20,
  humidity: 55,
  rainfall: 60,
  soilType: 'Loam',
  water: 'Medium',
  season: 'Rabi (Oct-Mar)',
};

afterAll(async () => {
  await new Promise((resolve) => stub.close(resolve));
});

describe('Phase 9: ML advisor with rules fallback', () => {
  it('uses the trained model and maps its answer to the app fields', async () => {
    mode = 'ok';

    const res = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerToken))
      .send(wheatInput);

    expect(res.status).toBe(201);
    expect(res.body.engine.isTrainedModel).toBe(true);
    expect(res.body.engine.label).toBe('LogisticRegression');
    expect(res.body.engine.version).toBe('1.0.0');
    expect(res.body.recommended).toMatchObject({
      crop: 'Wheat',
      specificCrop: 'wheat',
      score: 83,
      probability: 0.83,
    });
    expect(res.body.recommended.factors[0]).toMatchObject({
      label: 'Nitrogen',
      value: 90,
      typicalRange: [60, 120],
      inRange: true,
    });
    expect(res.body.alternatives).toHaveLength(2);
    expect(res.body.alternatives[0]).toMatchObject({
      crop: 'Potato',
      specificCrop: 'potato',
      score: 9,
    });
    expect(res.body.confidence).toBe('high');
    expect(res.body.modelUsed).toBe('full');
    expect(res.body.notes[0]).toContain('synthetic');
    expect(res.body.id).toBeTruthy();

    // ML ko monthly rainfall aur soil values mili.
    expect(lastPredictBody.rainfall).toBe(60);
    expect(lastPredictBody.nitrogen).toBe(90);

    const saved = state.recommendations.at(-1);
    expect(saved.engine).toBe('ml');
    expect(saved.modelUsed).toBe('full');
    expect(saved.modelVersion).toBe('1.0.0');
    expect(saved.recommendedCrop).toBe('wheat');
    expect(saved.appCrop).toBe('Wheat');

    const history = await request(app)
      .get('/api/v1/recommendations/mine')
      .set(auth(farmerToken));

    expect(history.status).toBe(200);
    expect(history.body.items[0].recommended).toMatchObject({
      crop: 'Wheat',
      specificCrop: 'wheat',
      score: 83,
    });
    expect(history.body.items[0].engine).toBe('ml');
  });

  it('sends a weather-only request when no soil values are given', async () => {
    mode = 'ok';
    lastPredictBody = null;

    const { nitrogen, phosphorus, potassium, ph, ...weatherOnly } = wheatInput;
    const res = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerToken))
      .send(weatherOnly);

    expect(res.status).toBe(201);
    expect(res.body.modelUsed).toBe('weather_only');
    expect(lastPredictBody).not.toHaveProperty('nitrogen');
    expect(lastPredictBody).not.toHaveProperty('ph');
    expect(lastPredictBody.temperature).toBe(20);
  });

  it('turns an ML 4xx into a clear 400 instead of falling back', async () => {
    mode = 'invalid';

    const res = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerToken))
      .send(wheatInput);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toContain('Temperature must be between -5 and 50');
  });

  it('falls back to the rule engine on timeout, and still saves the run', async () => {
    mode = 'timeout';

    const res = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerToken))
      .send(wheatInput);

    expect(res.status).toBe(201);
    expect(res.body.engine.isTrainedModel).toBe(false);
    expect(res.body.engine.version).toBe('rules-1');
    expect(res.body.modelUsed).toBe('rule-engine');
    expect(res.body.recommended.crop).toBe('Wheat');
    expect(res.body.recommended.score).toBeGreaterThan(50);
    expect(res.body.notes.join(' ')).toContain('AI model is unavailable');

    const saved = state.recommendations.at(-1);
    expect(saved.engine).toBe('rules');
    expect(saved.modelVersion).toBe('rules-1');
  });

  it('falls back when ML answers 5xx', async () => {
    mode = 'down';

    const res = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerToken))
      .send(wheatInput);

    expect(res.status).toBe(201);
    expect(res.body.engine.isTrainedModel).toBe(false);
  });

  it('still rejects half-filled soil values before calling ML', async () => {
    mode = 'ok';

    const res = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerToken))
      .send({ nitrogen: 90, temperature: 20, humidity: 55, rainfall: 60 });

    expect(res.status).toBe(422);
    expect(res.body.error.fields).toHaveProperty('phosphorus');
    expect(res.body.error.fields).toHaveProperty('ph');
  });

  it('serves model-info from ML, and a rules description when ML is down', async () => {
    mode = 'ok';
    const up = await request(app)
      .get('/api/v1/recommendations/model-info')
      .set(auth(farmerToken));

    expect(up.status).toBe(200);
    expect(up.body.available).toBe(true);
    expect(up.body.source).toBe('ml');
    expect(up.body.engine.label).toBe('LogisticRegression');
    expect(up.body.engine.version).toBe('1.0.0');
    expect(up.body.classes).toContain('wheat');
    expect(up.body.syntheticCrops).toContain('potato');
    expect(up.body.models.full.headlineMetrics.accuracy).toBe(0.97);

    mode = 'down';
    const down = await request(app)
      .get('/api/v1/recommendations/model-info')
      .set(auth(farmerToken));

    expect(down.status).toBe(200);
    expect(down.body.available).toBe(false);
    expect(down.body.source).toBe('rules');
    expect(down.body.engine.isTrainedModel).toBe(false);
  });

  it('reports ML state in /health without failing the whole check', async () => {
    mode = 'ok';
    resetHealthCache();

    const up = await request(app).get('/api/v1/health');
    expect(up.status).toBe(200);
    expect(up.body).toMatchObject({ status: 'ok', db: 'up', ml: 'up' });

    mode = 'down';
    resetHealthCache();

    const down = await request(app).get('/api/v1/health');
    expect(down.status).toBe(200);
    expect(down.body).toMatchObject({ status: 'ok', db: 'up', ml: 'down' });
  });

  it('keeps the advisor farmer-only', async () => {
    mode = 'ok';
    const res = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(buyerToken))
      .send(wheatInput);

    expect(res.status).toBe(403);
  });
});
