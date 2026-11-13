import { useSession } from '@/stores/session';
import {
  ERROR_CODES,
  ERROR_STATUS,
  type AuthTokens,
  type ErrorCode,
  type FieldError,
  type PageMeta,
  type ResponseMeta,
  type SuccessEnvelope,
} from '@/types/api';
import type { HttpMethod, Transport, TransportRequest, TransportResponse } from './transport';

export const API_MODE: 'mock' | 'real' = import.meta.env.VITE_API_MODE === 'real' ? 'real' : 'mock';
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
    readonly details: FieldError[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

// ───────────── transports ─────────────

const realTransport: Transport = async (req) => {
  const qs = req.query.toString();
  const isForm = req.body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json', ...req.headers };
  if (req.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_BASE_URL}${req.path}${qs ? `?${qs}` : ''}`, {
    method: req.method,
    headers,
    body:
      req.body === undefined
        ? undefined
        : isForm
          ? (req.body as FormData)
          : JSON.stringify(req.body),
  });
  const type = res.headers.get('content-type') ?? '';
  if (type.includes('application/json')) return { status: res.status, body: await res.json() };
  if (res.status === 204) return { status: res.status, body: null };
  return { status: res.status, body: null, blob: await res.blob() };
};

// The mock backend is code-split so it never ships in a "real" build.
const mockTransport: Transport = async (req) => (await import('@/mocks/server')).handle(req);

const transport: Transport = API_MODE === 'real' ? realTransport : mockTransport;

async function send(req: TransportRequest): Promise<TransportResponse> {
  try {
    return await transport(req);
  } catch {
    throw new ApiError('INTERNAL_ERROR', 0, 'Network error – could not reach the server');
  }
}

// ───────────── envelope ─────────────

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function codeFromStatus(status: number): ErrorCode {
  const hit = ERROR_CODES.find((c) => ERROR_STATUS[c] === status);
  if (hit) return hit;
  return status === 400 ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR';
}

/** The ONE place that understands `{data, meta}` / `{error}`. */
export function unwrap<T>(res: TransportResponse): SuccessEnvelope<T> {
  if (res.status >= 200 && res.status < 300) {
    if (isRecord(res.body) && 'data' in res.body) return res.body as unknown as SuccessEnvelope<T>;
    throw new ApiError('INTERNAL_ERROR', res.status, 'Malformed response from server');
  }
  const err = isRecord(res.body) && isRecord(res.body.error) ? res.body.error : null;
  const rawCode = err?.code;
  const code =
    typeof rawCode === 'string' && (ERROR_CODES as readonly string[]).includes(rawCode)
      ? (rawCode as ErrorCode)
      : codeFromStatus(res.status);
  const message = typeof err?.message === 'string' ? err.message : `Request failed (${res.status})`;
  const details = Array.isArray(err?.details) ? (err.details as FieldError[]) : [];
  throw new ApiError(code, res.status, message, details);
}

// ───────────── tokens ─────────────

/** Endpoints where a 401 means "bad credentials", not "expired access token". */
const NO_REFRESH = new Set(['/auth/login', '/auth/register', '/auth/refresh']);
let refreshing: Promise<boolean> | null = null;

function refreshTokens(): Promise<boolean> {
  // Concurrent 401s share one refresh call.
  refreshing ??= (async () => {
    const refreshToken = useSession.getState().tokens?.refreshToken;
    if (!refreshToken) return false;
    try {
      const res = await send(buildRequest('POST', '/auth/refresh', { body: { refreshToken } }));
      useSession.getState().setTokens(unwrap<AuthTokens>(res).data);
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// ───────────── request ─────────────

type QueryValue = string | number | boolean | null | undefined | readonly string[];

export interface RequestOptions {
  query?: object;
  body?: unknown;
}

export function toSearchParams(query: object = {}): URLSearchParams {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query) as [string, QueryValue][]) {
    if (v === undefined || v === null || v === '') continue;
    qs.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  return qs;
}

function buildRequest(
  method: HttpMethod,
  path: string,
  opts: RequestOptions = {},
): TransportRequest {
  const token = useSession.getState().tokens?.accessToken;
  return {
    method,
    path,
    query: toSearchParams(opts.query),
    body: opts.body,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
}

async function sendAuthed(method: HttpMethod, path: string, opts: RequestOptions) {
  const res = await send(buildRequest(method, path, opts));
  if (res.status !== 401 || NO_REFRESH.has(path) || !useSession.getState().tokens) return res;
  if (await refreshTokens()) return send(buildRequest(method, path, opts));
  useSession.getState().clear();
  return res;
}

/** Full envelope, for callers that need `meta` (pagination, WIP warning). */
export async function request<T>(
  method: HttpMethod,
  path: string,
  opts: RequestOptions = {},
): Promise<SuccessEnvelope<T>> {
  return unwrap<T>(await sendAuthed(method, path, opts));
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}

export const api = {
  request,
  get: async <T>(path: string, query?: object) => (await request<T>('GET', path, { query })).data,
  getPage: async <T>(path: string, query?: object): Promise<Page<T>> => {
    const env = await request<T[]>('GET', path, { query });
    return { data: env.data, meta: env.meta as ResponseMeta & PageMeta };
  },
  post: async <T>(path: string, body?: unknown, query?: object) =>
    (await request<T>('POST', path, { body, query })).data,
  put: async <T>(path: string, body?: unknown) => (await request<T>('PUT', path, { body })).data,
  patch: async <T>(path: string, body?: unknown) =>
    (await request<T>('PATCH', path, { body })).data,
  delete: async <T>(path: string, query?: object) =>
    (await request<T>('DELETE', path, { query })).data,
  /**
   * multipart upload with progress (0–100). Real mode uses XHR (fetch has no upload progress);
   * mock mode reports simulated progress while the in-browser request runs.
   */
  upload: async <T>(
    path: string,
    form: FormData,
    onProgress?: (pct: number) => void,
  ): Promise<T> => {
    if (API_MODE === 'mock') {
      let pct = 0;
      const tick = setInterval(() => onProgress?.((pct = Math.min(90, pct + 15))), 80);
      try {
        return (await request<T>('POST', path, { body: form })).data;
      } finally {
        clearInterval(tick);
        onProgress?.(100);
      }
    }
    // shortcut: no automatic token refresh on upload; a 401 surfaces as an error to retry
    const token = useSession.getState().tokens?.accessToken;
    const res = await new Promise<TransportResponse>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}${path}`);
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (e) =>
        e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
      xhr.onload = () =>
        resolve({
          status: xhr.status,
          body: xhr.responseText ? (JSON.parse(xhr.responseText) as unknown) : null,
        });
      xhr.onerror = () =>
        reject(new ApiError('INTERNAL_ERROR', 0, 'Network error – upload failed'));
      xhr.send(form);
    });
    return unwrap<T>(res).data;
  },
  /** Binary endpoints (file download, report export). */
  blob: async (path: string, query?: object): Promise<Blob> => {
    const res = await sendAuthed('GET', path, { query });
    if (res.status >= 200 && res.status < 300 && res.blob) return res.blob;
    return unwrap<never>(res).data;
  },
};
