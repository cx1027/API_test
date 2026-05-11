import { APIRequestContext } from '@playwright/test';
import { BaseApiController, HttpResponse } from './baseApiController';
import { LogContext } from '../../utils/requestLogger';

export interface AddCartItemPayload {
  productId: string;
  quantity: number;
}

export interface UpdateCartItemPayload {
  quantity: number;
}

export class CartController extends BaseApiController {
  constructor(request: APIRequestContext, context?: LogContext, testName?: string) {
    super(request, context, testName);
  }

  async getCart(token: string): Promise<HttpResponse> {
    return super.get('/cart', token);
  }

  async clearCart(token: string): Promise<void> {
    const cartResult = await this.getCart(token);
    const cart = cartResult.body as { items: Array<{ productId: string }> };
    for (const item of cart.items || []) {
      try {
        await this.removeItem(token, item.productId);
      } catch (e) {
        // Silently ignore 404 — item may have been removed by a parallel worker
      }
    }
  }

  async addItem(token: string, data: AddCartItemPayload): Promise<HttpResponse> {
    return this.post('/cart/items', data, token);
  }

  async updateItem(token: string, productId: string, data: UpdateCartItemPayload): Promise<HttpResponse> {
    return this.patch(`/cart/items/${productId}`, data, token);
  }

  async removeItem(token: string, productId: string): Promise<HttpResponse> {
    return this.delete(`/cart/items/${productId}`, token);
  }
}
