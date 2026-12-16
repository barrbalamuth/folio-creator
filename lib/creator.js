// Server-to-server proxy for the public routes of the Gist Creator backend.
// The backend accepts only its own Host and, if present, its own Origin, so a
// browser on this site cannot call it directly. This function forwards a small
// allowlist of public, unauthenticated routes and nothing else: no cookies, no
// Origin, no credentials, no other paths.
export const DEFAULT_CREATOR_ORIGIN = 'https://plg-creator-53716551863.us-central1.run.app';
const SLUG = /^[a-z0-9-]{1,64}$/;
const ANSWER_ID = /^[A-Za-z0-9_.:-]{1,100}$/;
const TOKEN = /^[a-f0-9]{64}$/;
const MAX_BODY = 4096;
const TIMEOUT_MS = 8000;
const ANSWER_KEYS = ['request_id', 'question', 'expected_revision_id', 'expected_publication_id', 'read_token'];

export class CreatorError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

function creatorOrigin(env) {
  const raw = env.CREATOR_API_ORIGIN || DEFAULT_CREATOR_ORIGIN;
  let url;
  try { url = new URL(raw); } catch { throw new CreatorError(500, 'misconfigured', 'The Creator backend address is not valid.'); }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
    throw new CreatorError(500, 'misconfigured', 'The Creator backend must use HTTPS.');
  }
  return url.origin;
}

function one(value) { return Array.isArray(value) ? value[0] : value; }

function bodyOf(req) {
  const declared = Number(req.headers?.['content-length']);
  if (Number.isFinite(declared) && declared > MAX_BODY) throw new CreatorError(413, 'too_large', 'Keep your question under 4 KB.');
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { throw new CreatorError(400, 'invalid', 'Send valid JSON.'); } }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new CreatorError(400, 'invalid', 'Send a JSON object.');
  const text = JSON.stringify(body);
  if (Buffer.byteLength(text) > MAX_BODY) throw new CreatorError(413, 'too_large', 'Keep your question under 4 KB.');
  return body;
}

// Maps the incoming request to exactly one upstream call, or throws.
export function upstreamRequest(req) {
  const slug = one(req.query?.slug);
  if (typeof slug !== 'string' || !SLUG.test(slug)) throw new CreatorError(400, 'invalid_slug', 'Use a Creator page name with lowercase letters, numbers and dashes.');
  const op = one(req.query?.op) || '';
  const answer = one(req.query?.answer);
  const base = `/api/public/${slug}`;
  if (req.method === 'GET' && !op && answer === undefined) return { method: 'GET', path: base };
  if (req.method === 'GET' && answer !== undefined) {
    if (typeof answer !== 'string' || !ANSWER_ID.test(answer)) throw new CreatorError(400, 'invalid_answer', 'That answer id is not valid.');
    const token = one(req.headers?.['x-creator-receipt-token']);
    if (typeof token !== 'string' || !TOKEN.test(token)) throw new CreatorError(400, 'invalid_token', 'A receipt token is required to read an answer.');
    return { method: 'GET', path: `${base}/answers/${encodeURIComponent(answer)}`, token };
  }
  if (req.method === 'POST' && op === 'answers') {
    const body = bodyOf(req);
    const extra = Object.keys(body).filter(k => !ANSWER_KEYS.includes(k));
    if (extra.length) throw new CreatorError(400, 'invalid', 'Unexpected fields in the question.');
    if (typeof body.question !== 'string' || !body.question.trim()) throw new CreatorError(400, 'invalid', 'Ask a question first.');
    return { method: 'POST', path: `${base}/answers`, body };
  }
  if (req.method === 'POST' && op === 'clicks') {
    const body = bodyOf(req);
    if (Object.keys(body).some(k => k !== 'link_revision_id') || typeof body.link_revision_id !== 'string' || body.link_revision_id.length > 100) {
      throw new CreatorError(400, 'invalid', 'Send a link_revision_id.');
    }
    return { method: 'POST', path: `${base}/clicks`, body };
  }
  throw new CreatorError(405, 'method_not_allowed', 'That Creator request is not supported.');
}

const friendly = {
  400: 'The Creator backend could not read that request.',
  403: 'The Creator backend refused this request.',
  404: 'That Creator page was not found or is not published.',
  409: 'This page changed. Reload it before asking again.',
  413: 'Keep your question under 4 KB.',
  429: 'Too many questions right now. Try again shortly.'
};

export function createCreatorHandler({ fetch: fetchImpl = globalThis.fetch, env = process.env, timeoutMs = TIMEOUT_MS } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const origin = creatorOrigin(env);
      const call = upstreamRequest(req);
      const headers = { accept: 'application/json' };
      if (call.body) headers['content-type'] = 'application/json';
      if (call.token) headers['x-creator-receipt-token'] = call.token;
      let upstream;
      try {
        upstream = await fetchImpl(origin + call.path, {
          method: call.method, headers, redirect: 'error', credentials: 'omit',
          body: call.body ? JSON.stringify(call.body) : undefined,
          signal: AbortSignal.timeout(timeoutMs)
        });
      } catch (error) {
        if (error?.name === 'TimeoutError' || error?.name === 'AbortError') throw new CreatorError(504, 'timeout', 'The Creator backend took too long to answer.');
        throw new CreatorError(502, 'unreachable', 'The Creator backend could not be reached.');
      }
      let data = null;
      try { data = await upstream.json(); } catch { data = null; }
      if (upstream.ok) {
        if (data === null) throw new CreatorError(502, 'bad_upstream', 'The Creator backend sent an unreadable reply.');
        return res.status(upstream.status).json(data);
      }
      const code = typeof data?.error?.code === 'string' ? data.error.code.slice(0, 60) : 'upstream_error';
      const message = typeof data?.error?.message === 'string' ? data.error.message.slice(0, 300) : (friendly[upstream.status] || 'The Creator backend could not complete this request.');
      const status = upstream.status >= 500 ? 502 : upstream.status;
      return res.status(status).json({ error: { code, message, upstream_status: upstream.status } });
    } catch (error) {
      if (error instanceof CreatorError) {
        if (error.status === 405) res.setHeader('Allow', 'GET, POST');
        return res.status(error.status).json({ error: { code: error.code, message: error.message } });
      }
      return res.status(500).json({ error: { code: 'internal', message: 'Folio could not reach the Creator backend.' } });
    }
  };
}
