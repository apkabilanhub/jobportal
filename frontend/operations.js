export function createOperations(logger) {
  const routes = new Map()
  function observe(req, res, next) {
    const start = process.hrtime.bigint()
    res.once('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6
      const route = typeof req.route?.path === 'string' ? req.route.path : 'unmatched'
      const key = `${req.method} ${route}`
      if (!routes.has(key) && routes.size >= 200) return
      const entry = routes.get(key) || { requests: 0, errors: 0, samples: [] }
      entry.requests++
      if (res.statusCode >= 500) entry.errors++
      entry.samples.push(ms)
      if (entry.samples.length > 256) entry.samples.shift()
      routes.set(key, entry)
      if (ms > 1000 || res.statusCode >= 500) logger.warn({ route: key, status: res.statusCode, durationMs: Math.round(ms) }, 'Request needs attention')
    })
    next()
  }
  function register(app, { pool, authRequired, allowRoles }) {
    app.get('/api/health/live', (_req, res) => res.json({ status: 'alive' }))
    app.get('/api/health/ready', async (_req, res) => {
      try {
        await pool.query({
          sql: `SELECT 1 FROM company_trust ct
            LEFT JOIN approved_job_sources ats ON 1 = 0
            LEFT JOIN job_trust_reports reports ON 1 = 0
            LEFT JOIN job_trust_visibility visibility ON 1 = 0
            LEFT JOIN job_listing_sources listings ON 1 = 0
            LEFT JOIN candidate_match_preferences preferences ON 1 = 0
            LEFT JOIN organisation_company companies ON 1 = 0
            LEFT JOIN application_messages messages ON 1 = 0
            LEFT JOIN recruiter_shortlist shortlist ON 1 = 0
            LEFT JOIN job_alert_matches alerts ON 1 = 0
            LEFT JOIN calendar_sync_events calendar ON 1 = 0
            LIMIT 0`,
          timeout: 5000,
        })
        res.json({ status: 'ready' })
      } catch {
        res.status(503).json({ status: 'unavailable' })
      }
    })
    app.get('/api/admin/operations', authRequired, allowRoles('ADMIN'), (_req, res) => {
      const metrics = [...routes].map(([route, entry]) => {
        const samples = [...entry.samples].sort((a, b) => a - b)
        return { route, requests: entry.requests, errors: entry.errors,
          p95Ms: Math.round(samples[Math.max(0, Math.ceil(samples.length * .95) - 1)] || 0) }
      })
      res.json({ uptimeSeconds: Math.round(process.uptime()), memoryBytes: process.memoryUsage().rss, routes: metrics })
    })
  }
  return { observe, register }
}
