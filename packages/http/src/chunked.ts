import { HttpError } from './types.js';

export type ChunkedResult =
  | { kind: 'incomplete' }
  | { kind: 'complete'; body: Buffer; consumed: number };

/**
 * T7: decode a chunked body starting at the front of `buf`.
 *
 *   4\r\nWiki\r\n5\r\npedia\r\n0\r\n\r\n   =>  "Wikipedia"
 *
 * - size is hex; ignore chunk extensions after ";"
 * - bad hex or missing CRLF after a chunk => 400
 * - decoded size > maxBodyBytes => 413
 * - `consumed` counts everything up to and including the final "0\r\n\r\n"
 * - trailers (headers after the 0 chunk) are a stretch goal; you may reject them
 */
export function decodeChunked(buf: Buffer, maxBodyBytes: number): ChunkedResult {
  void buf;
  void maxBodyBytes;
  throw new HttpError(500, 'TODO(T7): implement decodeChunked');
}
