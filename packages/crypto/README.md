# @minicloud/crypto · Weeks 6–7

- [ ] SHA-256 from the spec (FIPS 180-4), checked against `node:crypto`
- [ ] HMAC-SHA256 on top of it
- [ ] Password hashing with scrypt/argon2: why slow hashes, salts, peppers
- [ ] Sign and verify JWTs (HS256, then RS256); reject `alg: none`
- [ ] Create a self-signed CA, issue a cert, serve HTTPS with `node:tls`
