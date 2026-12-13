import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { buildGateway } from '../app/gateway/app.mjs';
import { buildCustomers } from '../app/services/customers/app.mjs';
import { buildPayments } from '../app/services/payments/app.mjs';
import { buildOrders } from '../app/services/orders/app.mjs';
import { api, checks, validOrder } from './checks.mjs';

test('complete application over real HTTP, without Docker or Kubernetes', async t => {
  const servers = [];
  const options = { logger: false };
  async function start(server) {
    servers.push(server);
    return await server.listen({ port: 0, host: '127.0.0.1' });
  }
  const closed = new Set();
  async function close(server) { if (!closed.has(server)) { await server.close(); closed.add(server); } }
  try {
    const customersFixture = [
      { id: 'c001', name: 'Demo Customer' },
      { id: 'c002', name: 'Alex Chen' },
    ];
    t.mock.method(pg.Pool.prototype, 'query', async (_sql, [id] = []) => ({
      rows: id === undefined ? customersFixture : customersFixture.filter(customer => customer.id === id),
    }));
    const customers = buildCustomers({}, options);
    const payments = buildPayments({}, options);
    const CUSTOMER_API_URL = await start(customers);
    const PAYMENT_API_URL = await start(payments);
    const orders = buildOrders({ CUSTOMER_API_URL, PAYMENT_API_URL }, options);
    const ORDER_API_URL = await start(orders);
    const gateway = buildGateway({ ORDER_API_URL, CUSTOMER_API_URL }, options);
    const call = api(await start(gateway));
    // Register and await each subtest sequentially before simulating failures.
    const cases = [];
    checks((name, fn) => cases.push([name, fn]), call);
    for (const [name, fn] of cases) await t.test(name, fn);
    await t.test('empty customer table returns an empty list', async t => {
      t.mock.method(pg.Pool.prototype, 'query', async () => ({ rows: [] }));
      const r = await call('GET', '/api/customers');
      assert.equal(r.status, 200);
      assert.deepEqual(r.body, []);
    });
    await t.test('unavailable payments returns 503', async () => {
      await close(payments);
      const r = await call('POST', '/api/orders', validOrder);
      assert.equal(r.status, 503); assert.equal(r.body.error, 'dependency_unavailable');
    });
    await t.test('unavailable orders returns 502', async () => {
      await close(orders);
      const r = await call('POST', '/api/orders', validOrder);
      assert.equal(r.status, 502); assert.equal(r.body.error, 'upstream_unavailable');
    });
  } finally {
    for (const server of servers.reverse()) await close(server);
  }
});
