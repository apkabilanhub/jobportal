import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import mysql from 'mysql2/promise'
import { boardSource, fetchBoard } from './atsJobBoards.js'
import { validateJobFeed } from './validateJobFeed.js'
import { databaseConfig } from '../frontend/dbConfig.js'

const configFile = process.argv.slice(2).find((arg) => !arg.startsWith('--'))
if (!configFile) throw new Error('Usage: node scripts/syncJobBoards.js <boards.json> [--apply] [--close-absent] [--allow-empty]')
const boards = JSON.parse(await readFile(configFile, 'utf8')).boards
if (!Array.isArray(boards) || !boards.length) throw new Error('Provide at least one authorized board')
const sources = boards.map(boardSource)
if (new Set(sources).size !== sources.length) throw new Error('Duplicate board sources')
const apply = process.argv.includes('--apply')
const closeAbsent = process.argv.includes('--close-absent')
if (closeAbsent && !apply) throw new Error('--close-absent requires --apply')
const directory = await mkdtemp(path.join(tmpdir(), 'talentra-boards-'))
const importer = fileURLToPath(new URL('./importJobFeed.js', import.meta.url))
const run = promisify(execFile)
let pool
try {
  for (const board of boards) {
    const feed = await fetchBoard(board)
    validateJobFeed(feed)
    if (!feed.listings.length && !process.argv.includes('--allow-empty')) {
      throw new Error(`Empty board ${feed.source}. Use --allow-empty only after reviewing it.`)
    }
    const file = path.join(directory, 'feed.json')
    await writeFile(file, JSON.stringify(feed))
    const result = await run(process.execPath, [importer, file, ...(apply ? ['--apply'] : [])])
    process.stdout.write(result.stdout)
    if (closeAbsent) {
      pool ||= mysql.createPool({
        ...databaseConfig(), connectionLimit: 1,
      })
      const ids = feed.listings.map((listing) => listing.externalId)
      const [result] = await pool.query(
        `UPDATE job_postings j JOIN job_listing_sources s ON s.job_id = j.job_id
         SET j.availability_status = 'CLOSED' WHERE s.source_name = ?
         AND j.availability_status = 'OPEN' ${ids.length ? 'AND s.external_id NOT IN (?)' : ''}`,
        ids.length ? [feed.source, ids] : [feed.source],
      )
      console.log(`Closed ${result.affectedRows} absent listings for ${feed.source}.`)
    }
  }
} finally {
  await pool?.end()
  await rm(directory, { recursive: true, force: true })
}
