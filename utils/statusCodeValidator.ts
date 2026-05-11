import { APIResponse } from '@playwright/test';

export class StatusCodeError extends Error {
  public readonly expected: number[];
  public readonly actual: number;
  public readonly method: string;
  public readonly url: string;

  constructor(expected: number[], actual: number, method: string, url: string) {
    super(`Expected ${expected.join(' or ')}, but received ${actual} on ${method} ${url}`);
    this.name = 'StatusCodeError';
    this.expected = expected;
    this.actual = actual;
    this.method = method;
    this.url = url;
  }
}

export class StatusCodeValidator {
  static validate(
    response: APIResponse,
    expected: number[],
    method: string,
    url: string,
  ): void {
    if (!expected.includes(response.status())) {
      throw new StatusCodeError(expected, response.status(), method, url);
    }
  }
}
