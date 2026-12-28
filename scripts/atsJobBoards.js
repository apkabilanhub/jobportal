const day = 86400000
const dateOnly = (date) => date.toISOString().slice(0, 10)

function plainText(value) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
  let text = String(value || '')
  for (let i = 0; i < 3; i++) {
    text = text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, entity) => {
      if (entity[0] !== '#') return entities[entity.toLowerCase()] || all
      const code = entity[1]?.toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1))
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all
    })
  }
  return text.replace(/<\/(p|div|li|h[1-6])>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/[^\S\n]+/g, ' ').replace(/\n\s*\n/g, '\n').trim().slice(0, 4000)
}

export function boardSource(board) {
  if (!['greenhouse', 'lever'].includes(board?.provider) || !/^[a-zA-Z0-9_-]{1,55}$/.test(board.board || '')
    || !String(board.companyName || '').trim()) throw new Error('Provide provider, board and exact companyName')
  if (board.provider === 'lever' && board.region && !['global', 'eu'].includes(board.region)) throw new Error('Lever region must be global or eu')
  return `${board.provider}:${board.provider === 'lever' && board.region === 'eu' ? 'eu:' : ''}${board.board.toLowerCase()}`
}

async function readJson(url, fetcher) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetcher(url, { signal: AbortSignal.timeout(20000), headers: { Accept: 'application/json' } })
    if (response.status === 429 && attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, Math.min(5000, 1000 * (attempt + 1))))
      continue
    }
    if (!response.ok) throw new Error(`Job board request failed (${response.status})`)
    return response.json()
  }
}

export async function fetchBoard(board, fetcher = fetch, now = new Date()) {
  const source = boardSource(board)
  const postedOn = dateOnly(now)
  const expiresOn = dateOnly(new Date(now.getTime() + 7 * day))
  let rows
  if (board.provider === 'greenhouse') {
    const result = await readJson(`https://boards-api.greenhouse.io/v1/boards/${board.board}/jobs?content=true`, fetcher)
    if (!Array.isArray(result.jobs) || (Number.isInteger(result.meta?.total) && result.meta.total !== result.jobs.length)) {
      throw new Error('Incomplete Greenhouse response')
    }
    rows = result.jobs.map((job) => ({
      externalId: String(job.id), title: job.title, location: job.location?.name || 'Location not specified',
      type: 'Unspecified', description: plainText(job.content), sourceUrl: job.absolute_url, applyUrl: job.absolute_url,
      postedOn, expiresOn, companyName: board.companyName,
    }))
  } else {
    const host = board.region === 'eu' ? 'api.eu.lever.co' : 'api.lever.co'
    const jobs = [], seen = new Set(), size = 100
    for (let page = 0; page < 200; page++) {
      const batch = await readJson(`https://${host}/v0/postings/${board.board}?mode=json&skip=${page * size}&limit=${size}`, fetcher)
      if (!Array.isArray(batch)) throw new Error('Invalid Lever response')
      for (const job of batch) {
        if (!job.id || seen.has(job.id)) throw new Error('Repeated or missing Lever posting ID')
        seen.add(job.id); jobs.push(job)
      }
      if (batch.length < size) break
      if (page === 199) throw new Error('Lever page limit reached')
    }
    rows = jobs.map((job) => ({
      externalId: String(job.id), title: job.text, location: job.categories?.location || 'Location not specified',
      type: job.categories?.commitment || 'Unspecified',
      description: plainText([job.descriptionPlain || job.description, ...(job.lists || []).map((item) => item.content), job.additionalPlain].filter(Boolean).join('\n')),
      sourceUrl: job.hostedUrl, applyUrl: job.applyUrl, postedOn: job.createdAt && !Number.isNaN(new Date(job.createdAt).getTime())
        ? dateOnly(new Date(job.createdAt)) : postedOn,
      expiresOn, companyName: board.companyName,
    }))
  }
  if (rows.some((row) => !row.externalId || row.externalId === 'undefined' || !row.title || !row.description || !row.sourceUrl || !row.applyUrl)) {
    throw new Error('Board contains incomplete listings. Review the source before importing.')
  }
  return { source, listings: rows }
}
