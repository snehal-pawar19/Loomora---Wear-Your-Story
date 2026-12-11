import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const envFilePath = resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env');

if (typeof process.env.JWT_SECRET === 'string' && !process.env.JWT_SECRET.trim()) {
  delete process.env.JWT_SECRET;
}

const dotenvResult = dotenv.config({ path: envFilePath });
if (dotenvResult.error && dotenvResult.error.code !== 'ENOENT') {
  throw new Error(`Could not load backend environment file at ${envFilePath}: ${dotenvResult.error.message}`);
}

const jwtSecret = typeof process.env.JWT_SECRET === 'string'
  ? process.env.JWT_SECRET.trim()
  : '';
if (!jwtSecret) {
  throw new Error(`JWT_SECRET is missing or empty. Set it in ${envFilePath} or in the process environment.`);
}
if (jwtSecret.length < 32) {
  throw new Error(`JWT_SECRET must contain at least 32 non-whitespace characters; received ${jwtSecret.length}. Check ${envFilePath} and the process environment.`);
}

const localFrontendOrigins = process.env.NODE_ENV === 'production'
  ? []
  : ['http://localhost:5173', 'http://127.0.0.1:5173'];
const configuredFrontendOrigins = (process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 5000,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendOrigins: [...new Set([
    ...localFrontendOrigins,
    ...configuredFrontendOrigins,
    'https://loomora-wear-your-story.vercel.app',
  ])],
  databasePath: process.env.DATABASE_PATH || './database/loomora.sqlite',
};
