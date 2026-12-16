# Learnings

One entry per Wednesday. 3–5 bullets each. These become the end-of-quarter slides.

<!--
Copy this template for each session:

## Week N · YYYY-MM-DD · <milestone>

**Built:** what works now (link a commit)
**Learned:**
- ...
- ...
- ...
**Surprised me:** one thing I didn't expect
**Stuck on / next:** where to pick up next week
**Demo-worthy?** a command or screenshot worth showing the team
-->

## Week 1 · 2026-12-16 · HTTP from TCP

**Built:**

- A basic TCP echo server that returns whatever it receives using node:net
- A HTTP request line parser, that parses a request line such as "GET /path?queryString=1 HTTP/1.1" or "POST /submit HTTP/1.0" into a digestable object like:
  `{ method: "GET", target: "/queryString=1", version: "HTTP/1.1" }`

**Learned:**

- How to start up a TCP connection from scratch with no existing framework or help
- Enforcing certain HTTP versions and discarding any invalid ones

**Surprised me:**
Just the amount of code required to actually set up a TCP server, I assumed it would be smaller and more straightforward. Required a bit of googling to find examples, then it sunk in.
**Stuck on / next:**
Next is to continue and finish off the parser.ts file fully so we have a HTTP request parser for the request, headers and the body content.
**Demo-worthy?**
Not at the moment i'd say.
