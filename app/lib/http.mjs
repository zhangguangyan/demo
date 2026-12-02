import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';

export function app(name, { logger = true, publicGateway = false } = {}) {
  const server = Fastify({
    logger: logger ? { level: 'info', base: { service: name } } : false,
    requestIdHeader: false,
    genReqId: req => !publicGateway && typeof req.headers['x-request-id'] === 'string'
      && /^[0-9a-f-]{36}$/i.test(req.headers['x-request-id'])
      ? req.headers['x-request-id'] : randomUUID(),
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
    bodyLimit: 64 * 1024,
  });
  server.addHook('onRequest', async (req, reply) => {
    reply.header('x-request-id', req.id);
  });
  server.get('/healthz', async () => ({ status: 'ok' }));
  server.setNotFoundHandler((req, reply) => reply.code(404).send({ error: 'route_not_found' }));
  server.setErrorHandler((error, req, reply) => {
    if (error.validation) return reply.code(400).send({ error: 'invalid_request', message: error.message });
    if (error instanceof HttpError) return reply.code(error.status).send({ error: error.code });
    if (error.statusCode >= 400 && error.statusCode < 500)
      return reply.code(error.statusCode).send({ error: 'invalid_request' });
    req.log.error(error);
    return reply.code(500).send({ error: 'internal_error' });
  });
  return server;
}
export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
export function origin(value, name) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} must be a valid HTTP(S) origin`); }
  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password)
    throw new Error(`${name} must be an HTTP(S) origin`);
  return url.origin;
}
export function positiveInt(value, name) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0 || n > 300000) throw new Error(`Invalid ${name}`);
  return n;
}
// JSON API client, not a general-purpose reverse proxy. No retries or redirects.
export async function requestJson(base, path, { method = 'GET', body, requestId, timeout = 2000, gateway = false } = {}) {
  const signal = AbortSignal.timeout(timeout);
  let response, text;
  try {
    response = await fetch(base + path, {
      method, redirect: 'manual', signal,
      headers: { accept: 'application/json', 'x-request-id': requestId,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    text = await response.text();
  } catch {
    if (signal.aborted) throw new HttpError(504, gateway ? 'upstream_timeout' : 'dependency_timeout');
    throw new HttpError(gateway ? 502 : 503, gateway ? 'upstream_unavailable' : 'dependency_unavailable');
  }
  try {
    if (!response.headers.get('content-type')?.startsWith('application/json') || response.status < 200 || (response.status >= 300 && response.status < 400)) throw new Error();
    return { status: response.status, body: JSON.parse(text) };
  } catch { throw new HttpError(502, 'invalid_dependency_response'); }
}
