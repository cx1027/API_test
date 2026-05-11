import { APIRequestContext } from '@playwright/test';

export abstract class BasePlaywrightController {
  protected readonly request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this.request = request;
  }
}
