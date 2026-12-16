import test from 'node:test';
import assert from 'node:assert/strict';
import { createCreatorHandler, DEFAULT_CREATOR_ORIGIN } from '../lib/creator.js';

const token = 'a'.repeat(64);
function setup(reply = () => Response.json({ ok: true }), env = {}) {
  const calls = [];
  const fetch = async (url, opts) => { calls.push({ url, opts }); return reply(url, opts); };
  const handler = createCreatorHandler({ fetch, env, timeoutMs: 50 });
  const call = async (req) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(body) { return { code: this.code, body, headers: this.headers }; } };
    const out = await handler({ method: 'GET', headers: {}, query: {}, ...req }, res);
    assert.equal(out.headers['Cache-Control'], 'no-store');
    return out;
  };
  return { call, calls };
}

test('reads a public page from the default origin without Origin or cookies', async () => {
  const { call, calls } = setup(() => Response.json({ slug: 'rae', publication_id: 'p1' }));
  const out = await call({ query: { slug: 'rae' }, headers: { origin: 'https://evil.example', cookie: 'sid=1' } });
  assert.equal(out.code, 200);
  assert.equal(out.body.publication_id, 'p1');
  assert.equal(calls[0].url, `${DEFAULT_CREATOR_ORIGIN}/api/public/rae`);
  assert.deepEqual(Object.keys(calls[0].opts.headers), ['accept']);
  assert.equal(calls[0].opts.redirect, 'error');
});

test('honours CREATOR_API_ORIGIN and refuses non-HTTPS origins', async () => {
  const a = setup(undefined, { CREATOR_API_ORIGIN: 'https://creator.example/ignored' });
  await a.call({ query: { slug: 'rae' } });
  assert.equal(a.calls[0].url, 'https://creator.example/api/public/rae');
  const b = setup(undefined, { CREATOR_API_ORIGIN: 'http://creator.example' });
  assert.equal((await b.call({ query: { slug: 'rae' } })).code, 500);
  assert.equal(b.calls.length, 0);
});

test('validates slugs and answer ids before calling upstream', async () => {
  const { call, calls } = setup();
  for (const slug of ['', 'Rae', '../x', 'a'.repeat(65), 'a/b']) assert.equal((await call({ query: { slug } })).code, 400);
  assert.equal((await call({ query: { slug: 'rae', answer: 'a/b' }, headers: { 'x-creator-receipt-token': token } })).code, 400);
  assert.equal((await call({ query: { slug: 'rae', answer: 'abc' } })).code, 400, 'token required');
  assert.equal((await call({ method: 'DELETE', query: { slug: 'rae' } })).code, 405);
  assert.equal((await call({ method: 'POST', query: { slug: 'rae', op: 'other' }, body: {} })).code, 405);
  assert.equal(calls.length, 0);
});

test('starts an answer with only allowed fields and caps the body', async () => {
  const { call, calls } = setup(() => Response.json({ id: 'ans_1', status: 'queued' }, { status: 202 }));
  const body = { request_id: 'req-12345678', question: 'Where is the newsletter?', expected_revision_id: 'r1', expected_publication_id: 'p1', read_token: token };
  const out = await call({ method: 'POST', query: { slug: 'rae', op: 'answers' }, body });
  assert.equal(out.code, 202);
  assert.equal(calls[0].url, `${DEFAULT_CREATOR_ORIGIN}/api/public/rae/answers`);
  assert.deepEqual(JSON.parse(calls[0].opts.body), body);
  assert.equal(calls[0].opts.headers['content-type'], 'application/json');
  assert.equal((await call({ method: 'POST', query: { slug: 'rae', op: 'answers' }, body: { ...body, admin: true } })).code, 400);
  assert.equal((await call({ method: 'POST', query: { slug: 'rae', op: 'answers' }, body: { ...body, question: 'x'.repeat(5000) } })).code, 413);
  assert.equal((await call({ method: 'POST', query: { slug: 'rae', op: 'answers' }, headers: { 'content-length': '9000' }, body })).code, 413);
  assert.equal(calls.length, 1);
});

test('polls an answer forwarding the receipt token', async () => {
  const { call, calls } = setup(() => Response.json({ id: 'ans_1', status: 'completed', result: { answered: true, answer: 'Yes.', citations: [] } }));
  const out = await call({ query: { slug: 'rae', answer: 'ans_1' }, headers: { 'x-creator-receipt-token': token } });
  assert.equal(out.body.status, 'completed');
  assert.equal(calls[0].url, `${DEFAULT_CREATOR_ORIGIN}/api/public/rae/answers/ans_1`);
  assert.equal(calls[0].opts.headers['x-creator-receipt-token'], token);
});

test('records clicks', async () => {
  const { call, calls } = setup(() => Response.json({ recorded: true }));
  assert.equal((await call({ method: 'POST', query: { slug: 'rae', op: 'clicks' }, body: { link_revision_id: 'lr1' } })).code, 200);
  assert.equal(calls[0].url, `${DEFAULT_CREATOR_ORIGIN}/api/public/rae/clicks`);
  assert.equal((await call({ method: 'POST', query: { slug: 'rae', op: 'clicks' }, body: { link_revision_id: 'lr1', x: 1 } })).code, 400);
});

test('maps upstream errors to clear JSON', async () => {
  let reply = () => Response.json({ error: { code: 'not_found', message: 'page not found' } }, { status: 404 });
  const { call } = setup((...a) => reply(...a));
  assert.deepEqual((await call({ query: { slug: 'rae' } })).body, { error: { code: 'not_found', message: 'page not found', upstream_status: 404 } });
  reply = () => new Response('<html>oops</html>', { status: 503 });
  const down = await call({ query: { slug: 'rae' } });
  assert.equal(down.code, 502);
  assert.equal(down.body.error.upstream_status, 503);
  reply = () => { throw new TypeError('fetch failed'); };
  assert.equal((await call({ query: { slug: 'rae' } })).body.error.code, 'unreachable');
  reply = (url, opts) => new Promise((_, reject) => opts.signal.addEventListener('abort', () => reject(opts.signal.reason)));
  const keepAlive = setTimeout(() => {}, 1000); // AbortSignal.timeout does not hold the event loop open
  const slow = await call({ query: { slug: 'rae' } });
  clearTimeout(keepAlive);
  assert.equal(slow.code, 504);
  assert.equal(slow.body.error.code, 'timeout');
});
