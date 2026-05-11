import { test, expect } from '../fixtures/fixtures';
import { testUser, expectSchema } from '../helpers/helpers';
import { StatusCodeError } from '../utils/statusCodeValidator';

const cartSchema = {
  type: 'object',
  properties: {
    userId: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          productId: { type: 'string' },
          quantity: { type: 'integer' },
          name: { type: 'string' },
          unit: { type: 'string' },
          unitPrice: { type: 'number' },
          lineTotal: { type: 'number' },
        },
        required: ['productId', 'quantity', 'name', 'unit', 'unitPrice', 'lineTotal'],
      },
    },
    subtotal: { type: 'number' },
    gst: { type: 'number' },
    total: { type: 'number' },
    updatedAt: { type: 'string' },
  },
  required: ['userId', 'items', 'subtotal', 'gst', 'total', 'updatedAt'],
};

test.describe('Cart — TC-07', () => {
  let token: string;

  test.beforeEach(async ({ apiClient }) => {
    const loginResult = await apiClient.auth.login({
      email: testUser.email,
      password: testUser.password,
    });
    token = (loginResult.body as { token: string }).token;
    await apiClient.cart.clearCart(token);
  });

  test('TC-07a — get cart without auth returns 401', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.cart.getCart('');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(401);
  });

  test('TC-07b — add valid item to cart returns 200', async ({ apiClient }) => {
    const result = await apiClient.cart.addItem(token, { productId: 'p-002', quantity: 2 });
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(201);
    expectSchema(body, cartSchema);
    expect(body).toHaveProperty('userId');
    expect(Array.isArray(body.items)).toBe(true);
    expect((body.items as unknown[]).length).toBeGreaterThan(0);
  });

  test('TC-07c — add nonexistent product returns 404', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.cart.addItem(token, { productId: 'nonexistent-product', quantity: 1 });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(404);
  });

  test('TC-07d — update item quantity returns 200', async ({ apiClient }) => {
    await apiClient.cart.addItem(token, { productId: 'p-002', quantity: 1 });
    const result = await apiClient.cart.updateItem(token, 'p-002', { quantity: 5 });
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(body, cartSchema);
    const items = body.items as Record<string, unknown>[];
    const item = items.find(i => i.productId === 'p-002');
    expect(item).toBeDefined();
    expect(item?.quantity).toBe(5);
  });

  test('TC-07e — remove item from cart returns 200', async ({ apiClient }) => {
    await apiClient.cart.addItem(token, { productId: 'p-002', quantity: 1 });
    const result = await apiClient.cart.removeItem(token, 'p-002');
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(body, cartSchema);
    const items = body.items as Record<string, unknown>[];
    const removed = items.find(i => i.productId === 'p-002');
    expect(removed).toBeUndefined();
  });

  test('TC-07f — remove item not in cart returns 404', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.cart.removeItem(token, 'p-999');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(404);
  });
});
