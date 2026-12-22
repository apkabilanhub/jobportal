import { afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, pool } from '../server.js'

afterAll(async () => {
  await pool.end()
})

describe('Job Portal API', () => {
  it('reports database health', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body.status).toBe('ok')
  })

  it('returns open jobs', async () => {
    const response = await request(app).get('/api/jobs')
    expect(response.status).toBe(200)
    expect(Array.isArray(response.body)).toBe(true)
  })

  it('authenticates a demo candidate', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'Talentra123!',
    })
    expect(response.status).toBe(200)
    expect(response.body.token).toBeTypeOf('string')
    expect(response.body.user.roleName).toBe('CANDIDATE')
  })

  it('rejects invalid credentials', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'wrong-password',
    })
    expect(response.status).toBe(401)
  })

  it('requires authentication for profile access', async () => {
    const response = await request(app).get('/api/profile')
    expect(response.status).toBe(401)
  })
})
