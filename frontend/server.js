import express from 'express'
import cors from 'cors'
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import Redis from 'ioredis'
import multer from 'multer'
import swaggerUi from 'swagger-ui-express'
import pino from 'pino'
import pinoHttp from 'pino-http'
import { createServer } from 'node:http'
import { Server as SocketServer } from 'socket.io'
import { Client as ElasticsearchClient } from '@elastic/elasticsearch'
import * as pdfParse from 'pdf-parse'
import mammoth from 'mammoth'

const app = express()
const logger = pino({ level: process.env.LOG_LEVEL || 'info' })
app.use(pinoHttp({ logger }))
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}))
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://127.0.0.1:5173,http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
app.use(cors({ origin: allowedOrigins, credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
}))

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
})

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'job_portal',
  waitForConnections: true,
  connectionLimit: 10,
})

const jwtSecret = process.env.JWT_SECRET || 'job-portal-development-secret-change-in-production'
const refreshSecret = process.env.REFRESH_TOKEN_SECRET || 'job-portal-refresh-secret-change-in-production'

let redis = null
if (process.env.REDIS_URL) {
  redis = new Redis(process.env.REDIS_URL)
  redis.on('error', (error) => logger.error({ err: error }, 'Redis connection error'))
}

let elastic = null
if (process.env.ELASTIC_URL) {
  elastic = new ElasticsearchClient({
    node: process.env.ELASTIC_URL,
    ...(process.env.ELASTIC_API_KEY ? { auth: { apiKey: process.env.ELASTIC_API_KEY } } : {}),
  })
}

async function cacheGet(key) {
  if (!redis) return null
  const value = await redis.get(key).catch(() => null)
  return value ? JSON.parse(value) : null
}

async function cacheSet(key, value, ttlSeconds = 60) {
  if (redis) await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds).catch(() => null)
}

async function invalidateJobsCache() {
  if (!redis) return
  const keys = await redis.keys('jobs:*').catch(() => [])
  if (keys.length) await redis.del(...keys).catch(() => null)
}

const requestMetrics = { total: 0, byStatus: {} }
app.use((request, response, next) => {
  requestMetrics.total += 1
  response.on('finish', () => {
    requestMetrics.byStatus[response.statusCode] = (requestMetrics.byStatus[response.statusCode] || 0) + 1
  })
  next()
})

const uploadDirectory = path.resolve(process.env.UPLOAD_DIRECTORY || 'uploads')
fs.mkdirSync(uploadDirectory, { recursive: true })
const resumeUpload = multer({
  dest: uploadDirectory,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    const allowed = ['application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    callback(allowed.includes(file.mimetype) ? null : new Error('Only PDF, DOC, and DOCX resumes are allowed'), allowed.includes(file.mimetype))
  },
})

function authRequired(request, response, next) {
  const authorization = request.headers.authorization
  if (!authorization?.startsWith('Bearer ')) {
    return response.status(401).json({ error: 'Authentication required' })
  }
  try {
    request.user = jwt.verify(authorization.slice(7), jwtSecret)
    return next()
  } catch {
    return response.status(401).json({ error: 'Invalid or expired session' })
  }
}

function allowRoles(...roles) {
  return (request, response, next) => {
    if (!roles.includes(request.user.roleName)) {
      return response.status(403).json({ error: 'You do not have permission for this action' })
    }
    return next()
  }
}

async function findUserByEmail(email) {
  const [rows] = await pool.query(
    `SELECT u.user_id, u.email, u.full_name, u.role_name, u.password_hash,
            c.candidate_id, e.employer_id, r.recruiter_id
     FROM users u
     LEFT JOIN candidates c ON c.user_id = u.user_id
     LEFT JOIN employers e ON e.user_id = u.user_id
     LEFT JOIN recruiters r ON r.user_id = u.user_id
     WHERE LOWER(u.email) = LOWER(?) LIMIT 1`,
    [email],
  )
  return rows[0]
}

async function findUserById(userId) {
  const [rows] = await pool.query(
    `SELECT u.user_id, u.email, u.full_name, u.role_name,
            c.candidate_id, e.employer_id, r.recruiter_id
     FROM users u
     LEFT JOIN candidates c ON c.user_id = u.user_id
     LEFT JOIN employers e ON e.user_id = u.user_id
     LEFT JOIN recruiters r ON r.user_id = u.user_id
     WHERE u.user_id = ? LIMIT 1`,
    [userId],
  )
  return rows[0]
}

const swaggerDocument = {
  openapi: '3.0.3',
  info: { title: 'Job Portal API', version: '1.0.0' },
  servers: [{ url: 'http://localhost:4000' }],
  paths: {
    '/api/health': { get: { summary: 'API and database health', responses: { 200: { description: 'Healthy' } } } },
    '/api/jobs': { get: { summary: 'Search open jobs', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'location', in: 'query', schema: { type: 'string' } }, { name: 'type', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'Open job list' } } } },
    '/api/auth/login': { post: { summary: 'Login', responses: { 200: { description: 'Access and refresh tokens' } } } },
  },
}
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument))
app.use('/uploads', express.static(uploadDirectory, { dotfiles: 'deny', index: false }))

app.get('/api/health', async (_request, response) => {
  try {
    await pool.query('SELECT 1')
    response.json({ status: 'ok', service: 'job-portal-api', redis: redis ? 'configured' : 'memory-fallback' })
  } catch {
    response.status(503).json({ error: 'Database unavailable' })
  }
})

app.post('/api/auth/login', loginLimiter, async (request, response) => {
  const email = String(request.body.email || '').trim().toLowerCase()
  const password = String(request.body.password || '')
  if (!email || !password) {
    return response.status(400).json({ error: 'Email and password are required' })
  }

  try {
    const user = await findUserByEmail(email)
    if (!user || !await bcrypt.compare(password, user.password_hash)) {
      return response.status(401).json({ error: 'Incorrect email or password' })
    }

    const payload = {
      userId: user.user_id,
      candidateId: user.candidate_id || null,
      employerId: user.employer_id || null,
      recruiterId: user.recruiter_id || null,
      roleName: user.role_name,
    }
    const token = jwt.sign(payload, jwtSecret, { expiresIn: '15m' })
    const refreshToken = jwt.sign(payload, refreshSecret, { expiresIn: '7d' })
    const refreshHash = crypto.createHash('sha256').update(refreshToken).digest('hex')
    await pool.query(
      `INSERT INTO refresh_session(user_id, refresh_token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))`,
      [user.user_id, refreshHash],
    ).catch(() => null)
    response.json({
      token,
      refreshToken,
      user: {
        userId: user.user_id,
        email: user.email,
        fullName: user.full_name,
        roleName: user.role_name,
        candidateId: user.candidate_id || null,
        employerId: user.employer_id || null,
        recruiterId: user.recruiter_id || null,
      },
    })
  } catch {
    response.status(500).json({ error: 'Login could not be completed' })
  }
})

app.post('/api/auth/refresh', async (request, response) => {
  const refreshToken = String(request.body.refreshToken || '')
  if (!refreshToken) return response.status(400).json({ error: 'Refresh token is required' })
  let payload
  try {
    payload = jwt.verify(refreshToken, refreshSecret)
  } catch {
    return response.status(401).json({ error: 'Refresh token is invalid or expired' })
  }
  try {
    const hash = crypto.createHash('sha256').update(refreshToken).digest('hex')
    const [sessions] = await pool.query(
      `SELECT id FROM refresh_session
       WHERE refresh_token_hash = ? AND user_id = ? AND revoked_at IS NULL
         AND expires_at > UTC_TIMESTAMP()`,
      [hash, payload.userId],
    )
    if (!sessions.length) return response.status(401).json({ error: 'Refresh session is invalid or revoked' })
    const accessPayload = {
      userId: payload.userId,
      candidateId: payload.candidateId,
      employerId: payload.employerId,
      recruiterId: payload.recruiterId,
      roleName: payload.roleName,
    }
    response.json({
      token: jwt.sign(accessPayload, jwtSecret, { expiresIn: '15m' }),
      refreshToken,
    })
  } catch (error) {
    logger.error({ err: error }, 'Refresh session validation failed')
    response.status(500).json({ error: 'Refresh session could not be validated' })
  }
})

app.post('/api/auth/logout', authRequired, async (request, response) => {
  const refreshToken = String(request.body.refreshToken || '')
  if (refreshToken) {
    const hash = crypto.createHash('sha256').update(refreshToken).digest('hex')
    await pool.query(
      'UPDATE refresh_session SET revoked_at = UTC_TIMESTAMP() WHERE refresh_token_hash = ? AND user_id = ?',
      [hash, request.user.userId],
    ).catch(() => null)
  }
  response.json({ message: 'Signed out successfully' })
})

app.post('/api/auth/password-reset/request', loginLimiter, async (request, response) => {
  const email = String(request.body.email || '').trim().toLowerCase()
  if (!email) return response.status(400).json({ error: 'Email is required' })
  try {
    const user = await findUserByEmail(email)
    if (user) {
      const resetToken = crypto.randomBytes(32).toString('hex')
      const resetHash = crypto.createHash('sha256').update(resetToken).digest('hex')
      await pool.query(
        `INSERT INTO password_reset_token(user_id, reset_token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))`,
        [user.user_id, resetHash],
      )
    }
    response.json({ message: 'If the account exists, password reset instructions have been sent.' })
  } catch {
    response.status(500).json({ error: 'Password reset request could not be processed' })
  }
})

app.get('/api/auth/me', authRequired, async (request, response) => {
  const user = await findUserById(request.user.userId)
  if (!user) return response.status(401).json({ error: 'Account no longer exists' })
  response.json({
    userId: user.user_id,
    email: user.email,
    fullName: user.full_name,
    roleName: user.role_name,
    candidateId: user.candidate_id || null,
    employerId: user.employer_id || null,
    recruiterId: user.recruiter_id || null,
  })
})

app.post('/api/auth/register', async (request, response) => {
  const fullName = String(request.body.fullName || '').trim()
  const email = String(request.body.email || '').trim().toLowerCase().replace(/\s/g, '')
  const password = String(request.body.password || '')
  const city = String(request.body.city || '').trim()
  const roleName = String(request.body.roleName || 'CANDIDATE').toUpperCase()

  if (!fullName || !email || password.length < 8 || !['CANDIDATE', 'EMPLOYER', 'RECRUITER'].includes(roleName)) {
    return response.status(400).json({ error: 'Provide a name, valid email, role, and password of at least 8 characters' })
  }

  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const passwordHash = await bcrypt.hash(password, 10)
    const [userResult] = await connection.query(
      'INSERT INTO users(email, full_name, role_name, password_hash) VALUES (?, ?, ?, ?)',
      [email, fullName, roleName, passwordHash],
    )
    const userId = userResult.insertId

    let candidateId = null
    let employerId = null
    let recruiterId = null

    if (roleName === 'CANDIDATE') {
      const nameParts = fullName.split(/\s+/)
      const [candidateResult] = await connection.query(
        `INSERT INTO candidates(user_id, first_name, last_name, gender, city, registration_date)
         VALUES (?, ?, ?, 'not_specified', ?, CURRENT_DATE)`,
        [userId, nameParts[0], nameParts.slice(1).join(' ') || '.', city || null],
      )
      candidateId = candidateResult.insertId
      await connection.query(
        `INSERT INTO candidate_profiles(candidate_id, highest_qualification, total_experience,
                                         current_job_title, expected_salary)
         VALUES (?, NULL, 0, NULL, 0)`,
        [candidateId],
      )
    } else if (roleName === 'EMPLOYER') {
      const [employerResult] = await connection.query(
        'INSERT INTO employers(user_id, company_name) VALUES (?, ?)',
        [userId, `${fullName} Organisation`],
      )
      employerId = employerResult.insertId
    } else {
      const [recruiterResult] = await connection.query(
        'INSERT INTO recruiters(user_id, recruiter_name, email) VALUES (?, ?, ?)',
        [userId, fullName, email],
      )
      recruiterId = recruiterResult.insertId
    }

    await connection.query(
      'INSERT INTO credential(user_id, password_hash) VALUES (?, ?)',
      [userId, passwordHash],
    )
    await connection.commit()

    const payload = { userId, candidateId, employerId, recruiterId, roleName, email }
    response.status(201).json({
      token: jwt.sign(payload, jwtSecret, { expiresIn: '8h' }),
      user: { userId, email, fullName, roleName, candidateId, employerId, recruiterId },
    })
  } catch (error) {
    await connection.rollback()
    if (error.code === 'ER_DUP_ENTRY') {
      return response.status(409).json({ error: 'An account already exists with that email' })
    }
    response.status(500).json({ error: 'Account registration failed' })
  } finally {
    connection.release()
  }
})

app.get('/api/stats', async (_request, response) => {
  try {
    const [[row]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM job_postings WHERE availability_status = 'OPEN') AS openJobs,
        (SELECT COUNT(*) FROM applications) AS applications,
        (SELECT COUNT(*) FROM candidates) AS candidates,
        (SELECT COUNT(*) FROM companies) AS companies
    `)
    response.json(row)
  } catch {
    response.status(500).json({ error: 'Could not load dashboard statistics' })
  }
})

app.get('/api/jobs', async (request, response) => {
  const search = String(request.query.q || '').trim().toLowerCase()
  const location = String(request.query.location || '').trim().toLowerCase()
  const type = String(request.query.type || '').trim()
  const company = String(request.query.company || '').trim().toLowerCase()
  const minExperience = Number(request.query.minExperience || 0)
  const minSalary = Number(request.query.minSalary || 0)
  const maxSalary = Number(request.query.maxSalary || 0)
  const cacheKey = `jobs:${JSON.stringify({ search, location, type, company, minExperience, minSalary, maxSalary })}`
  const cached = await cacheGet(cacheKey)
  if (cached) return response.json(cached)
  try {
    const [jobs] = await pool.query(
      `SELECT j.job_id, j.job_title, j.job_type, j.experience_required,
              j.salary_min, j.salary_max, j.availability_status,
              c.company_name, cl.city,
              GROUP_CONCAT(DISTINCT s.skill_name ORDER BY s.skill_name SEPARATOR ', ') AS skills
       FROM job_postings j
       JOIN companies c ON c.company_id = j.company_id
       LEFT JOIN company_locations cl ON cl.company_id = c.company_id
       LEFT JOIN job_skills js ON js.job_id = j.job_id
       LEFT JOIN skills s ON s.skill_id = js.skill_id
       WHERE j.availability_status = 'OPEN'
           AND (? = '' OR LOWER(j.job_title) LIKE CONCAT('%', ?, '%')
                OR LOWER(c.company_name) LIKE CONCAT('%', ?, '%')
                OR LOWER(COALESCE(s.skill_name, '')) LIKE CONCAT('%', ?, '%'))
           AND (? = '' OR LOWER(COALESCE(cl.city, '')) LIKE CONCAT('%', ?, '%')
                OR LOWER(COALESCE(cl.state, '')) LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR j.job_type = ?)
           AND (? = '' OR LOWER(c.company_name) LIKE CONCAT('%', ?, '%'))
           AND j.experience_required >= ?
           AND (? = 0 OR j.salary_min >= ?)
           AND (? = 0 OR j.salary_max <= ?)
       GROUP BY j.job_id, j.job_title, j.job_type, j.experience_required,
                j.salary_min, j.salary_max, j.availability_status,
                c.company_name, cl.city
       ORDER BY j.posted_date DESC, j.job_id DESC`,
      [search, search, search, search, location, location, location, type, type,
       company, company, minExperience, minSalary, minSalary, maxSalary, maxSalary],
    )
    await cacheSet(cacheKey, jobs, 60)
    response.json(jobs)
  } catch {
    response.status(500).json({ error: 'Could not load jobs' })
  }
})

app.get('/api/companies', async (_request, response) => {
  try {
    const [companies] = await pool.query(
      `SELECT c.company_id, c.company_name, c.industry, c.founded_year, c.website,
              cl.city, cl.state, cl.country,
              COUNT(DISTINCT j.job_id) AS open_roles
       FROM companies c
       LEFT JOIN company_locations cl ON cl.company_id = c.company_id
       LEFT JOIN job_postings j ON j.company_id = c.company_id
                            AND j.availability_status = 'OPEN'
       GROUP BY c.company_id, c.company_name, c.industry, c.founded_year,
                c.website, cl.city, cl.state, cl.country
       ORDER BY open_roles DESC, c.company_name`,
    )
    response.json(companies)
  } catch {
    response.status(500).json({ error: 'Could not load companies' })
  }
})

app.get('/api/saved', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  try {
    const [jobs] = await pool.query(
      `SELECT j.job_id, j.job_title, j.job_type, j.experience_required,
              j.salary_min, j.salary_max, c.company_name, cl.city,
              sj.saved_at
       FROM saved_job sj
       JOIN job_postings j ON j.job_id = sj.job_id
       JOIN companies c ON c.company_id = j.company_id
       LEFT JOIN company_locations cl ON cl.company_id = c.company_id
       WHERE sj.candidate_id = ?
       ORDER BY sj.saved_at DESC`,
      [request.user.candidateId],
    )
    response.json(jobs)
  } catch {
    response.status(500).json({ error: 'Could not load saved jobs' })
  }
})

app.post('/api/saved', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  const jobId = Number(request.body.jobId)
  if (!Number.isInteger(jobId) || jobId < 1) {
    return response.status(400).json({ error: 'A valid job ID is required' })
  }
  try {
    await pool.query(
      'INSERT IGNORE INTO saved_job(candidate_id, job_id) VALUES (?, ?)',
      [request.user.candidateId, jobId],
    )
    response.status(201).json({ message: 'Job saved' })
  } catch {
    response.status(500).json({ error: 'Could not save job' })
  }
})

app.delete('/api/saved/:jobId', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  const jobId = Number(request.params.jobId)
  try {
    await pool.query(
      'DELETE FROM saved_job WHERE candidate_id = ? AND job_id = ?',
      [request.user.candidateId, jobId],
    )
    response.json({ message: 'Job removed from saved jobs' })
  } catch {
    response.status(500).json({ error: 'Could not remove saved job' })
  }
})

app.get('/api/resume', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  try {
    const [[profile]] = await pool.query(
      `SELECT cp.resume_link, cp.highest_qualification, cp.total_experience,
              cp.current_job_title, cp.expected_salary,
              c.first_name, c.last_name, c.city
       FROM candidates c
       JOIN candidate_profiles cp ON cp.candidate_id = c.candidate_id
       WHERE c.candidate_id = ?`,
      [request.user.candidateId],
    )
    const [resumes] = await pool.query(
      `SELECT id, resume_title, resume_language, resume_url, version_number,
              is_primary, created_at
       FROM candidate_resume
       WHERE candidate_id = ? AND deleted_at IS NULL
       ORDER BY is_primary DESC, version_number DESC`,
      [request.user.candidateId],
    )
    response.json({ profile: profile || {}, resumes })
  } catch {
    response.status(500).json({ error: 'Could not load resume data' })
  }
})

app.post('/api/resume', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  const title = String(request.body.title || '').trim().slice(0, 150)
  const language = String(request.body.language || 'en').trim().slice(0, 10)
  const url = String(request.body.url || '').trim().slice(0, 255)
  if (!title) return response.status(400).json({ error: 'Resume title is required' })
  try {
    const [[latest]] = await pool.query(
      'SELECT COALESCE(MAX(version_number), 0) AS version FROM candidate_resume WHERE candidate_id = ?',
      [request.user.candidateId],
    )
    await pool.query(
      `UPDATE candidate_resume SET is_primary = FALSE
       WHERE candidate_id = ?`,
      [request.user.candidateId],
    )
    await pool.query(
      `INSERT INTO candidate_resume
       (candidate_id, resume_language, resume_title, resume_url, version_number, is_primary)
       VALUES (?, ?, ?, ?, ?, TRUE)`,
      [request.user.candidateId, language, title, url || null, latest.version + 1],
    )
    if (url) {
      await pool.query(
        'UPDATE candidate_profiles SET resume_link = ? WHERE candidate_id = ?',
        [url, request.user.candidateId],
      )
    }
    response.status(201).json({ message: 'Resume saved successfully' })
  } catch {
    response.status(500).json({ error: 'Resume could not be saved' })
  }
})

app.post('/api/resume/upload', authRequired, allowRoles('CANDIDATE'), resumeUpload.single('resume'), async (request, response) => {
  if (!request.file) return response.status(400).json({ error: 'A PDF, DOC, or DOCX resume file is required' })
  try {
    const publicUrl = `/uploads/${request.file.filename}`
    const [[latest]] = await pool.query(
      'SELECT COALESCE(MAX(version_number), 0) AS version FROM candidate_resume WHERE candidate_id = ?',
      [request.user.candidateId],
    )
    await pool.query(
      'UPDATE candidate_resume SET is_primary = FALSE WHERE candidate_id = ?',
      [request.user.candidateId],
    )
    await pool.query(
      `INSERT INTO candidate_resume
       (candidate_id, resume_language, resume_title, resume_url, version_number, is_primary)
       VALUES (?, 'en', ?, ?, ?, TRUE)`,
      [request.user.candidateId, request.file.originalname, publicUrl, latest.version + 1],
    )
    await pool.query(
      'UPDATE candidate_profiles SET resume_link = ? WHERE candidate_id = ?',
      [publicUrl, request.user.candidateId],
    )
    let parsedText = ''
    if (request.file.mimetype === 'application/pdf') {
      try {
        if (pdfParse.PDFParse) {
          const parser = new pdfParse.PDFParse({ data: fs.readFileSync(request.file.path) })
          const result = await parser.getText()
          parsedText = result.text || ''
          await parser.destroy()
        }
      } catch {
        parsedText = ''
      }
    } else if (request.file.mimetype.includes('wordprocessing')) {
      try {
        parsedText = (await mammoth.extractRawText({ path: request.file.path })).value || ''
      } catch {
        parsedText = ''
      }
    }
    const extractedEmails = parsedText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []
    const extractedPhones = parsedText.match(/(?:\+?\d[\d\s().-]{7,}\d)/g) || []
    const knownSkills = ['SQL', 'Python', 'JavaScript', 'React', 'Node.js', 'Java', 'AWS', 'Power BI', 'Excel', 'Figma', 'Recruiting']
    const extractedSkills = knownSkills.filter((skill) => parsedText.toLowerCase().includes(skill.toLowerCase()))
    const [[resumeRow]] = await pool.query(
      'SELECT id FROM candidate_resume WHERE candidate_id = ? AND is_primary = TRUE ORDER BY id DESC LIMIT 1',
      [request.user.candidateId],
    )
    await pool.query(
      `INSERT INTO resume_parsed_data
       (resume_id, candidate_id, parsed_text, extracted_email, extracted_phone,
        extracted_skills, parsing_status, parsed_at)
       VALUES (?, ?, ?, ?, ?, ?, 'COMPLETED', UTC_TIMESTAMP())`,
      [
        resumeRow.id,
        request.user.candidateId,
        parsedText.slice(0, 100000) || null,
        extractedEmails[0] || null,
        extractedPhones[0]?.trim().slice(0, 30) || null,
        JSON.stringify(extractedSkills),
      ],
    )
    response.status(201).json({
      message: 'Resume uploaded successfully',
      resumeUrl: publicUrl,
      fileName: request.file.originalname,
    })
  } catch {
    fs.unlink(request.file.path, () => null)
    response.status(500).json({ error: 'Resume upload could not be saved' })
  }
})

app.get('/api/admin/overview', authRequired, allowRoles('ADMIN'), async (_request, response) => {
  try {
    const [[stats]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM candidates) AS candidates,
        (SELECT COUNT(*) FROM companies) AS companies,
        (SELECT COUNT(*) FROM job_postings) AS jobs,
        (SELECT COUNT(*) FROM applications) AS applications,
        (SELECT COUNT(*) FROM gig_requests) AS gigs,
        (SELECT COUNT(*) FROM audit_log) AS audit_events
    `)
    const [roles] = await pool.query(
      'SELECT role_name, COUNT(*) AS count FROM users GROUP BY role_name ORDER BY role_name',
    )
    response.json({ stats, roles })
  } catch {
    response.status(500).json({ error: 'Could not load administration overview' })
  }
})

app.post('/api/jobs', authRequired, allowRoles('EMPLOYER', 'RECRUITER', 'ADMIN'), async (request, response) => {
  const title = String(request.body.jobTitle || '').trim()
  const jobType = String(request.body.jobType || 'Full-time')
  const experience = Number(request.body.experienceRequired || 0)
  const salaryMin = Number(request.body.salaryMin || 0)
  const salaryMax = Number(request.body.salaryMax || salaryMin)
  if (!title || salaryMax < salaryMin || experience < 0) {
    return response.status(400).json({ error: 'A valid title, experience, and salary range are required' })
  }

  try {
    const [recruiter] = await pool.query(
      'SELECT recruiter_id FROM recruiters WHERE user_id = ? LIMIT 1',
      [request.user.userId],
    )
    const [organisation] = await pool.query(
      'SELECT organisation_id FROM organisations LIMIT 1',
    )
    const [company] = await pool.query(
      'SELECT company_id FROM companies LIMIT 1',
    )
    const [category] = await pool.query(
      'SELECT category_id FROM job_categories LIMIT 1',
    )
    if (!organisation[0] || !company[0] || !category[0]) {
      return response.status(500).json({ error: 'Job master data is not configured' })
    }

    const [result] = await pool.query(
      `INSERT INTO job_postings
       (organisation_id, company_id, recruiter_id, category_id, job_title, job_type,
        experience_required, salary_min, salary_max, posted_date, availability_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_DATE, 'OPEN')`,
      [
        organisation[0].organisation_id,
        company[0].company_id,
        recruiter[0]?.recruiter_id || null,
        category[0].category_id,
        title,
        jobType,
        experience,
        salaryMin,
        salaryMax,
      ],
    )
    await invalidateJobsCache()
    response.status(201).json({ jobId: result.insertId, message: 'Job posted successfully' })
  } catch {
    response.status(500).json({ error: 'Job could not be posted' })
  }
})

app.get('/api/candidates/:candidateId/matches', authRequired, async (request, response) => {
  const candidateId = Number(request.params.candidateId)
  if (request.user.roleName !== 'CANDIDATE' && candidateId !== request.user.candidateId) {
    return response.status(403).json({ error: 'Candidate match data is restricted' })
  }
  if (request.user.roleName === 'CANDIDATE' && candidateId !== request.user.candidateId) {
    return response.status(403).json({ error: 'You can only view your own matches' })
  }
  try {
    await pool.query('CALL refresh_candidate_job_matches()')
    const [matches] = await pool.query(
      `SELECT m.job_id, j.job_title, m.skill_match_score, m.experience_score,
              m.education_score, m.location_score, m.salary_score,
              m.final_score, m.candidate_rank
       FROM candidate_job_matches m
       JOIN job_postings j ON j.job_id = m.job_id
       WHERE m.candidate_id = ?
       ORDER BY m.candidate_rank, m.job_id`,
      [candidateId],
    )
    response.json(matches)
  } catch {
    response.status(500).json({ error: 'Could not calculate candidate matches' })
  }
})

app.get('/api/applications', authRequired, async (request, response) => {
  let candidateId = Number(request.query.candidateId || 0)
  if (request.user.roleName === 'CANDIDATE') candidateId = request.user.candidateId
  try {
    const [applications] = await pool.query(
      `SELECT a.application_id, a.status, a.application_date,
              a.resume_url, a.cover_letter, a.submitted_via,
              c.candidate_id, c.first_name, c.last_name, c.city,
              j.job_id, j.job_title, j.job_type,
              co.company_name
       FROM applications a
       JOIN candidates c ON c.candidate_id = a.candidate_id
       JOIN job_postings j ON j.job_id = a.job_id
       JOIN companies co ON co.company_id = j.company_id
       WHERE (? = 0 OR a.candidate_id = ?)
       ORDER BY a.application_date DESC`,
      [candidateId, candidateId],
    )
    response.json(applications)
  } catch {
    response.status(500).json({ error: 'Could not load applications' })
  }
})

app.post('/api/applications', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  const jobId = Number(request.body.jobId)
  const resumeUrl = String(request.body.resumeUrl || '').trim().slice(0, 255)
  const coverLetter = String(request.body.coverLetter || '').trim().slice(0, 3000)
  const consent = request.body.consent === true
  if (!Number.isInteger(jobId) || jobId < 1) {
    return response.status(400).json({ error: 'A valid job ID is required' })
  }
  if (coverLetter.length < 20) {
    return response.status(400).json({ error: 'Add a cover note of at least 20 characters' })
  }
  if (!consent) {
    return response.status(400).json({ error: 'Consent is required before submitting' })
  }
  try {
    await pool.query(
      `INSERT INTO applications
       (candidate_id, job_id, status, resume_url, cover_letter, submitted_via)
       VALUES (?, ?, 'APPLIED', ?, ?, 'WEB')`,
      [request.user.candidateId, jobId, resumeUrl || null, coverLetter],
    )
    response.status(201).json({ message: 'Application submitted successfully' })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return response.status(409).json({ error: 'You have already applied for this job' })
    }
    response.status(400).json({ error: 'Application could not be submitted' })
  }
})

app.patch('/api/applications/:applicationId/status', authRequired, allowRoles('EMPLOYER', 'RECRUITER'), async (request, response) => {
  const applicationId = Number(request.params.applicationId)
  const status = String(request.body.status || '').toUpperCase()
  const allowed = ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'SELECTED', 'REJECTED', 'WITHDRAWN', 'COMPLETED']
  if (!Number.isInteger(applicationId) || !allowed.includes(status)) {
    return response.status(400).json({ error: 'Valid application ID and status are required' })
  }
  try {
    await pool.query(
      'UPDATE applications SET status = ? WHERE application_id = ?',
      [status, applicationId],
    )
    await pool.query(
      'INSERT INTO application_status_history(application_id, old_status, new_status) VALUES (?, NULL, ?)',
      [applicationId, status],
    )
    response.json({ message: `Application moved to ${status}` })
  } catch {
    response.status(500).json({ error: 'Application status could not be updated' })
  }
})

app.patch('/api/applications/:applicationId/withdraw', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  const applicationId = Number(request.params.applicationId)
  if (!Number.isInteger(applicationId) || applicationId < 1) {
    return response.status(400).json({ error: 'A valid application ID is required' })
  }
  try {
    const [result] = await pool.query(
      `UPDATE applications
       SET status = 'WITHDRAWN'
       WHERE application_id = ? AND candidate_id = ? AND status NOT IN ('WITHDRAWN', 'COMPLETED', 'REJECTED')`,
      [applicationId, request.user.candidateId],
    )
    if (result.affectedRows !== 1) {
      return response.status(409).json({ error: 'This application cannot be withdrawn' })
    }
    await pool.query(
      'INSERT INTO application_status_history(application_id, old_status, new_status) VALUES (?, NULL, ?)',
      [applicationId, 'WITHDRAWN'],
    )
    response.json({ message: 'Application withdrawn successfully' })
  } catch {
    response.status(500).json({ error: 'Application could not be withdrawn' })
  }
})

app.get('/api/candidates', authRequired, allowRoles('EMPLOYER', 'RECRUITER', 'CONSULTANT'), async (_request, response) => {
  try {
    const [candidates] = await pool.query(
      `SELECT c.candidate_id, c.first_name, c.last_name, c.city,
              cp.highest_qualification, cp.total_experience, cp.current_job_title,
              cp.expected_salary,
              GROUP_CONCAT(DISTINCT s.skill_name ORDER BY s.skill_name SEPARATOR ', ') AS skills
       FROM candidates c
       LEFT JOIN candidate_profiles cp ON cp.candidate_id = c.candidate_id
       LEFT JOIN candidate_skills cs ON cs.candidate_id = c.candidate_id
       LEFT JOIN skills s ON s.skill_id = cs.skill_id
       GROUP BY c.candidate_id, c.first_name, c.last_name, c.city,
                cp.highest_qualification, cp.total_experience,
                cp.current_job_title, cp.expected_salary
       ORDER BY c.candidate_id`
    )
    response.json(candidates)
  } catch {
    response.status(500).json({ error: 'Could not load candidates' })
  }
})

app.get('/api/profile', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  try {
    const [[profile]] = await pool.query(
      `SELECT c.candidate_id, c.first_name, c.last_name, c.city,
              cp.highest_qualification, cp.total_experience, cp.current_job_title,
              cp.expected_salary, cp.resume_link
       FROM candidates c
       LEFT JOIN candidate_profiles cp ON cp.candidate_id = c.candidate_id
       WHERE c.candidate_id = ?`,
      [request.user.candidateId],
    )
    response.json(profile || {})
  } catch {
    response.status(500).json({ error: 'Could not load profile' })
  }
})

app.put('/api/profile', authRequired, allowRoles('CANDIDATE'), async (request, response) => {
  const city = String(request.body.city || '').trim()
  const qualification = String(request.body.highestQualification || '').trim()
  const experience = Number(request.body.totalExperience || 0)
  const jobTitle = String(request.body.currentJobTitle || '').trim()
  const expectedSalary = Number(request.body.expectedSalary || 0)
  if (experience < 0 || expectedSalary < 0) {
    return response.status(400).json({ error: 'Experience and salary cannot be negative' })
  }
  try {
    await pool.query(
      'UPDATE candidates SET city = ? WHERE candidate_id = ?',
      [city || null, request.user.candidateId],
    )
    await pool.query(
      `UPDATE candidate_profiles
       SET highest_qualification = ?, total_experience = ?, current_job_title = ?, expected_salary = ?
       WHERE candidate_id = ?`,
      [qualification || null, experience, jobTitle || null, expectedSalary, request.user.candidateId],
    )
    response.json({ message: 'Profile updated successfully' })
  } catch {
    response.status(500).json({ error: 'Profile could not be updated' })
  }
})

app.post('/api/recruiter/applications/:applicationId/notes', authRequired, allowRoles('EMPLOYER', 'RECRUITER', 'ADMIN'), async (request, response) => {
  const applicationId = Number(request.params.applicationId)
  const noteText = String(request.body.noteText || '').trim().slice(0, 3000)
  if (!Number.isInteger(applicationId) || noteText.length < 2) {
    return response.status(400).json({ error: 'A valid application and note are required' })
  }
  try {
    await pool.query(
      `INSERT INTO recruiter_application_note
       (application_id, recruiter_user_id, note_text, is_private)
       VALUES (?, ?, ?, TRUE)`,
      [applicationId, request.user.userId, noteText],
    )
    response.status(201).json({ message: 'Recruiter note added' })
  } catch {
    response.status(500).json({ error: 'Recruiter note could not be saved' })
  }
})

app.post('/api/recruiter/applications/:applicationId/interviews', authRequired, allowRoles('EMPLOYER', 'RECRUITER', 'ADMIN'), async (request, response) => {
  const applicationId = Number(request.params.applicationId)
  const scheduledAt = String(request.body.scheduledAt || '')
    .replace('T', ' ')
    .replace(/Z$/, '')
    .replace(/([+-]\d{2}):(\d{2})$/, '')
  const durationMinutes = Number(request.body.durationMinutes || 60)
  const meetingUrl = String(request.body.meetingUrl || '').trim().slice(0, 2048)
  const notes = String(request.body.notes || '').trim().slice(0, 2000)
  if (!Number.isInteger(applicationId) || !scheduledAt || durationMinutes < 15) {
    return response.status(400).json({ error: 'Application, schedule, and duration are required' })
  }
  try {
    await pool.query(
      `INSERT INTO interview_schedule
       (application_id, interviewer_user_id, scheduled_at, duration_minutes, meeting_url, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [applicationId, request.user.userId, scheduledAt, durationMinutes, meetingUrl || null, notes || null],
    )
    await pool.query(
      'UPDATE applications SET status = ? WHERE application_id = ?',
      ['INTERVIEW', applicationId],
    )
    response.status(201).json({ message: 'Interview scheduled' })
  } catch {
    response.status(500).json({ error: 'Interview could not be scheduled' })
  }
})

app.patch('/api/recruiter/applications/bulk-status', authRequired, allowRoles('EMPLOYER', 'RECRUITER', 'ADMIN'), async (request, response) => {
  const applicationIds = Array.isArray(request.body.applicationIds) ? request.body.applicationIds.map(Number).filter(Number.isInteger) : []
  const status = String(request.body.status || '').toUpperCase()
  const allowed = ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'SELECTED', 'REJECTED', 'WITHDRAWN', 'COMPLETED']
  if (!applicationIds.length || !allowed.includes(status)) {
    return response.status(400).json({ error: 'Application IDs and a valid status are required' })
  }
  try {
    await pool.query(
      'UPDATE applications SET status = ? WHERE application_id IN (?)',
      [status, applicationIds],
    )
    await pool.query(
      `INSERT INTO application_status_history(application_id, old_status, new_status)
       SELECT application_id, NULL, ? FROM applications WHERE application_id IN (?)`,
      [status, applicationIds],
    )
    response.json({ message: `${applicationIds.length} applications moved to ${status}` })
  } catch {
    response.status(500).json({ error: 'Bulk status update failed' })
  }
})

app.post('/api/payments/create-order', authRequired, async (request, response) => {
  const amount = Number(request.body.amount || 0)
  const currency = String(request.body.currency || 'INR').toUpperCase()
  const idempotencyKey = String(request.body.idempotencyKey || '').trim()
  if (amount <= 0 || !idempotencyKey) {
    return response.status(400).json({ error: 'Amount and idempotency key are required' })
  }
  const requestHash = crypto.createHash('sha256').update(JSON.stringify({ amount, currency })).digest('hex')
  try {
    const [existing] = await pool.query(
      `SELECT provider_reference, response_payload, status FROM payment_idempotency
       WHERE idempotency_key = ? AND payment_provider = 'demo'`,
      [idempotencyKey],
    )
    if (existing.length) return response.json(existing[0].response_payload || { orderId: existing[0].provider_reference })

    const providerReference = `demo_order_${crypto.randomBytes(12).toString('hex')}`
    const payload = { orderId: providerReference, amount, currency, status: 'CREATED' }
    await pool.query(
      `INSERT INTO payment_idempotency
       (idempotency_key, payment_provider, request_hash, provider_reference, response_payload, status)
       VALUES (?, 'demo', ?, ?, ?, 'CREATED')`,
      [idempotencyKey, requestHash, providerReference, JSON.stringify(payload)],
    )
    response.status(201).json(payload)
  } catch {
    response.status(500).json({ error: 'Payment order could not be created' })
  }
})

app.post('/api/payments/webhook', async (request, response) => {
  const idempotencyKey = String(request.body.idempotencyKey || '').trim()
  const status = String(request.body.status || '').toUpperCase()
  if (!idempotencyKey || !['SUCCEEDED', 'FAILED', 'REFUNDED'].includes(status)) {
    return response.status(400).json({ error: 'Idempotency key and valid status are required' })
  }
  try {
    await pool.query(
      'UPDATE payment_idempotency SET status = ? WHERE idempotency_key = ?',
      [status, idempotencyKey],
    )
    response.json({ received: true, status })
  } catch {
    response.status(500).json({ error: 'Webhook could not be processed' })
  }
})

app.get('/api/notifications', authRequired, async (request, response) => {
  try {
    const [notifications] = await pool.query(
      `SELECT notification_id, title, message, read_at, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC LIMIT 20`,
      [request.user.userId],
    )
    response.json(notifications)
  } catch {
    response.status(500).json({ error: 'Could not load notifications' })
  }
})

app.get('/api/gigs', async (_request, response) => {
  try {
    const [gigs] = await pool.query(
      `SELECT gig_request_id, title, start_at, end_at, status
       FROM gig_requests
       WHERE status = 'OPEN'
       ORDER BY start_at DESC`,
    )
    response.json(gigs)
  } catch {
    response.status(500).json({ error: 'Could not load gig requests' })
  }
})

app.get('/api/roles', async (_request, response) => {
  try {
    const [roles] = await pool.query(
      `SELECT role_name, COUNT(*) AS user_count
       FROM users
       GROUP BY role_name
       ORDER BY role_name`,
    )
    response.json(roles)
  } catch {
    response.status(500).json({ error: 'Could not load roles' })
  }
})

app.get('/api/metrics', authRequired, allowRoles('ADMIN'), (_request, response) => {
  response.json({
    uptimeSeconds: Math.round(process.uptime()),
    memory: process.memoryUsage(),
    requests: requestMetrics,
  })
})

app.get('/api/search/jobs', async (request, response) => {
    const query = String(request.query.q || '').trim()
    if (!query) return response.status(400).json({ error: 'Search query is required' })
    if (!elastic) {
      const [jobs] = await pool.query(
        `SELECT j.job_id, j.job_title, j.job_type, j.experience_required,
                j.salary_min, j.salary_max, c.company_name, cl.city,
                1 AS relevance
         FROM job_postings j
         JOIN companies c ON c.company_id = j.company_id
         LEFT JOIN company_locations cl ON cl.company_id = c.company_id
         WHERE j.availability_status = 'OPEN'
           AND (j.job_title LIKE CONCAT('%', ?, '%') OR c.company_name LIKE CONCAT('%', ?, '%'))
         ORDER BY relevance DESC
         LIMIT 50`,
        [query, query],
      )
      return response.json({ engine: 'mysql-fallback', jobs })
    }
    try {
      const result = await elastic.search({
        index: 'job_portal_jobs',
        size: 50,
        query: {
          bool: {
            should: [
              { match: { job_title: { query, boost: 3 } } },
              { match: { company_name: { query, boost: 2 } } },
              { match: { skills: query } },
            ],
            minimum_should_match: 1,
          },
        },
      })
      response.json({
        engine: 'elasticsearch',
        jobs: result.hits.hits.map((hit) => ({ job_id: hit._id, relevance: hit._score, ...hit._source })),
      })
    } catch (error) {
      logger.error({ err: error }, 'Elasticsearch search failed')
      response.status(503).json({ error: 'Search service unavailable; use /api/jobs for database fallback' })
    }
})

app.use((error, _request, response, _next) => {
  if (error instanceof multer.MulterError) {
    return response.status(400).json({ error: 'Resume upload is invalid or larger than 5 MB' })
  }
  if (error) return response.status(400).json({ error: error.message || 'Request could not be processed' })
  return response.status(500).json({ error: 'Unexpected server error' })
})

app.use((_request, response) => {
  response.status(404).json({ error: 'API route not found' })
})

export { app, pool }

if (process.argv[1]?.endsWith('server.js')) {
  const port = Number(process.env.PORT || 4000)
  const httpServer = createServer(app)
  const socketServer = new SocketServer(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  })
  socketServer.on('connection', (socket) => {
    socket.on('join:role', (roleName) => {
      if (typeof roleName === 'string') socket.join(`role:${roleName}`)
    })
    socket.on('notification:read', (notificationId) => {
      if (Number.isInteger(Number(notificationId))) socket.emit('notification:read:ack', { notificationId: Number(notificationId) })
    })
  })
  app.set('socketServer', socketServer)
  httpServer.listen(port, () => {
    console.log(`Job Portal API listening on http://localhost:${port}`)
  })
}
