import { describe, expect, it } from '@jest/globals';
import { parseHeaders, parseRequest, parseRequestLine } from '../src/parser.js';
import { HttpError } from '../src/types.js';
import { req } from './helpers.js';

function expectHttpError(fn: () => unknown, status: number) {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(status);
    return;
  }
  throw new Error(`expected HttpError(${status}) but nothing was thrown`);
}

const buf = (s: string) => Buffer.from(s, 'utf8');

describe('T1 parseRequestLine', () => {
  it('splits method, target and version', () => {
    expect(parseRequestLine('GET /hello?x=1 HTTP/1.1')).toEqual({
      method: 'GET',
      target: '/hello?x=1',
      version: 'HTTP/1.1',
    });
  });
  it('accepts HTTP/1.0', () => {
    expect(parseRequestLine('POST /submit HTTP/1.0').version).toBe('HTTP/1.0');
  });
  it('rejects a missing version with 400', () => expectHttpError(() => parseRequestLine('GET /'), 400));
  it('rejects double spaces with 400', () => expectHttpError(() => parseRequestLine('GET  / HTTP/1.1'), 400));
  it('rejects a bad method with 400', () => expectHttpError(() => parseRequestLine('G@T / HTTP/1.1'), 400));
  it('rejects garbage versions with 400', () => expectHttpError(() => parseRequestLine('GET / HTTX/1.1'), 400));
  it('rejects unsupported versions with 505', () =>
    expectHttpError(() => parseRequestLine('GET / HTTP/2.0'), 505));
});

describe('T2 parseHeaders', () => {
  it('lower-cases names and trims values', () => {
    expect(parseHeaders(['Host: example.com', 'Content-Type:\t text/plain  '])).toEqual({
      host: 'example.com',
      'content-type': 'text/plain',
    });
  });
  it('keeps colons inside values', () => {
    expect(parseHeaders(['Host: localhost:8080'])).toEqual({ host: 'localhost:8080' });
  });
  it('joins duplicate headers with ", "', () => {
    expect(parseHeaders(['Accept: a', 'accept: b'])).toEqual({ accept: 'a, b' });
  });
  it('allows empty values', () => {
    expect(parseHeaders(['X-Empty:'])).toEqual({ 'x-empty': '' });
  });
  it('rejects a line without a colon', () => expectHttpError(() => parseHeaders(['Host example.com']), 400));
  it('rejects an empty name', () => expectHttpError(() => parseHeaders([': nope']), 400));
  it('rejects whitespace before the colon (smuggling vector)', () =>
    expectHttpError(() => parseHeaders(['Host : example.com']), 400));
});

describe('T3 parseRequest', () => {
  const get = req(['GET /search?q=tcp&page=2 HTTP/1.1', 'Host: localhost']);

  it('returns incomplete until the blank line arrives', () => {
    expect(parseRequest(buf('GET / HTTP/1.1\r\nHost: x\r\n'))).toEqual({ kind: 'incomplete' });
  });

  it('parses a GET and reports bytes consumed', () => {
    const result = parseRequest(buf(get));
    if (result.kind !== 'complete') throw new Error('expected complete');
    expect(result.consumed).toBe(Buffer.byteLength(get));
    expect(result.request.method).toBe('GET');
    expect(result.request.path).toBe('/search');
    expect(result.request.query.get('q')).toBe('tcp');
    expect(result.request.query.get('page')).toBe('2');
    expect(result.request.headers.host).toBe('localhost');
    expect(result.request.body.length).toBe(0);
    expect(result.request.params).toEqual({});
  });

  it('reads a Content-Length body (in bytes, not characters)', () => {
    const body = 'héllo'; // 6 bytes in UTF-8
    const raw = req(['POST /echo HTTP/1.1', 'Host: x', 'Content-Length: 6'], body);
    const result = parseRequest(buf(raw));
    if (result.kind !== 'complete') throw new Error('expected complete');
    expect(result.request.body.toString('utf8')).toBe(body);
    expect(result.consumed).toBe(Buffer.byteLength(raw));
  });

  it('returns incomplete while the body is still arriving', () => {
    const raw = req(['POST /echo HTTP/1.1', 'Host: x', 'Content-Length: 10'], 'only5');
    expect(parseRequest(buf(raw))).toEqual({ kind: 'incomplete' });
  });

  it('leaves the next pipelined request in the buffer', () => {
    const second = req(['GET /two HTTP/1.1', 'Host: x']);
    const result = parseRequest(buf(get + second));
    if (result.kind !== 'complete') throw new Error('expected complete');
    expect(result.consumed).toBe(Buffer.byteLength(get));
    const next = parseRequest(buf(get + second).subarray(result.consumed));
    if (next.kind !== 'complete') throw new Error('expected complete');
    expect(next.request.path).toBe('/two');
  });

  it('requires Host on HTTP/1.1', () => expectHttpError(() => parseRequest(buf(req(['GET / HTTP/1.1']))), 400));

  it('does not require Host on HTTP/1.0', () => {
    expect(parseRequest(buf(req(['GET / HTTP/1.0']))).kind).toBe('complete');
  });

  it.each(['abc', '-1', '1.5', '5, 5'])('rejects Content-Length %j with 400', (cl) =>
    expectHttpError(() => parseRequest(buf(req(['POST / HTTP/1.1', 'Host: x', `Content-Length: ${cl}`]))), 400),
  );

  it('rejects Content-Length + Transfer-Encoding together (smuggling)', () =>
    expectHttpError(
      () =>
        parseRequest(
          buf(req(['POST / HTTP/1.1', 'Host: x', 'Content-Length: 3', 'Transfer-Encoding: chunked'], 'abc')),
        ),
      400,
    ));

  it('rejects an oversized header section with 431 even before it completes', () => {
    const huge = 'GET / HTTP/1.1\r\nHost: x\r\nX-Big: ' + 'a'.repeat(9000);
    expectHttpError(() => parseRequest(buf(huge)), 431);
  });

  it('rejects an oversized body with 413 without waiting for it', () => {
    const raw = req(['POST / HTTP/1.1', 'Host: x', 'Content-Length: 5000']);
    expectHttpError(() => parseRequest(buf(raw), { maxHeaderBytes: 8192, maxBodyBytes: 1000 }), 413);
  });
});
