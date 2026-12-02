// Shared wire contract definitions, independent of any deployment platform.
export const customerId = { type: 'string', pattern: '^[A-Za-z0-9_-]+$', maxLength: 64 };
export const amount = { type: 'integer', minimum: 1, maximum: 1000000 };
export const uuidPattern = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
export const uuid = { type: 'string', pattern: uuidPattern };
export const currency = { type: 'string', enum: ['AUD'] };
export const orderBody = { type: 'object', additionalProperties: false,
  required: ['customer_id', 'amount_cents'], properties: {
    customer_id: customerId, amount_cents: amount, currency: { ...currency, default: 'AUD' },
  } };
export const paymentBody = { type: 'object', additionalProperties: false,
  required: ['order_id', 'amount_cents', 'currency'], properties: { order_id: uuid, amount_cents: amount, currency } };
export const customerParams = { type: 'object', required: ['id'], properties: { id: customerId } };
