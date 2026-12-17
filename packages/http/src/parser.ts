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

  throw new HttpError(400, "Bad Version");
}

/**
 * T2: parse header lines (no CRLFs, no blank line) into a lower-cased record.
 * - "Name: value" => { name: "value" } (trim spaces/tabs around the value)
 * - duplicates are joined with ", "
 * - no colon, empty name, or whitespace before the colon => 400
 */
export function parseHeaders(lines: string[]): HttpHeaders {
  const headers: HttpHeaders = {};

  for (const line of lines) {
    const index = line.indexOf(":"); // position of the first colon, -1 if there is none
    const name = line.slice(0, index).toLowerCase(); // slice string to find the name of the header
    const value = line.slice(index + 1).trim(); // slice again forward to return the value of the header

    if (index === -1) {
      throw new HttpError(400, "Bad Request host missing a colon");
    }

    if (index === 0) {
      throw new HttpError(400, "Bad Request empty name");
    }

    const rawHeaderName = line.slice(0, index);
    if (/\s/.test(rawHeaderName)) {
      throw new HttpError(400, "Bad Request whitespace in header name");
    }

    if (headers[name] !== undefined) {
      headers[name] = headers[name] + ", " + value; // if there is more than one then join them
    } else {
      headers[name] = value; // only one header then just set it
    }
  }

  return headers;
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
  // find if headers have arrived completely
  const headerEnd = buf.indexOf("\r\n\r\n");

  if (headerEnd === -1) {
    if (buf.length > limits.maxHeaderBytes) {
      throw new HttpError(431, "Request header fields too large");
    }
    return { kind: "incomplete" };
  }

  // turn header bytes into text and split the lines
  const head = buf.subarray(0, headerEnd).toString("latin1");
  const [requestLine = "", ...headerLines] = head.split("\r\n");

  // reuse the t1 and t2 functions
  const { method, target, version } = parseRequestLine(requestLine);
  const headers = parseHeaders(headerLines);

  if (version === "HTTP/1.1" && !headers.host) {
    throw new HttpError(400, "Bad Request missing host header");
  }

  const contentLength = headers["content-length"];
  const transferEncoding = headers["transfer-encoding"];

  if (contentLength !== undefined && transferEncoding !== undefined) {
    throw new HttpError(
      400,
      "Bad Request both Content-Length and Transfer-Encoding",
    );
  }

  if (contentLength !== undefined && !/^\d+$/.test(contentLength)) {
    throw new HttpError(400, "Bad Request invalid Content-Length");
  }

  const bodyLength = contentLength !== undefined ? Number(contentLength) : 0;

  if (bodyLength > limits.maxBodyBytes) {
    throw new HttpError(413, "Payload too large"); // throw before waiting for the byte count
  }

  const bodyStart = headerEnd + 4;
  const bodyEnd = bodyStart + bodyLength;

  if (buf.length < bodyEnd) {
    return { kind: "incomplete" }; // body has not fully arrived yet
  }

  const body: Buffer = Buffer.from(buf.subarray(bodyStart, bodyEnd));

  // split a path and query string into two
  const [path = "", queryString = ""] = target.split("?");

  return {
    kind: "complete",
    consumed: bodyEnd, // everything up to the end of the body
    request: {
      method,
      target,
      version,
      headers,
      path,
      query: new URLSearchParams(queryString),
      body,
      params: {},
    },
  };
}
