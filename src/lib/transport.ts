/** Wire-level request/response shared by the real fetch transport and the mock server. */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface TransportRequest {
  method: HttpMethod;
  /** Path relative to the API base, e.g. `/projects/123`. */
  path: string;
  query: URLSearchParams;
  /** Parsed JSON body, FormData for multipart, or undefined. */
  body: unknown;
  headers: Record<string, string>;
}

export interface TransportResponse {
  status: number;
  /** Parsed JSON envelope (`{data, meta}` / `{error}`), or null for binary responses. */
  body: unknown;
  /** Present for binary responses (downloads, exports). */
  blob?: Blob;
}

export type Transport = (req: TransportRequest) => Promise<TransportResponse>;
