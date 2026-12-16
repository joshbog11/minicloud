import type { HttpResponse } from './types.js';
import { STATUS_TEXT } from './status.js';

export interface SerializeOptions {
  /** Injected so tests are deterministic. Defaults to now. */
  date?: Date;
  /** false => add "connection: close". Default true. */
  keepAlive?: boolean;
}

/**
 * T4: turn a response object into bytes on the wire.
 *
 *   HTTP/1.1 200 OK\r\n
 *   content-length: 2\r\n
 *   date: Wed, 16 Dec 2026 14:00:00 GMT\r\n
 *   \r\n
 *   hi
 *
 * - reason phrase from STATUS_TEXT, or "Unknown"
 * - content-length is computed from the body's BYTES (not string length) and
 *   overrides any user-supplied value; 204 and 304 have no body and no content-length
 * - header names lower-cased; values containing \r or \n => throw (response splitting)
 */
export function serializeResponse(res: HttpResponse, opts: SerializeOptions = {}): Buffer {
  void res;
  void opts;
  void STATUS_TEXT;
  throw new Error('TODO(T4): implement serializeResponse');
}
