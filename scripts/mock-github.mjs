#!/usr/bin/env node
/**
 * A tiny in-memory stand-in for the parts of the GitHub Contents API this app
 * uses, so the whole flow (connect → encrypt → save → reload) can be exercised
 * locally without a real token.
 *
 *   1. node scripts/mock-github.mjs
 *   2. echo "VITE_GITHUB_API=http://localhost:8787" > .env.local
 *   3. npm run dev  →  http://localhost:5173/WorkCalender/
 *
 * Any owner/repo/token values are accepted. Changes are lost on restart.
 */
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const PORT = Number(process.env.MOCK_PORT ?? 8787)
const sha = (text) => createHash('sha1').update(text).digest('hex')

const files = new Map()
for (const path of ['data/tasks.json', 'data/reminders.json', 'data/heartbeat.json']) {
  try {
    const content = readFileSync(path, 'utf8')
    files.set(path, { content, sha: sha(content) })
  } catch {
    /* optional file */
  }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization,Accept,Content-Type,X-GitHub-Api-Version',
  'Access-Control-Max-Age': '600',
}

function json(response, status, body) {
  response.writeHead(status, { ...CORS, 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    request.on('data', (chunk) => chunks.push(chunk))
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    request.on('error', reject)
  })
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://localhost:${PORT}`)
  const parts = url.pathname.split('/').filter(Boolean)
  console.log(`[mock] ${request.method} ${url.pathname}`)

  if (request.method === 'OPTIONS') {
    response.writeHead(204, CORS)
    response.end()
    return
  }

  if (parts[0] !== 'repos' || parts.length < 3) {
    return json(response, 404, { message: 'Not Found' })
  }

  const [, owner, repo] = parts
  if (parts.length === 3) {
    return json(response, 200, { full_name: `${owner}/${repo}` })
  }

  if (parts[3] !== 'contents') return json(response, 404, { message: 'Not Found' })
  const path = decodeURIComponent(parts.slice(4).join('/'))
  const current = files.get(path)

  if (request.method === 'GET') {
    if (!current) return json(response, 404, { message: 'Not Found' })
    return json(response, 200, {
      type: 'file',
      path,
      sha: current.sha,
      content: Buffer.from(current.content, 'utf8').toString('base64'),
    })
  }

  if (request.method === 'PUT') {
    let body
    try {
      body = JSON.parse(await readBody(request))
    } catch {
      return json(response, 400, { message: 'Invalid JSON body' })
    }
    if (current && body.sha !== current.sha) {
      return json(response, 409, { message: 'sha does not match' })
    }
    if (!current && body.sha) {
      return json(response, 422, { message: 'sha does not exist' })
    }
    const content = Buffer.from(body.content ?? '', 'base64').toString('utf8')
    const next = { content, sha: sha(content + Date.now()) }
    files.set(path, next)
    console.log(`[mock] wrote ${path} (${content.length} bytes)`)
    return json(response, 200, {
      content: { sha: next.sha, path },
      commit: { sha: next.sha },
    })
  }

  return json(response, 405, { message: 'Method Not Allowed' })
})

server.listen(PORT, () => {
  console.log(`[mock] GitHub API stand-in listening on http://localhost:${PORT}`)
  console.log('[mock] set VITE_GITHUB_API=http://localhost:' + PORT + ' in .env.local')
})
