import pg from 'pg';
import { app, HttpError } from '../../lib/http.mjs';
import { customerParams } from '../../lib/contracts.mjs';
export function buildCustomers(env = process.env, options = {}) {
  const server = app('customers', options);
  const pool = new pg.Pool({
    host: env.PGHOST ?? 'pg-0.pg.default.svc',
    database: 'demo_db',
    user: env.POSTGRES_USER,
    password: env.POSTGRES_PASSWORD,
    connectionTimeoutMillis: 2000,
  });
  pool.on('error', err => server.log.error(err));
  server.addHook('onClose', async () => pool.end());
  server.get('/customers', async () => {
    const { rows } = await pool.query('SELECT id, name FROM customers ORDER BY id');
    return rows;
  });
  server.get('/customers/:id', { schema: { params: customerParams } }, async req => {
    const { rows: [customer] } = await pool.query('SELECT id, name FROM customers WHERE id = $1', [req.params.id]);
    if (!customer) throw new HttpError(404, 'customer_not_found');
    return customer;
  });
  return server;
}
