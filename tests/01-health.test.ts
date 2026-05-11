import { test, expect } from '../fixtures/fixtures';
import { expectSchema } from '../helpers/helpers';

const healthSchema = {
  type: 'object',
  properties: {
    status: { type: 'string' },
    service: { type: 'string' },
    time: { type: 'string' },
  },
  required: ['status'],
};

test.describe('Health API', () => {
  test('GET /health — should return 200 with ok status', async ({ apiClient }) => {
    const result = await apiClient.products.health();
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(body, healthSchema);
    expect(body).toHaveProperty('status', 'ok');
  });
});
