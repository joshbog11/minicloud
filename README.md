# minicloud

Building a mini cloud from first principles in TypeScript, one Wednesday afternoon at a time.
Core pieces use only Node built-ins (`net`, `dgram`, `tls`, `crypto`). No frameworks.

📓 Weekly notes: [LEARNINGS.md](LEARNINGS.md)

## Roadmap

| Week | Milestone | Package | Status |
|---|---|---|---|
| 1–2 | HTTP/1.1 server from raw TCP | [`http`](packages/http) | 🟡 in progress |
| 3 | Recursive DNS resolver (UDP, binary parsing) | [`dns`](packages/dns) | ⚪ |
| 4–5 | Reverse proxy + load balancer (round-robin, health checks, rate limiting) | [`proxy`](packages/proxy) | ⚪ |
| 6–7 | Hashing, crypto, TLS (SHA-256 by hand, JWT, self-signed CA) | [`crypto`](packages/crypto) | ⚪ |
| 8–9 | Auth + AWS-style IAM policy engine | [`iam`](packages/iam) | ⚪ |
| 10 | Attack my own stack (OWASP Top 10) | [`security`](packages/security) | ⚪ |
| 11 | Containerise + Terraform deploy, least-privilege IAM | [`infra`](infra) | ⚪ |
| 12 | Demo | | ⚪ |

## Run it

```bash
nvm use            # Node 26 (Active LTS)
npm install
npm test           # all packages
npm run test:http  # just this milestone
npx jest -t "T3"   # one task
npm run typecheck
npm run dev:http   # then: curl -v localhost:8080/hello/you
```

## Layout

```
packages/<milestone>/src    implementation
packages/<milestone>/test   Jest specs (written first, made to pass)
docs/weeks/                 per-week guides
infra/                      Docker + Terraform (week 11)
```
