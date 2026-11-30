type Listener = () => void
const listeners = new Set<Listener>()

/** Wird nach jeder lokalen Änderung aufgerufen, die synchronisiert werden soll. */
export function emitLocalChange(): void {
  listeners.forEach((l) => l())
}

export function onLocalChange(l: Listener): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
