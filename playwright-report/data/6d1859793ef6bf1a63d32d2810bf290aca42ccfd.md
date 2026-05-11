# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: 07-checkout.test.ts >> Checkout & Orders — TC-08 >> TC-08c — list orders returns 200 with count and items
- Location: tests/07-checkout.test.ts:95:7

# Error details

```
StatusCodeError: Expected 200 or 204, but received 404 on DELETE http://localhost:4000/cart/items/p-002
```

# Test source

```ts
  1  | import { APIResponse } from '@playwright/test';
  2  | 
  3  | export class StatusCodeError extends Error {
  4  |   public readonly expected: number[];
  5  |   public readonly actual: number;
  6  |   public readonly method: string;
  7  |   public readonly url: string;
  8  | 
  9  |   constructor(expected: number[], actual: number, method: string, url: string) {
  10 |     super(`Expected ${expected.join(' or ')}, but received ${actual} on ${method} ${url}`);
  11 |     this.name = 'StatusCodeError';
  12 |     this.expected = expected;
  13 |     this.actual = actual;
  14 |     this.method = method;
  15 |     this.url = url;
  16 |   }
  17 | }
  18 | 
  19 | export class StatusCodeValidator {
  20 |   static validate(
  21 |     response: APIResponse,
  22 |     expected: number[],
  23 |     method: string,
  24 |     url: string,
  25 |   ): void {
  26 |     if (!expected.includes(response.status())) {
> 27 |       throw new StatusCodeError(expected, response.status(), method, url);
     |             ^ StatusCodeError: Expected 200 or 204, but received 404 on DELETE http://localhost:4000/cart/items/p-002
  28 |     }
  29 |   }
  30 | }
  31 | 
```