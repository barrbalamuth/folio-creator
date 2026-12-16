import { get, put } from '@vercel/blob';
import { verifyCurrentUser } from '../lib/account.js';
import { createInsightsHandler } from '../lib/insights.js';

export default createInsightsHandler({ verifyCurrentUser, get, put, fetch });
