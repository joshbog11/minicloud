import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it } from '@jest/globals';
import type { Handler } from '../src/types.js';
import { rawExchange, req, splitResponse, splitResponses, withServer } from './helpers.js';

const hello: Handler = (r) => ({ status: 200, body: `hello ${r.path}` });

describe('T5 server: one request per connection', () => {
  it('answers a request', async () => {
    await withServer(hello, async (port) => {
      const { data } = await rawExchange(port, req(['GET /world HTTP/1.1', 'Host: x', 'Connection: close']));
      const res = splitResponse(data);
      expect(res.statusLine).toBe('HTTP/1.1 200 OK');
      expect(res.body).toBe('hello /world');
    });
  });

  it('passes method, headers and body to the handler', async () => {
    let seen: { method: string; type?: string; body: string } | undefined;
    const handler: Handler = (r) => {
      seen = { method: r.method, type: r.headers['content-type'], body: r.body.toString() };
      return { status: 201 };
    };
    await withServer(handler, async (port) => {
      const raw = req(
        ['POST /items HTTP/1.1', 'Host: x', 'Content-Type: application/json', 'Content-Length: 13', 'Connection: close'],
        '{"name":"ok"}',
      );
      const res = splitResponse((await rawExchange(port, raw)).data);
      expect(res.status).toBe(201);
    });
    expect(seen).toEqual({ method: 'POST', type: 'application/json', body: '{"name":"ok"}' });
  });

  it('copes with a request split across many TCP packets', async () => {
    await withServer(hello, async (port) => {
      const raw = req(['GET /slow HTTP/1.1', 'Host: x', 'Connection: close']);
      const bytes = raw.split(''); // one byte per write
      const res = splitResponse((await rawExchange(port, bytes, { pauseMs: 2 })).data);
      expect(res.body).toBe('hello /slow');
    });
  });

  it('supports async handlers', async () => {
    const handler: Handler = async () => {
      await sleep(20);
      return { status: 200, body: 'later' };
    };
    await withServer(handler, async (port) => {
      const res = splitResponse((await rawExchange(port, req(['GET / HTTP/1.1', 'Host: x', 'Connection: close']))).data);
      expect(res.body).toBe('later');
    });
  });

  it('responds 400 and closes on a malformed request', async () => {
    await withServer(hello, async (port) => {
      const { data, closedByServer } = await rawExchange(port, 'NOT HTTP AT ALL\r\n\r\n');
      expect(splitResponse(data).status).toBe(400);
      expect(closedByServer).toBe(true);
    });
  });

  it('responds 500 when the handler throws', async () => {
    const boom: Handler = () => {
      throw new Error('kaboom');
    };
    await withServer(boom, async (port) => {
      const { data } = await rawExchange(port, req(['GET / HTTP/1.1', 'Host: x', 'Connection: close']));
      const res = splitResponse(data);
      expect(res.status).toBe(500);
      expect(res.body).not.toContain('kaboom'); // never leak internals
    });
  });

  it('works with a real HTTP client (fetch)', async () => {
    await withServer(hello, async (port) => {
      const res = await fetch(`http://127.0.0.1:${port}/fetch`);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('hello /fetch');
    });
  });
});

describe('T6 server: keep-alive and pipelining', () => {
  it('keeps an HTTP/1.1 connection open for a second request', async () => {
    await withServer(hello, async (port) => {
      const { data, closedByServer } = await rawExchange(
        port,
        [req(['GET /one HTTP/1.1', 'Host: x']), req(['GET /two HTTP/1.1', 'Host: x'])],
        { pauseMs: 50 },
      );
      expect(splitResponses(data).map((r) => r.body)).toEqual(['hello /one', 'hello /two']);
      expect(closedByServer).toBe(false);
    });
  });

  it('answers pipelined requests (one write) in order', async () => {
    await withServer(hello, async (port) => {
      const both = req(['GET /a HTTP/1.1', 'Host: x']) + req(['GET /b HTTP/1.1', 'Host: x']);
      const { data } = await rawExchange(port, both);
      expect(splitResponses(data).map((r) => r.body)).toEqual(['hello /a', 'hello /b']);
    });
  });

  it('keeps order even when the first handler is slower', async () => {
    const handler: Handler = async (r) => {
      if (r.path === '/slow') await sleep(80);
      return { status: 200, body: r.path };
    };
    await withServer(handler, async (port) => {
      const both = req(['GET /slow HTTP/1.1', 'Host: x']) + req(['GET /fast HTTP/1.1', 'Host: x']);
      const { data } = await rawExchange(port, both, { quietMs: 250 });
      expect(splitResponses(data).map((r) => r.body)).toEqual(['/slow', '/fast']);
    });
  });

  it('closes after "Connection: close"', async () => {
    await withServer(hello, async (port) => {
      const { data, closedByServer } = await rawExchange(port, req(['GET / HTTP/1.1', 'Host: x', 'Connection: close']));
      expect(splitResponse(data).headers.connection).toBe('close');
      expect(closedByServer).toBe(true);
    });
  });

  it('closes HTTP/1.0 connections by default', async () => {
    await withServer(hello, async (port) => {
      const { closedByServer } = await rawExchange(port, req(['GET / HTTP/1.0']));
      expect(closedByServer).toBe(true);
    });
  });
});
