import { readFileSync } from 'node:fs'

export function databaseConfig(env = process.env) {
  return {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'job_portal',
    connectTimeout: 10000,
    ...(env.DB_SSL === 'true' ? { ssl: {
      rejectUnauthorized: true,
      verifyIdentity: true,
      ...(env.DB_SSL_CA ? { ca: readFileSync(env.DB_SSL_CA, 'utf8') } : {}),
    } } : {}),
  }
}
