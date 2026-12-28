import { createHash } from 'node:crypto'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import mysql from 'mysql2/promise'
import { databaseConfig } from '../frontend/dbConfig.js'
import { boardSource } from './atsJobBoards.js'

if (!process.env.JOB_BOARD_CONFIG_JSON) throw new Error('Set JOB_BOARD_CONFIG_JSON to the approved board configuration')
const config = JSON.parse(process.env.JOB_BOARD_CONFIG_JSON)
if (!Array.isArray(config.boards) || !config.boards.length) throw new Error('Provide approved boards')
const sources = config.boards.map(boardSource)
if (new Set(sources).size !== sources.length) throw new Error('Duplicate board sources')

const db = await mysql.createConnection(databaseConfig())
const lockName = 'talentra_boards_' + createHash('sha256').update(databaseConfig().database).digest('hex').slice(0, 32)
let directory, locked = false
try {
  const [[row]] = await db.query('SELECT GET_LOCK(?, 0) AS acquired', [lockName])
  if (Number(row.acquired) !== 1) throw new Error('Another board sync is running')
  locked = true
  directory = await mkdtemp(path.join(tmpdir(), 'talentra-sync-'))
  const file = path.join(directory, 'boards.json')
  await writeFile(file, JSON.stringify(config), { mode: 0o600 })
  const script = fileURLToPath(new URL('./syncJobBoards.js', import.meta.url))
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, file, '--apply', '--close-absent'], { stdio: 'inherit', env: process.env })
    const stop = () => child.kill('SIGTERM')
    process.once('SIGTERM', stop); process.once('SIGINT', stop)
    const cleanup = () => { process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop) }
    child.once('error', (error) => { cleanup(); reject(error) })
    child.once('exit', (code, signal) => {
      cleanup()
      if (code === 0) resolve()
      else reject(new Error(`Board sync failed (${signal || code})`))
    })
  })
} finally {
  if (locked) await db.query('SELECT RELEASE_LOCK(?)', [lockName]).catch(() => {})
  await db.end()
  if (directory) await rm(directory, { recursive: true, force: true })
}
