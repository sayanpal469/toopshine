import { createApp } from './app.js';
import { connectDB, dbReady, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { expireUnpaidOrders, startPaymentSweeper } from './services/razorpay.js';
import { logger } from './utils/logger.js';

const app = createApp();
let server;
let stopping = false;

/* No top-level await: Hostinger (LiteSpeed lsnode) loads the entry file with require(),
   which cannot load an ES module that uses top-level await.

   The HTTP server starts first and MongoDB connects in the background (retrying), so a slow or
   blocked database never kills the process: pages still load, /health says "degraded" and the
   API answers 503 "starting up" until the database is reachable. */
const RETRY_MS = 15_000;

async function connectWithRetry(attempt = 1) {
  if (stopping) return;
  try {
    await connectDB();
    startPaymentSweeper();
    expireUnpaidOrders().catch(() => {});
  } catch (err) {
    logger.error({ err: err.message, attempt }, `Could not connect to MongoDB — retrying in ${RETRY_MS / 1000}s (check MONGODB_URI and Atlas Network Access)`);
    setTimeout(() => connectWithRetry(attempt + 1), RETRY_MS).unref();
  }
}

function start() {
  server = app.listen(env.PORT, () => logger.info(`Toopshine API on :${env.PORT} (${env.NODE_ENV}) · payments: ${env.razorpay ? `Razorpay ${env.razorpay.mode}` : 'manual (no gateway keys)'}`));
  server.on('error', (err) => logger.fatal({ err: err.message }, 'HTTP server error'));
  server.headersTimeout = 30_000;
  server.requestTimeout = 60_000;
  connectWithRetry();
}

function shutdown(sig) {
  logger.info(`${sig} received, shutting down`);
  stopping = true;
  if (!server) process.exit(0);
  server.close(async () => {
    if (dbReady()) await disconnectDB();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (err) => logger.error({ err }, 'unhandledRejection'));

start();
