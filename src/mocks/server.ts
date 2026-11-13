import type { TransportRequest, TransportResponse } from '@/lib/transport';
import { getMockConfig } from './config';
import { saveDb } from './db';
import { errorResponse, MockHttpError } from './http';
import { registerHandlers } from './handlers';
import { createRouter } from './router';

export const router = createRouter();
registerHandlers(router);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Mimic the network: requests and responses never share object references with the DB. */
const wire = <T>(value: T): T =>
  value === undefined || value instanceof FormData
    ? value
    : (JSON.parse(JSON.stringify(value)) as T);

export async function handle(req: TransportRequest): Promise<TransportResponse> {
  const cfg = getMockConfig();
  if (cfg.latencyEnabled) {
    await sleep(cfg.minLatencyMs + Math.random() * (cfg.maxLatencyMs - cfg.minLatencyMs));
  }
  if (cfg.failuresEnabled && Math.random() < cfg.failureRate) {
    return errorResponse('INTERNAL_ERROR', 'Simulated server failure (debug toggle is on)');
  }

  const hit = router.match(req.method, req.path);
  if (!hit) return errorResponse('NOT_FOUND', `No route for ${req.method} ${req.path}`);

  try {
    const res = await hit.handler({
      req,
      params: hit.params,
      query: req.query,
      body: wire(req.body),
    });
    if (req.method !== 'GET') saveDb();
    return res.blob ? res : { ...res, body: wire(res.body) };
  } catch (e) {
    if (e instanceof MockHttpError) return errorResponse(e.code, e.message, e.details);
    console.error('[mock] unhandled error', e);
    return errorResponse('INTERNAL_ERROR', 'Unexpected server error');
  }
}
