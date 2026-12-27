import { Card } from './Card'

/** Home on a device with nothing on it yet. */
export function WelcomeCard({ onSettings }: { onSettings: () => void }) {
  return (
    <Card>
      <h2 className="text-base font-semibold">Nothing here yet</h2>
      <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
        Everything you enter stays on this device. Load a backup or your private file, or start by adding
        your debts and your bank balance.
      </p>
      <button
        type="button"
        onClick={onSettings}
        className="mt-3 min-h-11 w-full rounded-lg text-sm font-medium"
        style={{ background: 'var(--btn-main)', color: 'white' }}
      >
        Load a file in Settings
      </button>
    </Card>
  )
}
