# Weeks 1–2 · HTTP/1.1 from raw TCP

**Goal:** a working HTTP/1.1 server on `node:net` that `curl`, browsers and `fetch` can talk to.
**Rules:** no `node:http`, no frameworks. Tests are written for you. Make them pass, in order.
**Time:** two 3-hour sessions. Session 1: T0–T4 (pure parsing). Session 2: T5–T8 (the server). T9 if you have time.

```bash
npx jest packages/http -t "T1" --watchAll   # rerun one task on save
```

---

## 1. Concepts (read first, ~20 min)

**TCP gives you a byte stream, not messages.** One `socket.on('data')` can deliver half a request, exactly one, or one and a half. Every bug you'll hit this week comes back to this. Your parser must say "not enough yet" and wait for more bytes.

**An HTTP/1.1 request is text framed by CRLF (`\r\n`):**

```
POST /items?debug=1 HTTP/1.1\r\n      ← request line: METHOD SP TARGET SP VERSION
Host: localhost:8080\r\n              ← headers: name ":" OWS value OWS
Content-Length: 13\r\n
\r\n                                  ← blank line = end of headers
{"name":"ok"}                         ← body: exactly Content-Length bytes
```

**Where does the body end?** Three options, in this order of precedence:
1. `Transfer-Encoding: chunked`: the body is a series of `<hex size>\r\n<bytes>\r\n`, ending with `0\r\n\r\n`.
2. `Content-Length: N`: exactly N **bytes** (not characters: `é` is 2 bytes).
3. Neither: no body (for requests).

If a request has **both**, reject it. Front-end proxy and back-end server disagreeing about which wins is how **request smuggling** works. You'll exploit this yourself in week 10.

**Keep-alive.** HTTP/1.1 connections stay open by default, so one TCP connection carries many requests. `Connection: close` ends it. HTTP/1.0 is the reverse.

**Pipelining.** A client may send request 2 before response 1 arrives. Responses must come back **in request order**, even if handler 2 finishes first.

**The response** mirrors the request: `HTTP/1.1 200 OK\r\n`, headers, blank line, body. Always send `Content-Length` (or chunked) so the client knows where your response ends on a kept-alive connection.

Spec, if you want it: [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) §2–7 (message syntax), [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (semantics). Skim, don't read cover to cover.

---

## 2. Session 1 · Parsing (T0–T4)

### T0 · TCP echo warm-up (15 min) · `src/echo.ts`
`net.createServer(socket => …)`, `server.listen(port, cb)`, `server.address()`. Track sockets in a `Set` so `close()` can destroy them (`server.close()` waits for open connections otherwise).

Check it by hand:
```bash
npm run echo              # terminal 1
nc localhost 7000         # terminal 2: type anything, it comes back
```

### T1 · Request line (20 min) · `parseRequestLine`
Split on `' '`, expect exactly 3 parts. Validate method with a regex. Distinguish "looks like HTTP/x.y but unsupported" (505) from garbage (400).

### T2 · Headers (25 min) · `parseHeaders`
Split on the **first** colon only (`Host: localhost:8080`). Reject whitespace in the name. Trim spaces/tabs from the value, not other characters.

### T3 · Full request (60 min) · `parseRequest`
Suggested shape:
1. `buf.indexOf('\r\n\r\n')`. Not found: 431 if `buf.length > maxHeaderBytes`, else `incomplete`.
2. Decode the head as `latin1` (header bytes, not UTF-8), split on CRLF, reuse T1 and T2.
3. Validate Host, Content-Length (`/^\d+$/`), CL+TE.
4. Have the full body? If not, `incomplete`. Check the 413 limit **before** waiting for the bytes.
5. Split `target` on `?` into `path` and `query`.
6. `consumed = headerEnd + 4 + bodyLength`.

TS gotcha: `let body = Buffer.alloc(0)` infers `Buffer<ArrayBuffer>`; annotate `let body: Buffer = …`. Copy the body slice (`Buffer.from(buf.subarray(…))`) so it doesn't pin the whole connection buffer.

### T4 · Responses (30 min) · `serializeResponse`
Build the head as a string, the body as a Buffer, `Buffer.concat` them. Content-Length is `Buffer.byteLength`. Throw on `\r` or `\n` in header values: otherwise a user-controlled header can inject a second response (**response splitting**).

**End of session 1:** `npx jest packages/http -t "T[0-4]"` is green. Commit, fill in `LEARNINGS.md`, push.

---

## 3. Session 2 · The server (T5–T8)

### T5 · Wire it up (60 min) · `createServer`
Per connection: keep a `Buffer`, append on `data`, call `parseRequest`, then on `complete` call the handler, serialise, `socket.write`. Key points:
- On `HttpError`, respond with its status and `socket.end()`. Anything else from the handler: 500 with a generic body (never echo the error message).
- `listen(0)` + `server.address().port` gives a free port.
- `close()` must destroy tracked sockets, or the `fetch` test hangs (fetch keeps connections alive).
- Add `socket.on('error', …)`. An unhandled socket error crashes the process.

Check by hand with `npm run dev:http`, but `examples/hello.ts` uses the router, so until T8 temporarily pass `() => ({ status: 200, body: 'hi\n' })`.
```bash
curl -v localhost:8080/
printf 'GET / HTTP/1.1\r\nHost: x\r\n\r\n' | nc localhost 8080
```

### T6 · Keep-alive and pipelining (45 min)
- After a complete request, `buf = buf.subarray(consumed)` and **loop**: the buffer may hold another request.
- Ordering: start handlers immediately but write responses through a promise chain: `chain = chain.then(async () => write(await pending))`.
- Decide keep-alive per request (version + `connection` header) and pass it to `serializeResponse`.

Check pipelining by hand:
```bash
printf 'GET /a HTTP/1.1\r\nHost: x\r\n\r\nGET /b HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n' | nc localhost 8080
curl -v localhost:8080/ localhost:8080/   # look for "Re-using existing connection"
```

### T7 · Chunked bodies (40 min) · `decodeChunked`
Loop: find CRLF, parse hex size (strip `;ext`), need `size + 2` more bytes, check the trailing CRLF, repeat until size 0. Then wire it into `parseRequest` (only `chunked` is supported: anything else is 501).
```bash
curl -v -H 'Transfer-Encoding: chunked' --data-binary @package.json localhost:8080/echo
```

### T8 · Router (30 min) · `Router`
Split pattern and path on `/`, drop empties, compare segment by segment. Collect methods of routes whose path matched but method didn't, for the 405 `allow` header. Then restore `examples/hello.ts` and try every route with curl.

**End of session 2:** `npm run test:http` green except T9. Commit, push, CI goes green. 🎉

---

## 4. T9 and stretch goals

**T9 · Limits and timeouts** (`limits.test.ts`, has tests). Idle keep-alive timeout, slowloris 408 (`headersTimeoutMs` timer started on first byte, cleared when headers complete), 431/413 over the wire. Try slowloris on yourself:
```bash
(printf 'GET / HTTP/1.1\r\nHost: x\r\n'; sleep 30) | nc localhost 8080   # should get 408 after 10s
```

**Stretch (no tests, write your own):**
- `HEAD` support (headers only) and `Expect: 100-continue`
- Static file server with `Content-Type` by extension and **path traversal** protection (`/../../etc/passwd`)
- Chunked **responses** for streaming (`Transfer-Encoding: chunked` on the way out)
- Benchmark against `node:http` with `npx autocannon localhost:8080`, then profile with `node --cpu-prof`
- Backpressure: respect `socket.write()` returning `false` for large bodies

---

## 5. What to write in LEARNINGS.md

Prompts: What surprised you about TCP framing? Which test caught a real bug? What does request smuggling actually need to work? How does your server compare to `node:http` on throughput? One `curl -v` or `nc` transcript is a great slide.
