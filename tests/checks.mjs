import assert from 'node:assert/strict';
export const validOrder = { customer_id: 'c001', amount_cents: 2599 };
export function api(base, host) {
  return async (method, path, body) => {
    const response = await fetch(base.replace(/\/$/, '') + path, {
      method, headers: { ...(host ? { host } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000),
    });
    return { status: response.status, body: await response.json(), headers: response.headers };
  };
}
export function checks(test, call) {
  test('list customers', async () => {
    const r = await call('GET', '/api/customers');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.filter(customer => ['c001', 'c002'].includes(customer.id)), [
      { id: 'c001', name: 'Demo Customer' },
      { id: 'c002', name: 'Alex Chen' },
    ]);
  });
  test('retrieve customer', async () => {
    const r = await call('GET', '/api/customers/c002');
    assert.equal(r.status, 200); assert.deepEqual(r.body, { id: 'c002', name: 'Alex Chen' });
    assert.match(r.headers.get('x-request-id'), /^[0-9a-f-]{36}$/i);
  });
  test('create order and process payment', async () => {
    const r = await call('POST', '/api/orders', validOrder);
    assert.equal(r.status, 201); assert.equal(r.body.status, 'confirmed');
    assert.equal(r.body.currency, 'AUD'); assert.equal(r.body.amount_cents, 2599);
    assert.match(r.body.payment_id, /^[0-9a-f-]{36}$/i);
  });
  test('missing customer', async () => {
    const r = await call('POST', '/api/orders', { ...validOrder, customer_id: 'missing' });
    assert.equal(r.status, 404); assert.equal(r.body.error, 'customer_not_found');
  });
  test('invalid amount rejected', async () => {
    for (const amount_cents of [-1, '2599', 1.5]) {
      const r = await call('POST', '/api/orders', { ...validOrder, amount_cents });
      assert.equal(r.status, 400);
    }
  });
  test('payments is not public', async () => {
    const r = await call('POST', '/api/payments', {});
    assert.equal(r.status, 404); assert.equal(r.body.error, 'route_not_found');
  });
  test('unknown route', async () => {
    assert.equal((await call('GET', '/api/unknown')).status, 404);
  });
}
