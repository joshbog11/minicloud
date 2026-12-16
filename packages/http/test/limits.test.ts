import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it } from '@jest/globals';
import type { Handler } from '../src/types.js';
import { rawExchange, req, splitResponse, withServer } from './helpers.js';

const ok: Handler = () => ({ status: 200, body: 'ok' });

describe('T9 limits and timeouts', () => {
  it('closes idle keep-alive connections', async () => {
    await withServer(
      ok,
      async (port) => {
        const start = Date.now();
        const { closedByServer } = await rawExchange(port, req(['GET / HTTP/1.1', 'Host: x']), { quietMs: 1000 });
        expect(closedByServer).toBe(true);
        expect(Date.now() - start).toBeLessThan(900);
      },
      { idleTimeoutMs: 100 },
    );
  });

  it('answers 408 to a slowloris client that never finishes its headers', async () => {
    await withServer(
      ok,
      async (port) => {
        const { data, closedByServer } = await rawExchange(port, 'GET / HTTP/1.1\r\nHost: x\r\n', { quietMs: 1000 });
        expect(splitResponse(data).status).toBe(408);
        expect(closedByServer).toBe(true);
      },
      { headersTimeoutMs: 100 },
    );
  });

  it('answers 431 to huge headers', async () => {
    await withServer(
      ok,
      async (port) => {
        const { data } = await rawExchange(port, req(['GET / HTTP/1.1', 'Host: x', `X-Big: ${'a'.repeat(2000)}`]));
        expect(splitResponse(data).status).toBe(431);
      },
      { maxHeaderBytes: 1024 },
    );
  });

  it('answers 413 to a body over the limit', async () => {
    await withServer(
      ok,
      async (port) => {
        const { data, closedByServer } = await rawExchange(
          port,
          req(['POST / HTTP/1.1', 'Host: x', 'Content-Length: 100000']),
        );
        expect(splitResponse(data).status).toBe(413);
        expect(closedByServer).toBe(true);
      },
      { maxBodyBytes: 1000 },
    );
  });

  it('close() does not hang on idle keep-alive connections', async () => {
    await withServer(ok, async (port) => {
      await rawExchange(port, req(['GET / HTTP/1.1', 'Host: x']), { quietMs: 50 });
      await sleep(10);
    });
  });
});
