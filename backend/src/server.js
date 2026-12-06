import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { expireUnpaidOrders, startPaymentSweeper } from './services/razorpay.js';
import { logger } from './utils/logger.js';

const app = createApp();
let server;

/* No top-level await: Hostinger (LiteSpeed lsnode) loads the entry file with require(),
   which cannot load an ES module that uses top-level await. */
async function start() {
  try {
    await connectDB();
  } catch (err) {
    logger.fatal({ err: err.message }, 'Could not connect to MongoDB');
    process.exit(1);
  }

  server = app.listen(env.PORT, () => logger.info(`TeamGenix API on :${env.PORT} (${env.NODE_ENV}) · payments: ${env.razorpay ? `Razorpay ${env.razorpay.mode}` : 'manual (no gateway keys)'}`));
  startPaymentSweeper();
  expireUnpaidOrders().catch(() => {});
  server.headersTimeout = 30_000;
  server.requestTimeout = 60_000;
}

function shutdown(sig) {
  logger.info(`${sig} received, shutting down`);
  if (!server) process.exit(0);
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (err) => logger.error({ err }, 'unhandledRejection'));

start();
