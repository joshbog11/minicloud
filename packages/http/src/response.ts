import { HttpError, type HttpResponse } from "./types.js";
import { STATUS_TEXT } from "./status.js";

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
export function serializeResponse(
  res: HttpResponse,
  opts: SerializeOptions = {},
): Buffer {
  // check if body exists by status code
  const noBody = res.status === 204 || res.status === 304;

  // get the body as bytes, resort to "" if undefined or null
  const body: Buffer = noBody ? Buffer.alloc(0) : Buffer.from(res.body ?? "");

  // get the status line e.g. "HTTP/1.1 200 OK"
  const reason = STATUS_TEXT[res.status] ?? "Unknown";
  let head = `HTTP/1.1 ${res.status} ${reason}\r\n`;

  // format the user's headers to named lower-cased pairs
  for (const [name, value] of Object.entries(res.headers ?? {})) {
    const lowerCaseName = name.toLowerCase();
    if (lowerCaseName === "content-length") {
      continue;
    }
    if (/[\r\n]/.test(value)) {
      throw new Error("Header value contains CR/LF");
    }
    head += `${lowerCaseName}: ${value}\r\n`;
  }

  // add additional headers and only add content-length if status is not 204 or 304
  if (!noBody) head += `content-length: ${body.length}\r\n`;
  if (opts.keepAlive === false) head += "connection: close\r\n";

  head += `date: ${(opts.date ?? new Date()).toUTCString()}\r\n`;

  // print blank line to end response, then append the head and body back together
  head += "\r\n";
  return Buffer.concat([Buffer.from(head), body]);
}
