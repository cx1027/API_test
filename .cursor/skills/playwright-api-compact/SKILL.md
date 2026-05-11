---
name: playwright-api-reverse-engineer
description: >-
  Analyze a Playwright API testing repository to extract its architecture, conventions,
  layer patterns, fixture design, controller hierarchies, logging strategies, and
  reusable test design patterns. Use when exploring an unfamiliar Playwright API test
  codebase, summarizing a test framework, or reverse-engineering test architecture.
  Includes three built-in validation features: auto-logging, status code validation,
  and AJV schema validation.
---

# Playwright API Reverse Engineer

## When to Use

Apply this skill when the user asks to:
- Analyze, explore, or understand a Playwright API testing repo
- Summarize a test framework's architecture
- Reverse-engineer testing patterns from existing code
- Extract reusable patterns from a test codebase
- Document a test architecture for onboarding
- Implement or understand the three built-in validation features

**Skip this skill** for: Playwright UI/browser testing, debugging specific test failures, or writing new tests.

---

## Built-in Validation Features

The framework ships with three validation features that work out of the box:

### Feature 1: Automatic Logging — RequestLogger + RequestLogBuffer

**File:** `utils/requestLogger.ts`

Every HTTP call made through `BaseApiController` is logged automatically:

```typescript
logger.logRequest(method, url, requestHeaders, requestBody);   // before call
logger.logResponse(method, url, status, responseHeaders, body); // after response
```

A singleton `RequestLogBuffer` stores the last 50 log entries in memory. When an assertion fails, the fixture injects the recent logs into the error message:

```
Error: expect(received).toHaveProperty('token')

--- Recent Request Log ---
  [2026-05-11T10:00:00.000Z] POST /auth/register → 201
  [2026-05-11T10:00:01.000Z] GET /products → 200
--- End Log ---
```

Key files:
- `utils/requestLogger.ts` — `TestLogger` class + `RequestLogBuffer` singleton
- `utils/loggingApiClient.ts` — proxy that calls logger.logRequest/logResponse on every method
- `fixtures/fixtures.ts` — clears buffer on test start, injects logs on failure

### Feature 2: Status Code Validation — StatusCodeValidator

**File:** `utils/statusCodeValidator.ts`

Every HTTP method in `BaseApiController` calls `StatusCodeValidator.validate()` after receiving the response. If the status code does not match, it throws immediately:

```
StatusCodeError: Expected status 200 or 201, but received 400 on POST /auth/register
```

This means:
- Tests fail fast — no need to `expect(response.status()).toBe(201)` manually
- Each controller method accepts an optional `expectedStatuses` parameter (defaults vary by verb)
- `StatusCodeValidator` is imported directly into `BaseApiController.httpCall()`

```typescript
// Default expected statuses by verb:
GET    → [200]
POST   → [200, 201]
PUT    → [200, 201]
PATCH  → [200]
DELETE → [200, 204]

// Override per-call:
const result = await this.post('/auth/register', data, '', [201, 202]);
```

### Feature 3: AJV Schema Validation — shouldMatchSchema()

**File:** `utils/schemaValidator.ts`

Extends Playwright's `expect` with a `shouldMatchSchema` matcher. Validates response bodies against JSON schemas using AJV.

```typescript
import { expect } from '../utils/schemaValidator';

// In tests:
const body = await response.json();
expect(body).shouldMatchSchema({
  type: 'object',
  properties: {
    token: { type: 'string' },
    user: { type: 'object' },
  },
  required: ['token', 'user'],
});
```

Or use the fluent `expect.schema()` helper:

```typescript
await expect.schema(userSchema)(body);
```

Validation errors show the exact field path and received value:

```
Schema validation failed:
  /token: must be string (received: 12345)
  /user: must be object (received: null)
```

---

## Analysis Workflow

Run all Phase 1 steps in parallel, then Phase 2, then Phase 3.

### Phase 1: Structural Discovery

Read these files first — they define the architecture:

```
playwright.config.ts        # Config, timeouts, reporters, base URL
global-setup.ts             # Setup hook, env loading
fixtures/fixtures.ts         # What fixtures provide (includes log injection)
api/clients/*.ts            # Top-level client facade
api/controllers/**/*.ts     # All controller layers (3-tier hierarchy)
utils/*.ts                  # Helpers and utilities
  requestLogger.ts           # Feature 1: TestLogger + RequestLogBuffer
  statusCodeValidator.ts     # Feature 2: StatusCodeValidator + StatusCodeError
  schemaValidator.ts         # Feature 3: shouldMatchSchema + AJV
helpers/*.ts                # Validation and data helpers
tests/api/*.test.ts         # Test files
package.json                # Dependencies and scripts
tsconfig.json               # Path aliases
```

Use the Task tool with `explore` subagent for large repos. Use parallel Read tool calls for the config and fixture files.

### Phase 2: Pattern Identification

Map each file to the layers below. If a layer is missing, note it as absent.

| Layer | What to Find |
|-------|-------------|
| **Fixtures** | What fixtures provide. How it handles scope (test vs worker). Context detection logic. Log buffer clearing and injection. |
| **Clients** | Facade class that exposes all service controllers under named properties. Passes context + testName down. |
| **Controllers** | 3-tier hierarchy: (1) raw request holder → (2) HTTP verbs + auth + validation + logging → (3) domain methods per service. |
| **Utilities** | `requestLogger.ts` (logging + buffer), `statusCodeValidator.ts` (status check), `schemaValidator.ts` (AJV). `apiUtils.ts` (retry, wait, token extract). |
| **Logging** | `TestLogger` with context-aware file naming + `RequestLogBuffer` singleton. Log injection on assertion failure. |
| **Validation** | Status code inline check, AJV schema via custom `expect`. |
| **Config** | `global-setup.ts` environment cascade, env-specific JSON configs. |

### Phase 3: Synthesis

Produce a structured report with these sections:

1. **Architecture Overview** — the layer stack and how layers connect
2. **Folder Structure** — tree showing all key directories and files
3. **Built-in Features** — how auto-logging, status validation, and schema validation work
4. **Fixtures** — what each fixture provides, how context is detected, log injection
5. **Client/Controller Pattern** — the hierarchy and all endpoints
6. **Helper & Utility Patterns** — reusable functions beyond the controller
7. **Logging Strategy** — how requests/responses are captured + buffer injection
8. **Validation Strategy** — status code + schema validation
9. **Configuration & Environment** — how base URLs, auth, env vars are managed
10. **Test Naming Conventions** — file name pattern + test name pattern
11. **Test Layering** — table mapping layers to files and responsibilities
12. **Reusable Patterns** — distilled patterns without project-specific details

For each pattern, show the key code structure (not full files) and explain the design intent. Cite specific file paths with line ranges.

---

## Extracting Reusable Patterns

When distilling patterns, strip all project-specific names, URLs, and data. Replace with generic placeholders:

```
# Project-specific:
class JsonPlaceholderController extends BaseApiController {
  private readonly apiUrl = 'https://jsonplaceholder.typicode.com';
}

# Reusable pattern:
class ServiceController extends BaseApiController {
  private readonly apiUrl = 'https://api.example.com';
  // OR better:
  private readonly apiUrl: string;
}
```

### Pattern Categories to Extract

- **Feature 1 — Auto-logging with buffer injection**: how RequestLogBuffer stores entries and how fixtures inject them into assertion failures
- **Feature 2 — Inline status validation**: how StatusCodeValidator.validate() is called in httpCall() and throws immediately on mismatch
- **Feature 3 — AJV schema via expect**: how shouldMatchSchema extends Playwright expect with AJV validation
- **Controller hierarchy**: how the 3 tiers are implemented
- **Fixture design**: how the fixture is scoped, passes context, and clears/injects logs
- **Context detection**: how beforeAll vs test vs afterAll are distinguished
- **Environment cascade**: how env-specific config overrides defaults
- **Test naming**: the conventions for files and test descriptions
- **Data generation**: how test data is created
- **Retry/wait utilities**: how flaky operations are handled
- **Client facade**: how controllers are grouped under one entry point

---

## Output Format

Deliver the analysis as a clean markdown document. Structure reusable patterns with:
- Pattern name
- Problem it solves
- Key code structure (annotated, not full files)
- Design principle

Keep the project-specific summary brief — focus tokens on the reusable architecture.

---

## Additional Resources

- For complete pattern reference with detailed code examples, see [REFERENCE.md](REFERENCE.md)
- For before/after examples of analysis output, see [EXAMPLES.md](EXAMPLES.md)
