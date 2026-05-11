import { test, expect } from '../fixtures/fixtures';
import { testUser, expectSchema } from '../helpers/helpers';
import { StatusCodeError } from '../utils/statusCodeValidator';

const authUserSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    email: { type: 'string' },
    name: { type: 'string' },
  },
  required: ['id', 'email', 'name'],
};

test.describe('Current User — TC-04', () => {
  test('TC-04a — get current user with valid token returns 200', async ({ apiClient }) => {
    const loginResult = await apiClient.auth.login({
      email: testUser.email,
      password: testUser.password,
    });
    const loginBody = loginResult.body as { token: string };
    const token = loginBody.token;

    const result = await apiClient.auth.me(token);
    const meBody = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(meBody, authUserSchema);
    expect(meBody).toHaveProperty('email', testUser.email);
  });

  test('TC-04b — get current user without token returns 401', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.auth.me('');
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(401);
  });
});
