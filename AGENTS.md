# Repository Guidelines

## Project Structure

Define public customer and order routes in `app/gateway/app.mjs`. Internal Fastify apps live under `app/services/`. Orders calls Customers and Payments directly. Keep Payments internal when adding gateway routes.

Use `app/start.mjs` to select a service and start its HTTP listener. Put shared JSON schemas in `app/lib/contracts.mjs` and HTTP helpers in `app/lib/http.mjs`. Kubernetes application manifests live in `k8s/base/`, the HTTPRoute in `k8s/edge/`, and the example platform Gateway in `k8s/platform/`.

## Build, Test, and Development Commands

Run these commands from the repository root with Node.js 22 or newer for local development.

- `npm install` installs the application dependencies.
- `npm test` starts all four services on temporary loopback ports and runs the local suite.
- `docker compose up --build -d` builds and starts the stack. The gateway listens at `http://127.0.0.1:8080`.
- `npm run test:e2e` checks the running gateway. Set `BASE_URL` to test another deployment.
- `docker compose down` stops and removes the Compose stack.

## Coding Style and Naming

Use ES modules (`.mjs`), two-space indentation, single quotes, and semicolons. Match the surrounding code for formatting. The project has no configured linter or formatter. Use camelCase for JavaScript helpers and service factories such as `buildOrders`. Preserve snake_case in API fields such as `amount_cents`.

## Testing Guidelines

Use `node:test` and `node:assert/strict`. Add public API cases to `tests/checks.mjs` so both suites exercise them. Keep cases that stop dependencies in `tests/local.test.mjs`. Name new suites `*.test.mjs` and add them to the relevant test script in `package.json`, which lists suites explicitly. No coverage threshold is configured.

## Commits and Pull Requests

Keep commit subjects short and lowercase, consistent with `initial import`. For changes, name the affected component and the action. In each pull request, describe the observable behavior, list the checks you ran, and link a related issue when applicable.
