import type { HttpMethod, TransportRequest, TransportResponse } from '@/lib/transport';

export type Params = Record<string, string>;

export interface MockContext {
  req: TransportRequest;
  params: Params;
  query: URLSearchParams;
  body: unknown;
}

export type Handler = (ctx: MockContext) => TransportResponse | Promise<TransportResponse>;

interface Route {
  method: HttpMethod;
  pattern: string;
  segments: string[];
  paramCount: number;
  handler: Handler;
}

const split = (path: string) => path.split('/').filter(Boolean);

export function createRouter() {
  const routes: Route[] = [];

  /** Register `"METHOD /path/:param"`. Re-registering the same key replaces the handler. */
  function add(key: string, handler: Handler) {
    const [method, pattern] = key.trim().split(/\s+/) as [HttpMethod, string];
    const segments = split(pattern);
    const route = {
      method,
      pattern,
      segments,
      paramCount: segments.filter((s) => s.startsWith(':')).length,
      handler,
    };
    const i = routes.findIndex((r) => r.method === method && r.pattern === pattern);
    if (i >= 0) routes[i] = route;
    else routes.push(route);
  }

  /** Static segments win over params (e.g. `/notifications/read-all` over `/notifications/:id`). */
  function match(method: HttpMethod, path: string): { handler: Handler; params: Params } | null {
    const parts = split(path);
    let best: { route: Route; params: Params } | null = null;
    for (const route of routes) {
      if (route.method !== method || route.segments.length !== parts.length) continue;
      const params: Params = {};
      const ok = route.segments.every((seg, i) => {
        const part = parts[i]!;
        if (seg.startsWith(':')) {
          params[seg.slice(1)] = decodeURIComponent(part);
          return true;
        }
        return seg === part;
      });
      if (ok && (!best || route.paramCount < best.route.paramCount)) best = { route, params };
    }
    return best && { handler: best.route.handler, params: best.params };
  }

  return { add, match, routes };
}

export type MockRouter = ReturnType<typeof createRouter>;
