/** Sync mit dem Server (Cloudflare). Für reines Hosting ohne Server (GitHub Pages) mit VITE_SYNC=off abgeschaltet. */
export const SYNC_ENABLED = import.meta.env.VITE_SYNC !== 'off'

/** Basis-Pfad der App, z. B. "/" oder "/gym-tracker/" */
export const BASE = import.meta.env.BASE_URL
