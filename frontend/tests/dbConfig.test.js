import { describe, expect, it } from 'vitest'
import { databaseConfig } from '../dbConfig.js'

describe('database TLS configuration', () => {
  it('verifies the server certificate and hostname when TLS is enabled', () => {
    expect(databaseConfig({ DB_HOST: 'mysql.example.org', DB_SSL: 'true' }).ssl).toMatchObject({
      rejectUnauthorized: true,
      verifyIdentity: true,
    })
    expect(databaseConfig({}).ssl).toBeUndefined()
  })
})
