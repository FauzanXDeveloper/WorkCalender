#!/usr/bin/env node
/**
 * Small self-test for the two pieces that are easy to get silently wrong:
 * the encryption round-trip and the reminder selection rules.
 *
 * Run with: npm test
 */
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'

if (!globalThis.crypto) globalThis.crypto = webcrypto

import {
  decryptDoc,
  deriveKey,
  encryptDoc,
  isEncrypted,
  newSalt,
} from '../shared/crypto.mjs'
import { dueReminders, pruneLedger } from '../shared/reminder-core.mjs'

let passed = 0
async function check(name, fn) {
  await fn()
  passed += 1
  console.log(`  ✓ ${name}`)
}

const passphrase = 'correct horse battery staple'
const doc = {
  version: 1,
  tasks: [{ id: 'a1', title: 'Quarterly report', dueAt: '2026-12-02T09:00:00.000Z' }],
}

const salt = newSalt()
const key = await deriveKey(passphrase, salt)
const envelope = await encryptDoc(doc, key, salt)

await check('encrypts into an envelope with no plaintext title', () => {
  assert.equal(isEncrypted(envelope), true)
  assert.equal(JSON.stringify(envelope).includes('Quarterly report'), false)
})

await check('decrypts back to the original document', async () => {
  assert.deepEqual(await decryptDoc(envelope, passphrase), doc)
})

await check('rejects the wrong passphrase', async () => {
  await assert.rejects(() => decryptDoc(envelope, 'wrong passphrase'))
})

await check('produces a different ciphertext on every write', async () => {
  const second = await encryptDoc(doc, key, salt)
  assert.notEqual(second.iv, envelope.iv)
  assert.notEqual(second.ciphertext, envelope.ciphertext)
})

const now = new Date('2026-12-01T10:00:00.000Z')

const base = {
  notes: '',
  priority: 'medium',
  status: 'todo',
  emailReminders: true,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  completedAt: null,
}

const tasks = [
  { ...base, id: 't1', title: 'Due in 30m', dueAt: '2026-12-01T10:30:00.000Z', remindMinutes: [1440, 180, 30] },
  { ...base, id: 't2', title: 'Far future', dueAt: '2026-12-05T10:00:00.000Z', remindMinutes: [1440] },
  { ...base, id: 't3', title: 'Already done', dueAt: '2026-12-01T10:05:00.000Z', status: 'done', remindMinutes: [30] },
  { ...base, id: 't4', title: 'No email', dueAt: '2026-12-01T10:05:00.000Z', emailReminders: false, remindMinutes: [30] },
  { ...base, id: 't5', title: 'Very overdue', dueAt: '2026-11-28T10:00:00.000Z', remindMinutes: [30] },
  { ...base, id: 't6', title: 'Overdue today', dueAt: '2026-12-01T09:00:00.000Z', remindMinutes: [30] },
]

const due = dueReminders(tasks, {}, now)
const keys = due.map((item) => item.key)

await check('fires every passed reminder for a near deadline', () => {
  const mine = keys.filter((key) => key.startsWith('t1:'))
  assert.deepEqual(mine.sort(), ['t1:1440', 't1:180', 't1:30'])
})

await check('does not fire reminders that are still in the future', () => {
  assert.equal(keys.some((key) => key.startsWith('t2:')), false)
})

await check('skips completed tasks and tasks with email off', () => {
  assert.equal(keys.some((key) => key.startsWith('t3:')), false)
  assert.equal(keys.some((key) => key.startsWith('t4:')), false)
})

await check('drops reminders more than 48h overdue', () => {
  assert.equal(keys.some((key) => key.startsWith('t5:')), false)
})

await check('labels an already-passed deadline as overdue', () => {
  const item = due.find((entry) => entry.key === 't6:30')
  assert.ok(item)
  assert.equal(item.state, 'overdue')
})

await check('never repeats a reminder recorded in the ledger', () => {
  const sent = { 't1:30': now.toISOString() }
  const again = dueReminders(tasks, sent, now)
  assert.equal(again.some((entry) => entry.key === 't1:30'), false)
})

await check('prunes ledger entries for deleted and completed tasks', () => {
  const pruned = pruneLedger(
    { 't1:30': 'x', 'gone:30': 'x', 't3:30': 'x' },
    tasks,
  )
  assert.deepEqual(Object.keys(pruned), ['t1:30'])
})

console.log(`\n${passed} checks passed.`)
