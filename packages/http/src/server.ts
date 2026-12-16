import net from 'node:net';
import type { Handler, ParseLimits } from './types.js';
import { DEFAULT_LIMITS, HttpError } from './types.js';
import { parseRequest } from './parser.js';
import { serializeResponse } from './response.js';

export interface ServerOptions extends Partial<ParseLimits> {
  /** T9: close a keep-alive connection after this long with no new request. */
  idleTimeoutMs?: number;
  /** T9: a client must finish sending headers within this long (slowloris defence) => 408. */
  headersTimeoutMs?: number;
}

export interface HttpServer {
  /** Resolves with the bound port (pass 0 for a random free port). */
  listen(port?: number, host?: string): Promise<number>;
  /** Stops accepting and destroys open connections (incl. idle keep-alive ones). */
  close(): Promise<void>;
}

/**
 * T5: accept connections, buffer bytes, parse, call the handler, write the response.
 *   - parse errors => respond with err.status (HttpError) and close
 *   - handler throws => 500
 * T6: keep-alive + pipelining
 *   - loop: parse as many requests as the buffer holds; answer them IN ORDER
 *   - HTTP/1.1 keeps the connection open unless "connection: close"
 *   - HTTP/1.0 closes unless "connection: keep-alive"
 * T9: limits and timeouts from `opts`.
 */
export function createServer(handler: Handler, opts: ServerOptions = {}): HttpServer {
  void net;
  void handler;
  void opts;
  void DEFAULT_LIMITS;
  void HttpError;
  void parseRequest;
  void serializeResponse;
  throw new Error('TODO(T5): implement createServer');
}
