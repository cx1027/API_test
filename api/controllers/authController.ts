import { APIRequestContext } from '@playwright/test';
import { BaseApiController, HttpResponse } from './baseApiController';
import { LogContext } from '../../utils/requestLogger';

export interface RegisterPayload {
  email: string;
  password: string;
  name: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export class AuthController extends BaseApiController {
  constructor(request: APIRequestContext, context?: LogContext, testName?: string) {
    super(request, context, testName);
  }

  async register(data: RegisterPayload): Promise<HttpResponse> {
    return this.post('/auth/register', data, '', [201]);
  }

  async login(data: LoginPayload): Promise<HttpResponse> {
    return this.post('/auth/login', data, '', [200]);
  }

  async me(token: string): Promise<HttpResponse> {
    return this.get('/auth/me', token, [200]);
  }
}
