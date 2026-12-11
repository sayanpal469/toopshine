import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

// NoSQL-injection defence lives at the edge: `$`/dotted keys are stripped from every request
// (middleware/security.js) and zod types every field, so a string field can never arrive as `{ $gt: "" }`.
// (mongoose's global sanitizeFilter is not used because it would also neutralise our own $gte/$in queries.)
mongoose.set('strictQuery', true);

export const dbReady = () => mongoose.connection.readyState === 1;

let listening = false;

export async function connectDB(uri = env.MONGODB_URI) {
  if (!listening) {
    listening = true;
    mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
    mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000, maxPoolSize: 20, autoIndex: !env.isProd });
  if (env.isProd) await mongoose.syncIndexes();
  logger.info({ db: mongoose.connection.name }, 'MongoDB connected');
}

export const disconnectDB = () => mongoose.disconnect();
