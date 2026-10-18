import { describe, expect, it } from 'vitest';
import {
  AbstractHandler,
  UnhandledRequestError,
  createChain,
  type Middleware,
} from '../../src/behavioral/chain-of-responsibility.js';

type HelpRequest = { component: 'button' | 'dialog' | 'window' };

class Tooltip extends AbstractHandler<HelpRequest, string> {
  override handle(request: HelpRequest) {
    return request.component === 'button' ? 'tooltip' : super.handle(request);
  }
}
class Modal extends AbstractHandler<HelpRequest, string> {
  override handle(request: HelpRequest) {
    return request.component === 'dialog' ? 'modal help' : super.handle(request);
  }
}
class Wiki extends AbstractHandler<HelpRequest, string> {
  protected override unhandled() {
    return 'wiki page';
  }
}

describe('Chain of Responsibility', () => {
  it('passes requests along linked handlers', () => {
    const chain = new Tooltip();
    chain.setNext(new Modal()).setNext(new Wiki());

    expect(chain.handle({ component: 'button' })).toBe('tooltip');
    expect(chain.handle({ component: 'dialog' })).toBe('modal help');
    expect(chain.handle({ component: 'window' })).toBe('wiki page');
    expect(() => new Modal().handle({ component: 'window' })).toThrow(UnhandledRequestError);
  });

  it('composes middleware, which may transform the request', async () => {
    type Req = { user?: string; path: string };
    const auth: Middleware<Req, Promise<number>> = async (req, next) => (req.user ? next(req) : 401);
    const normalize: Middleware<Req, Promise<number>> = (req, next) => next({ ...req, path: req.path.toLowerCase() });
    const route: Middleware<Req, Promise<number>> = async (req, next) => (req.path === '/orders' ? 200 : next(req));

    const handle = createChain([auth, normalize, route], async () => 404);

    expect(await handle({ path: '/orders' })).toBe(401);
    expect(await handle({ user: 'ann', path: '/ORDERS' })).toBe(200);
    expect(await handle({ user: 'ann', path: '/nope' })).toBe(404);
    expect(() => createChain<number, number>([])(1)).toThrow(UnhandledRequestError);
  });
});
