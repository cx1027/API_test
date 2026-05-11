import { APIRequestContext } from '@playwright/test';
import { BaseApiController, HttpResponse } from './baseApiController';
import { LogContext } from '../../utils/requestLogger';

export interface OrderCustomer {
  name: string;
  email: string;
  address: string;
  city: string;
  postcode: string;
}

export interface PlaceOrderPayload {
  customer: OrderCustomer;
}

export class OrdersController extends BaseApiController {
  constructor(request: APIRequestContext, context?: LogContext, testName?: string) {
    super(request, context, testName);
  }

  async list(token: string): Promise<HttpResponse> {
    return this.get('/orders', token);
  }

  async place(token: string, data: PlaceOrderPayload): Promise<HttpResponse> {
    return this.post('/orders', data, token, [201]);
  }

  async getById(token: string, orderId: string): Promise<HttpResponse> {
    return this.get(`/orders/${orderId}`, token);
  }
}
