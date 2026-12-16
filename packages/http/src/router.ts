import type { Handler, HttpRequest, HttpResponse } from './types.js';

/**
 * T8: a tiny router.
 *   router.get('/users/:id', (req) => ({ status: 200, body: req.params.id }))
 *   createServer(router.handler)
 *
 * - match path segments exactly; ":name" captures one segment into req.params
 * - no path matches => 404
 * - path matches but method doesn't => 405 with an "allow" header, e.g. "GET, POST"
 */
export class Router {
  add(method: string, pattern: string, handler: Handler): this {
    void method;
    void pattern;
    void handler;
    throw new Error('TODO(T8): implement Router.add');
  }

  get(pattern: string, handler: Handler): this {
    return this.add('GET', pattern, handler);
  }

  post(pattern: string, handler: Handler): this {
    return this.add('POST', pattern, handler);
  }

  /** Arrow function so it can be passed around unbound: createServer(router.handler). */
  readonly handler = async (req: HttpRequest): Promise<HttpResponse> => {
    void req;
    throw new Error('TODO(T8): implement Router.handler');
  };
}
