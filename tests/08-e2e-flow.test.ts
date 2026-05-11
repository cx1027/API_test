import { test, expect } from '../fixtures/fixtures';
import { generateUniqueEmail, validCustomer } from '../helpers/helpers';

test.describe('End-to-End Flow — TC-09', () => {
  test('TC-09 — full flow: register, login, add to cart, checkout, verify order', async ({ apiClient }) => {
    const uniqueEmail = generateUniqueEmail();

    // 1. Register a new user
    const registerResult = await apiClient.auth.register({
      email: uniqueEmail,
      password: '123456',
      name: 'E2E Test User',
    });
    const registerBody = registerResult.body as { token: string; user: { id: string; email: string; name: string } };
    expect(registerResult.response.status()).toBe(201);
    expect(registerBody).toHaveProperty('token');
    expect(registerBody.user.email).toBe(uniqueEmail);
    const token = registerBody.token;

    // 2. Verify current user
    const meResult = await apiClient.auth.me(token);
    const meBody = meResult.body as Record<string, unknown>;
    expect(meResult.response.status()).toBe(200);
    expect(meBody).toHaveProperty('email', uniqueEmail);

    // 3. Add items to cart
    await apiClient.cart.addItem(token, { productId: 'p-002', quantity: 2 });
    await apiClient.cart.addItem(token, { productId: 'p-005', quantity: 1 });
    const cartResult = await apiClient.cart.getCart(token);
    const cartBody = cartResult.body as Record<string, unknown>;
    expect(cartResult.response.status()).toBe(200);
    expect(cartBody).toHaveProperty('items');
    const cartItems = cartBody.items as Record<string, unknown>[];
    expect(cartItems.length).toBe(2);

    // 4. Place order (checkout)
    const orderResult = await apiClient.orders.place(token, { customer: validCustomer });
    const orderBody = orderResult.body as Record<string, unknown>;
    expect(orderResult.response.status()).toBe(201);
    expect(orderBody).toHaveProperty('status', 'CONFIRMED');
    expect(orderBody).toHaveProperty('id');
    const orderId = orderBody.id as string;

    // 5. Verify order appears in order list
    const listResult = await apiClient.orders.list(token);
    const listBody = listResult.body as { count: number; items: { id: string }[] };
    expect(listResult.response.status()).toBe(200);
    expect(listBody.count).toBeGreaterThan(0);
    const foundOrder = listBody.items.find(o => o.id === orderId);
    expect(foundOrder).toBeDefined();

    // 6. Verify individual order retrieval
    const getResult = await apiClient.orders.getById(token, orderId);
    const getBody = getResult.body as Record<string, unknown>;
    expect(getResult.response.status()).toBe(200);
    expect(getBody.id).toBe(orderId);
    expect(getBody.status).toBe('CONFIRMED');
  });
});
