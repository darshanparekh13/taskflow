import { z } from 'zod';
import { authorize, requireUser } from '../auth';
import { getMockConfig, setMockConfig } from '../config';
import { resetDb } from '../db';
import { ok, success } from '../http';
import type { MockRouter } from '../router';
import { parseBody } from '../validate';

/** Mock-only dev controls (Admin → System). Not part of API_SPEC; a real backend never sees them. */
export function registerSystem(router: MockRouter) {
  router.add('GET /_mock/config', (ctx) => {
    authorize(requireUser(ctx), 'role.manage');
    return ok(getMockConfig());
  });

  router.add('PATCH /_mock/config', (ctx) => {
    authorize(requireUser(ctx), 'role.manage');
    const ms = z.number().int().min(0).max(10_000);
    const patch = parseBody(
      z
        .object({
          latencyEnabled: z.boolean(),
          minLatencyMs: ms,
          maxLatencyMs: ms,
          failuresEnabled: z.boolean(),
          failureRate: z.number().min(0).max(1),
          simulateRealtime: z.boolean(),
        })
        .partial(),
      ctx.body,
    );
    const next = { ...getMockConfig(), ...patch };
    if (next.minLatencyMs > next.maxLatencyMs) next.maxLatencyMs = next.minLatencyMs;
    setMockConfig(next);
    return ok(getMockConfig());
  });

  /** Fresh deterministic seed; every session (including the caller's) is gone afterwards. */
  router.add('POST /_mock/reset', (ctx) => {
    authorize(requireUser(ctx), 'role.manage');
    resetDb();
    return success();
  });
}
