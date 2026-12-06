import { Activity } from '../models/index.js';
import { randomToken } from '../utils/helpers.js';
import { logger } from '../utils/logger.js';

/** Write an activity-log entry. Never throws — logging must not break the request. */
export async function logActivity(req, type, text) {
  try {
    await Activity.create({ id: 'ac_' + randomToken(9), type, text: String(text).slice(0, 300), by: req?.admin?.name ?? 'Store', ip: req?.ip });
  } catch (err) {
    logger.warn({ err }, 'activity log failed');
  }
}
