import net from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Handler, HttpRequest } from '../src/types.js';
import { createServer, type ServerOptions } from '../src/server.js';

/** Build an HttpRequest by hand (for router tests). */
export function makeRequest(partial: Partial<HttpRequest> & { path: string }): HttpRequest {
  return {
    method: 'GET',
    target: partial.path,
    query: new URLSearchParams(),
    version: 'HTTP/1.1',
    headers: { host: 'test' },
    body: Buffer.alloc(0),
    params: {},
    ...partial,
  };
}

export interface ParsedResponse {
  statusLine: string;
  status: number;
  headers: Record<string, string>;
  body: string;
}

/** Split ONE raw response string into parts. Header names are lower-cased. */
export function splitResponse(raw: string): ParsedResponse {
  const end = raw.indexOf('\r\n\r\n');
  if (end === -1) throw new Error(`no header terminator in: ${JSON.stringify(raw)}`);
  const [statusLine = '', ...lines] = raw.slice(0, end).split('\r\n');
  const headers: Record<string, string> = {};
  for (const line of lines) {
    const i = line.indexOf(':');
    headers[line.slice(0, i).toLowerCase()] = line.slice(i + 1).trim();
  }
  return { statusLine, status: Number(statusLine.split(' ')[1]), headers, body: raw.slice(end + 4) };
}

/** Split a stream holding several Content-Length-framed responses (keep-alive / pipelining). */
export function splitResponses(raw: string): ParsedResponse[] {
  const out: ParsedResponse[] = [];
  let rest = raw;
  while (rest.length > 0) {
    const end = rest.indexOf('\r\n\r\n');
    if (end === -1) break;
    const head = splitResponse(rest.slice(0, end + 4));
    const len = Number(head.headers['content-length'] ?? 0);
    const bodyBytes = Buffer.from(rest.slice(end + 4)).subarray(0, len).toString();
    out.push({ ...head, body: bodyBytes });
    rest = rest.slice(end + 4 + bodyBytes.length);
  }
  return out;
}

export interface Exchange {
  data: string;
  /** true if the server closed the connection before we gave up waiting. */
  closedByServer: boolean;
}

/**
 * Open a raw TCP socket, write `chunks` (with an optional pause between each),
 * and collect everything the server sends until it closes or goes quiet for `quietMs`.
 */
export async function rawExchange(
  port: number,
  chunks: string | Buffer | Array<string | Buffer>,
  { pauseMs = 0, quietMs = 150 }: { pauseMs?: number; quietMs?: number } = {},
): Promise<Exchange> {
  const socket = net.connect(port, '127.0.0.1');
  await new Promise<void>((resolve, reject) => socket.once('connect', resolve).once('error', reject));
  let data = '';
  let closedByServer = false;
  let lastActivity = Date.now();
  socket.on('data', (d) => {
    data += d.toString('latin1');
    lastActivity = Date.now();
  });
  socket.on('error', () => {});
  const closed = new Promise<void>((resolve) =>
    socket.once('close', () => {
      closedByServer = true;
      resolve();
    }),
  );

  for (const chunk of Array.isArray(chunks) ? chunks : [chunks]) {
    socket.write(chunk);
    if (pauseMs) await sleep(pauseMs);
  }
  lastActivity = Date.now();

  const quiet = (async () => {
    while (Date.now() - lastActivity < quietMs) await sleep(10);
  })();
  await Promise.race([closed, quiet]);
  if (!closedByServer) socket.destroy();
  return { data: Buffer.from(data, 'latin1').toString('utf8'), closedByServer };
}

/** Start a server on a random port, run `fn`, always close the server. */
export async function withServer(
  handler: Handler,
  fn: (port: number) => Promise<void>,
  opts?: ServerOptions,
): Promise<void> {
  const server = createServer(handler, opts);
  const port = await server.listen(0, '127.0.0.1');
  try {
    await fn(port);
  } finally {
    await server.close();
  }
}

/** Build a raw request string. */
export function req(lines: string[], body = ''): string {
  return lines.join('\r\n') + '\r\n\r\n' + body;
}
