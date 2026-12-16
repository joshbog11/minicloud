// npm run dev:http   then:   curl -v localhost:8080/hello/josh
import { createServer, Router } from '../src/index.js';

const router = new Router()
  .get('/', () => ({ status: 200, body: 'mini cloud says hi\n' }))
  .get('/hello/:name', (req) => ({ status: 200, body: `hello, ${req.params.name}\n` }))
  .post('/echo', (req) => ({
    status: 200,
    headers: { 'content-type': req.headers['content-type'] ?? 'application/octet-stream' },
    body: req.body,
  }));

const server = createServer(router.handler, { idleTimeoutMs: 5_000, headersTimeoutMs: 10_000 });
const port = await server.listen(8080);
console.log(`listening on http://localhost:${port}`);
