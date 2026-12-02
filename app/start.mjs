const services = {
  gateway: ['./gateway/app.mjs', 'buildGateway'],
  orders: ['./services/orders/app.mjs', 'buildOrders'],
  customers: ['./services/customers/app.mjs', 'buildCustomers'],
  payments: ['./services/payments/app.mjs', 'buildPayments'],
};
const name = process.argv[2] ?? process.env.SERVICE;
if (!Object.hasOwn(services, name)) throw new Error('Choose gateway, orders, customers or payments');
const [path, factory] = services[name];
const server = (await import(path))[factory]();
const port = Number(process.env.PORT ?? (name === 'gateway' ? 8080 : 8000));
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  try { await server.close(); } catch (err) { server.log.error(err); process.exitCode = 1; }
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
try { await server.listen({ host: '0.0.0.0', port }); }
catch (err) { server.log.error(err); process.exitCode = 1; await stop(); }
