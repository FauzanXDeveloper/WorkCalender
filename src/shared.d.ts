declare module '*.mjs' {
  export const KDF_ITERATIONS: number
  export const REMINDER_PRESETS: { minutes: number; label: string }[]
  export const DEFAULT_REMINDERS: number[]

  export function newSalt(): string
  export function toB64(bytes: Uint8Array): string
  export function fromB64(value: string): Uint8Array
  export function isEncrypted(doc: unknown): boolean
  export function deriveKey(
    passphrase: string,
    saltB64: string,
    iterations?: number,
  ): Promise<CryptoKey>
  export function encryptDoc(
    doc: unknown,
    key: CryptoKey,
    saltB64: string,
    iterations?: number,
  ): Promise<Record<string, unknown>>
  export function decryptDoc<T = unknown>(envelope: any, passphrase: string): Promise<T>
  export function decryptWithKey<T = unknown>(envelope: any, key: CryptoKey): Promise<T>
  export function exportKey(key: CryptoKey): Promise<string>
  export function importKey(serialized: string): Promise<CryptoKey>

  export function reminderKey(taskId: string, offsetMinutes: number): string
  export function dueReminders(
    tasks: unknown[],
    sent: Record<string, string>,
    now?: Date,
    options?: { maxOverdueHours?: number },
  ): Array<{
    task: any
    offset: number
    key: string
    remindAt: string
    state: 'overdue' | 'due-now' | 'due-soon'
  }>
  export function pruneLedger(
    sent: Record<string, string>,
    tasks: unknown[],
  ): Record<string, string>
  export function formatDue(iso: string, timeZone?: string): string
  export function relativeTo(iso: string, now?: Date): string
}
