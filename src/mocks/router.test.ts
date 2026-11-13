import { ok } from './http';
import { createRouter } from './router';

describe('mock router', () => {
  const r = createRouter();
  const h = (tag: string) => () => ok(tag);
  r.add('GET /notifications/:id', h('param'));
  r.add('GET /notifications/unread-count', h('static'));
  r.add('PUT /projects/:projectId/stages/reorder', h('reorder'));
  r.add('GET /projects/:projectId', h('project'));

  it('extracts and decodes params', () => {
    const m = r.match('GET', '/projects/a%20b');
    expect(m?.params).toEqual({ projectId: 'a b' });
  });

  it('prefers static segments over params regardless of registration order', async () => {
    const m = r.match('GET', '/notifications/unread-count');
    expect((await m!.handler({} as never)).body).toEqual({ data: 'static' });
  });

  it('matches on method and segment count', () => {
    expect(r.match('POST', '/projects/1')).toBeNull();
    expect(r.match('GET', '/projects/1/extra')).toBeNull();
    expect(r.match('PUT', '/projects/p1/stages/reorder')?.params).toEqual({ projectId: 'p1' });
  });

  it('replaces a route registered twice', async () => {
    r.add('GET /projects/:projectId', h('replaced'));
    const m = r.match('GET', '/projects/1');
    expect((await m!.handler({} as never)).body).toEqual({ data: 'replaced' });
  });
});
