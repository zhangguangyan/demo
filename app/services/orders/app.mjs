import { randomUUID } from 'node:crypto';
import { app, origin, positiveInt, requestJson, HttpError } from '../../lib/http.mjs';
import { orderBody, uuidPattern } from '../../lib/contracts.mjs';
const isUuid = value => typeof value === 'string' && new RegExp(uuidPattern).test(value);
export function buildOrders(env = process.env, options = {}) {
  const customers = origin(env.CUSTOMER_API_URL, 'CUSTOMER_API_URL');
  const payments = origin(env.PAYMENT_API_URL, 'PAYMENT_API_URL');
  const timeout = positiveInt(env.DEPENDENCY_TIMEOUT_MS ?? 2000, 'DEPENDENCY_TIMEOUT_MS');
  const server = app('orders', options);
  server.post('/orders', { schema: { body: orderBody } }, async (req, reply) => {
    const { customer_id, amount_cents, currency = 'AUD' } = req.body;
    const order_id = randomUUID();
    const opts = { requestId: req.id, timeout };
    // Semantic dependencies are explicit. These calls bypass both gateways.
    const customer = await requestJson(customers, `/customers/${encodeURIComponent(customer_id)}`, opts);
    if (customer.status === 404) throw new HttpError(404, 'customer_not_found');
    if (customer.status !== 200 || customer.body?.id !== customer_id || typeof customer.body?.name !== 'string')
      throw new HttpError(502, 'invalid_dependency_response');
    const payment = await requestJson(payments, '/payments', {
      ...opts, method: 'POST', body: { order_id, amount_cents, currency },
    });
    if (payment.status !== 201 || payment.body?.order_id !== order_id || payment.body?.status !== 'approved' || !isUuid(payment.body?.payment_id))
      throw new HttpError(502, 'invalid_dependency_response');
    req.log.info({ order_id }, 'order confirmed');
    return reply.code(201).send({ order_id, customer_id, amount_cents, currency, status: 'confirmed', payment_id: payment.body.payment_id });
  });
  return server;
}
