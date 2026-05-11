import { test, expect } from '../fixtures/fixtures';
import { generateUniqueEmail, testUser, expectSchema } from '../helpers/helpers';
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

test.describe('Register — TC-02', () => {
  test('TC-02a — valid registration returns 201 with token and user', async ({ apiClient }) => {
    const payload = {
      email: generateUniqueEmail(),
      password: '123456',
      name: 'New User',
    };
    const result = await apiClient.auth.register(payload);
    const body = result.body as Record<string, unknown>;
    expect(result.response.status()).toBe(201);
    expectSchema(body, authResponseSchema);
    expect(body).toHaveProperty('token');
    expect(body).toHaveProperty('user');
    expect((body.user as Record<string, unknown>).email).toBe(payload.email);
  });

  test('TC-02b — duplicate email returns 409', async ({ apiClient }) => {
    const payload = {
      email: testUser.email,
      password: '123456',
      name: 'Duplicate User',
    };
    let caught: unknown;
    try {
      await apiClient.auth.register(payload);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(409);
  });

  test('TC-02c — missing required fields returns 400', async ({ apiClient }) => {
    const payload = {};
    let caught: unknown;
    try {
      await apiClient.auth.register(payload as { email: string; password: string; name: string });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(400);
  });

  test('TC-02d — password too short returns 400', async ({ apiClient }) => {
    const payload = {
      email: generateUniqueEmail(),
      password: '12345',
      name: 'Short Password User',
    };
    let caught: unknown;
    try {
      await apiClient.auth.register(payload);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(400);
  });

  test('TC-02e — invalid email format returns 400', async ({ apiClient }) => {
    const payload = {
      email: 'notanemail',
      password: '123456',
      name: 'Invalid Email User',
    };
    let caught: unknown;
    try {
      await apiClient.auth.register(payload);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StatusCodeError);
    const err = caught as StatusCodeError;
    expect(err.actual).toBe(400);
  });
});
