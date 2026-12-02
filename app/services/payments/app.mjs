import { randomUUID } from 'node:crypto';
import { app } from '../../lib/http.mjs';
import { paymentBody } from '../../lib/contracts.mjs';
export function buildPayments(env = process.env, options = {}) {
  const server = app('payments', options);
  server.post('/payments', { schema: { body: paymentBody } }, async (req, reply) => {
    // Simulation only. No money is moved and nothing is persisted.
    return reply.code(201).send({ payment_id: randomUUID(), order_id: req.body.order_id, status: 'approved' });
  });
  return server;
}
