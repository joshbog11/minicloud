# @minicloud/proxy · Weeks 4–5

Reuse `@minicloud/http` to put a reverse proxy in front of N backends.

- [ ] Forward requests, add `x-forwarded-for`, strip hop-by-hop headers
- [ ] Round-robin, then least-connections
- [ ] Active health checks; take dead backends out of rotation
- [ ] Token-bucket rate limiting per client IP (429)
- Stretch: connection pooling to backends, `502`/`504` handling, sticky sessions
