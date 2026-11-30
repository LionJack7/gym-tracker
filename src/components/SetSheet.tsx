import { useEffect, useState } from 'react'
import { Button, Sheet } from './ui'
import { Stepper } from './Stepper'
import { IconTrash } from './Icons'
import type { Exercise, SetEntry } from '../db/types'
import { fmtNum, parseNum } from '../lib/format'
import { weightOptional, weightUnit } from '../lib/exercise'

export function weightStep(ex: Exercise | undefined): number {
  return ex?.perSide || ex?.type === 'bodyweight' ? 1 : 2.5
}

/** Prüft die Eingabe und gibt einen Satz zurück (ohne id) oder null. */
export function parseSetInput(ex: Exercise | undefined, weight: string, reps: string): { weight: number | null; reps: number } | null {
  const r = parseNum(reps)
  const w = parseNum(weight)
  if (r === null || r <= 0 || !Number.isInteger(r)) return null
  if (weight.trim() !== '' && (w === null || w < 0)) return null
  if (w === null && !weightOptional(ex)) return null
  return { weight: w, reps: r }
}

export const toInput = (n: number | null | undefined) => (n == null ? '' : fmtNum(n).replace(/\./g, ''))

/** Sheet zum Bearbeiten oder Löschen eines Satzes. */
export function SetSheet({
  open,
  exercise,
  set,
  index,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean
  exercise: Exercise | undefined
  set: SetEntry | null
  index: number
  onClose: () => void
  onSave: (v: { weight: number | null; reps: number }) => void
  onDelete: () => void
}) {
  const [w, setW] = useState('')
  const [r, setR] = useState('')
  useEffect(() => {
    if (set) {
      setW(toInput(set.weight))
      setR(toInput(set.reps))
    }
  }, [set])
  const parsed = parseSetInput(exercise, w, r)
  return (
    <Sheet open={open} onClose={onClose} title={`Satz ${index + 1} bearbeiten`}>
      <div className="flex gap-3">
        <Stepper label={weightUnit(exercise)} value={w} onChange={setW} step={weightStep(exercise)} placeholder={weightOptional(exercise) ? '0' : ''} />
        <Stepper label="Wdh" value={r} onChange={setR} step={1} integer />
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <Button
          big
          variant="primary"
          disabled={!parsed}
          onClick={() => {
            if (parsed) onSave(parsed)
            onClose()
          }}
        >
          Speichern
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            onDelete()
            onClose()
          }}
        >
          <IconTrash size={20} /> Satz löschen
        </Button>
      </div>
    </Sheet>
  )
}
