import net from 'node:net';

export interface RunningServer {
  port: number;
  close(): Promise<void>;
}

/**
 * T0 warm-up: a TCP echo server. Every byte a client sends is written straight back.
 * Listen on `port` (0 = let the OS pick) and resolve with the real port.
 */
export function startEchoServer(port = 0): Promise<RunningServer> {
  void net; // remove once you use it
  void port;
  throw new Error('TODO(T0): implement startEchoServer');
}
