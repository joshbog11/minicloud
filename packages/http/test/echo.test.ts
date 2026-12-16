import net from 'node:net';
import { describe, expect, it } from '@jest/globals';
import { startEchoServer } from '../src/echo.js';

describe('T0 echo server', () => {
  it('echoes bytes back and reports the real port', async () => {
    const server = await startEchoServer(0);
    expect(server.port).toBeGreaterThan(0);
    try {
      const reply = await new Promise<string>((resolve, reject) => {
        const s = net.connect(server.port, '127.0.0.1', () => s.write('ping'));
        s.once('data', (d) => {
          resolve(d.toString());
          s.destroy();
        });
        s.once('error', reject);
      });
      expect(reply).toBe('ping');
    } finally {
      await server.close();
    }
  });
});
