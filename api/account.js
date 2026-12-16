import { AccountError, handleAccount } from '../lib/account.js';

export default async function account(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const result = await handleAccount(req, res);
    return res.status(200).json({ result });
  } catch (error) {
    if (error instanceof AccountError) {
      return res.status(error.status).json({ code: error.code, error: error.message });
    }
    // Do not log user content, credentials, or SDK error messages containing paths.
    console.error('Folio account storage failure', error.name);
    return res.status(503).json({ code: 'unavailable', error: 'Couldn’t reach your account. Please try again.' });
  }
}
