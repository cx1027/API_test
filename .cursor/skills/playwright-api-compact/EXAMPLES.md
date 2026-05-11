# Playwright API Reverse Engineer — Examples

Complete before/after examples showing the analysis input (user query) and the expected output delivered.

---

## Example 1: Full Architecture Analysis

### Input (User Query)

> "Analyze this Playwright API testing repo. Identify folder structure, fixtures, clients, helper utilities, data factories, test naming conventions, and test layering."

### Expected Output

```markdown
# [Repo Name] — Architecture Analysis

## 1. Folder Structure

```
repo-root/
├── api/
│   ├── clients/
│   │   └── anAPIClient.ts           # Client facade
│   └── controllers/
│       ├── basePlaywrightController.ts
│       ├── anAPI/
│       │   └── baseApiController.ts
│       └── jsonPlaceholder/
│           └── jsonPlaceholderController.ts
├── config/
│   └── playwright.api.config.ts
├── fixtures/
│   └── fixtures.ts
├── helpers/
│   └── helpersAPI.ts
├── utils/
│   ├── apiUtils.ts
│   ├── loggingApiClient.ts
│   ├── requestLogger.ts             # Feature 1: TestLogger + RequestLogBuffer
│   ├── statusCodeValidator.ts        # Feature 2: StatusCodeValidator
│   └── schemaValidator.ts           # Feature 3: shouldMatchSchema + AJV
├── tests/api/
│   ├── 01-get-posts.test.ts
│   ├── 02-post-create.test.ts
│   ├── 03-put-patch-update.test.ts
│   ├── 04-delete-remove.test.ts
│   └── 05-combined-scenarios.test.ts
├── global-setup.ts
├── playwright.config.ts
└── package.json
```

## 2. Built-in Validation Features

### Feature 1 — Automatic Logging with RequestLogBuffer

Every HTTP call through `BaseApiController` logs request (before) and response (after) to a singleton `RequestLogBuffer`. The fixture clears the buffer at test start and injects the last 10 entries into any assertion failure.

### Feature 2 — Inline Status Code Validation

Each HTTP verb method calls `StatusCodeValidator.validate()` after receiving the response. Mismatch throws `StatusCodeError` immediately — no manual `expect(status).toBe()` needed.

### Feature 3 — AJV Schema Validation via shouldMatchSchema

Extended `expect()` from `utils/schemaValidator.ts` with `shouldMatchSchema(schema)` matcher. Uses AJV with `ajv-formats` for full JSON Schema support.

## 3. Fixtures

**File:** `fixtures/fixtures.ts`

| Fixture | Scope | Provides |
|---------|-------|----------|
| `apiClient` | test | `ApiClient` instance with context-aware logging |
| `expect` | test | `expect` with `shouldMatchSchema` + log injection |
| `setupApiClient` | worker | `ApiClient` for beforeAll setup ops |

Context detection via `detectExecutionContext()` — determines beforeAll vs test vs afterAll from testInfo.

## 4. Client / Controller Hierarchy

```
ApiClient (facade)
  └── JsonPlaceholderController (Tier 3 — domain methods)
          └── BaseApiController (Tier 2 — HTTP verbs + auth + logging + validation)
                  └── BasePlaywrightController (Tier 1 — request holder)
```

### Endpoints

| Method | URL |
|--------|-----|
| `getAllPosts()` | GET /posts |
| `getPostById(id)` | GET /posts/{id} |
| `createPost(data)` | POST /posts |
| `updatePost(id, data)` | PUT /posts/{id} |
| `patchPost(id, data)` | PATCH /posts/{id} |
| `deletePost(id)` | DELETE /posts/{id} |

## 5. Test Naming Conventions

**Files:** `{priority}-{description}.test.ts`
```
01-get-posts.test.ts
02-post-create.test.ts
```

**Tests:** `{verb} {resource} - {expected behavior}`
```
"Get all posts - should return 100 posts"
"Create post - should return 201 with created post"
```

## 6. Test Layering

| Layer | File | Responsibility |
|-------|------|----------------|
| Tests | `tests/api/*.test.ts` | Test cases using fixtures |
| Fixtures | `fixtures/fixtures.ts` | Context-aware client + log injection + custom expect |
| Clients | `api/clients/anAPIClient.ts` | Facade grouping controllers |
| Controllers | `api/controllers/**/*.ts` | HTTP logic + logging + validation + domain methods |
| Utilities | `utils/*.ts` | Logging buffer, status validation, schema validation |
| Helpers | `helpers/helpersAPI.ts` | Validation, data generation |
```

---

## Example 2: Reusable Pattern Extraction

### Input (User Query)

> "Summarize this repo into reusable patterns for API test architecture, not project-specific details."

### Expected Output

```markdown
# Reusable API Test Architecture Patterns

## Pattern 1: 3-Tier Controller Hierarchy

**Problem:** How to structure API client code so it's reusable across services, avoids HTTP verb boilerplate, and separates concerns cleanly.

**Solution:** Three layers with single responsibility.

```
Tier 1 — Request Holder
  Holds: APIRequestContext
  File:  api/controllers/basePlaywrightController.ts

Tier 2 — HTTP Verbs + Auth + Logging + Validation
  Adds:  get(), post(), put(), patch(), delete()
        + automatic logging via TestLogger
        + inline status validation via StatusCodeValidator
  File:  api/controllers/anAPI/baseApiController.ts

Tier 3 — Service Controller
  Adds:  getAllItems(), createItem(data), updateItem(id, data), etc.
  File:  api/controllers/serviceName/serviceController.ts
```

```typescript
// Tier 3 never calls this.request.get directly
class ItemsController extends BaseApiController {
  async getAllItems()     { const r = await this.get(url); return r.response; }
  async createItem(data)  { const r = await this.post(url, data); return r.response; }
}
```

**Design intent:** Tier 3 is pure domain logic. Tier 2 handles all cross-cutting concerns (logging, auth, validation). Adding a new service means writing only a Tier 3 class.

---

## Pattern 2: Automatic Logging with RequestLogBuffer

**Problem:** API calls need to be logged automatically, and when an assertion fails, the recent request/response history should be injected into the error for fast debugging.

**Solution:** A singleton `RequestLogBuffer` stores the last 50 log entries. The fixture clears it at test start. Every HTTP call pushes an entry via `TestLogger.logRequest()` and `TestLogger.logResponse()`. On assertion failure, the custom `expect` wrapper injects recent entries into the error.

```typescript
// utils/requestLogger.ts
export class RequestLogBuffer {
  private static instance: RequestLogBuffer;
  private entries: LogEntry[] = [];

  static getInstance(): RequestLogBuffer { /* ... */ }

  push(entry: LogEntry): void {
    this.entries.push(entry);
    if (this.entries.length > 50) this.entries.shift();
  }

  getRecent(count = 10): LogEntry[] {
    return this.entries.slice(-count);
  }
}

export class TestLogger {
  logRequest(method, url, headers?, body?) { /* ... push to buffer ... */ }
  logResponse(method, url, status, headers?, body?) { /* ... push to buffer ... */ }
}
```

```typescript
// fixtures/fixtures.ts — injects logs into assertion failure
const expectWithLogInjection = Object.create(expect);

// Override fail to inject recent logs
expectWithLogInjection.fail = async (message: string) => {
  const logs = RequestLogBuffer.getInstance().getRecent(10);
  const logLines = logs.map(l => `  [${l.timestamp}] ${l.method} ${l.url} → ${l.status}`).join('\n');
  throw new Error(`${message}\n\n--- Recent Request Log ---\n${logLines}\n--- End Log ---`);
};
```

**Error output on failure:**
```
Error: expect(received).toHaveProperty('token')

--- Recent Request Log ---
  [2026-05-11T10:00:00.000Z] POST /auth/register → 201
  [2026-05-11T10:00:01.000Z] GET /products → 200
--- End Log ---
```

**Design intent:** Zero boilerplate in tests. Logging happens automatically. Debugging information appears exactly when needed.

---

## Pattern 3: Inline Status Code Validation

**Problem:** Each test manually checks `expect(response.status()).toBe(201)`. This is repetitive and tests continue running even when they should fail immediately.

**Solution:** `StatusCodeValidator.validate()` is called inline in every HTTP method in `BaseApiController`. It throws `StatusCodeError` immediately if the status doesn't match expected values.

```typescript
// utils/statusCodeValidator.ts
export class StatusCodeError extends Error {
  constructor(
    public readonly expected: number[],
    public readonly actual: number,
    public readonly method: string,
    public readonly url: string,
  ) { super(`Expected ${expected.join(' or ')}, received ${actual} on ${method} ${url}`); }
}

export class StatusCodeValidator {
  static validate(response, expectedStatuses, method, url): void {
    if (!expectedStatuses.includes(response.status())) {
      throw new StatusCodeError(expectedStatuses, response.status(), method, url);
    }
  }
}
```

```typescript
// BaseApiController.httpCall() — called by every verb method
private async httpCall(method, url, data?, token?, expectedStatuses = [200, 201]) {
  // 1. Log request
  this.logger.logRequest(method, url, headers, data);

  // 2. Execute HTTP call
  const response = await this.request[method.toLowerCase()](url, options);

  // 3. Log response
  this.logger.logResponse(method, url, response.status(), headers, body);

  // 4. Validate status — throws immediately if mismatch
  StatusCodeValidator.validate(response, expectedStatuses, method, url);

  // 5. Return wrapped response
  return { response, body, headers };
}
```

**Default expected statuses by verb:**

| Verb | Default |
|------|---------|
| GET | [200] |
| POST | [200, 201] |
| PUT | [200, 201] |
| PATCH | [200] |
| DELETE | [200, 204] |

Override per-call: `this.post(url, data, token, [201, 202])`

**Design intent:** Fail fast, no wasted assertions on wrong status. Tests express intent, not mechanics.

---

## Pattern 4: AJV Schema Validation via shouldMatchSchema

**Problem:** Testing response shape requires many `expect(body).toHaveProperty()` assertions that are verbose and miss nested errors.

**Solution:** Extend Playwright's `expect` with `shouldMatchSchema(schema)` using AJV. Single assertion validates the entire response shape.

```typescript
// utils/schemaValidator.ts
import Ajv from 'ajv';
import { test as base } from '@playwright/test';

const ajv = new Ajv({ allErrors: true, verbose: true });

base.expect.extend({
  async shouldMatchSchema(schema: object) {
    const data = this.value;
    const valid = ajv.validate(schema, data);
    if (!valid) {
      const errors = ajv.errors?.map(
        e => `  ${e.instancePath}: ${e.message} (received: ${JSON.stringify(e.data)})`,
      );
      throw new Error(`Schema validation failed:\n${errors.join('\n')}`);
    }
  },
});

export const expect = base.expect;
```

**Usage in tests:**
```typescript
import { expect } from '../utils/schemaValidator';

test('Register - should return valid user shape', async ({ apiClient }) => {
  const body = await apiClient.auth.register(user).then(r => r.json());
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

**Design intent:** One assertion validates everything. Errors show the exact JSON path and received value. Supports full JSON Schema with ajv-formats.

---

## Pattern 5: Context Detection in Fixtures

**Problem:** A single fixture must work inside beforeAll hooks and test bodies, but logging needs to know which context it is in.

**Solution:** Runtime detection using multiple heuristics on testInfo.

```typescript
function detectExecutionContext(testInfo: any): 'beforeAll' | 'test' | 'afterAll' {
  if (!testInfo.title) return 'beforeAll';
  if (testInfo.fn?.toString().includes('beforeAll')) return 'beforeAll';
  if (new Error().stack?.includes('beforeAll')) return 'beforeAll';
  if (!globalThis.__seenFiles?.has(testInfo.file)) {
    globalThis.__seenFiles ??= new Map();
    globalThis.__seenFiles.set(testInfo.file, Date.now());
    return 'beforeAll';
  }
  return 'test';
}

export const test = base.extend({
  apiClient: async ({ request }, use, testInfo) => {
    const context = detectExecutionContext(testInfo);
    RequestLogBuffer.getInstance().clear();          // Clear buffer at test start
    const loggingRequest = context === 'beforeAll'
      ? LoggingRequestContext.forSetup(request, testInfo.title)
      : LoggingRequestContext.forTest(request, testInfo.title);
    const apiClient = new ApiClient(loggingRequest as any, context, testInfo.title);
    await use(apiClient);
    loggingRequest.finalize(testInfo.status === 'failed' ? 'FAILED' : 'PASSED');
  },
});
```

**Design intent:** No duplicate fixtures for setup vs test. Detection uses multiple checks because no single one is 100% reliable. Buffer is cleared at the start of each test to keep injected logs relevant.

---

## Pattern 6: Context-Aware Log Files

**Problem:** Log files must be findable by context, test name, and timestamp across parallel workers.

**Solution:** Encode all identifying information into the filename.

```
# Format: {CONTEXT_PREFIX}_{sanitized_test_name}_{ISO_timestamp}.log
# Examples:
SETUP_cleanup_users_2026-05-10T21-00-00-000Z.log
TEST_create_user_should_return_201_2026-05-10T21-01-00-000Z.log
TEARDOWN_finalize_2026-05-10T21-02-00-000Z.log
```

```typescript
private generateFileName(): string {
  const prefix = { beforeAll: 'SETUP', test: 'TEST', afterAll: 'TEARDOWN' }[context];
  const clean = name.replace(/[<>:"/\\|?*\[\](){}]/g, '_')
                    .replace(/\s+/g, '_')
                    .replace(/_+/g, '_')
                    .toLowerCase()
                    .substring(0, 80);
  return `${prefix}_${clean}_${timestamp}.log`;
}
```

**Design intent:** Every dimension is in the filename — grep by SETUP, TEST, or TEARDOWN to isolate any phase.

---

## Pattern 7: Environment Cascade

**Problem:** Different environments (local, CI, staging) need different base URLs and credentials, but the code should not change.

**Solution:** global-setup.ts loads env-specific JSON config and merges into process.env, with explicit vars taking precedence.

```typescript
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
  } catch { /* Use defaults */ }
}
```

**Design intent:** Explicit environment variables always win — CI injects secrets without touching config files.
```

---

## Example 3: Quick Project Summary

### Input (User Query)

> "What testing patterns does this repo use?"

### Expected Output (concise)

```markdown
# Testing Patterns

| Pattern | Where | Purpose |
|---------|-------|---------|
| 3-tier controller hierarchy | `api/controllers/` | Separation of concerns |
| Facade client | `api/clients/anAPIClient.ts` | Single entry point for all controllers |
| Auto-logging + log injection | `utils/requestLogger.ts`, `fixtures/fixtures.ts` | Automatic request/response logging with failure context |
| Status code validation | `utils/statusCodeValidator.ts`, `baseApiController.ts` | Inline validation — fail fast |
| AJV schema validation | `utils/schemaValidator.ts` | `expect(body).shouldMatchSchema(schema)` |
| Context detection | `fixtures/fixtures.ts` | Detect beforeAll vs test vs afterAll |
| File-named logs | `utils/requestLogger.ts` | SETUP/TEST/TEARDOWN prefix in filenames |
| Env cascade | `global-setup.ts` | Env-specific config overrides |
| Retry + wait utilities | `utils/apiUtils.ts` | Flaky operation handling |
| RequestLogBuffer singleton | `utils/requestLogger.ts` | In-memory log buffer for error injection |

**Layer stack:**
```
test → fixtures → ApiClient (facade) → ServiceController (Tier 3)
      → BaseApiController (Tier 2)
        → logs via TestLogger + RequestLogBuffer
        → validates via StatusCodeValidator
      → LoggingRequestContext (proxy)
      → TestLogger (file writer)
```

**Built-in validation flow:**
1. HTTP call fires → `TestLogger.logRequest()` records it
2. Response arrives → `TestLogger.logResponse()` records it + stored in `RequestLogBuffer`
3. `StatusCodeValidator.validate()` checks status → throws `StatusCodeError` if mismatch
4. Test body continues → if `expect()` fails, logs are injected into error
5. If `expect(body).shouldMatchSchema(schema)` is used → AJV validates and throws on mismatch
```
