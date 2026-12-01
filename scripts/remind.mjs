#!/usr/bin/env node
/**
 * Sends the "deadline is approaching" email.
 *
 * Runs from GitHub Actions every 15 minutes. GitHub's scheduler is best
 * effort, so this script is late-tolerant: anything whose reminder time has
 * passed and has not been recorded in the ledger is sent now, even if the run
 * slipped by 20 minutes.
 */
import { webcrypto } from 'node:crypto'

if (!globalThis.crypto) globalThis.crypto = webcrypto

import nodemailer from 'nodemailer'
import { decryptDoc, isEncrypted } from '../shared/crypto.mjs'
import {
  dueReminders,
  formatDue,
  pruneLedger,
  relativeTo,
} from '../shared/reminder-core.mjs'

const API = 'https://api.github.com'
const TASKS_PATH = 'data/tasks.json'
const LEDGER_PATH = 'data/reminders.json'
const HEARTBEAT_PATH = 'data/heartbeat.json'

const {
  GH_TOKEN,
  REPO,
  BRANCH: BRANCH_ENV,
  TASKS_PASSPHRASE,
  GMAIL_USER,
  GMAIL_APP_PASSWORD,
  NOTIFY_EMAIL,
  TIMEZONE: TIMEZONE_ENV,
} = process.env

// GitHub Actions sets an unset variable to "", not undefined, so a
// destructuring default would never apply here.
const BRANCH = BRANCH_ENV || 'main'
const TIMEZONE = TIMEZONE_ENV || 'Asia/Kuala_Lumpur'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const nowArg = args.find((arg) => arg.startsWith('--now='))
const now = nowArg ? new Date(nowArg.slice('--now='.length)) : new Date()

function fail(message) {
  console.error(`[remind] ${message}`)
  process.exit(1)
}

async function gh(path, init = {}) {
  return fetch(`${API}/repos/${REPO}/contents/${path}?ref=${encodeURIComponent(BRANCH)}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${GH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'workcalender-reminder',
      ...(init.headers ?? {}),
    },
  })
}

async function readJson(path) {
  const response = await gh(path)
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error(`GET ${path} returned ${response.status}: ${await response.text()}`)
  }
  const body = await response.json()
  const text = Buffer.from(body.content, 'base64').toString('utf8')
  return { data: JSON.parse(text), sha: body.sha }
}

async function writeJson(path, data, sha, message) {
  const content = Buffer.from(`${JSON.stringify(data, null, 2)}\n`, 'utf8').toString('base64')
  let currentSha = sha
  for (let attempt = 0; attempt < 3; attempt++) {
    const payload = { message, content, branch: BRANCH }
    if (currentSha) payload.sha = currentSha

    const response = await gh(path, { method: 'PUT', body: JSON.stringify(payload) })
    if (response.status === 409 || response.status === 422) {
      const latest = await readJson(path)
      currentSha = latest?.sha ?? null
      continue
    }
    if (!response.ok) {
      throw new Error(`PUT ${path} returned ${response.status}: ${await response.text()}`)
    }
    const body = await response.json()
    console.log(`[remind] committed ${path} @ ${body?.commit?.sha?.slice(0, 7) ?? '?'}`)
    return
  }
  throw new Error(`PUT ${path} kept conflicting after 3 attempts`)
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const BADGES = {
  'due-soon': { label: 'DUE SOON', bg: '#fef3c7', fg: '#92400e' },
  'due-now': { label: 'DUE NOW', bg: '#e0e7ff', fg: '#3730a3' },
  overdue: { label: 'OVERDUE', bg: '#ffe4e6', fg: '#9f1239' },
}

function subjectFor(due) {
  const urgent = due.find((item) => item.state === 'overdue')
  if (urgent) {
    return `Overdue: "${urgent.task.title}" (${relativeTo(urgent.task.dueAt, now)})`
  }
  if (due.length === 1) {
    const only = due[0]
    return `Reminder: "${only.task.title}" ${relativeTo(only.task.dueAt, now)}`
  }
  return `${due.length} deadlines need attention`
}

function buildEmail(due) {
  const subject = subjectFor(due)
  const rows = due
    .map(({ task, state }) => {
      const badge = BADGES[state] ?? BADGES['due-soon']
      return `
      <tr>
        <td style="padding:14px 16px;border-bottom:1px solid #e2e8f0;vertical-align:top;">
          <div style="font-size:15px;font-weight:600;color:#0f172a;">${escapeHtml(task.title)}</div>
          <div style="margin-top:4px;font-size:13px;color:#64748b;">
            ${escapeHtml(formatDue(task.dueAt, TIMEZONE))} · ${escapeHtml(relativeTo(task.dueAt, now))}
          </div>
          ${
            task.notes
              ? `<div style="margin-top:8px;font-size:13px;line-height:1.5;color:#475569;">${escapeHtml(task.notes)}</div>`
              : ''
          }
        </td>
        <td style="padding:14px 16px;border-bottom:1px solid #e2e8f0;text-align:right;vertical-align:top;white-space:nowrap;">
          <span style="display:inline-block;padding:4px 9px;border-radius:999px;background:${badge.bg};color:${badge.fg};font-size:10px;font-weight:700;letter-spacing:0.06em;">${badge.label}</span>
        </td>
      </tr>`
    })
    .join('')

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
    <tr>
      <td style="padding:18px 16px;background:#0f172a;color:#ffffff;">
        <span style="font-size:14px;font-weight:700;letter-spacing:0.02em;">WorkCalender</span>
        <span style="float:right;font-size:12px;color:#94a3b8;">${escapeHtml(
          new Intl.DateTimeFormat('en-GB', {
            timeZone: TIMEZONE,
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).format(now),
        )}</span>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 16px 6px;">
        <div style="font-size:18px;font-weight:700;color:#0f172a;">${escapeHtml(subject)}</div>
        <div style="margin-top:4px;font-size:13px;color:#64748b;">Reminders from your work calendar.</div>
      </td>
    </tr>
    <tr><td style="padding:0 8px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr>
    <tr>
      <td style="padding:12px 16px;background:#f8fafc;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;">
        Sent by a scheduled GitHub Action. Mark the task done in the calendar to stop reminders.
      </td>
    </tr>
  </table>
</body></html>`

  const text = [
    subject,
    '',
    ...due.map(
      ({ task, state }) =>
        `[${state.toUpperCase()}] ${task.title}\n  ${formatDue(task.dueAt, TIMEZONE)} · ${relativeTo(
          task.dueAt,
          now,
        )}${task.notes ? `\n  ${task.notes}` : ''}`,
    ),
    '',
    'Sent by WorkCalender (GitHub Actions).',
  ].join('\n')

  return { subject, html, text }
}

async function sendDigest(due) {
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    fail('GMAIL_USER and GMAIL_APP_PASSWORD secrets are required to send email')
  }
  if (!NOTIFY_EMAIL) {
    fail('NOTIFY_EMAIL is empty — set it as a repository variable')
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
  })

  const { subject, html, text } = buildEmail(due)
  const info = await transporter.sendMail({
    from: `WorkCalender <${GMAIL_USER}>`,
    to: NOTIFY_EMAIL,
    subject,
    html,
    text,
  })
  console.log(`[remind] sent "${subject}" → ${NOTIFY_EMAIL} (${info.messageId})`)
}

async function touchHeartbeat() {
  if (dryRun) return
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(now)
  const file = await readJson(HEARTBEAT_PATH)
  if (file?.data?.lastBeat === today) return
  await writeJson(
    HEARTBEAT_PATH,
    { lastBeat: today, at: now.toISOString() },
    file?.sha ?? null,
    'chore: heartbeat',
  )
}

async function main() {
  if (!GH_TOKEN || !REPO) fail('GH_TOKEN and REPO environment variables are required')
  if (Number.isNaN(now.getTime())) fail('--now received an invalid date')

  const tasksFile = await readJson(TASKS_PATH)
  if (!tasksFile) fail(`${TASKS_PATH} not found in ${REPO}`)

  let doc
  if (isEncrypted(tasksFile.data)) {
    if (!TASKS_PASSPHRASE) {
      fail(`${TASKS_PATH} is encrypted but TASKS_PASSPHRASE is not set`)
    }
    try {
      doc = await decryptDoc(tasksFile.data, TASKS_PASSPHRASE)
    } catch {
      fail('TASKS_PASSPHRASE does not decrypt data/tasks.json')
    }
  } else {
    doc = tasksFile.data
  }

  const tasks = Array.isArray(doc?.tasks) ? doc.tasks : []
  const ledgerFile = await readJson(LEDGER_PATH)
  const ledger = ledgerFile?.data ?? { version: 1, sent: {} }
  const sent = ledger.sent ?? {}

  const due = dueReminders(tasks, sent, now)
  console.log(
    `[remind] ${now.toISOString()} · ${tasks.length} task(s) · ${Object.keys(sent).length} sent · ${due.length} due`,
  )

  if (due.length === 0) {
    await touchHeartbeat()
    return
  }

  for (const item of due) {
    console.log(`  - [${item.state}] ${item.task.title} (${item.offset}m before)`)
  }

  if (dryRun) {
    const { subject, text } = buildEmail(due)
    console.log('\n--- dry run: would send ---')
    console.log(`Subject: ${subject}\n`)
    console.log(text)
    console.log('--- nothing sent, no commit ---')
    return
  }

  // Send first, then record. A crash in between repeats one email instead of
  // silently dropping a reminder.
  await sendDigest(due)

  const nextSent = { ...sent }
  for (const item of due) nextSent[item.key] = now.toISOString()

  await writeJson(
    LEDGER_PATH,
    { version: 1, sent: pruneLedger(nextSent, tasks) },
    ledgerFile?.sha ?? null,
    `chore(reminders): record ${due.length} reminder${due.length === 1 ? '' : 's'}`,
  )

  await touchHeartbeat()
}

main().catch((error) => {
  console.error('[remind] failed:', error?.message ?? error)
  process.exit(1)
})
