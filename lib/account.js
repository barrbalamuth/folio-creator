import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse
} from '@simplewebauthn/server';

// Only a loopback development server can opt in. Hosted functions always fail
// closed when private storage or the session key is unavailable.
const memory = !process.env.VERCEL && process.env.FOLIO_DEV_MEMORY === '1' ? new Map() : null;
const secret = memory ? randomBytes(32) : process.env.FOLIO_SESSION_SECRET;
const id = () => randomBytes(32).toString('base64url');
const hash = input => createHash('sha256').update(input).digest('base64url');
const signing = input => createHmac('sha256', secret).update(input).digest();
const challengeSeconds = 180;
const sessionSeconds = 30 * 86400;
const algorithms = [-7, -257];
const maxDraft = 512 * 1024;
const maxBody = maxDraft + 48 * 1024;

export class AccountError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function invalidPasskey() {
  return new AccountError(401, 'passkey', 'This passkey could not be verified. Try again on the site where you created it.');
}
function conflict() {
  return new AccountError(409, 'conflict', 'Your saved page changed on another device or tab. Reopen the latest version before saving.');
}
function sameOrigin(req) {
  if (req.method !== 'POST' || !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'])) return;
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return;
  const host = req.headers.host;
  if (!host || !/^[a-z0-9.-]+(:[0-9]+)?$/i.test(host)) return;
  const local = !process.env.VERCEL && /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  if (memory && !local) return;
  const origin = (local ? 'http://' : 'https://') + host;
  if (req.headers.origin !== origin) return;
  return { origin, rpID: new URL(origin).hostname, prefix: local ? 'folio-' : '__Host-folio-', local };
}

function cookieValue(req, ctx, type) {
  const prefix = ctx.prefix + type + '=';
  const raw = (req.headers.cookie || '').split(';').map(entry => entry.trim()).find(entry => entry.startsWith(prefix));
  if (!raw || !secret || secret.length < 32) return null;
  const [payload, mac] = raw.slice(prefix.length).split('.');
  if (!payload || !mac) return null;
  const signature = Buffer.from(mac, 'base64url');
  const expected = signing(payload);
  if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) return null;
  const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
  return data.origin === ctx.origin && data.type === type && data.expires > Date.now() ? data : null;
}

function cookie(ctx, type, values, lifetime = 0) {
  let token = '';
  if (values) {
    const payload = Buffer.from(JSON.stringify({ type, origin: ctx.origin, ...values, expires: Date.now() + lifetime * 1000 })).toString('base64url');
    token = payload + '.' + signing(payload).toString('base64url');
  }
  return ctx.prefix + type + '=' + token + '; Path=/; Max-Age=' + lifetime + '; SameSite=Lax; HttpOnly' + (ctx.local ? '' : '; Secure');
}

// One private record per discoverable credential. Sessions contain only random
// identifiers. Neither a display name nor an imported handle grants ownership.
async function readAccount(key) {
  const path = 'accounts/' + key + '.json';
  if (memory) return structuredClone(memory.get(path) || null);
  const data = await get(path, { access: 'private', useCache: false });
  if (!data) return null;
  if (!data.blob.etag || !data.stream) throw new Error('Missing storage version');
  return { value: await new Response(data.stream).json(), etag: data.blob.etag };
}
async function write(path, value, etag, ephemeral = false) {
  if (memory) {
    if (memory.get(path)?.etag !== etag) throw conflict();
    memory.set(path, { value: structuredClone(value), etag: id() });
    return;
  }
  try {
    await put(path, JSON.stringify(value), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false,
      ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
      ...(ephemeral ? { ttlDays: 1 } : {})
    });
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError || /already exists/i.test(error.message)) throw conflict();
    throw error;
  }
}

async function session(req, ctx) {
  const token = cookieValue(req, ctx, 'session');
  if (!token) return null;
  const record = await readAccount(token.key);
  const sid = hash(token.nonce);
  if (!record?.value.sessions.some(s => s.id === sid && s.expires > Date.now())) return null;
  return { ...record, sid, key: token.key };
}

export async function verifyCurrentUser(req) {
  const ctx = sameOrigin(req);
  const authenticated = ctx && await session(req, ctx);
  if (!authenticated) return null;
  const { name, id } = authenticated.value;
  return { name, id };
}

function response({ name, id, draft, revision }) {
  return { name, id, draft, revision };
}
function checkedDraft(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AccountError(400, 'draft', 'Open your page before saving.');
  }
  if (Buffer.byteLength(JSON.stringify(value)) > maxDraft) {
    throw new AccountError(413, 'size', 'The page is too large to save. Try removing a large image or link.');
  }
  return value;
}

async function start(ctx, res, body) {
  const register = body.action === 'register-options';
  const name = register ? String(body.name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 70) || 'Folio' : '';
  const common = { rpID: ctx.rpID, timeout: 90000 };
  const options = register
    ? await generateRegistrationOptions({
        ...common, rpName: 'Folio', userName: name, userDisplayName: name,
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        supportedAlgorithmIDs: algorithms, attestationType: 'none'
      })
    : await generateAuthenticationOptions({ ...common, userVerification: 'required' });
  // No persistent write for anonymous challenge requests.
  const state = { register, name, user: options.user?.id, challenge: options.challenge };
  res.setHeader('Set-Cookie', cookie(ctx, 'challenge', state, challengeSeconds));
  return options;
}

async function finish(req, ctx, res, body) {
  const tag = cookieValue(req, ctx, 'challenge');
  const register = body.action === 'register';
  const credential = body.credential;
  if (!tag || tag.register !== register) {
    throw new AccountError(401, 'expired', 'The sign-in request expired. Please try again.');
  }
  if (typeof credential?.id !== 'string' || !/^[A-Za-z0-9_-]{1,1500}$/.test(credential.id)) throw invalidPasskey();
  const key = hash(ctx.origin + '/' + credential.id);
  const check = {
    response: credential, expectedRPID: ctx.rpID, expectedOrigin: ctx.origin,
    expectedChallenge: tag.challenge, requireUserVerification: true
  };
  let account, etag;
  if (register) {
    const draft = checkedDraft(body.draft);
    const result = await verifyRegistrationResponse({ ...check, supportedAlgorithmIDs: algorithms }).catch(() => null);
    const verified = result?.registrationInfo?.credential;
    if (!result?.verified || verified?.id !== credential.id || credential.clientExtensionResults?.credProps?.rk === false) {
      throw invalidPasskey();
    }
    account = {
      name: tag.name, id: tag.user, draft, revision: id(), sessions: [],
      passkey: { id: verified.id, publicKey: Buffer.from(verified.publicKey).toString('base64url'), counter: verified.counter }
    };
  } else {
    const record = await readAccount(key);
    if (!record || record.value.id !== credential.response?.userHandle) throw invalidPasskey();
    account = record.value;
    etag = record.etag;
    const result = await verifyAuthenticationResponse({
      ...check, credential: { ...account.passkey, publicKey: Buffer.from(account.passkey.publicKey, 'base64url') }
    }).catch(() => null);
    if (!result?.verified) throw invalidPasskey();
    account.passkey.counter = result.authenticationInfo.newCounter;
  }
  // A create-only burn record rejects a replay, even for a synced passkey
  // with a zero counter, across concurrent serverless function invocations.
  try {
    await write('used/' + hash(tag.challenge) + '.json', true, undefined, true);
  } catch (error) {
    if (error.code === 'conflict') throw invalidPasskey();
    throw error;
  }
  const nonce = id();
  account.sessions = account.sessions.filter(item => item.expires > Date.now()).slice(-7);
  account.sessions.push({ id: hash(nonce), expires: Date.now() + sessionSeconds * 1000 });
  await write('accounts/' + key + '.json', account, etag);
  res.setHeader('Set-Cookie', [
    cookie(ctx, 'challenge'), cookie(ctx, 'session', { key, nonce }, sessionSeconds)
  ]);
  return response(account);
}

export async function handleAccount(req, res) {
  const ctx = sameOrigin(req);
  if (!ctx) throw new AccountError(403, 'origin', 'Open Folio in a browser tab and try again.');
  const body = req.body;
  if (!body || typeof body.action !== 'string') throw new AccountError(400, 'request', 'Invalid account request.');
  if (Number(req.headers['content-length']) > maxBody || Buffer.byteLength(JSON.stringify(body)) > maxBody) {
    throw new AccountError(413, 'size', 'This page is too large to save.');
  }
  if (body.action === 'current' && !cookieValue(req, ctx, 'session')) return null;
  if (!secret || secret.length < 32 || (!memory && !process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID)) {
    throw new AccountError(503, 'unavailable', 'Cloud accounts are unavailable here. You can keep editing on this device.');
  }
  if (body.action === 'register-options' || body.action === 'login-options') return start(ctx, res, body);
  if (body.action === 'register' || body.action === 'login') return finish(req, ctx, res, body);

  const signedIn = await session(req, ctx);
  if (body.action === 'current') return signedIn ? response(signedIn.value) : null;
  if (body.action === 'logout') {
    if (signedIn) {
      const { key, value, etag, sid } = signedIn;
      value.sessions = value.sessions.filter(item => item.id !== sid);
      await write('accounts/' + key + '.json', value, etag);
    }
    res.setHeader('Set-Cookie', [cookie(ctx, 'session'), cookie(ctx, 'challenge')]);
    return null;
  }
  if (body.action === 'save') {
    if (!signedIn || body.id !== signedIn.value.id) {
      throw new AccountError(401, 'signed_out', 'Sign in again to save this page.');
    }
    const { key, value, etag } = signedIn;
    const draft = checkedDraft(body.draft);
    if (JSON.stringify(value.draft) === JSON.stringify(draft)) return response(value);
    if (body.revision !== value.revision) throw conflict();
    value.draft = draft;
    value.revision = id();
    await write('accounts/' + key + '.json', value, etag);
    return response(value);
  }
  throw new AccountError(400, 'request', 'Unknown account action.');
}
