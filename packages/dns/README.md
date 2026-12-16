# @minicloud/dns · Week 3

Build a recursive resolver that starts at a root server and follows referrals.

- [ ] Encode a query message (header, question, QNAME label encoding)
- [ ] Send over UDP with `node:dgram`, parse the response (incl. name compression pointers)
- [ ] Follow NS referrals from a root server down to an answer (A, AAAA, CNAME)
- [ ] Cache by TTL
- Stretch: serve answers on port 5353 so `dig @127.0.0.1 -p 5353 example.com` works

Refs: RFC 1035 §4, `dig +trace example.com`
