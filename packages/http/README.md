# @minicloud/http · Weeks 1–2

An HTTP/1.1 server on raw TCP (`node:net`). No `node:http`, no frameworks.

Guide: [docs/weeks/01-02-http-from-tcp.md](../../docs/weeks/01-02-http-from-tcp.md)

| Task | File | Tests |
|---|---|---|
| T0 echo server | `src/echo.ts` | `echo.test.ts` |
| T1 request line | `src/parser.ts` | `parser.test.ts` |
| T2 headers | `src/parser.ts` | `parser.test.ts` |
| T3 full request + body | `src/parser.ts` | `parser.test.ts` |
| T4 responses | `src/response.ts` | `response.test.ts` |
| T5 server | `src/server.ts` | `server.test.ts` |
| T6 keep-alive, pipelining | `src/server.ts` | `server.test.ts` |
| T7 chunked bodies | `src/chunked.ts` | `chunked.test.ts` |
| T8 router | `src/router.ts` | `router.test.ts` |
| T9 limits, timeouts | `src/server.ts` | `limits.test.ts` |
