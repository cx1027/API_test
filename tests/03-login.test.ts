import { test, expect } from '../fixtures/fixtures';
import { testUser, generateUniqueEmail, expectSchema } from '../helpers/helpers';
import { StatusCodeError } from '../utils/statusCodeValidator';

const authResponseSchema = {
  type: 'object',
  properties: {
    token: { type: 'string' },
    user: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        name: { type: 'string' },
      },
      required: ['id', 'email', 'name'],
    },
  },
  required: ['token', 'user'],
};

test.describe('Login — TC-03', () => {
  test('TC-03a — valid login returns 200 with token and user', async ({ apiClient }) => {
    const result = await apiClient.auth.login({
      email: testUser.email,
      password: testUser.password,
    });
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(200);
    expectSchema(body, authResponseSchema);
    expect(body).toHaveProperty('token');
    expect(typeof (body.token as string)).toBe('string');
    expect(body).toHaveProperty('user');
    expect((body.user as Record<string, unknown>).email).toBe(testUser.email);
  });

  test('TC-03b — wrong password returns 401', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.auth.login({
        email: testUser.email,
        password: 'wrongpassword',
      });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(401);
  });

  test('TC-03c — unknown user returns 401', async ({ apiClient }) => {
    let caught: unknown;
    try {
      await apiClient.auth.login({
        email: generateUniqueEmail(),
        password: testUser.password,
      });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(401);
  });
});
