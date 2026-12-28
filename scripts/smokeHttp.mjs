import assert from 'node:assert/strict'

if (!process.env.SMOKE_BASE_URL) throw new Error('Set SMOKE_BASE_URL to a local test API origin')
const base = new URL(process.env.SMOKE_BASE_URL)
if (base.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(base.hostname) ||
    base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
  throw new Error('Smoke tests require a local HTTP origin')
}

async function request(path, { token, body, expected = 200 } = {}) {
  const response = await fetch(new URL(path, base), {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  assert.equal(response.status, expected, `${path} returned ${response.status}`)
  return response.json()
}

const roles = [
  ['CANDIDATE', 'candidate1', ['/api/profile', '/api/applications', '/api/my-interviews', '/api/job-alerts']],
  ['RECRUITER', 'recruiter1', ['/api/recruiter/dashboard', '/api/applications', '/api/recruiter/shortlist']],
  ['EMPLOYER', 'employer1', ['/api/employer/dashboard', '/api/applications', '/api/posting-companies']],
  ['ADMIN', 'admin1', ['/api/admin/overview', '/api/admin/users', '/api/applications']],
  ['CONSULTANT', 'consultant1', ['/api/consultant/sourcing']],
]

let passed = 0
async function check(name, operation) {
  try {
    const result = await operation()
    passed += 1
    console.log(`PASS ${name}`)
    return result
  } catch (error) {
    process.exitCode = 1
    console.error(`FAIL ${name}: ${error.message}`)
    return null
  }
}

await check('health', async () => assert.equal((await request('/api/health')).status, 'ok'))
await check('jobs', async () => assert.ok(Array.isArray(await request('/api/jobs'))))
await check('companies', async () => assert.ok(Array.isArray(await request('/api/companies'))))
await check('unauthenticated profile denied', () => request('/api/profile', { expected: 401 }))

for (const [role, account, paths] of roles) {
  const login = await check(`${role} sign in`, async () => {
    const result = await request('/api/auth/login', {
      body: { email: `${account}@example.com`, password: 'Talentra123!' },
    })
    assert.equal(result.user.roleName, role)
    assert.ok(result.token)
    return result
  })
  if (!login) continue
  const token = login.token
  for (const path of [...paths, '/api/wallet', '/api/subscriptions', '/api/notifications']) {
    await check(`${role} ${path}`, () => request(path, { token }))
  }
  if (role === 'CANDIDATE') await check('candidate admin access denied', () => request('/api/admin/users', { token, expected: 403 }))
  if (role === 'CONSULTANT') await check('consultant applications denied', () => request('/api/applications', { token, expected: 403 }))
  await check(`${role} sign out`, () => request('/api/auth/logout', { token, body: { refreshToken: login.refreshToken } }))
}
console.log(`${passed} HTTP checks passed`)
