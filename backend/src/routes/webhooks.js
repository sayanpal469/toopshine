import express, { Router } from 'express';
import { handleWebhook, validWebhookSignature } from '../services/razorpay.js';
import { ApiError, ah } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

const r = Router();

/**
 * Razorpay → server. The signature is an HMAC of the *raw* body, so this route reads bytes,
 * not parsed JSON. Unsigned or wrongly signed calls are refused; Razorpay retries on non-2xx.
 */
r.post(
  '/razorpay',
  express.raw({ type: 'application/json', limit: '1mb' }),
  ah(async (req, res) => {
    if (!validWebhookSignature(req.body, req.get('x-razorpay-signature'))) {
      logger.warn({ ip: req.ip }, 'Razorpay webhook with bad signature');
      throw ApiError.badRequest('Invalid signature', { code: 'BAD_SIGNATURE' });
    }
    let event;
    try {
      event = JSON.parse(req.body.toString('utf8'));
    } catch {
      throw ApiError.badRequest('Malformed body');
    }
    await handleWebhook(event);
    res.json({ ok: true });
  }),
);

export default r;
