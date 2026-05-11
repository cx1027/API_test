# Bidshop API Test Suite

Playwright API test suite for the Bidshop e-commerce platform. Tests cover authentication, product browsing, cart management, and checkout flows.

## Test Environment

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:4000 |
| Swagger UI | http://localhost:4000/api-docs/ |
| OpenAPI Spec | http://localhost:4000/openapi.json |

### Prerequisites

- Node.js 18+
- Frontend and backend servers must be running before executing tests
- Create the test account below.

### Test Account

| Field | Value |
|-------|-------|
| Email | `testapi@gmail.com` |
| Password | `123456` |

This account is pre-registered. Tests that need authentication share this account; each test clears the cart before execution to avoid state conflicts.

## Getting Started

```bash
# Install dependencies
npm install

# Install Playwright browsers
npx playwright install chromium

# Run all tests (tests run sequentially to avoid shared cart state conflicts)
npx playwright test

# Run with UI mode
npx playwright test --ui

# Run in headed mode (see browser)
npx playwright test --headed
```

## Test Cases

### TC-01: Health

| Test | Method | Path | Expected |
|------|--------|------|----------|
| Service is healthy | GET | /health | 200 |

### TC-02: Register

| Test | Method | Path | Expected |
|------|--------|------|----------|
| Valid registration | POST | /auth/register | 201 + token |
| Duplicate email | POST | /auth/register | 409 |
| Missing required fields | POST | /auth/register | 400 |
| Password too short (< 6 chars) | POST | /auth/register | 400 |
| Invalid email format | POST | /auth/register | 400 |

### TC-03: Login

| Test | Method | Path | Expected |
|------|--------|------|----------|
| Valid login | POST | /auth/login | 200 + token |
| Wrong password | POST | /auth/login | 401 |
| Unknown user | POST | /auth/login | 401 |

### TC-04: Current User

| Test | Method | Path | Auth | Expected |
|------|--------|------|------|----------|
| Get current user | GET | /auth/me | Bearer | 200 |
| No auth token | GET | /auth/me | No | 401 |

### TC-05: Products

| Test | Method | Path | Expected |
|------|--------|------|----------|
| List all products | GET | /products | 200 |
| Get product by valid ID | GET | /products/{id} | 200 |
| Get product by invalid ID | GET | /products/{id} | 404 |

### TC-06: Search & Filter

| Test | Method | Path | Expected |
|------|--------|------|----------|
| Search by keyword | GET | /products?search=apple | 200 |
| Search no match | GET | /products?search=xyz | 200 (empty) |
| Filter by category | GET | /products?category=Fresh Produce | 200 |
| Filter nonexistent category | GET | /products?category=NonExistent | 200 (empty) |

### TC-07: Cart

| Test | Method | Path | Auth | Expected |
|------|--------|------|------|----------|
| Get cart no auth | GET | /cart | No | 401 |
| Add valid item to cart | POST | /cart/items | Bearer | 201 |
| Add nonexistent product | POST | /cart/items | Bearer | 404 |
| Update item quantity | PATCH | /cart/items/{id} | Bearer | 200 |
| Remove item from cart | DELETE | /cart/items/{id} | Bearer | 200 |
| Remove item not in cart | DELETE | /cart/items/{id} | Bearer | 404 |

### TC-08: Checkout & Orders

| Test | Method | Path | Auth | Expected |
|------|--------|------|------|----------|
| Checkout empty cart | POST | /orders | Bearer | 400 |
| Valid checkout | POST | /orders | Bearer | 201 |
| List orders | GET | /orders | Bearer | 200 |
| Get order by ID | GET | /orders/{id} | Bearer | 200 |
| Get nonexistent order | GET | /orders/{id} | Bearer | 404 |

### TC-09: End-to-End Flow

| Test | Description | Expected |
|------|-------------|----------|
| Full flow | Register -> Login -> Add to cart -> Checkout -> Verify order | 201 |

## Project Structure

```
API_test/
├── playwright.config.ts         # Playwright configuration
├── global-setup.ts             # Environment variable setup
├── tsconfig.json               # TypeScript configuration
├── package.json
├── .env                       # Test credentials
├── fixtures/
│   └── fixtures.ts             # Test fixtures (apiClient, expect)
├── api/
│   ├── clients/
│   │   └── apiClient.ts      # Facade — groups all controllers
│   └── controllers/
│       ├── basePlaywrightController.ts   # Tier 1
│       ├── baseApiController.ts          # Tier 2 (HTTP verbs + logging + validation)
│       ├── authController.ts             # Tier 3
│       ├── productsController.ts         # Tier 3
│       ├── cartController.ts             # Tier 3
│       └── ordersController.ts          # Tier 3
├── utils/
│   ├── requestLogger.ts        # Automatic request/response logging
│   └── statusCodeValidator.ts  # Inline status code validation
├── helpers/
│   └── helpers.ts              # Test data factory, expectSchema helper
└── tests/
    ├── 01-health.test.ts
    ├── 02-register.test.ts
    ├── 03-login.test.ts
    ├── 04-me.test.ts
    ├── 05-products.test.ts
    ├── 06-cart.test.ts
    ├── 07-checkout.test.ts
    └── 08-e2e-flow.test.ts
```

## Architecture

The test framework follows a **3-tier controller architecture**:

- **Tier 1** (`BasePlaywrightController`) — Holds the raw `APIRequestContext`
- **Tier 2** (`BaseApiController`) — HTTP verb wrappers with automatic logging and status code validation
- **Tier 3** (`*Controller`) — Domain methods per service (register, login, cart, etc.)

All HTTP calls go through Tier 2, which automatically logs requests/responses to a singleton `RequestLogBuffer` and validates status codes against expected values. Schema validation is available via the `expectSchema()` helper from `helpers/helpers.ts`.

## Notes

- The API is **stateless** — there is no logout endpoint. JWT tokens are stateless.
- The backend is **in-memory** — all data resets when the server restarts.
- Cart state is **shared** across tests for the test account. Each cart test clears the cart before execution.
- The API returns **201** when adding an item to the cart (not 200).
- The `checkout with empty cart` test expects the `StatusCodeError` to be thrown by the controller's status validator, which converts the API's 400 response into an error.
