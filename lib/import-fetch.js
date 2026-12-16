// Only the URL a visitor supplies and its validated redirects are fetched.
// Thumbnails and links are parsed as data. No requests to their targets here.
import { lookup } from 'node:dns';
import { isIP } from 'node:net';
import { get as httpGet } from 'node:http';
import { get as httpsGet } from 'node:https';
import { createGunzip, createBrotliDecompress, createInflate } from 'node:zlib';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import ipaddr from 'ipaddr.js';

export class ImportError extends Error {
  constructor(message, status = 422) {
    super(message);
    this.status = status;
  }
}
const invalidAddress = () => new ImportError('Enter a public page like linktr.ee/yourname', 400);
const privatePage = () => new ImportError('That page limits access. Try another public link or start from scratch');
const MAX_HTML = 3 * 1024 * 1024;
const tooLarge = () => new ImportError('This page is too large to import. Try your direct profile link');

export function webUrl(raw, base) {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 4096) return null;
  let u;
  try { u = new URL(raw.trim(), base); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port) return null;
  const host = u.hostname.replace(/\.$/, '');
  if (!/^[a-z0-9.-]+$/.test(host) || !host.includes('.') || host.includes('..') || isIP(host) ||
      /\.(localhost|local|internal|lan|home|arpa|invalid|onion)$/.test(host)) return null;
  u.hostname = host;
  return u;
}

export function importTarget(raw) {
  if (typeof raw !== 'string') throw invalidAddress();
  let text = raw.trim();
  if (!text || /\s|\\/.test(text) || /^localhost$/i.test(text)) throw invalidAddress();
  if (/^@[\w.-]{1,60}$|^[a-z][\w-]{1,59}$/i.test(text)) {
    text = 'linktr.ee/' + text.replace(/^@/, '');
  }
  if (!/^https?:\/\//i.test(text)) text = 'https://' + text.replace(/^\/\//, '');
  const u = webUrl(text);
  if (!u) throw invalidAddress();
  if (/^(www\.)?(linktr\.ee|beacons\.ai|stan\.store|bio\.site|bio\.link)$/.test(u.hostname)) {
    if (!u.pathname.split('/').some(Boolean)) throw invalidAddress();
    if (/^(www\.)?linktr\.ee$/.test(u.hostname)) u.pathname = u.pathname.replace(/^\/@/, '/');
  }
  u.hash = '';
  return u;
}

// Node connects directly to the checked addresses. A separate resolve followed
// by fetch(host) would allow a second DNS resolution to change the destination.
export function isPublicAddress(address) {
  if (!isIP(address)) return false;
  const ip = ipaddr.parse(address);
  return ip.range() === 'unicast' && (ip.kind() === 'ipv4' || ip.match(ipaddr.parse('2000::'), 3));
}

function publicLookup(host, options, done) {
  lookup(host, { all: true, order: 'ipv4first' }, (error, entries) => {
    if (error) return done(error);
    if (!entries.length || !entries.every(({ address }) => isPublicAddress(address))) return done(invalidAddress());
    if (options.all) return done(null, entries);
    done(null, entries[0].address, entries[0].family);
  });
}

function request(url, signal) {
  const get = url.protocol === 'https:' ? httpsGet : httpGet;
  return new Promise((resolve, reject) => {
    get(url, {
      agent: false,
      lookup: publicLookup,
      signal,
      headers: {
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36',
        accept: 'text/html,application/xhtml+xml',
        'accept-encoding': 'gzip, br, deflate'
      }
    }, resolve).once('error', reject);
  });
}

export async function readHtml(response, signal) {
  const type = response.headers['content-type'];
  if (type && !/^(text\/html|application\/xhtml\+xml)\b/i.test(type)) {
    throw new ImportError('That address opens a file. Paste the address of your link page');
  }
  if (+response.headers['content-length'] > MAX_HTML) throw tooLarge();
  const encoding = response.headers['content-encoding'];
  const streams = [response];
  if (encoding === 'gzip') streams.push(createGunzip());
  else if (encoding === 'br') streams.push(createBrotliDecompress());
  else if (encoding === 'deflate') streams.push(createInflate());
  else if (encoding && encoding !== 'identity') throw new ImportError('That page uses an unsupported format');
  const chunks = [];
  let size = 0;
  streams.push(new Writable({
    write(chunk, _, done) {
      size += chunk.length;
      if (size > MAX_HTML) return done(tooLarge());
      chunks.push(chunk);
      done();
    }
  }));
  await pipeline(streams, { signal });
  const charset = type?.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1];
  let decoder;
  try { decoder = new TextDecoder(charset); } catch { decoder = new TextDecoder(); }
  return decoder.decode(Buffer.concat(chunks));
}

export async function fetchPage(url, get = request) {
  const signal = AbortSignal.timeout(11000);
  const visited = new Set();
  for (let hop = 0; hop <= 5; hop++) {
    if (visited.has(url.href)) break;
    visited.add(url.href);
    const response = await get(url, signal);
    try {
      const code = response.statusCode;
      if ([301,302,303,307,308].includes(code)) {
        const next = webUrl(response.headers.location, url);
        if (!next) throw invalidAddress();
        next.hash = '';
        url = next;
        continue;
      }
      if ([401,403,451].includes(code)) throw privatePage();
      if (code === 404 || code === 410) throw new ImportError('We couldn’t find that page. Check your username and try again');
      if (code === 429) throw new ImportError('That site has a temporary limit. Try again in a few minutes', 429);
      if (code !== 200) throw new ImportError('That page is unavailable right now. Try again shortly');
      return { html: await readHtml(response, signal), url };
    } finally {
      response.destroy();
    }
  }
  throw new ImportError('That link redirects too many times. Paste your direct profile address');
}
