import { app, origin, positiveInt, requestJson } from '../lib/http.mjs';
import { orderBody, customerParams } from '../lib/contracts.mjs';

export function buildGateway(env = process.env, options = {}) {
  const orders = origin(env.ORDER_API_URL, 'ORDER_API_URL');
  const customers = origin(env.CUSTOMER_API_URL, 'CUSTOMER_API_URL');
  const timeout = positiveInt(env.UPSTREAM_TIMEOUT_MS ?? 10000, 'UPSTREAM_TIMEOUT_MS');
  const server = app('gateway', { ...options, publicGateway: true });
  async function forward(req, reply, base, path) {
    const result = await requestJson(base, path, {
      method: req.method, body: req.body, requestId: req.id, timeout, gateway: true,
    });
    return reply.code(result.status).send(result.body);
  }
  // Explicit public API: payments is intentionally not exposed.
  server.post('/api/orders', { schema: { body: orderBody } },
    (req, reply) => forward(req, reply, orders, '/orders'));
  server.get('/api/customers', (req, reply) => forward(req, reply, customers, '/customers'));
  server.get('/api/customers/:id', { schema: { params: customerParams } },
    (req, reply) => forward(req, reply, customers, `/customers/${encodeURIComponent(req.params.id)}`));
  return server;
}
