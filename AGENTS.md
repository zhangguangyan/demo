# Repository Guidelines

## Project Structure

`app/gateway/app.mjs` defines the public customer and order routes. The Fastify apps under `app/services/customers/`, `app/services/orders/`, and `app/services/payments/` implement the internal APIs. Orders calls Customers and Payments directly. Keep Payments internal when changing gateway routes.

`app/start.mjs` selects a service and starts its HTTP listener. Put shared JSON schemas in `app/lib/contracts.mjs` and HTTP helpers in `app/lib/http.mjs`. Kubernetes application manifests live in `k8s/base/`, the HTTPRoute in `k8s/edge/`, and the example platform Gateway in `k8s/platform/`.

## Build, Test, and Development Commands

Run these commands from the demo directory.

- `npm install` installs Fastify for local development with Node.js 22 or newer.
- `npm test` starts all four services on temporary loopback ports and runs the local suite.
- `docker compose up --build -d` builds and starts the stack. The gateway listens at `http://127.0.0.1:8080`. Run `docker compose down` to stop it.
- `npm run test:e2e` checks the running gateway. Set `BASE_URL` to target another deployment.

## Coding Style and Naming

Use ES modules (`.mjs`), two-space indentation, single quotes, and semicolons. Match the surrounding code for formatting. The demo has no configured linter or formatter. Use camelCase for JavaScript helpers and follow the service factory pattern, such as `buildOrders`. Preserve snake_case in API fields such as `amount_cents`.

## Testing Guidelines

Use `node:test` and `node:assert/strict`. Name suite files `*.test.mjs`. Add public API cases to `tests/checks.mjs` so both suites exercise them. Keep cases that stop dependencies in `tests/local.test.mjs`. The test scripts specify suite files explicitly, so update the relevant script when adding a suite. No coverage threshold is configured.

## Commits and Pull Requests

Recent commit subjects are short and usually lowercase, such as `add kubectl`. Name the affected component and the change. In a pull request, describe the observable behavior, report the checks you ran, and link a related issue when applicable.
