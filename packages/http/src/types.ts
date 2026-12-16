/** Header names are stored lower-cased. Duplicate headers are joined with ", ". */
export type HttpHeaders = Record<string, string>;

export type HttpVersion = 'HTTP/1.0' | 'HTTP/1.1';

export interface HttpRequest {
  method: string;
  /** The raw request-target, e.g. "/search?q=tcp". */
  target: string;
  /** Target without the query string, e.g. "/search". */
  path: string;
  query: URLSearchParams;
  version: HttpVersion;
  headers: HttpHeaders;
  body: Buffer;
  /** Filled in by the router (T8), e.g. { id: "42" } for "/users/:id". */
  params: Record<string, string>;
}

export interface HttpResponse {
  status: number;
  headers?: HttpHeaders;
  body?: string | Buffer;
}

export type Handler = (req: HttpRequest) => HttpResponse | Promise<HttpResponse>;

export type ParseResult =
  | { kind: 'incomplete' }
  | { kind: 'complete'; request: HttpRequest; consumed: number };

export interface ParseLimits {
  /** Max bytes for request line + headers (incl. the blank line). Exceeding it => 431. */
  maxHeaderBytes: number;
  /** Max decoded body bytes. Exceeding it => 413. */
  maxBodyBytes: number;
}

export const DEFAULT_LIMITS: ParseLimits = {
  maxHeaderBytes: 8 * 1024,
  maxBodyBytes: 1024 * 1024,
};

/** Throw this from the parser/router; the server turns it into a response with `status`. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
