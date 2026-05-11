import { test, expect } from '../fixtures/fixtures';
import { expectSchema } from '../helpers/helpers';
import { StatusCodeError } from '../utils/statusCodeValidator';

const productSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    category: { type: 'string' },
    price: { type: 'number' },
    unit: { type: 'string' },
    stock: { type: 'integer' },
    imageUrl: { type: 'string' },
  },
  required: ['id', 'name', 'description', 'category', 'price', 'unit', 'stock', 'imageUrl'],
};

const productListSchema = {
  type: 'object',
  properties: {
    count: { type: 'integer' },
    items: { type: 'array' },
  },
  required: ['count', 'items'],
};

test.describe('Products — TC-05', () => {
  test('TC-05a — list all products returns 200 with count and items', async ({ apiClient }) => {
    const result = await apiClient.products.list();
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(body, productListSchema);
    expect(body).toHaveProperty('count');
    expect(body).toHaveProperty('items');
    expect(Array.isArray(body.items)).toBe(true);
    expect(body.count).toBeGreaterThan(0);
    const items = body.items as unknown[];
    if (items.length > 0) {
      expectSchema(items[0], productSchema);
    }
  });

  test('TC-05b — get product by valid ID returns 200', async ({ apiClient }) => {
    const result = await apiClient.products.getById('p-001');
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(body, productSchema);
    expect(body).toHaveProperty('id', 'p-001');
  });

  test('TC-05c — get product by invalid ID returns 404', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.products.getById('invalid-product-id');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(404);
  });
});

test.describe('Search & Filter — TC-06', () => {
  test('TC-06a — search by keyword returns filtered results', async ({ apiClient }) => {
    const result = await apiClient.products.search('apple');
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expect(body).toHaveProperty('count');
    expect(body).toHaveProperty('items');
    expect(body.count).toBeGreaterThanOrEqual(0);
    const items = body.items as Record<string, unknown>[];
    for (const item of items) {
      const name = (item.name as string).toLowerCase();
      const desc = (item.description as string).toLowerCase();
      expect(name.includes('apple') || desc.includes('apple')).toBe(true);
    }
  });

  test('TC-06b — search with no match returns empty array', async ({ apiClient }) => {
    const result = await apiClient.products.search('xyznonexistent123');
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expect(body.count).toBe(0);
    expect(body.items).toEqual([]);
  });

  test('TC-06c — filter by category returns filtered results', async ({ apiClient }) => {
    const result = await apiClient.products.filterByCategory('Fresh Produce');
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expect(body).toHaveProperty('count');
    expect(body).toHaveProperty('items');
    expect(body.count).toBeGreaterThan(0);
    const items = body.items as Record<string, unknown>[];
    for (const item of items) {
      expect(item.category).toBe('Fresh Produce');
    }
  });

  test('TC-06d — filter by nonexistent category returns empty array', async ({ apiClient }) => {
    const result = await apiClient.products.filterByCategory('NonExistentCategory');
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expect(body.count).toBe(0);
    expect(body.items).toEqual([]);
  });
});
