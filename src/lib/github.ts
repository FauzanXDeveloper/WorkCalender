import type { Settings } from './types'

// Overridable only for local development against scripts/mock-github.mjs.
const API = import.meta.env.VITE_GITHUB_API || 'https://api.github.com'

export class GithubError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'GithubError'
    this.status = status
  }
}

export class ConflictError extends GithubError {
  constructor(message = 'The file changed on GitHub while you were editing.') {
    super(message, 409)
    this.name = 'ConflictError'
  }
}

export interface RemoteFile {
  content: string
  sha: string
}

function headers(pat: string): HeadersInit {
  return {
    Authorization: `Bearer ${pat}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

function decodeBase64(value: string): string {
  const binary = atob(value.replace(/\s/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

async function toError(response: Response): Promise<GithubError> {
  let message = `${response.status} ${response.statusText}`
  try {
    const body = await response.json()
    if (body?.message) message = body.message
    if (response.status === 401) {
      message = 'GitHub rejected the token. Check it has Contents read & write on this repo.'
    } else if (response.status === 404) {
      message = 'Repository not found. Check the owner, repo name and that the token can see it.'
    } else if (response.status === 403 && /rate limit/i.test(String(body?.message))) {
      message = 'GitHub rate limit reached. Wait a few minutes and try again.'
    }
  } catch {
    /* response body was not JSON */
  }
  return new GithubError(message, response.status)
}

/** Reads a file straight from the API so results are never served from the Pages CDN. */
export async function getFile(
  settings: Settings,
  path: string,
): Promise<RemoteFile | null> {
  const { owner, repo, branch, pat } = settings
  const url = `${API}/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(
    branch,
  )}&t=${Date.now()}`
  const response = await fetch(url, { headers: headers(pat), cache: 'no-store' })

  if (response.status === 404) return null
  if (!response.ok) throw await toError(response)

  const body = await response.json()
  if (typeof body.content !== 'string' || !body.content) {
    throw new GithubError(
      'This file is too large to read through the API (over 1 MB).',
      413,
    )
  }
  return { content: decodeBase64(body.content), sha: body.sha }
}

/** Creates or updates a file. Pass `sha: null` when the file does not exist yet. */
export async function putFile(
  settings: Settings,
  path: string,
  content: string,
  sha: string | null,
  message: string,
): Promise<{ sha: string }> {
  const { owner, repo, branch, pat } = settings
  const payload: Record<string, unknown> = {
    message,
    content: encodeBase64(content),
    branch,
  }
  if (sha) payload.sha = sha

  const response = await fetch(
    `${API}/repos/${owner}/${repo}/contents/${path}`,
    {
      method: 'PUT',
      headers: { ...headers(pat), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  )

  if (response.status === 409 || response.status === 422) throw new ConflictError()
  if (!response.ok) throw await toError(response)

  const body = await response.json()
  return { sha: body?.content?.sha ?? '' }
}

/** Confirms the repo is reachable and the token works, before we store anything. */
export async function verifyRepository(settings: Settings): Promise<void> {
  const { owner, repo, pat } = settings
  const response = await fetch(`${API}/repos/${owner}/${repo}`, {
    headers: headers(pat),
  })
  if (!response.ok) throw await toError(response)
}
