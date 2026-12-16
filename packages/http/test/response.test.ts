import { describe, expect, it } from '@jest/globals';
import { serializeResponse } from '../src/response.js';
import { splitResponse } from './helpers.js';

const date = new Date('2026-12-16T14:00:00Z');
const wire = (...args: Parameters<typeof serializeResponse>) => splitResponse(serializeResponse(...args).toString());

describe('T4 serializeResponse', () => {
  it('returns a Buffer', () => {
    expect(Buffer.isBuffer(serializeResponse({ status: 200 }, { date }))).toBe(true);
  });

  it('writes the status line with a reason phrase', () => {
    expect(wire({ status: 200, body: 'hi' }, { date }).statusLine).toBe('HTTP/1.1 200 OK');
    expect(wire({ status: 404 }, { date }).statusLine).toBe('HTTP/1.1 404 Not Found');
    expect(wire({ status: 299 }, { date }).statusLine).toBe('HTTP/1.1 299 Unknown');
  });

  it('computes content-length in bytes and writes the body', () => {
    const res = wire({ status: 200, body: 'héllo' }, { date });
    expect(res.headers['content-length']).toBe('6');
    expect(res.body).toBe('héllo');
  });

  it('supports Buffer bodies', () => {
    expect(wire({ status: 200, body: Buffer.from([0x68, 0x69]) }, { date }).body).toBe('hi');
  });

  it('sends content-length: 0 when there is no body', () => {
    expect(wire({ status: 200 }, { date }).headers['content-length']).toBe('0');
  });

  it('adds an RFC 7231 date header', () => {
    expect(wire({ status: 200 }, { date }).headers.date).toBe('Wed, 16 Dec 2026 14:00:00 GMT');
  });

  it('lower-cases user headers and overrides a wrong content-length', () => {
    const raw = serializeResponse(
      { status: 200, headers: { 'Content-Type': 'text/plain', 'content-length': '999' }, body: 'ok' },
      { date },
    ).toString();
    expect(raw).toContain('content-type: text/plain\r\n');
    expect(raw.match(/content-length/gi)).toHaveLength(1);
    expect(splitResponse(raw).headers['content-length']).toBe('2');
  });

  it('omits body and content-length for 204', () => {
    const res = wire({ status: 204, body: 'ignored' }, { date });
    expect(res.headers['content-length']).toBeUndefined();
    expect(res.body).toBe('');
  });

  it('adds connection: close when keepAlive is false', () => {
    expect(wire({ status: 200 }, { date, keepAlive: false }).headers.connection).toBe('close');
    expect(wire({ status: 200 }, { date }).headers.connection).toBeUndefined();
  });

  it('refuses CR/LF in header values (response splitting)', () => {
    expect(() => serializeResponse({ status: 200, headers: { 'x-safe': 'fine' } }, { date })).not.toThrow();
    expect(() =>
      serializeResponse({ status: 200, headers: { 'x-evil': 'a\r\nset-cookie: pwned=1' } }, { date }),
    ).toThrow();
  });
});
