# Playwright API Reverse Engineer — Reference

Detailed pattern documentation with code examples. The agent reads this file selectively, not always from the start.

---

## Pattern 1: 3-Tier Controller Hierarchy

Separates HTTP transport logic, URL construction, and domain methods into three distinct class layers. Tier 2 additionally handles logging, auth headers, and status code validation.

### Tier 1 — Request Holder

```typescript
// api/controllers/basePlaywrightController.ts
import { APIRequestContext } from '@playwright/test';

class BasePlaywrightController {
  request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this.request = request;
  }
}
```

**Purpose:** Thin wrapper that holds the raw Playwright request context. Never contains HTTP logic.

### Tier 2 — HTTP Verbs + Auth + Logging + Validation

```typescript
// api/controllers/baseApiController.ts
class BaseApiController extends BasePlaywrightController {
  protected readonly baseUrl: string;
  private readonly logger: TestLogger;

  constructor(request: APIRequestContext, context?: LogContext, testName?: string) {
    super(request);
    this.baseUrl = process.env.API_BASE_URL || 'http://localhost:4000';
    this.logger = new TestLogger({ testName, context });
  }

  private async httpCall<T extends object>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    data?: T,
    token = '',
    expectedStatuses: number[] = [200, 201],
  ): Promise<{ response: APIResponse; body: unknown; headers: Record<string, string> }> {
    const requestHeaders = this.buildHeaders(token);

    // Feature 1: Automatic logging — before call
    this.logger.logRequest(method, url, requestHeaders, data);

    const response = await (this.request as Record<string, Function>)[method.toLowerCase()](
      url,
      { headers: requestHeaders, ...(data !== undefined ? { data } : {}) },
    ) as APIResponse;

    const body = await this.safeParseBody(response);

    // Feature 1: Automatic logging — after response
    this.logger.logResponse(method, url, response.status(), response.headers(), body);

    // Feature 2: Status code validation — throws immediately on mismatch
    StatusCodeValidator.validate(response, expectedStatuses, method, url);

    return { response, body, headers: response.headers() };
  }

  protected async get(url, token = '', expectedStatuses = [200])     { return this.httpCall('GET', url, undefined, token, expectedStatuses); }
  protected async post(url, data?, token = '', expectedStatuses = [200, 201]) { return this.httpCall('POST', url, data, token, expectedStatuses); }
  protected async put(url, data?, token = '', expectedStatuses = [200, 201]) { return this.httpCall('PUT', url, data, token, expectedStatuses); }
  protected async patch(url, data?, token = '', expectedStatuses = [200]) { return this.httpCall('PATCH', url, data, token, expectedStatuses); }
  protected async delete(url, token = '', data?, expectedStatuses = [200, 204]) { /* same pattern */ }
}
```

**Purpose:** All HTTP verb wrappers in one place. Handles logging, auth headers, status validation, and error parsing. Tier 3 controllers never write `this.request.get/post/etc` directly.

### Tier 3 — Domain Methods

```typescript
// api/controllers/serviceName/serviceController.ts
class ServiceController extends BaseApiController {
  constructor(request: APIRequestContext, context?: LogContext, testName?: string) {
    super(request, context, testName);
  }

  async getAllItems() {
    const r = await this.get(`${this.baseUrl}/items`);
    return r.response; // Returns the APIResponse, body is already parsed
  }

  async createItem(data) {
    const r = await this.post(`${this.baseUrl}/items`, data);
    return r.response;
  }
}
```

**Purpose:** Pure domain logic. Composes Tier 2 methods with service-specific URLs. Returns `APIResponse` for backward compatibility.

---

## Pattern 2: Automatic Logging + RequestLogBuffer (Feature 1)

Every HTTP call logs request and response. A singleton buffer stores the last 50 entries. The fixture clears it at test start and injects recent logs into assertion failures.

```typescript
// utils/requestLogger.ts
export class RequestLogBuffer {
  private static instance: RequestLogBuffer;
  private entries: LogEntry[] = [];

  static getInstance(): RequestLogBuffer {
    if (!RequestLogBuffer.instance) RequestLogBuffer.instance = new RequestLogBuffer();
    return RequestLogBuffer.instance;
  }

  push(entry: LogEntry): void {
    this.entries.push(entry);
    if (this.entries.length > 50) this.entries.shift();
  }

  getRecent(count = 10): LogEntry[] {
    return this.entries.slice(-count);
  }

  clear(): void { this.entries = []; }
}

export class TestLogger {
  constructor(config) {
    this.testName = config.testName || 'UnknownTest';
    this.context = config.context || 'unknown';
  }

  logRequest(method, url, headers?, body?): void {
    this.log({ method, url, requestHeaders: headers, requestBody: body });
  }

  logResponse(method, url, status, headers?, body?): void {
    this.log({ method, url, status, responseHeaders: headers, responseBody: body });
  }

  private log(data: Partial<LogEntry>): void {
    const entry = { timestamp: new Date().toISOString(), context: this.context, testName: this.testName, ...data };
    RequestLogBuffer.getInstance().push(entry); // Push to global buffer
    // Write to file...
  }
}
```

**Log injection on assertion failure:**
```typescript
// fixtures/fixtures.ts
const expectWithLogInjection = Object.create(expect);

expectWithLogInjection.fail = async (message: string) => {
  const logs = RequestLogBuffer.getInstance().getRecent(10);
  const logLines = logs
    .map(l => `  [${l.timestamp}] ${l.method} ${l.url} → ${l.status}`)
    .join('\n');
  throw new Error(`${message}\n\n--- Recent Request Log ---\n${logLines}\n--- End Log ---`);
};

// Clear buffer at test start
RequestLogBuffer.getInstance().clear();
```

---

## Pattern 3: Inline Status Code Validation (Feature 2)

Every HTTP verb calls `StatusCodeValidator.validate()` after receiving the response. If the status code doesn't match, it throws `StatusCodeError` immediately.

```typescript
// utils/statusCodeValidator.ts
export class StatusCodeError extends Error {
  constructor(
    public readonly expected: number[],
    public readonly actual: number,
    public readonly method: string,
    public readonly url: string,
  ) {
    super(`Expected ${expected.join(' or ')}, but received ${actual} on ${method} ${url}`);
    this.name = 'StatusCodeError';
  }
}

export class StatusCodeValidator {
  static validate(response: APIResponse, expected: number[], method: string, url: string): void {
    if (!expected.includes(response.status())) {
      throw new StatusCodeError(expected, response.status(), method, url);
    }
  }
}
```

**Called from BaseApiController.httpCall():**
```typescript
// After response is received and logged:
StatusCodeValidator.validate(response, expectedStatuses, method, url);
// If mismatch, StatusCodeError is thrown immediately — test fails fast
```

**Default expected statuses:**

| Verb | Default |
|------|---------|
| GET | [200] |
| POST | [200, 201] |
| PUT | [200, 201] |
| PATCH | [200] |
| DELETE | [200, 204] |

**Override per call:**
```typescript
const r = await this.post('/auth/register', data, '', [201, 202]);
```

---

## Pattern 4: AJV Schema Validation — shouldMatchSchema (Feature 3)

Extends Playwright's `expect` with a `shouldMatchSchema(schema)` matcher using AJV. Validates response shapes without writing one assertion per field.

```typescript
// utils/schemaValidator.ts
import Ajv from 'ajv';
import { test as base } from '@playwright/test';

const sharedAjv = new Ajv({ allErrors: true, verbose: true });
require('ajv-formats')(sharedAjv);

base.expect.extend({
  async shouldMatchSchema(this: jest.Expect, schema: object) {
    const data = this.value;
    const valid = sharedAjv.validate(schema, data);
    if (!valid) {
      const formattedErrors = sharedAjv.errors?.map(
        e => `  ${e.instancePath || '/'}: ${e.message} (received: ${JSON.stringify(e.data)})`,
      );
      throw new Error(`Schema validation failed:\n${formattedErrors?.join('\n')}`);
    }
  },
});

export const expect = base.expect;
```

**Usage in tests:**
```typescript
import { expect } from '../utils/schemaValidator';

test('Register - should return valid shape', async ({ apiClient }) => {
  const body = await response.json();
  expect(body).shouldMatchSchema({
    type: 'object',
    properties: {
      token: { type: 'string' },
      user: { type: 'object', properties: { id: { type: 'string' }, email: { type: 'string' } } },
    },
    required: ['token', 'user'],
  });
});
```

**Error output:**
```
Schema validation failed:
  /token: must be string (received: 12345)
  /user/id: must be string (received: undefined)
```

---

## Pattern 5: Facade Client

Groups all service controllers under a single entry point. Passes context and testName down so Tier 2 loggers are properly configured.

```typescript
// api/clients/apiClient.ts
class ApiClient {
  readonly auth: AuthController;
  readonly products: ProductsController;
  readonly cart: CartController;
  readonly checkout: CheckoutController;

  constructor(request: APIRequestContext, context: LogContext = 'test', testName = 'UnknownTest') {
    this.auth = new AuthController(request, context, testName);
    this.products = new ProductsController(request, context, testName);
    this.cart = new CartController(request, context, testName);
    this.checkout = new CheckoutController(request, context, testName);
  }
}
```

**Usage in tests:**
```typescript
test('Create item - should return 201', async ({ apiClient }) => {
  const response = await apiClient.serviceA.createItem(data);
  expect(response.status()).toBe(201); // Status already validated inline, but this still works
});
```

---

## Pattern 6: Context Detection in Fixtures

Detects whether the fixture is running inside a `beforeAll` hook or a `test` body at runtime. Also clears the RequestLogBuffer at test start.

```typescript
// fixtures/fixtures.ts
function detectExecutionContext(testInfo): 'beforeAll' | 'test' | 'afterAll' {
  if (!testInfo.title || testInfo.title === '') return 'beforeAll';
  if (new Error().stack?.includes('beforeAll')) return 'beforeAll';
  if (!globalThis.__seenTestFiles?.has(testInfo.file)) {
    globalThis.__seenTestFiles ??= new Map();
    globalThis.__seenTestFiles.set(testInfo.file, Date.now());
    return 'beforeAll';
  }
  return 'test';
}

export const test = base.extend({
  apiClient: async ({ request }, use, testInfo) => {
    const context = detectExecutionContext(testInfo);
    const testName = testInfo.title || testInfo.file || 'unknown';

    RequestLogBuffer.getInstance().clear(); // Clear log buffer at test start

    const loggingRequest = context === 'beforeAll'
      ? LoggingRequestContext.forSetup(request, testName)
      : LoggingRequestContext.forTest(request, testName);

    const apiClient = new ApiClient(loggingRequest as any, context, testName);
    await use(apiClient);

    loggingRequest.finalize(testInfo.status === 'failed' ? 'FAILED' : 'PASSED');
  },
});
```

**Design intent:** A single fixture handles all execution contexts. The RequestLogBuffer is cleared at the start of each test so injected logs are always relevant to the current test.

---

## Pattern 7: Environment Cascade (global-setup.ts)

Loads env-specific JSON config and merges into `process.env`, with explicit env vars taking precedence.

```typescript
// global-setup.ts
async function globalSetup(config: FullConfig) {
  const env = process.env.TESTS_ENV || 'local';

  if (!process.env.API_BASE_URL) {
    process.env.API_BASE_URL = 'https://api.example.com';
  }

  try {
    const envConfig = await import(`./environments/env.${env}.json`);
    Object.entries(envConfig).forEach(([key, value]) => {
      if (!process.env[key]) {
        process.env[key] = String(value);
      }
    });
  } catch {
    // Use defaults if file not found
  }
}
```

**Design intent:** Explicit environment variables take precedence (`if (!process.env[key])`), so CI can inject secrets without modifying config files.

---

## Pattern 8: Standalone Utilities

Self-contained helpers that create and dispose their own request context.

```typescript
// utils/apiUtils.ts
async function makeApiCall(method, url, options = {}) {
  const context = await request.newContext({ baseURL });
  try {
    const response = await context.fetch(fullUrl, { method, data, headers });
    return { status: response.status(), body: await response.json(), headers };
  } finally {
    await context.dispose();
  }
}

async function retryApiCall(apiCall, { maxRetries = 3, delay = 1000 } = {}) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try { return await apiCall(); }
    catch (error) {
      if (attempt === maxRetries) throw error;
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

async function waitForCondition(condition, { timeout = 10000, interval = 500 } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await condition()) return true;
    await new Promise(r => setTimeout(r, interval));
  }
  return false;
}
```

**Design intent:** These own their lifecycle (`newContext` + `dispose`). No shared state between tests. Can be called from anywhere (setup, test, teardown).

---

## Pattern 9: Test Describe Grouping + Naming

```typescript
// File naming: {priority}-{description}.test.ts
// 01-get-items.test.ts
// 02-post-create.test.ts
// 03-put-patch-update.test.ts
// 04-delete-remove.test.ts
// 05-combined-scenarios.test.ts

test.describe('GET Requests — Resource API', () => {
  test('Get all items - should return array of items', async ({ apiClient }) => { });
  test('Get item by ID - should return single item with correct fields', async ({ apiClient }) => { });
});

test.describe('POST Requests — Resource API', () => {
  test('Create item - should return 201 with created item', async ({ apiClient }) => { });
});

test.describe('Combined Scenarios', () => {
  test('Full CRUD workflow - Create, Read, Update, Delete', async ({ apiClient }) => { });
});
```

**Naming convention:** `{verb} {resource} - {expected behavior}`

---

## Common Layer Mapping

| Project File | Maps to Pattern Layer |
|---|---|
| `fixtures/fixtures.ts` | Fixture + Context Detection + Log Injection |
| `api/clients/*.ts` | Facade Client |
| `api/controllers/basePlaywrightController.ts` | Tier 1 Controller |
| `api/controllers/baseApiController.ts` | Tier 2 Controller (logging + status + validation) |
| `api/controllers/*/serviceController.ts` | Tier 3 Controller |
| `utils/requestLogger.ts` | Feature 1: TestLogger + RequestLogBuffer |
| `utils/loggingApiClient.ts` | Logging Proxy |
| `utils/statusCodeValidator.ts` | Feature 2: StatusCodeValidator + StatusCodeError |
| `utils/schemaValidator.ts` | Feature 3: shouldMatchSchema + AJV |
| `utils/apiUtils.ts` | Standalone Utilities |
| `helpers/*.ts` | Schema Validation + Data Factories |
| `global-setup.ts` | Environment Cascade |
