import { app, HttpError } from '../../lib/http.mjs';
import { customerParams } from '../../lib/contracts.mjs';
const customers = new Map([['c001', { id: 'c001', name: 'Demo Customer' }]]);
export function buildCustomers(env = process.env, options = {}) {
  const server = app('customers', options);
  server.get('/customers/:id', { schema: { params: customerParams } }, async req => {
    const customer = customers.get(req.params.id);
    if (!customer) throw new HttpError(404, 'customer_not_found');
    return customer;
  });
  return server;
}
