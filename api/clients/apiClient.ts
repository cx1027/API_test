import { APIRequestContext } from '@playwright/test';
import { AuthController } from '../controllers/authController';
import { ProductsController } from '../controllers/productsController';
import { CartController } from '../controllers/cartController';
import { OrdersController } from '../controllers/ordersController';
import { LogContext } from '../../utils/requestLogger';

export class ApiClient {
  readonly auth: AuthController;
  readonly products: ProductsController;
  readonly cart: CartController;
  readonly orders: OrdersController;

  constructor(request: APIRequestContext, context?: LogContext, testName?: string) {
    this.auth = new AuthController(request, context, testName);
    this.products = new ProductsController(request, context, testName);
    this.cart = new CartController(request, context, testName);
    this.orders = new OrdersController(request, context, testName);
  }
}
