import {
  type HttpHeaders,
  type ParseLimits,
  type ParseResult,
  DEFAULT_LIMITS,
  HttpError,
} from "./types.js";
import { decodeChunked } from "./chunked.js";

export const CRLF = "\r\n";

/**
 * T1: parse "GET /path?x=1 HTTP/1.1" or "POST /submit HTTP/1.0" as examples.
 * - exactly three parts separated by single spaces, otherwise 400
 * - method must be a token (letters A-Z), otherwise 400
 * - version must be HTTP/1.0 or HTTP/1.1; other well-formed HTTP/x.y => 505, anything unrecognised => 400
 */
export function parseRequestLine(line: string): {
  method: string;
  target: string;
  version: "HTTP/1.0" | "HTTP/1.1";
} {
  const parts = line.split(" ");
  if (parts.length !== 3) {
    throw new HttpError(400, "Bad Request");
  }

  const [method = "", target = "", version = ""] = parts;

  // reject any lower case string
  if (!/^[A-Z]+$/.test(method)) {
    throw new HttpError(400, "Bad method");
  }

  if (version === "HTTP/1.0" || version === "HTTP/1.1") {
    return { method, target, version };
  }

  // reject any non HTTP/single-int.singular-int variant (e.g. HTTP/10.10 is invalid, HTTP/1.1 is valid)
  if (/^HTTP\/\d\.\d$/.test(version)) {
    throw new HttpError(505, "HTTP version not supported");
  }

  throw new HttpError(400, "Bad version");
}

/**
 * T2: parse header lines (no CRLFs, no blank line) into a lower-cased record.
 * - "Name: value" => { name: "value" } (trim spaces/tabs around the value)
 * - duplicates are joined with ", "
 * - no colon, empty name, or whitespace before the colon => 400 (RFC 9112 §5.1)
 */
export function parseHeaders(lines: string[]): HttpHeaders {
  void lines;
  throw new HttpError(500, "TODO(T2): implement parseHeaders");
}

/**
 * T3: parse one request from the front of `buf`.
 * TCP is a byte stream: `buf` may hold half a request, or one and a bit of the next.
 * - no "\r\n\r\n" yet => { kind: 'incomplete' } (or 431 if the header section is already too big)
 * - HTTP/1.1 without Host => 400
 * - Content-Length must be a non-negative integer => else 400; > maxBodyBytes => 413
 * - both Content-Length and Transfer-Encoding => 400 (request smuggling defence)
 * - body not fully arrived => { kind: 'incomplete' }
 * - `consumed` = bytes used by this request, so the caller can keep the rest
 * T7 adds Transfer-Encoding: chunked (use decodeChunked).
 */
export function parseRequest(
  buf: Buffer,
  limits: ParseLimits = DEFAULT_LIMITS,
): ParseResult {
  void buf;
  void limits;
  void decodeChunked;
  throw new HttpError(500, "TODO(T3): implement parseRequest");
}
