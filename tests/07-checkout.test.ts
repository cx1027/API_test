import { test, expect } from '../fixtures/fixtures';
import { testUser, validCustomer, generateUniqueEmail, expectSchema } from '../helpers/helpers';
import { StatusCodeError } from '../utils/statusCodeValidator';

const orderSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    userId: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          productId: { type: 'string' },
          name: { type: 'string' },
          unitPrice: { type: 'number' },
          quantity: { type: 'integer' },
          lineTotal: { type: 'number' },
        },
        required: ['productId', 'name', 'unitPrice', 'quantity', 'lineTotal'],
      },
    },
    subtotal: { type: 'number' },
    gst: { type: 'number' },
    total: { type: 'number' },
    customer: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        email: { type: 'string' },
        address: { type: 'string' },
        city: { type: 'string' },
        postcode: { type: 'string' },
      },
      required: ['name', 'email', 'address', 'city', 'postcode'],
    },
    status: { type: 'string' },
    createdAt: { type: 'string' },
  },
  required: ['id', 'userId', 'items', 'subtotal', 'gst', 'total', 'customer', 'status', 'createdAt'],
};

const orderListSchema = {
  type: 'object',
  properties: {
    count: { type: 'integer' },
    items: { type: 'array' },
  },
  required: ['count', 'items'],
};

test.describe('Checkout & Orders — TC-08', () => {
  let token: string;

  test.beforeEach(async ({ apiClient }) => {
    const loginResult = await apiClient.auth.login({
      email: testUser.email,
      password: testUser.password,
    });
    token = (loginResult.body as { token: string }).token;
    await apiClient.cart.clearCart(token);
  });

  test('TC-08a — checkout with empty cart returns 400', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.orders.place(token, { customer: validCustomer });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as { message: string }).message).toContain('400');
  });

  test('TC-08b — valid checkout returns 201 with confirmed order', async ({ apiClient }) => {
    const uniqueEmail = generateUniqueEmail();
    await apiClient.cart.addItem(token, { productId: 'p-002', quantity: 2 });

    const result = await apiClient.orders.place(token, {
      customer: { ...validCustomer, email: uniqueEmail },
    });
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(201);
    expectSchema(body, orderSchema);
    expect(body).toHaveProperty('status', 'CONFIRMED');
    expect(body).toHaveProperty('id');
    expect(body).toHaveProperty('customer');
    expect((body.customer as Record<string, unknown>).email).toBe(uniqueEmail);
    expect(body).toHaveProperty('items');
    expect(Array.isArray(body.items)).toBe(true);
    expect((body.items as unknown[]).length).toBeGreaterThan(0);
  });

  test('TC-08c — list orders returns 200 with count and items', async ({ apiClient }) => {
    const result = await apiClient.orders.list(token);
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(body, orderListSchema);
    expect(body).toHaveProperty('count');
    expect(body).toHaveProperty('items');
    expect(typeof body.count).toBe('number');
    expect(Array.isArray(body.items)).toBe(true);
  });

  test('TC-08d — get order by ID returns 200', async ({ apiClient }) => {
    await apiClient.cart.addItem(token, { productId: 'p-002', quantity: 1 });
    const orderResult = await apiClient.orders.place(token, { customer: validCustomer });
    const orderId = (orderResult.body as { id: string }).id;

    const result = await apiClient.orders.getById(token, orderId);
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(body, orderSchema);
    expect(body.id).toBe(orderId);
  });

  test('TC-08e — get nonexistent order returns 404', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.orders.getById(token, '00000000-0000-0000-0000-000000000000');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(404);
  });
});
