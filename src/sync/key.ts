import { getMeta, setMeta } from '../db/db'

export const KEY_PATTERN = /^[A-Za-z0-9_-]{32,128}$/

/** 32 zufällige Bytes (256 Bit) als base64url → 43 Zeichen */
export function generateKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

let cached: string | null = null

/** Liefert den Sync-Schlüssel dieses Geräts; erzeugt ihn beim ersten Aufruf. */
export async function getSyncKey(): Promise<string> {
  if (cached) return cached
  let key = await getMeta<string>('syncKey')
  if (!key) {
    key = generateKey()
    await setMeta('syncKey', key)
  }
  cached = key
  return key
}

export function setCachedKey(key: string): void {
  cached = key
}

/** Leerzeichen/Zeilenumbrüche beim Einfügen entfernen. */
export function normalizeKey(input: string): string {
  return input.replace(/\s+/g, '')
}
