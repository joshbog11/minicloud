import { describe, expect, it } from '@jest/globals';
import { decodeChunked } from '../src/chunked.js';
import { parseRequest } from '../src/parser.js';
import { HttpError } from '../src/types.js';
import { req } from './helpers.js';

const buf = (s: string) => Buffer.from(s, 'utf8');
const MAX = 1024 * 1024;

function statusOf(fn: () => unknown): number | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof HttpError ? err.status : -1;
  }
  return undefined;
}

describe('T7 chunked transfer encoding', () => {
  const wiki = '4\r\nWiki\r\n5\r\npedia\r\n0\r\n\r\n';

  it('decodes chunks and reports bytes consumed', () => {
    const result = decodeChunked(buf(wiki + 'NEXT'), MAX);
    if (result.kind !== 'complete') throw new Error('expected complete');
    expect(result.body.toString()).toBe('Wikipedia');
    expect(result.consumed).toBe(wiki.length);
  });

  it('handles hex sizes and chunk extensions', () => {
    const body = 'x'.repeat(26);
    const result = decodeChunked(buf(`1A;name=value\r\n${body}\r\n0\r\n\r\n`), MAX);
    if (result.kind !== 'complete') throw new Error('expected complete');
    expect(result.body.toString()).toBe(body);
  });

  it('returns incomplete until the last chunk arrives', () => {
    expect(decodeChunked(buf('4\r\nWiki\r\n5\r\nped'), MAX)).toEqual({ kind: 'incomplete' });
    expect(decodeChunked(buf('4\r\nWiki\r\n0\r\n'), MAX)).toEqual({ kind: 'incomplete' });
  });

  it('rejects bad hex with 400', () => expect(statusOf(() => decodeChunked(buf('zz\r\nab\r\n0\r\n\r\n'), MAX))).toBe(400));

  it('rejects a chunk without its trailing CRLF with 400', () =>
    expect(statusOf(() => decodeChunked(buf('4\r\nWikiXX5\r\npedia\r\n0\r\n\r\n'), MAX))).toBe(400));

  it('rejects bodies over the limit with 413', () =>
    expect(statusOf(() => decodeChunked(buf('10\r\n' + 'a'.repeat(16) + '\r\n0\r\n\r\n'), 8))).toBe(413));

  it('is wired into parseRequest', () => {
    const raw = req(['POST /upload HTTP/1.1', 'Host: x', 'Transfer-Encoding: chunked'], wiki);
    const result = parseRequest(buf(raw));
    if (result.kind !== 'complete') throw new Error('expected complete');
    expect(result.request.body.toString()).toBe('Wikipedia');
    expect(result.consumed).toBe(raw.length);
  });

  it('rejects transfer-codings other than chunked with 501', () => {
    const raw = req(['POST / HTTP/1.1', 'Host: x', 'Transfer-Encoding: gzip'], '');
    expect(statusOf(() => parseRequest(buf(raw)))).toBe(501);
  });
});
