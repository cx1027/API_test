import { APIRequestContext, APIResponse } from '@playwright/test';
import { BasePlaywrightController } from './basePlaywrightController';
import { TestLogger, LogContext } from '../../utils/requestLogger';
import { StatusCodeValidator } from '../../utils/statusCodeValidator';

export interface HttpResponse {
  response: APIResponse;
  body: unknown;
  headers: Record<string, string>;
}

export abstract class BaseApiController extends BasePlaywrightController {
  protected readonly baseUrl: string;
  private readonly logger: TestLogger;

  constructor(
    request: APIRequestContext,
    context?: LogContext,
    testName?: string,
  ) {
    super(request);
    this.baseUrl = process.env.API_BASE_URL || 'http://localhost:4000';
    this.logger = new TestLogger({
      testName: testName || context?.testName,
      context: typeof context === 'string' ? context : (context?.context || 'unknown'),
    });
  }

  protected async safeParseBody(response: APIResponse): Promise<unknown> {
    const contentType = response.headers()['content-type'] || '';
    if (contentType.includes('application/json')) {
      const text = await response.text();
      if (text.trim() === '') return undefined;
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    }
    return response.body();
  }

  protected buildHeaders(token: string): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  protected async httpCall<T extends object>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    data?: T,
    token = '',
    expectedStatuses: number[] = [200, 201],
  ): Promise<HttpResponse> {
    const requestHeaders = this.buildHeaders(token);
    const fullUrl = url.startsWith('http') ? url : `${this.baseUrl}${url}`;

    this.logger.logRequest(method, fullUrl, requestHeaders, data);

    const response = await (this.request as unknown as Record<string, Function>)[method.toLowerCase()](
      fullUrl,
      { headers: requestHeaders, ...(data !== undefined ? { data } : {}) },
    ) as APIResponse;

    const body = await this.safeParseBody(response);
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(response.headers())) {
      headers[key] = value as string;
    }

    this.logger.logResponse(method, fullUrl, response.status(), headers, body);
    StatusCodeValidator.validate(response, expectedStatuses, method, fullUrl);

    return { response, body, headers };
  }

  protected async get(url: string, token = '', expectedStatuses: number[] = [200]): Promise<HttpResponse> {
    return this.httpCall('GET', url, undefined, token, expectedStatuses);
  }

  protected async post<T extends object>(
    url: string,
    data?: T,
    token = '',
    expectedStatuses: number[] = [200, 201],
  ): Promise<HttpResponse> {
    return this.httpCall('POST', url, data, token, expectedStatuses);
  }

  protected async put<T extends object>(
    url: string,
    data?: T,
    token = '',
    expectedStatuses: number[] = [200, 201],
  ): Promise<HttpResponse> {
    return this.httpCall('PUT', url, data, token, expectedStatuses);
  }

  protected async patch<T extends object>(
    url: string,
    data?: T,
    token = '',
    expectedStatuses: number[] = [200],
  ): Promise<HttpResponse> {
    return this.httpCall('PATCH', url, data, token, expectedStatuses);
  }

  protected async delete(
    url: string,
    token = '',
    data?: unknown,
    expectedStatuses: number[] = [200, 204],
  ): Promise<HttpResponse> {
    return this.httpCall('DELETE', url, data as object, token, expectedStatuses);
  }
}
