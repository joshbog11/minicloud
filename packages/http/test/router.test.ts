import { beforeAll, describe, expect, it } from '@jest/globals';
import { Router } from '../src/router.js';
import { makeRequest } from './helpers.js';

describe('T8 router', () => {
  let router: Router;
  beforeAll(() => {
    router = new Router()
      .get('/', () => ({ status: 200, body: 'root' }))
      .get('/users/:id', (r) => ({ status: 200, body: `user ${r.params.id}` }))
      .post('/users/:id', () => ({ status: 201 }))
      .get('/orgs/:org/repos/:repo', (r) => ({ status: 200, body: `${r.params.org}/${r.params.repo}` }));
  });

  it('matches static routes', async () => {
    expect(await router.handler(makeRequest({ path: '/' }))).toMatchObject({ status: 200, body: 'root' });
  });

  it('captures params', async () => {
    expect((await router.handler(makeRequest({ path: '/users/42' }))).body).toBe('user 42');
    expect((await router.handler(makeRequest({ path: '/orgs/acme/repos/cloud' }))).body).toBe('acme/cloud');
  });

  it('dispatches on method', async () => {
    expect((await router.handler(makeRequest({ method: 'POST', path: '/users/1' }))).status).toBe(201);
  });

  it('does not match partial paths', async () => {
    expect((await router.handler(makeRequest({ path: '/users' }))).status).toBe(404);
    expect((await router.handler(makeRequest({ path: '/users/1/extra' }))).status).toBe(404);
  });

  it('returns 404 for unknown paths', async () => {
    expect((await router.handler(makeRequest({ path: '/nope' }))).status).toBe(404);
  });

  it('returns 405 with an allow header when only the method is wrong', async () => {
    const res = await router.handler(makeRequest({ method: 'DELETE', path: '/users/1' }));
    expect(res.status).toBe(405);
    expect(res.headers?.allow).toBe('GET, POST');
  });

  it('works when passed unbound', async () => {
    const { handler } = router;
    expect((await handler(makeRequest({ path: '/' }))).status).toBe(200);
  });
});
