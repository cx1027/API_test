import { APIRequestContext } from '@playwright/test';
import { BaseApiController, HttpResponse } from './baseApiController';
import { LogContext } from '../../utils/requestLogger';

export class ProductsController extends BaseApiController {
  constructor(request: APIRequestContext, context?: LogContext, testName?: string) {
    super(request, context, testName);
  }

  async list(): Promise<HttpResponse> {
    return this.get('/products');
  }

  async getById(productId: string): Promise<HttpResponse> {
    return this.get(`/products/${productId}`);
  }

  async search(keyword: string): Promise<HttpResponse> {
    return this.get(`/products?search=${encodeURIComponent(keyword)}`);
  }

  async filterByCategory(category: string): Promise<HttpResponse> {
    return this.get(`/products?category=${encodeURIComponent(category)}`);
  }

  async health(): Promise<HttpResponse> {
    return this.get('/health');
  }
}
