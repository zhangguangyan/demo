# Platform-independent microservices with Fastify

Node.js 22+ and Fastify 5 throughout. Four independent HTTP services, one application boundary, no Kubernetes SDK or service registry in the application. The same code runs natively, in Docker Compose or in Kubernetes.

```mermaid
flowchart TD
  Client --> Edge[Platform Gateway / Kubernetes Gateway API]
  Edge --> G
  subgraph Application
    G[Application Gateway / Fastify] --> O[Orders API / Fastify]
    G --> C[Customers API / Fastify]
    O --> C
    O --> P[Payments API / Fastify]
  end
```

Locally, clients connect directly to the application gateway. Orders calls Customers and Payments directly; neither gateway participates in east-west traffic. Payments is not a public route. This is API encapsulation, not a network security boundary.

## Quick start: Docker Compose

```sh
docker compose up --build -d
docker compose logs -f gateway
```

In another terminal:

```sh
curl http://localhost:8080/api/customers/c001
curl -i http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"customer_id":"c001","amount_cents":2599,"currency":"AUD"}'
```

Expected response: HTTP 201 with generated UUIDs for `order_id` and `payment_id`, plus `customer_id`, `amount_cents`, `currency` and `status: confirmed`. Only AUD and positive integer amounts up to 1,000,000 cents are accepted. Payments are simulated.

```sh
docker compose down
```

## Test locally without Docker or Kubernetes

Requires Node.js 22+ and access to npm for dependency installation.

```sh
npm install
npm test
```

This starts four real HTTP listeners on ephemeral loopback ports, runs six public API checks and two dependency-failure checks, and closes the listeners. No container runtime or cluster is necessary. Fastify schema validation returns HTTP 400 for invalid input.

To test an already running deployment:

```sh
npm run test:e2e
BASE_URL=http://127.0.0.1:8080 npm run test:e2e
```

The external E2E suite runs the six non-destructive public checks (payments are simulated). Optional `HTTP_HOST=demo.example.test` sets the HTTP Host header for testing a Gateway API listener.

To run four separate processes manually, use four terminals after `npm install`:

```sh
PORT=8001 npm start -- customers
PORT=8002 npm start -- payments
PORT=8003 CUSTOMER_API_URL=http://127.0.0.1:8001 PAYMENT_API_URL=http://127.0.0.1:8002 npm start -- orders
PORT=8080 ORDER_API_URL=http://127.0.0.1:8003 CUSTOMER_API_URL=http://127.0.0.1:8001 npm start -- gateway
```

## Explicit semantic dependencies

| Consumer | Dependency | Environment variable | Compose/Kubernetes value |
|---|---|---|---|
| Gateway | Orders API | ORDER_API_URL | http://orders:8000 |
| Gateway | Customers API | CUSTOMER_API_URL | http://customers:8000 |
| Orders | Customers API | CUSTOMER_API_URL | http://customers:8000 |
| Orders | Payments API | PAYMENT_API_URL | http://payments:8000 |

Contracts are in `app/lib/contracts.mjs`. Fastify JSON Schema validates inbound requests. Orders additionally checks downstream response shape and identifiers. URLs are validated at startup. The shared schemas are wire contracts, not infrastructure conventions. No service name is embedded in business logic.

`DEPENDENCY_TIMEOUT_MS` defaults to 2000 per downstream call; `UPSTREAM_TIMEOUT_MS` defaults to 10000 at the application gateway. There are no automatic retries. Configure the outer platform timeout above the application gateway budget, subject to the overall client deadline. Request IDs are generated at the public application gateway and propagated to internal services; external caller-supplied IDs are not trusted. Health checks indicate process readiness only.

The application gateway is deliberately a small JSON API gateway, not a general streaming reverse proxy. It forwards only declared methods and paths, translates upstream failures, and does not forward arbitrary headers, cookies or authentication credentials. Add explicit security and header policies before production use.

## Kubernetes deployment

`k8s/base` contains the application namespace, four Deployments and four ClusterIP Services. Each Deployment runs as non-root with health probes and disables automatic service-account token mounting.

Build and make all images available on the cluster nodes. For a registry reachable by the cluster, replace the example registry below with your own:

```sh
REGISTRY=registry.example.com/business-demo
for service in gateway orders customers payments; do
  docker build --build-arg SERVICE="$service" -t "$REGISTRY/$service:0.2.0" .
  docker push "$REGISTRY/$service:0.2.0"
done
```

For mixed ARM64/AMD64 clusters, build and push a multi-architecture image for each service using `docker buildx build --platform linux/amd64,linux/arm64 --push ...` instead. Edit `k8s/base/kustomization.yaml` to add these image overrides (replace the registry):

```yaml
images:
  - name: business-demo/gateway
    newName: registry.example.com/business-demo/gateway
  - name: business-demo/orders
    newName: registry.example.com/business-demo/orders
  - name: business-demo/customers
    newName: registry.example.com/business-demo/customers
  - name: business-demo/payments
    newName: registry.example.com/business-demo/payments
```

Alternatively, load the original `business-demo/*:0.2.0` images into all relevant cluster nodes; instructions depend on the runtime.

```sh
kubectl apply -k k8s/base
kubectl -n business-demo get deploy,pods,svc
kubectl -n business-demo port-forward svc/gateway 8080:8080
```

Test using the same curl examples or `npm run test:e2e`.

### Optional platform gateway

Requires Gateway API CRDs and a compatible installed controller/GatewayClass. Use an existing platform Gateway, or edit `k8s/platform/gateway.example.yaml` to replace `REPLACE_WITH_GATEWAY_CLASS` and apply it. The example is HTTP-only and allows routes from the application namespace. Adjust parent references and hostname in `k8s/edge/httproute.yaml` to match your platform.

```sh
kubectl apply -f k8s/platform/gateway.example.yaml # only if provisioning the example
kubectl apply -f k8s/edge/httproute.yaml
kubectl -n business-demo get httproute business-demo -o yaml
```

The HTTPRoute maps `/api` to the application gateway alone. The platform has no knowledge of the business API routes. Configure real DNS/TLS and network access separately.

## Scope and validation

This teaching sample deliberately omits authentication/authorisation, real payments, databases, idempotency, distributed transactions, production network policies, HA replicas and full tracing. Configure appropriate security controls, workload identities, timeouts and reliability patterns before production. The single shared package and Dockerfile simplify the sample; images contain the small source tree but start separate services. The npm dependency is constrained to Fastify 5; generate and commit `package-lock.json` with `npm install` for repeatable builds.

The source was checked with `node --check` and configuration parsed/checked structurally. Runtime tests were not executed during generation because the npm registry was unreachable and Fastify was not installed. Docker/Kubernetes were unavailable. Run the commands above to verify the sample in your environment.
