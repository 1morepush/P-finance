import type { ReactNode } from 'react'
import { CalendarIcon, DebtsIcon, HomeIcon, IncomeIcon, PlanIcon } from './icons'

export type Tab = 'dashboard' | 'debts' | 'calendar' | 'income' | 'plan' | 'settings'

// Settings is reached from the ⚙ in the header: it is visited rarely, and the
// plan is worked through every week.
const TABS: { id: Tab; label: string; Icon: () => ReactNode }[] = [
  { id: 'dashboard', label: 'Home', Icon: HomeIcon },
  { id: 'debts', label: 'Debts', Icon: DebtsIcon },
  { id: 'calendar', label: 'Calendar', Icon: CalendarIcon },
  { id: 'income', label: 'Income', Icon: IncomeIcon },
  { id: 'plan', label: 'Plan', Icon: PlanIcon },
]

export function BottomNav({
  active,
  onChange,
}: {
  active: Tab
  onChange: (tab: Tab) => void
}) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 flex border-t pb-[env(safe-area-inset-bottom)]"
      style={{ background: 'var(--surface-card)', borderColor: 'var(--border)' }}
    >
      {TABS.map((tab) => {
        const isActive = tab.id === active
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            aria-current={isActive ? 'page' : undefined}
            className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-xs font-medium"
            style={{ color: isActive ? 'var(--cat-installment)' : 'var(--text-muted)' }}
          >
            <span
              className="flex h-7 w-12 items-center justify-center rounded-full"
              style={isActive ? { background: 'color-mix(in srgb, var(--cat-installment) 18%, transparent)' } : undefined}
            >
              <tab.Icon />
            </span>
            {tab.label}
          </button>
        )
      })}
    </nav>
  )
}
