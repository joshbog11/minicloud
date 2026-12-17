# Learnings

One entry per Wednesday. 3–5 bullets each. These become the end-of-quarter slides.

## Week 1 · 2026-12-16 · Building HTTP from TCP

**Built:**

- A basic TCP echo server that returns whatever it receives using node:net
- A HTTP request line parser, that parses a request line such as "GET /path?queryString=1 HTTP/1.1" or "POST /submit HTTP/1.0" into a digestable object like:
  `{ method: "GET", target: "/path?queryString=1", version: "HTTP/1.1" }`
- A header parser that turns lines like `Host: localhost:8080` into a lower-cased object, joining duplicates with `", "`
- A full request parser that takes raw bytes off the socket and returns either `incomplete` or a complete request (method, path, query, headers, body) plus how many bytes it used
- A response serializer that turns `{ status, headers, body }` back into bytes to pass back over the network
- T0–T4 all passing green (39 tests)

**Learned:**

- How to start up a TCP server from scratch with no existing framework or help, and that HTTP is just text sent over it: `curl --http0.9` against the echo server prints curl's own request straight back
- TCP is a byte stream, not messages. A request can arrive in halves or glued to the next one, so the parser says `incomplete` until it sees `\r\n\r\n`, and reports `consumed` so the leftover bytes stay for the next request
- Content-Length counts bytes, not characters: `héllo` is 6 bytes because `é` takes 2 in UTF-8
- Parsers are a security boundary. Whitespace before a header colon, or Content-Length + Transfer-Encoding together, enable request smuggling, and CR/LF in a response header value enables response splitting, so all of them get rejected

**Surprised me:**
Just the amount of code required to actually set up a TCP server, I assumed it would be smaller and more straightforward. Required a bit of googling to find examples, then it started to make more sense with what each part was doing.
Also: port 7000 kept returnign "address in use" even after killing the process, because macOS's AirPlay Receiver (ControlCenter) listens on 7000 and restarts itself.
**Stuck on / next:**
Session 2: T5 `createServer`, wiring `parseRequest` and `serializeResponse` into a TCP server so `curl` gets a real HTTP response.
**Demo-worthy?**
`npm run echo` then `curl --http0.9 localhost:7001`: shows the raw HTTP request text that every server has to parse.
