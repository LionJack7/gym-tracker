/** Sync mit dem Server (Cloudflare). Für reines Hosting ohne Server (GitHub Pages) mit VITE_SYNC=off abgeschaltet. */
export const SYNC_ENABLED = import.meta.env.VITE_SYNC !== 'off'

/**
 * Adresse des Sync-Servers. Leer = gleicher Server wie die App (Cloudflare Pages).
 * Für GitHub Pages z. B. "https://gym-tracker.pages.dev".
 */
export const API_URL = String(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

/** Basis-Pfad der App, z. B. "/" oder "/gym-tracker/" */
export const BASE = import.meta.env.BASE_URL
