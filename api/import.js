import { fetchPage, importTarget, ImportError } from '../lib/import-fetch.js';
import { extractPage } from '../lib/import-parse.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error:'Use GET to import a public profile' });
  }
  try {
    const { html, url } = await fetchPage(importTarget(req.query?.url));
    return res.status(200).json(extractPage(html, url));
  } catch (error) {
    if (error instanceof ImportError) return res.status(error.status).json({ error:error.message });
    if (error.name === 'AbortError' || error.name === 'TimeoutError') {
      return res.status(504).json({ error:'The page took too long. Try again or paste a direct profile link' });
    }
    if (error.code === 'ENOTFOUND') {
      return res.status(422).json({ error:'We couldn’t find that site. Check the spelling and try again' });
    }
    return res.status(502).json({ error:'We couldn’t read that page. Try a public link-in-bio address' });
  }
}
