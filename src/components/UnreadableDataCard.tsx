import { useState } from 'react'
import { discardUnreadableState, unreadableSavedState } from '../lib/storage'
import { copyText, deliverFile } from '../lib/share'
import { today } from '../lib/schedule'

/**
 * Shown when the saved data could not be read at startup and was set aside.
 *
 * The app is running on the seed figures at this point, which look real, so
 * without this nothing would say that the payments, shifts and entries logged
 * on this device are missing. The copy is a file someone can repair by hand,
 * or send to whoever can, which a quiet reset would have thrown away.
 */
export function UnreadableDataCard() {
  const [raw, setRaw] = useState(unreadableSavedState)
  const [delivered, setDelivered] = useState<string | null>(null)
  if (!raw) return null

  const name = `p-finance-unreadable-${today()}.json`

  return (
    <div
      className="mx-4 mt-4 rounded-xl border p-3"
      style={{ background: 'var(--surface-card)', borderColor: 'var(--status-critical)' }}
    >
      <h2 className="text-sm font-semibold" style={{ color: 'var(--status-critical)' }}>
        Your saved data could not be read
      </h2>
      <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
        The app has started from its built-in figures, so anything logged on this device is not
        showing. The unreadable copy has been kept. Save it before doing anything else — it can
        usually be repaired and brought back with Import in Settings.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            const how = await deliverFile(name, raw, 'application/json')
            if (how !== 'cancelled') setDelivered(`Copy ${how}.`)
          }}
          className="rounded-lg px-3 py-1.5 text-xs font-medium"
          style={{ background: 'var(--status-good)', color: 'white' }}
        >
          Save a copy
        </button>
        <button
          type="button"
          onClick={async () => {
            const ok = await copyText(raw)
            setDelivered(ok ? 'Copied — paste it somewhere safe.' : 'Copy was refused by the browser.')
          }}
          className="rounded-lg px-3 py-1.5 text-xs font-medium"
          style={{ background: 'var(--surface-page)', color: 'var(--text-primary)' }}
        >
          Copy as text
        </button>
        {/* Only offered once a copy is out, so one stray tap cannot lose it. */}
        {delivered && (
          <button
            type="button"
            onClick={() => {
              discardUnreadableState()
              setRaw(null)
            }}
            className="rounded-lg px-3 py-1.5 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            Done, remove it
          </button>
        )}
      </div>
      {delivered && (
        <p className="mt-2 text-xs" style={{ color: 'var(--status-good)' }}>
          ✓ {delivered}
        </p>
      )}
    </div>
  )
}
